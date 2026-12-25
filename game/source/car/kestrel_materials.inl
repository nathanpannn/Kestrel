// Generate a seamless height field once per mesh and let Spartan pack the
// associated roughness and occlusion channels using its normal material path.
struct SurfaceGrain
{
    enum class Profile { Generic, Rock, Bark, Concrete, Enamel };
    Profile profile = Profile::Generic;
    std::shared_ptr<RHI_Texture> normals, roughness, cavities;
    void apply(Material& mat, float strength, float tile, bool world_space)
    {
        if (!normals) build();
        mat.SetTexture(MaterialTextureType::Normal, normals.get(), 0, false);
        mat.SetTexture(MaterialTextureType::Roughness, roughness.get(), 0, false);
        mat.SetTexture(MaterialTextureType::Occlusion, cavities.get(), 0, false);
        mat.SetProperty(MaterialProperty::Normal, strength);
        mat.SetProperty(MaterialProperty::TextureTilingX, tile);
        mat.SetProperty(MaterialProperty::TextureTilingY, tile);
        mat.SetProperty(MaterialProperty::WorldSpaceUv, world_space ? 1.f : 0.f);
        mat.PrepareForGpu();
    }
    void build()
    {
        constexpr int size = 256;
        auto image = [](const char* name)
        {
            auto result = std::make_shared<RHI_Texture>(RHI_Texture_Type::Type2D, 256, 256, 1, 1,
                RHI_Format::R8G8B8A8_Unorm, RHI_Texture_Srv, name);
            result->SetPersistent(false);
            result->AllocateMip();
            return result;
        };
        normals = image("Kestrel grain normals");
        roughness = image("Kestrel grain roughness");
        cavities = image("Kestrel grain occlusion");
        auto& n = normals->GetMip(0,0)->bytes;
        auto& r = roughness->GetMip(0,0)->bytes;
        auto& ao = cavities->GetMip(0,0)->bytes;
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
            for (int f=4;f<=size;f*=2)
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
            n[o]=byte(.5f+.5f*slope.x); n[o+1]=byte(.5f+.5f*slope.y); n[o+2]=byte(.5f+.5f*slope.z);
            for(int c=0;c<3;++c)
            {
                r[o+c]=byte(1.19f-.62f*height[k]);
                ao[o+c]=byte(.68f+.62f*height[k]);
            }
            n[o+3]=r[o+3]=ao[o+3]=byte(1.f);
        }
    }
};
