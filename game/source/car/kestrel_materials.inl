// Native KSM materials have ExcludeFromTerrainBlend, so their unused coating
// scale can carry the local material ID without changing Spartan's GPU ABI.
// Positive scales remain exclusively Spartan coating parameters. Keep the ID
// ranges paired with data/shaders/kestrel_environment.hlsl.
static int water_detail=1, terrain_detail=1;
static bool mapping_enabled=true;
struct EnvironmentBinding
{
    std::weak_ptr<Material> material;
    int base;
    void update(Material& mat) const
    {
        const int detail=base>=16?water_detail:(mapping_enabled?terrain_detail+1:0);
        mat.SetPropertyRuntime(MaterialProperty::TerrainCoatingScale,-float(base+detail));
    }
};
static std::vector<EnvironmentBinding> environment_materials;
static void set_environment_detail(int water,int terrain,bool mapping=true)
{
    if(water==water_detail && terrain==terrain_detail && mapping==mapping_enabled)return;
    water_detail=std::clamp(water,0,2);
    terrain_detail=std::clamp(terrain,0,2);
    mapping_enabled=mapping;
    std::erase_if(environment_materials,[](const EnvironmentBinding& binding){
        if(auto m=binding.material.lock()){binding.update(*m);return false;}
        return true;
    });
}

// The GPU mip builder averages RGBA8 in linear space. Pack XY slopes, surface
// roughness and cavity in one shared texture. Reconstruct Z after filtering in
// the shader. All coverage values exceed the cutout threshold. No per-group
// mask pack, BC encoder invocation or synchronous GPU readback is needed.
struct SurfaceGrain
{
    enum class Profile { Generic, Rock, Bark, Concrete, Enamel, Scrub, Shale, Timber, Limewash, Water, Count };
    Profile profile=Profile::Generic;
    std::shared_ptr<RHI_Texture> normals;
    void apply(const std::shared_ptr<Material>& mat, float strength, float tile, bool world_space)
    {
        if(!normals)
        {
            build();
            // Prepare raw RGBA before binding. Spartan would otherwise flag
            // normal textures for BC5 and discard roughness and occlusion.
            normals->PrepareForGpu(false);
            if(normals->GetMipCount()!=9 || normals->IsCompressedFormat())
                SP_LOG_WARNING("Kestrel detail profile %u expected an RGBA8 chain with nine mips",unsigned(profile));
        }
        mat->SetTexture(MaterialTextureType::Normal,normals.get(),0,false);
        mat->SetPropertyRuntime(MaterialProperty::Normal,strength);
        mat->SetPropertyRuntime(MaterialProperty::TextureTilingX,tile);
        mat->SetPropertyRuntime(MaterialProperty::TextureTilingY,tile);
        mat->SetPropertyRuntime(MaterialProperty::WorldSpaceUv,world_space?1.f:0.f);
        if(world_space || profile==Profile::Water)
        {
            const int track=kestrel::session.track;
            const int water_kind=track==7?1:track==2?2:track==5?3:0;
            EnvironmentBinding binding{mat,profile==Profile::Water?16+4*water_kind:8};
            binding.update(*mat);
            environment_materials.push_back(binding);
        }
        else
        {
            // Body paint and tyres use the same format and their original
            // mesh UVs. The environment switch never affects these surfaces.
            mat->SetPropertyRuntime(MaterialProperty::TerrainCoatingScale,-12.f);
        }
        mat->PrepareForGpu();
    }
    void build()
    {
        constexpr int size=256;
        const std::string label="Kestrel surface "+std::to_string(unsigned(profile));
        normals=std::make_shared<RHI_Texture>(RHI_Texture_Type::Type2D,size,size,1,1,
            RHI_Format::R8G8B8A8_Unorm,RHI_Texture_Srv,label.c_str());
        normals->SetPersistent(false);
        normals->AllocateMip();
        auto& n=normals->GetMip(0,0)->bytes;
        std::vector<float> height(size*size,0.f);
        auto index=[](int x,int y) { return (x&255) + ((y&255)<<8); };
        auto noise=[](int x,int y,int period)
        {
            uint32_t a=uint32_t(x&(period-1))*0x9e3779b1u + uint32_t(y&(period-1))*0x85ebca77u + 517u;
            a^=a>>16; a*=0x7feb352du; a^=a>>15;
            return (a&65535u)/65535.f;
        };
        for (int y=0;y<size;++y)
        for (int x=0;x<size;++x)
        {
            float h=0.f;
            for (int f=4;f<=size && profile!=Profile::Water;f*=2)
            {
                const float u=float(x*f)/size, v=float(y*f)/size;
                const int i=int(u), j=int(v);
                const float s=car::ground::ramp(u-i,0,1), t=car::ground::ramp(v-j,0,1);
                const float row0=std::lerp(noise(i,j,f),noise(i+1,j,f),s);
                const float row1=std::lerp(noise(i,j+1,f),noise(i+1,j+1,f),s);
                h+=std::lerp(row0,row1,t);
            }
            // Periodic ridges, grain, pitting and orange peel. Integer
            // frequencies make both the height and slope tile cleanly.
            float base = h / 7.f;
            const float u = 6.2831853f * x / size;
            const float v = 6.2831853f * y / size;
            switch (profile)
            {
                case Profile::Rock:
                {
                    const float bed = .5f + .5f * std::sin(7.f*v + std::sin(2.f*u) + 4.f*base);
                    base = .8f*base + .17f*bed - .18f*std::max(0.f, 1.f-16.f*bed);
                    break;
                }
                case Profile::Bark:
                {
                    const float furrow = .5f + .5f * std::sin(14.f*u + 1.4f*std::sin(v + std::sin(3.f*u)) + 2.f*base);
                    base = .6f*base + .38f*std::sqrt(furrow);
                    break;
                }
                case Profile::Concrete:
                {
                    const float pore = noise(x/2, y/2, 128);
                    base = .21f + .6f*base - std::max(0.f, (.054f-pore)*3.2f);
                    break;
                }
                case Profile::Enamel:
                    base = .32f + .24f*base + .06f*noise(x,y,256) + .075f*noise(x/16,y,256);
                    break;
                case Profile::Scrub:
                    base=.26f+.47f*base+.11f*noise(x/8,y/8,32);
                    break;
                case Profile::Shale:
                {
                    const float seam=.5f+.5f*std::sin(22.f*v+2.f*u+std::sin(3.f*u)+base*3.f);
                    base=.61f*base+.21f*seam+.08f*noise(x/16,y/4,64);
                    break;
                }
                case Profile::Timber:
                    base=.22f+.44f*base+.093f*std::sin(32.f*v+2.3f*std::sin(2.f*u)+5.f*base);
                    break;
                case Profile::Limewash:
                    base=.28f+.42f*base+.036f*std::sin(4.f*u+4.f*base)-.04f*noise(x,y,256);
                    break;
                case Profile::Water:
                    // Integer-frequency directional waves form a seamless
                    // tile. No high frequency white noise in the slopes.
                    base=.50f+.125f*std::sin(3.f*u+5.f*v+.9f*std::sin(2.f*u-v))
                        +.078f*std::sin(4.f*u-8.f*v+1.2f*std::sin(u+v))
                        +.052f*std::sin(7.f*u+13.f*v+1.5f*std::sin(v-3.f*u))
                        +.026f*std::sin(9.f*u-23.f*v+1.4f*std::sin(2.f*u));
                    break;
                default: break;
            }
            height[index(x,y)] = base;
        }
        auto byte=[](float x){ return std::byte(static_cast<unsigned char>(255.f*std::clamp(x,0.f,1.f)+.5f)); };
        for (int y=0;y<size;++y)
        for (int x=0;x<size;++x)
        {
            const int k=index(x,y), o=k*4;
            const float dx=height[index(x+1,y)]-height[index(x-1,y)];
            const float dy=height[index(x,y+1)]-height[index(x,y-1)];
            const auto slope=Vector3(-3.f*dx,-3.f*dy,1.f).Normalized();
            n[o]=byte(.5f+.5f*slope.x);
            n[o+1]=byte(.5f+.5f*slope.y);
            n[o+2]=byte(1.19f-.62f*height[k]);
            n[o+3]=byte(.68f+.62f*height[k]);
        }
    }
};

// At most ten small mip chains (~3.4 MiB). Reuse across course changes,
// then drop GPU owners before D3D12 shuts down.
static SurfaceGrain& surface_grain(SurfaceGrain::Profile profile)
{
    static std::array<SurfaceGrain,static_cast<size_t>(SurfaceGrain::Profile::Count)> cache;
    [[maybe_unused]] static const auto cleanup=SP_SUBSCRIBE_TO_EVENT(EventType::RendererOnShutdown,
        [](sp_variant){for(auto& grain:cache)grain.normals.reset();});
    auto& result=cache[static_cast<size_t>(profile)];
    result.profile=profile;
    return result;
}

struct SurfaceRule
{
    std::string_view tag;
    SurfaceGrain::Profile profile;
    float strength,tile;
};

static void apply_environment_surface(const std::shared_ptr<Material>& mat,std::string_view name,std::string_view venue)
{
    using P=SurfaceGrain::Profile;
    // The two base sheets share a mesh tag. Preserve their distinct palettes
    // and give the headland a coarser mineral grain than the organic duff.
    if(name=="floor" && (venue=="cape" || venue=="ember"))
    {
        if(venue=="cape")surface_grain(P::Generic).apply(mat,.27f,.39f,true);
        else surface_grain(P::Scrub).apply(mat,.29f,.55f,true);
        return;
    }
    static constexpr SurfaceRule rules[]={
        {"bank turf",P::Scrub,.23f,.42f},{"drain bed",P::Shale,.29f,.71f},
        {"bank sage",P::Scrub,.29f,.45f},{"bank straw",P::Scrub,.27f,.45f},
        {"moss",P::Scrub,.17f,.39f},{"rough verge",P::Scrub,.28f,.45f},
        {"leaf duff",P::Scrub,.32f,.55f},{"root loam",P::Scrub,.30f,.53f},
        {"oak root",P::Bark,.31f,.81f},{"cut grass",P::Scrub,.20f,.45f},
        {"clay wash",P::Shale,.26f,.53f},{"stone",P::Generic,.21f,.34f},
        {"dry wash",P::Shale,.31f,.51f},{"chalk seam",P::Rock,.36f,.39f},
        {"tide rock",P::Rock,.29f,.41f},{"salt line",P::Concrete,.28f,.76f},
        {"damp base",P::Concrete,.31f,.77f},{"sandstone",P::Rock,.25f,.47f},
        {"ridge maquis",P::Scrub,.24f,.31f},{"bank loam",P::Scrub,.31f,.45f},
        {"pine litter",P::Scrub,.45f,.56f},{"maple litter",P::Scrub,.39f,.58f},
        {"foothill moss",P::Scrub,.23f,.34f},{"sand drift",P::Generic,.36f,.53f},
        {"limestone",P::Rock,.51f,.34f},{"limestone bank",P::Rock,.52f,.34f},
        {"basalt",P::Rock,.56f,.31f},{"ridge chalk",P::Rock,.48f,.15f},
        // Mesa strata share one rock grain. Keep each layer's own albedo
        // and base roughness from the baked mesh material.
        {"ridge0",P::Rock,.43f,.18f},{"ridge1",P::Rock,.43f,.18f},
        {"ridge2",P::Rock,.43f,.18f},{"ridge3",P::Rock,.43f,.18f},
        {"ridge4",P::Rock,.43f,.18f},
        {"ridge amber",P::Rock,.48f,.15f},{"wet chalk",P::Rock,.31f,.25f},
        {"arch recess",P::Rock,.51f,.34f},{"shingle wet",P::Shale,.45f,.74f},
        {"shingle",P::Shale,.56f,.74f},{"shale",P::Shale,.52f,.45f},
        {"verge gravel",P::Shale,.46f,.66f},{"stone damp",P::Rock,.34f,.42f},
        {"quay stone",P::Rock,.48f,.55f},{"stone lintel",P::Concrete,.39f,.87f},
        {"plinth",P::Concrete,.39f,.87f},{"shoulder",P::Concrete,.39f,.87f},
        {"kerb",P::Concrete,.39f,.87f},{"mortar",P::Concrete,.36f,.91f},
        {"brick",P::Concrete,.32f,.37f},{"brick shade",P::Concrete,.35f,.37f},
        {"brick sun",P::Concrete,.32f,.37f},{"limewash",P::Limewash,.32f,.89f},
        {"cedar",P::Timber,.38f,.72f},{"rail timber",P::Timber,.39f,.72f},
        {"pile tide",P::Timber,.36f,.84f},{"vermilion",P::Enamel,.21f,1.42f},
        {"trestle patina",P::Enamel,.37f,.98f},{"seam roof",P::Enamel,.21f,1.25f},
        {"zinc",P::Enamel,.19f,1.51f},{"blue steel",P::Enamel,.19f,1.51f},
        {"graphite",P::Enamel,.19f,1.51f},{"dock patina",P::Enamel,.34f,1.1f},
        {"rust",P::Enamel,.49f,1.15f},{"rust runoff",P::Enamel,.42f,1.15f},
        {"oxide",P::Enamel,.48f,1.23f},{"ice",P::Generic,.18f,1.38f}
    };
    for(const auto& rule:rules)
        if(rule.tag==name)
        {
            surface_grain(rule.profile).apply(mat,rule.strength,rule.tile,true);
            return;
        }
    // Known generated LOD suffixes. Unlisted trim, glass, signs and colour
    // swatches retain their authored PBR values with no invented rock grain.
    if(name=="bark" || name.starts_with("bark "))surface_grain(P::Bark).apply(mat,.51f,.72f,true);
    else if(name=="foothill" || name.starts_with("foothill "))surface_grain(P::Scrub).apply(mat,.33f,.39f,true);
}
