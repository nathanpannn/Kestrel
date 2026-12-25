// Main-thread presentation of the last completed simulation step.
namespace proving_view
{
    using math::Vector3;
    using math::Quaternion;

    static Entity* node(Entity* parent, const char* name, Vector3 pos)
    {
        Entity* e=World::CreateEntity();
        e->SetObjectName(name);
        if (parent) e->SetParent(parent);
        e->SetPositionLocal(pos);
        e->SetTransient(true);
        return e;
    }

    static Entity* part(Entity* parent, const char* name, Vector3 pos, Vector3 size, Color tint,
                        float roughness=.35f, MeshType mesh=MeshType::Cube)
    {
        auto* e=node(parent,name,pos);
        auto mat=std::make_shared<Material>();
        mat->SetObjectName(std::string("kestrel_")+std::to_string(e->GetObjectId()));
        mat->SetPersistent(false);
        mat->SetColor(tint);
        if (std::string_view(name)=="windshield") mat->ApplySurfacePreset(MaterialSurfacePreset::GlassClear,false);
        mat->SetProperty(MaterialProperty::Roughness,roughness);
        if (roughness<.15f) mat->SetProperty(MaterialProperty::EmissiveFromAlbedo,1.4f);
        auto* render=e->AddComponent<Render>();
        render->SetMesh(mesh);
        render->SetMaterial(mat);
        e->SetScaleLocal(size);
        return e;
    }
    #include "kestrel_mesh.inl"
// A studio surround authored in metres. Only attached in the garage, with
// no colliders and no reflected surroundings left in the race.
static void studio()
{
    Entity* anchor=World::GetEntityById(770121);
    if(!anchor)return;
    const auto& ui=kestrel::session;
    auto* room=anchor->GetChildByName("Kestrel studio");
    if(!ui.open){
        if(room)room->SetActive(false);
        return;
    }
    if(!room)
    {
        room=node(anchor,"Kestrel studio",Vector3::Zero);
        for(int i=0;i<kestrel::course_count;i++)
        {
            const std::string file=std::string("resources/kestrel/cards/")+kestrel::courses[i].asset+".jpg";
            kestrel::session.photos[i]=ResourceCache::Load<RHI_Texture>(file,RHI_Texture_Srv);
        }
        const auto slab=[&](const char* name,Vector3 p,Vector3 size,Color color,float rough,float lit=0.f){
            auto* item=part(room,name,p,size,color,rough);
            auto* draw=item->GetComponent<Render>();
            draw->SetFlag(RenderFlags::CastsShadows,std::string_view(name)=="gallery" || std::string_view(name)=="ceiling");
            draw->GetMaterial()->SetProperty(MaterialProperty::EmissiveFromAlbedo,lit);
            return item;
        };
        // Keep high-contrast light from the circuit's grandstand off the hero car.
        slab("ceiling",{0,6.5f,0},{17.6f,.18f,17.6f},{.32f,.34f,.38f,1},.58f,.35f);
        // The road and kerbs sit below this thin satin deck.
        auto* floor=slab("deck",{0,.027f,0},{18,.035f,18},{.084f,.094f,.114f,1},.46f,.018f);
        // The car is stationary on this deck. Bake soft underbody occlusion
        // and tyre contact once so area lights need no local shadow passes.
        constexpr int size=512;
        auto shadow=std::make_shared<RHI_Texture>(RHI_Texture_Type::Type2D,size,size,1,1,
            RHI_Format::R8G8B8A8_Unorm,RHI_Texture_Srv | RHI_Texture_Srgb,"Studio contact");
        shadow->SetPersistent(false);
        shadow->AllocateMip();
        auto& pixels=shadow->GetMip(0,0)->bytes;
        for(int y=0;y<size;y++)for(int x=0;x<size;x++){
            const float u=std::abs((x+.5f)*18.f/size-9.f),v=std::abs((y+.5f)*18.f/size-9.f);
            const float dx=std::max(0.f,u-.53f),dz=std::max(0.f,v-1.58f);
            const float a=u-.78f,b=v-1.32f;
            const float body=std::exp(-2.6f*dx*dx-2.f*dz*dz);
            const float tyre=std::exp(-26.f*a*a-12.f*b*b);
            const float coverage=std::max(.012f,1.f-.93f*body-.57f*tyre);
            const int offset=4*(x+size*y);
            pixels[offset]=pixels[offset+1]=pixels[offset+2]=std::byte(static_cast<unsigned char>(255*std::sqrt(coverage)));
            pixels[offset+3]=std::byte(255);
        }
        auto deck=floor->GetComponent<Render>()->GetMaterial();
        deck->SetTexture(MaterialTextureType::Color,shadow.get(),0,false);
        deck->SetProperty(MaterialProperty::WorldSpaceUv,0.f);
        deck->PrepareForGpu();
        for(int i=0;i<4;++i)
        {
            const auto rot=Quaternion::FromAxisAngle(Vector3::Up,math::pi*.5f*i);
            const auto plate=[&](const char* id,float y,float z,float w,float h,Color c,float intensity){
                auto* wall=slab(id,rot*Vector3(0,y,z),{w,h,.11f},c,.59f,intensity);
                wall->SetRotationLocal(rot);
            };
            plate("gallery",4.3f,8.65f,17.48f,9.2f,{.033f,.044f,.065f,1},.23f);
            plate("kick",.24f,8.56f,17.26f,.38f,{.11f,.132f,.168f,1},.09f);
            plate("reveal",.47f,8.54f,17.14f,.024f,{.79f,.87f,1,1},.52f);
            plate("band",2.74f,8.53f,16.98f,.038f,{.58f,.67f,.8f,1},.36f);
            for(int j=0;j<3;++j){
                auto* fin=slab("studio signature",rot*Vector3(-.61f+.61f*j,1.58f,8.51f),{.35f,1.11f,.078f},
                    j==0?Color(.94f,.145f,.031f,1):Color(.69f,.77f,.85f,1),.33f,.38f);
                fin->SetRotationLocal(rot*Quaternion::FromAxisAngle(Vector3::Forward,-.31f));
            }
        }
        const auto lamp=[&](Vector3 pos,Color color,float intensity,float width){
            auto* entity=node(room,"softbox",pos);
            entity->SetRotationLocal(Quaternion::FromLookRotation((Vector3(0,.75f,0)-pos).Normalized(),Vector3::Up));
            auto* light=entity->AddComponent<Light>();
            light->SetLightType(LightType::Area);
            light->SetFlags(0);light->SetColor(color);
            light->SetAreaWidth(width);light->SetAreaHeight(1.6f);
            light->SetRange(11.f);light->SetIntensity(intensity);
        };
        lamp({3.4f,4.1f,-2.4f},{1,.946f,.87f,1},455000,4.3f);
        lamp({-3.6f,2.65f,1.9f},{.77f,.87f,1,1},212000,3.7f);
        lamp({2.2f,1.9f,3.1f},{.89f,.95f,1,1},122000,2.6f);
        auto* swatch=node(room,"calibration",Vector3::Zero);
        const Color sample[]={{.18f,.18f,.18f,1},{.83f,.83f,.83f,1},{.011f,.011f,.011f,1},
            {.67f,.094f,.022f,1},{.08f,.15f,.19f,.36f},{.078f,.087f,.097f,1}};
        for(int i=0;i<6;++i){
            auto* ball=part(swatch,"reference",{-1.45f+i*.58f,.313f,-2.68f},{.242f,.242f,.242f},sample[i],
                            i==3?.23f:i==4?.15f:.79f,MeshType::Sphere);
            auto* mat=ball->GetComponent<Render>()->GetMaterial();
            if(i==3)mat->ApplyPaintPreset(MaterialPaintPreset::Metallic,sample[i],false);
            if(i==4)mat->ApplySurfacePreset(MaterialSurfacePreset::GlassClear,false);
            if(i==5)mat->SetProperty(MaterialProperty::IsRoadSurface,1.f);
        }
    }
    room->SetActive(true);
    if(auto* swatch=room->GetChildByName("calibration"))swatch->SetActive(ui.calibration);
}

    static Entity* wheel()
    {
        auto* root=node(nullptr,"hub",Vector3::Zero);
        const char* wheels[]={"forged","forged_gt","forged_r","forged_s"};
        const std::string mesh=std::string("resources/kestrel/meshes/")+wheels[kestrel::session.model]+".ksm";
        if(mount(root,mesh.c_str(),true)) return root;
        auto cylinder=[&](const char* name,float r,float w,Color tint)
        {
            auto* e=part(root,name,Vector3::Zero,{r,w,r},tint,.56f,MeshType::Cylinder);
            e->SetRotationLocal(Quaternion::FromAxisAngle(Vector3::Forward,math::pi*.5f));
        };
        cylinder("rubber",.326f,.222f,{.017f,.019f,.023f,1});
        cylinder("alloy",.222f,.231f,{.32f,.35f,.38f,1});
        cylinder("hubcap",.14f,.235f,{.052f,.059f,.062f,1});
        for (int i=0;i<4;++i)
            part(root,"spoke",Vector3::Zero,{.24f,.025f,.422f},{.65f,.68f,.71f,1})
                ->SetRotationLocal(Quaternion::FromAxisAngle(Vector3::Right,i*math::pi*.25f));
        return root;
    }

    static Entity* build(Entity* root, const std::string& file)
    {
        Color paint(.94f,.18f,.025f,1), black(.022f,.029f,.042f,1), glass(.044f,.095f,.14f,1);
        auto* body=node(root,"Kestrel",Vector3::Zero);
        const int index=file.find("meridian.car")!=std::string::npos ? 1 : file.find("vela.car")!=std::string::npos ? 2 : file.find("swift.car")!=std::string::npos ? 3 : 0;
        const std::string mesh=std::string("resources/kestrel/meshes/")+kestrel::models[index].mesh+".ksm";
        if(mount(body,mesh.c_str(),true))
        {
            for(int i=0;i<2;++i)
            {
                const float s=i ? 1.f : -1.f;
                auto* arm=node(body,i?"blade_r":"blade_l",{.332f*s-.154f,.185f,1.249f});
                node(arm,"root",{.013f,.013f,0});
                node(arm,"tip",{.537f,.013f,0});
                part(arm,"blade",{.27f,.013f,0},{.55f,.014f,.013f},black);
                auto* lamp=node(root,i?"headlight_right":"headlight_left",{s*.624f,-.019f,2.21f});
                lamp->SetRotationLocal(Quaternion::FromAxisAngle(Vector3::Right,.063f));
                auto* light=lamp->AddComponent<Light>();
                light->SetLightType(LightType::Spot);
                if(FileSystem::Exists("proving_ground/headlamp.ies")) light->SetIesProfile("proving_ground/headlamp.ies");
                light->SetRange(104);
                light->SetAngle(.41f);
                light->SetIntensity(0.f);
            }
            return body;
        }
        part(body,"tub",{0,-.16f,0},{1.51f,.44f,3.83f},black);
        part(body,"belt",{0,.055f,0},{1.79f,.23f,4.08f},paint);
        part(body,"dashboard",{0,.185f,.713f},{1.52f,.145f,.412f},black,.78f);
        part(body,"instrument_bin",{-.307f,.268f,.532f},{.42f,.078f,.22f},black,.69f);
        part(body,"deck",{0,.223f,-.914f},{1.54f,.15f,.49f},black);
        part(body,"crash_beam",{0,-.179f,1.939f},{1.54f,.103f,.075f},{.27f,.31f,.35f,1});
        for (int i=0;i<8;++i)
            part(body,"cooling_fin",{(i-3.5f)*.115f,-.154f,1.96f},{.024f,.219f,.025f},black);
        part(body,"hood",{0,.167f,1.656f},{1.766f,.078f,.892f},paint);
        part(body,"nose",{0,.034f,2.063f},{1.773f,.153f,.053f},black);
        part(body,"grille",{0,.037f,2.098f},{.45f,.121f,.025f},{.07f,.082f,.11f,1});
        part(body,"bumper_trim",{0,-.225f,-2.181f},{1.64f,.038f,.019f},black);
        part(body,"tail_panel",{0,.027f,-2.057f},{1.756f,.175f,.07f},black);
        for (int i=0;i<6;++i)
            part(body,"vent",{(i-2.5f)*.068f,.023f,-2.1f},{.029f,.078f,.016f},{.22f,.25f,.28f,1});
        part(body,"roof",{0,.62f,-.23f},{1.63f,.09f,1.81f},paint);
        part(body,"rear_glass",{0,.36f,-1.23f},{1.56f,.065f,.72f},glass,.18f)
            ->SetRotationLocal(Quaternion::FromAxisAngle(Vector3::Right,-.79f));
        part(body,"windshield",{0,.37f,.95f},{1.53f,.052f,.79f},{.12f,.21f,.3f,.38f},.16f)
            ->SetRotationLocal(Quaternion::FromAxisAngle(Vector3::Right,.65f));
        for (int i=0;i<2;++i)
        {
            const float s=i ? 1.f : -1.f;
            part(body,"door_glass",{s*.785f,.36f,-.19f},{.03f,.46f,1.79f},glass,.19f);
            part(body,"seat",{s*.338f,.31f,-.273f},{.46f,.455f,.19f},black,.71f);
            part(body,"a_pillar",{s*.774f,.37f,.95f},{.065f,.072f,.794f},paint)
                ->SetRotationLocal(Quaternion::FromAxisAngle(Vector3::Right,.65f));
            auto* arm=node(body,i?"blade_r":"blade_l",{.323f*s-.142f,.188f,1.251f});
            node(arm,"root",{.013f,.013f,0});
            node(arm,"tip",{.536f,.013f,0});
            part(arm,"blade",{.27f,.013f,0},{.55f,.02f,.02f},black);
            part(body,"pillar",{s*.79f,.376f,-.31f},{.042f,.42f,.093f},black);
            part(body,"mirror",{s*.957f,.235f,.57f},{.22f,.115f,.16f},black);
            part(body,"sill",{s*.79f,-.35f,0},{.16f,.09f,1.79f},black);
            part(body,"tail_light",{s*.58f,.035f,-2.108f},{.53f,.085f,.045f},{1,.018f,.006f,1},.1f);
            part(body,"running_light",{s*.58f,.032f,2.11f},{.55f,.075f,.044f},{1,.94f,.76f,1},.1f);
            auto* lamp=node(root,i?"headlight_right":"headlight_left",{s*.61f,.01f,2.22f});
            lamp->SetRotationLocal(Quaternion::FromAxisAngle(Vector3::Right,.064f));
            auto* light=lamp->AddComponent<Light>();
            light->SetLightType(LightType::Spot);
            if (FileSystem::Exists("proving_ground/headlamp.ies")) light->SetIesProfile("proving_ground/headlamp.ies");
            light->SetRange(97);
            light->SetAngle(.37f);
            light->SetIntensity(0.f);
        }
        part(body,"spoiler",{0,.24f,-1.96f},{1.82f,.062f,.24f},black);
        part(body,"rear_valance",{0,-.337f,-2.061f},{1.78f,.112f,.119f},black);
        part(body,"plate",{0,-.123f,-2.198f},{.44f,.12f,.022f},{.98f,.8f,.36f,1});
        for (int f=0;f<4;++f)
        {
            const float sign=f==0 || f==3 ? 1.f : -1.f;
            auto* panel=part(body,("panel"+std::to_string(f)).c_str(),
                f<2 ? Vector3(0,-.16f,sign*2.05f) : Vector3(.84f*sign,-.11f,0),
                f<2 ? Vector3(1.78f,.29f,.25f) : Vector3(.12f,.43f,1.87f),paint);
            panel->AddTag("vehicle_panel");
            auto* d=panel->AddComponent<Destructible>();
            d->SetSupportAnchored(false);
            d->SetMaxDepth(1);
            d->SetSeed(1931+f);
            d->SetChunkCount(14);
            d->SetDebrisLifetime(9);
            d->SetDebrisMass(7);
            d->SetExplosionImpulse(.65f);
        }
        return body;
    }

    static void command(car::Simulation& sim)
    {
        auto& g=sim.proving;
        using C=car::ground::State;
        auto edge=[&](KeyCode key,C::Command c) { if (Input::GetKeyDown(key)) g.commands |= c; };
        if(kestrel::session.track==0)edge(KeyCode::G,C::modes);
        edge(KeyCode::Y,C::cycle); edge(KeyCode::T,C::dark); edge(KeyCode::U,C::climate);
        edge(KeyCode::M,C::manual); edge(KeyCode::I,C::ignition); edge(KeyCode::B,C::abs);
        edge(KeyCode::J,C::tc); edge(KeyCode::K,C::esc); edge(KeyCode::X,C::diff);
        if (Input::GetKeyDown(KeyCode::F5))
        {
            // Keep the full-resolution reference usable on the raster path.
            // Never enable optional RT effects in a safe-mode session.
            auto& cvars = ConsoleRegistry::Get();
            const bool quality = cvars.GetAs<float>("r.resolution_scale") < .99f;
            cvars.SetValueFromString("r.resolution_scale", quality ? "1" : "0.67");
            cvars.SetValueFromString("r.rt_half_res", quality ? "-1" : "1");
            cvars.SetValueFromString("r.ssao_half_res", quality ? "-1" : "1");
            const bool extra_rt=quality&&!Engine::HasArgument("--safe-mode")&&
                cvars.GetAs<float>("r.ray_traced_reflections")>0;
            cvars.SetValueFromString("r.ray_traced_local_shadows", extra_rt ? "1" : "0");
            cvars.SetValueFromString("r.ray_traced_gi", extra_rt ? "1" : "0");
        }
        g.clutch_pedal=Input::GetKey(KeyCode::Shift_Left) ? 1.f : 0.f;
    }

    static void present(Car& car,Entity* body,car::Simulation& sim)
    {
        const auto& g=sim.proving;
        const auto& w=g.weather;
        landscape();
        studio();
        animate(body,sim);
        constexpr float course_times[]={.698f,.646f,.762f,.61f,.723f,.785f,.705f,.629f,.718f};
        static_assert(sizeof(course_times)/sizeof(float)==kestrel::course_count);
        const float daylight=course_times[kestrel::session.track];
        const float solar_time=kestrel::session.open?.605f:daylight+.58f*(w.day-.52f);
        if (auto* sun=World::GetDirectionalLight())
        {
            if (std::abs(World::GetTimeOfDay()-solar_time)>.0002f) sun->SetTimeOfDay(solar_time);
            if (std::abs(sun->GetRain()-w.value.rain)>.001f) sun->SetRain(w.value.rain);
            if (std::abs(sun->GetCloudCoverage()-w.value.cloud)>.002f) sun->SetCloudCoverage(w.value.cloud);
        }
        Weather::RequestShelter();
        Weather::SetWetness(w.soaked,w.pools);
        World::SetWind({w.wind,0,-.21f*w.wind});
        constexpr float depth[]={.64f,.55f,.72f,.62f,.68f,.57f,.59f,.49f,.666f};
        static_assert(sizeof(depth)/sizeof(float)==kestrel::course_count);
        ConsoleRegistry::Get().SetValueFromString("r.atmosphere.mist_density",std::to_string(kestrel::session.open?.05f:depth[kestrel::session.track]+w.value.fog));
        float spray=0.f;
        for (const auto& tire:g.tires)
        {
            const auto& p=tire.patch;
            const float runoff=1.f-.63f*car::ground::profiles[int(p.type)].roughness;
            spray+=.25f*runoff*std::clamp(p.wet+p.depth*180,0.f,1.f);
        }
        Weather::driving_spray=std::clamp(sim.get_speed_kmh()/135.f,0.f,1.f)*spray;
        if (!kestrel::session.open && (w.lamps()||kestrel::session.track==5||kestrel::session.track==2) && car.GetHeadlights()==CarHeadlights::Off) car.SetHeadlights(CarHeadlights::Low);
        for (const char* name : {"headlight_left","headlight_right"})
            if (auto* e=car.GetRootEntity()->GetChildByName(name))
                if (auto* light=e->GetComponent<Light>())
                    light->SetIntensity(kestrel::session.open?0.f:car.GetHeadlights()==CarHeadlights::Off ? 0.f : car.GetHeadlights()==CarHeadlights::Low ? 1800.f : 3800.f);
        for (const char* name : {"blade_l","blade_r"})
            if (auto* blade=body->GetChildByName(name))
                blade->SetRotationLocal(Quaternion::FromAxisAngle(Vector3::Right,.65f-math::pi*.5f)
                    *Quaternion::FromAxisAngle(Vector3::Forward,1.9f*std::sin(math::pi*w.wiper)));
        for (int i=0;i<5;++i)
            if (auto* driver=World::GetEntityById(770110+i))
                if (auto* lamps=driver->GetChildByName("traffic_lamps")) lamps->SetActive(w.lamps());
        for (int f=0;f<4;++f)
        {
            auto* panel=body->GetChildByName("panel"+std::to_string(f));
            auto* fracture=panel ? panel->GetComponent<Destructible>() : nullptr;
            if (fracture && !(g.damage.detached&(1u<<f)) && fracture->IsFractured())
            {
                auto p=panel->GetPositionLocal();
                auto r=panel->GetRotationLocal();
                fracture->Reset();
                panel->SetPositionLocal(p);
                panel->SetRotationLocal(r);
            }
            if (!fracture || !(g.damage.detached&(1u<<f)) || fracture->IsFractured()) continue;
            const Vector3 normal=(panel->GetPosition()-body->GetPosition()).Normalized();
            fracture->Fracture(panel->GetPosition(),-normal*std::min(16.f,g.damage.last.speed),2.4f);
        }
    }
}
