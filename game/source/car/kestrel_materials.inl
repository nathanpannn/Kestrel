// Generate a seamless height field once per mesh and let Spartan pack the
// associated roughness and occlusion channels using its normal material path.
struct SurfaceGrain
{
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
            height[index(x,y)] = h/7.f;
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
