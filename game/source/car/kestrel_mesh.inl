// Original baked geometry from proving_ground/art. KSM1 uses little-endian
// floats in metres, RGB in linear space, uint32 triangle indices per group.
#include "kestrel_materials.inl"
// Spartan generates coverage-preserving mips during texture upload. Load
// only the shared sRGB base level. The web build uses the baked mip tail.
static std::shared_ptr<RHI_Texture> load_atlas(bool decals)
{
    std::ifstream stream(decals?"resources/kestrel/meshes/decals.rgba":"resources/kestrel/meshes/foliage.rgba",std::ios::binary);
    if(!stream)return {};
    auto tex=std::make_shared<RHI_Texture>(RHI_Texture_Type::Type2D,1024,1024,1,1,
        RHI_Format::R8G8B8A8_Unorm,RHI_Texture_Srv | RHI_Texture_Srgb | RHI_Texture_Transparent,decals?"Kestrel decals":"Kestrel canopy");
    tex->SetPersistent(false);
    tex->AllocateMip();
    auto& bytes=tex->GetMip(0,0)->bytes;
    if(!stream.read(reinterpret_cast<char*>(bytes.data()),bytes.size()))return {};
    return tex;
}
struct Piece
{
    char name[32];
    uint32_t style,vertices,indices,range;
    float x,y,z,r,g,b,roughness,metalness,emission;
};
static_assert(sizeof(Piece)==84);
struct Finish
{
    std::weak_ptr<Material> material;
    Color stock;
    bool rim;
    int applied=-1;
};
static std::vector<Finish> finishes;
static void paint_garage()
{
    const auto& cfg=kestrel::session.selected();
    const Color colors[]={{1,1,1,1},{.014f,.12f,.86f,1},{.98f,.55f,.02f,1},{.88f,.91f,.95f,1},{.012f,.34f,.128f,1},{.25f,.044f,.571f,1}};
    const Color alloys[]={{1,1,1,1},{.018f,.019f,.023f,1},{.57f,.275f,.098f,1}};
    std::erase_if(finishes,[&](Finish& f){
        const auto mat=f.material.lock();
        if(!mat)return true;
        const int pick=f.rim?cfg.rims:cfg.paint;
        if(f.applied!=pick)
        {
            mat->SetColor(pick?(f.rim?alloys[pick]:colors[pick]):f.stock);
            f.applied=pick;
        }
        return false;
    });
}
// Keep skyline trees independent of the grass range. Reapply both at
// mount and on live changes, including unlimited mode for comparison.
static float grass_distance = 180.f;
static void apply_grass_range(Render* draw)
{
    const float limit = grass_distance > 0.f ? grass_distance : std::numeric_limits<float>::max();
    draw->SetMaxRenderDistance(limit);
    draw->SetMaxShadowDistance(limit);
}
static void set_grass_distance(float metres)
{
    if (metres == grass_distance) return;
    grass_distance = metres;
    if (auto* anchor = World::GetEntityById(770121))
        if (auto* land = anchor->GetChildByName("Ridgeline"))
            for (auto* piece : land->GetChildren())
                if (piece->GetObjectName().starts_with("grass "))
                    if (auto* draw = piece->GetComponent<Render>()) apply_grass_range(draw);
}

static bool load_geometry(Entity* parent,const char* path,const std::shared_ptr<Mesh>& mesh,std::vector<Piece>& pieces)
{
    std::ifstream file(path,std::ios::binary);
    uint32_t magic=0,count=0;
    auto get=[&](void* into,size_t n){return bool(file.read(static_cast<char*>(into),n));};
    if(!get(&magic,4) || magic!=0x314d534b || !get(&count,4) || !count || count>1024) return false;
    pieces.resize(count);
    struct Vertex { float x,y,z,nx,ny,nz,u,v; };
    mesh->SetObjectName(std::string("kestrel geometry ")+std::to_string(parent->GetObjectId()));
    mesh->SetDynamic(true);
    mesh->SetFlag(static_cast<uint32_t>(MeshFlags::PostProcessSkipCache),true);
    mesh->SetFlag(static_cast<uint32_t>(MeshFlags::PostProcessMeshletsScan),true);
    mesh->ReserveSubMeshes(count);
    size_t budget=160*1024*1024;
    for(uint32_t i=0;i<count;++i)
    {
        Piece& p=pieces[i];
        if(!get(&p,sizeof(p)) || p.name[31] || !p.vertices || !p.indices || p.indices%3) return false;
        const size_t bytes=sizeof(Vertex)*p.vertices+sizeof(uint32_t)*p.indices;
        if(bytes>budget) return false;
        budget-=bytes;
        std::vector<Vertex> raw(p.vertices);
        std::vector<uint32_t> indices(p.indices);
        if(!get(raw.data(),sizeof(Vertex)*p.vertices) || !get(indices.data(),sizeof(uint32_t)*p.indices)) return false;
        for(auto index:indices) if(index>=p.vertices) return false;
        std::vector<RHI_Vertex_PosTexNorTan> vertices;
        vertices.reserve(raw.size());
        for(auto& v:raw)
        {
            Vector3 n(v.nx,v.ny,v.nz);
            if(!n.IsFinite() || !std::isfinite(v.x+v.y+v.z+v.u+v.v) || n.LengthSquared()<.5f) return false;
            Vector3 t=Vector3::Cross(std::abs(n.y)>.96f ? Vector3::Forward : Vector3::Up,n).Normalized();
            vertices.emplace_back(Vector3(v.x,v.y,v.z),math::Vector2(v.u,v.v),n,t);
        }
        mesh->AddGeometry(vertices,indices,i);
    }
    mesh->CreateGpuBuffers();
    return true;
}

static double last_mount_ms=0.0;
static unsigned mount_count=0;
static bool last_shared=false;

static bool mount(Entity* parent,const char* path,bool moving,bool pace=false)
{
    const auto started=std::chrono::steady_clock::now();
    ScopedTimeBlock upload("Kestrel mesh upload and materials");
    // Share only the baked source. Tyre deformation and panel fracture create
    // private meshes, and every mount still owns its materials and transforms.
    struct Geometry
    {
        std::weak_ptr<Mesh> mesh;
        std::vector<Piece> pieces;
    };
    static std::unordered_map<std::string,Geometry> vehicles;
    [[maybe_unused]] static const auto unload=SP_SUBSCRIBE_TO_EVENT(EventType::WorldUnloading,
        [](sp_variant){ vehicles.clear(); environment_materials.clear(); });
    Geometry scenery;
    auto& source=moving?vehicles[path]:scenery;
    auto mesh=source.mesh.lock();
    const bool reused=bool(mesh);
    if(!mesh)
    {
        mesh=std::make_shared<Mesh>();
        if(!load_geometry(parent,path,mesh,source.pieces)) return false;
        source.mesh=mesh;
    }
    const auto& pieces=source.pieces;
    const auto count=static_cast<uint32_t>(pieces.size());
    std::shared_ptr<RHI_Texture> canopy,decals;
    for(uint32_t i=0;i<count;++i)
    {
        const Piece& p=pieces[i];
        const std::string_view tag(p.name);
        if(pace && !(p.style&1) && tag!="windshield" && tag!="privacy glass")continue;
        Entity* e=node(parent,p.name,{p.x,p.y,p.z});
        auto mat=std::make_shared<Material>();
        mat->SetObjectName(std::string("ks_")+std::to_string(e->GetObjectId()));
        mat->SetPersistent(false);
        Color color(p.r,p.g,p.b,1);
        if(p.style&1) mat->ApplyPaintPreset(MaterialPaintPreset::Metallic,color,false);
        else if(p.style&2) mat->ApplySurfacePreset(MaterialSurfacePreset::GlassClear,false);
        else
        {
            if(p.style&4) mat->ApplySurfacePreset(MaterialSurfacePreset::CarbonFiber,false);
            if(p.style&8) mat->ApplySurfacePreset(MaterialSurfacePreset::RubberTire,false);
            mat->SetColor(color);
        }
        mat->SetProperty(MaterialProperty::Roughness,p.roughness);
        mat->SetProperty(MaterialProperty::Metalness,p.metalness);
        if(p.emission>0) mat->SetProperty(MaterialProperty::EmissiveFromAlbedo,p.emission);
        const bool water=!moving && tag=="water";
        if(water)
        {
            // KSM1 uses style bit 16 for legacy lagoon and paint groups.
            // Scenic water has a fixed shoreline and opaque, depth-tinted
            // bed. Spartan's IsWater is reserved for transmissive FFT oceans.
            mat->SetPropertyRuntime(MaterialProperty::Ior,1.333f);
            mat->SetPropertyRuntime(MaterialProperty::Metalness,0.f);
            surface_grain(SurfaceGrain::Profile::Water).apply(mat,1.f,1.f,false);
        }
        else if(p.style&16) mat->SetProperty(MaterialProperty::IsRoadPaint,1.f);
        if(!water && (p.style&32)) mat->SetProperty(MaterialProperty::IsRoadSurface,1.f);
        const std::string_view name(p.name);
        if(p.style&1)
        {
            // The dielectric clear layer uses the renderer's Fresnel term over the metallic base.
            mat->SetProperty(MaterialProperty::Clearcoat,.96f);
            mat->SetProperty(MaterialProperty::Clearcoat_Roughness,.134f);
            if(name=="Rosso vulcano") surface_grain(SurfaceGrain::Profile::Generic).apply(mat,.062f,6.f,false);
        }
        if(p.style&8) surface_grain(SurfaceGrain::Profile::Generic).apply(mat,.32f,4.f,false);
        if(!moving && !water && !(p.style&(1|2|4|8|16|32|512|1024)))
            apply_environment_surface(mat,name,kestrel::courses[kestrel::session.track].asset);
        if(name.starts_with("spruce") || name.starts_with("juniper"))
        {
            mat->SetProperty(MaterialProperty::SubsurfaceScattering,.29f);
            mat->SetProperty(MaterialProperty::SubsurfaceRadius,.013f);
            mat->SetProperty(MaterialProperty::SubsurfaceColorR,.44f);
            mat->SetProperty(MaterialProperty::SubsurfaceColorG,1.f);
            mat->SetProperty(MaterialProperty::SubsurfaceColorB,.26f);
        }
        if(p.style&1024)
        {
            if(!decals)decals=load_atlas(true);
            if(!decals)return false;
            mat->SetTexture(MaterialTextureType::Color,decals.get(),0,false);
            mat->SetProperty(MaterialProperty::AlphaCutoff,.42f);
            mat->SetProperty(MaterialProperty::CullMode,static_cast<float>(RHI_CullMode::None));
            mat->PrepareForGpu();
        }
        if(p.style&512)
        {
            if(!canopy)canopy=load_atlas(false);
            if(!canopy){ SP_LOG_WARNING("Missing Kestrel foliage atlas");return false; }
            mat->SetTexture(MaterialTextureType::Color,canopy.get(),0,false);
            mat->SetProperty(MaterialProperty::CullMode,static_cast<float>(RHI_CullMode::None));
            mat->SetProperty(MaterialProperty::AlphaCutoff,.38f);
            mat->SetProperty(MaterialProperty::IsFoliage,1.f);
            mat->SetProperty(MaterialProperty::SubsurfaceScattering,.37f);
            mat->SetProperty(MaterialProperty::SubsurfaceRadius,.015f);
            const bool flowers=name.starts_with("cherry");
            const std::string_view venue=kestrel::courses[kestrel::session.track].asset;
            if(!moving && (venue=="sakura" || venue=="ember") &&
               (flowers || name.starts_with("maple ") || name.starts_with("leaf ")))
            {
                EnvironmentBinding crown{mat,31};
                crown.update(*mat);
                environment_materials.push_back(crown);
            }
            mat->SetProperty(MaterialProperty::SubsurfaceColorR,flowers?1.f:.58f);
            mat->SetProperty(MaterialProperty::SubsurfaceColorG,flowers?.52f:1.f);
            mat->SetProperty(MaterialProperty::SubsurfaceColorB,flowers?.61f:.29f);
            mat->PrepareForGpu();
        }
        if(pace)mat->SetColor(Color(.08f,.70f,.93f,.32f));
        else if(moving && ((p.style&1 && tag!="skin")||tag=="turbine"))
            finishes.push_back({mat,color,tag=="turbine"});
        auto* draw=e->AddComponent<Render>();
        draw->SetOwnedMesh(mesh,i);
        draw->SetMaterial(mat);
        draw->SetFlag(RenderFlags::ExcludeFromTerrainBlend);
        if(moving || (p.style&128) || tag.starts_with("wheel ") || tag=="race flags" || tag=="flag trim") draw->SetSpatiallyDynamic(true);
        if(water || pace || (p.style&64) || (p.style&1024)) draw->SetFlag(RenderFlags::CastsShadows,false);
        if(tag.starts_with("grass ")) apply_grass_range(draw);
        else if(p.range)
        {
            draw->SetMaxRenderDistance(float(p.range));
            draw->SetMaxShadowDistance(std::min(400.f,float(p.range)));
        }
        if(!pace && (p.style&256))
        {
            e->AddTag("vehicle_panel");
            auto* d=e->AddComponent<Destructible>();
            d->SetSupportAnchored(false);
            d->SetMaxDepth(1);
            d->SetSeed(1931+(p.name[5]-'0'));
            d->SetChunkCount(14);
            d->SetDebrisLifetime(9);
            d->SetDebrisMass(7);
            d->SetExplosionImpulse(.65f);
        }
    }
    last_mount_ms=std::chrono::duration<double,std::milli>(std::chrono::steady_clock::now()-started).count();
    ++mount_count;
    last_shared=reused;
    SP_LOG_INFO("Kestrel mounted %s, %u material groups%s",path,count,reused?" (shared geometry)":"");
    return true;
}

// Personal-best reference. It has no physics or collision components.
static void pace_car(const Vector3& car_position,bool prepare=false)
{
    auto* anchor=World::GetEntityById(770121);
    if(!anchor)return;
    auto& ui=kestrel::session;
    kestrel::Sample p;
    // Prepare the selected ghost alongside the course. Its first visible
    // frame should only move it, never allocate materials or build wheels.
    const bool warm=prepare && ui.active().ghost && !ui.changing_grip();
    const bool visible=ui.sample(p) && std::hypot(p.x-car_position.x,p.z-car_position.z)>3.5f;
    for(int i=0;i<kestrel::model_count;++i)
    {
        static const auto names=[]{
            std::array<std::string,kestrel::model_count> keys;
            for(int k=0;k<kestrel::model_count;++k)keys[k]=std::string("pace_")+kestrel::models[k].mesh;
            return keys;
        }();
        const auto& name=names[i];
        auto* ref=anchor->GetChildByName(name);
        if((!visible&&!warm)||i!=ui.mounted){if(ref)ref->SetActive(false);continue;}
        if(!ref)
        {
            ref=node(anchor,name.c_str(),Vector3::Zero);
            const auto path=std::string("resources/kestrel/meshes/")+kestrel::models[i].mesh+".ksm";
            mount(ref,path.c_str(),true,true);
            for(float x:{-.79f,.79f})for(float z:{-1.325f,1.325f})
            {
                auto* tyre=part(ref,"pace tyre",{x,-.32f,z},{.64f,.21f,.64f},{.12f,.36f,.54f,.31f},.63f,MeshType::Cylinder);
                tyre->SetRotationLocal(Quaternion::FromAxisAngle(Vector3::Forward,math::pi*.5f));
            }
        }
        if(!visible){ref->SetActive(false);continue;}
        ref->SetActive(true);
        ref->SetPosition({p.x,.646f,p.z});
        ref->SetRotation(Quaternion::FromAxisAngle(Vector3::Up,p.yaw));
    }
}
static void landscape()
{
    if(World::GetEntityById(770121))
    {
        auto* anchor=World::GetEntityById(770121);
        if(!anchor->GetChildByName("Ridgeline"))
        {
            auto* land=node(anchor,"Ridgeline",Vector3::Zero);
            const std::string path=std::string("resources/kestrel/meshes/")+kestrel::courses[kestrel::session.track].asset+".ksm";
            kestrel::session.road_ready=mount(land,path.c_str(),false);
            if(!kestrel::session.road_ready)
                SP_LOG_WARNING("Missing Kestrel scenery. Regenerate with node proving_ground/build_world.mjs");
            for(int j=0;j<5;++j)
                if(auto* driver=World::GetEntityById(770110+j))
                {
                    auto* shell=node(driver,"touring",Vector3::Zero);
                    shell->SetScaleLocal({1.f/1.8f,1.f/.76f,1.f/4.25f});
                    if(mount(shell,"resources/kestrel/meshes/touring.ksm",true))
                    {
                        if(auto* r=driver->GetComponent<Render>()) r->SetRenderActive(false);
                        if(auto* skin=shell->GetChildByName("skin"))
                            if(auto* r=skin->GetComponent<Render>())
                            {
                                const Color cars[]={{.081f,.16f,.31f,1},{.74f,.75f,.78f,1},{.51f,.021f,.015f,1},{.04f,.17f,.15f,1},{.9f,.48f,.02f,1}};
                                r->GetMaterial()->SetColor(cars[j]);
                            }
                    }
                }
        }
    }
}

static void animate(Entity* body,car::Simulation& sim)
{
    const auto& g=sim.proving;
    const float brake=std::clamp(sim.get_brake(),0.f,1.f);
    const float speed=std::abs(sim.get_speed_kmh());
    // Fade the daytime running lights with the same clock that moves the sun.
    const int track=kestrel::session.track;
    const float night=kestrel::session.open?0.f:std::max(track==5?1.f:track==2?.49f:0.f,car::ground::ramp(g.weather.day,.56f,.727f));
    auto emission=[](Entity* group,const char* name,float intensity)
    {
        if(auto* e=group->GetChildByName(name))
            if(auto* r=e->GetComponent<Render>())
                r->GetMaterial()->SetPropertyRuntime(MaterialProperty::EmissiveFromAlbedo,intensity);
    };
    emission(body,"brakelight",(.22f+brake*1.54f)*(1.f-.72f*night));
    emission(body,"tail signature",.69f-.52f*night);
    emission(body,"driving lights",1.15f-.89f*night);
    if(auto* e=body->GetChildByName("aerofoil"))
    {
        float demand=car::ground::ramp(speed,70,138);
        float airbrake=brake*car::ground::ramp(speed,35,92);
        float dt=std::clamp(float(Timer::GetDeltaTimeSec()),0.f,.1f);
        float lift=e->GetPositionLocal().y;
        float desired=.283f+.132f*demand+.084f*airbrake;
        lift+=(desired-lift)*(1.f-std::exp(-dt*5.2f));
        e->SetPositionLocal({0,lift,-1.888f});
        e->SetRotationLocal(Quaternion::FromAxisAngle(Vector3::Right,.044f+2.35f*(lift-.283f)));
        if(auto* struts=body->GetChildByName("actuator")) struts->SetPositionLocal({0,lift-.078f,-1.888f});
    }
    auto gauge=[&](const char* name,float value)
    {
        if(auto* needle=body->GetChildByName(name))
            needle->SetRotationLocal(Quaternion::FromAxisAngle(Vector3::Forward,.69f-4.52f*std::clamp(value,0.f,1.f)));
    };
    gauge("tach needle",sim.get_current_engine_rpm()/std::max(1.f,sim.get_redline_rpm()*1.16f));
    gauge("speed needle",speed/280.f);
    if(auto* e=body->GetChildByName("handwheel"))
        e->SetRotationLocal(Quaternion::FromAxisAngle(Vector3::Right,.29f)*
            Quaternion::FromAxisAngle(Vector3::Forward,-sim.get_steering()*4.2f));
    if(auto* anchor=World::GetEntityById(770121))
        if(auto* land=anchor->GetChildByName("Ridgeline"))
        {
            if(!kestrel::session.open){
                const float seconds=g.tick*.005f;
                if(track==4)
                    for(const char* part:{"wheel spokes","wheel paint","wheel rim","wheel cabins","wheel windows"})
                        if(auto* hub=land->GetChildByName(part))
                            hub->SetRotationLocal(Quaternion::FromAxisAngle(Vector3::Forward,seconds*.028f));
                for(const char* part:{"race flags","flag trim"})
                    if(auto* flag=land->GetChildByName(part))flag->SetPositionLocal({.07f*std::sin(seconds*2.1f),.012f*std::cos(seconds*3.7f),0});
            }
            emission(land,"LEDs",1.48f-1.406f*night);
            emission(land,"green LED",1.4f-1.32f*night);
            emission(land,"red LED",1.6f-1.48f*night);
            for(int i=0;i<4;i++)
                if(auto* rotor=land->GetChildByName("rotor"+std::to_string(i)))
                    rotor->SetRotationLocal(Quaternion::FromAxisAngle(Vector3::Forward,g.tick*.005f*(.82f+.068f*i)+1.3f*i));
        }
}
