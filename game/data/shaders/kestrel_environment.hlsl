// Kestrel scenery profiles. These meshes explicitly exclude terrain blending
// and use its otherwise idle coating scale as an ID. Values >= 0 still have
// their original Spartan meaning. Mirrors kestrel_materials.inl.
#ifndef KESTREL_ENVIRONMENT
#define KESTREL_ENVIRONMENT

bool kestrel_is_water(float scale)
{
    return scale <= -16.0f && scale >= -30.0f;
}

bool kestrel_is_detail(float scale)
{
    return scale <= -8.0f && scale >= -12.0f;
}

// X is normalised depth. Y is wind exposure baked around rock, piles and
// moorings. Only the normals move. Bed tint and the contact band stay put.
void kestrel_water_bed(uint kind, float2 shore, float2 pos, float3 base, out float3 bed)
{
    float3 shallows = kind == 0u ? float3(0.119f,0.349f,0.321f) :
                      kind == 1u ? float3(0.070f,0.388f,0.358f) :
                      kind == 2u ? float3(0.052f,0.139f,0.143f) :
                                   float3(0.038f,0.148f,0.189f);
    float deep = smoothstep(kind == 0u ? 0.13f : 0.03f, 0.97f, shore.x);
    float contact = lerp(0.56f, 1.0f, smoothstep(0.0f, 0.11f, shore.x));
    float mottling = sin(dot(pos,float2(0.117f,0.041f))) + 0.65f*cos(dot(pos,float2(0.09f,-0.037f)));
    bed = lerp(shallows, base * float3(0.66f,0.66f,0.82f), deep);
    bed *= contact * (1.0f + 0.095f*mottling);
    if (kind == 0u)
    {
        // Fixed lakebed, independent of the animated wave coordinates.
        float2 q = pos * float2(0.61f,0.85f) + 0.24f * sin(pos.yx * 1.73f);
        float2 pebble = frac(q) - 0.5f;
        float patches = 1.0f - smoothstep(0.047f,0.192f,dot(pebble,pebble));
        bed *= 1.0f - 0.24f * patches * (1.0f-deep) * saturate(0.6f+mottling);
    }
    if (kind == 3u)
        bed *= lerp(0.43f,1.0f,smoothstep(0.01f,0.77f,shore.y));
    if (kind == 1u)
    {
        // Broken fringe just above submerged rocks. The foam fades to the
        // original edge colour between outcrops, with no moving geometry.
        float edge = 1.0f - smoothstep(0.018f,0.115f + 0.034f*mottling,shore.x);
        float foam = edge * (1.0f-shore.y) * smoothstep(-1.1f,0.82f,mottling);
        bed = lerp(bed,float3(0.48f,0.67f,0.63f),0.63f*foam);
    }
}

// Modulate existing filtered maps; no additional texture reads or ray budget.
float2 kestrel_water_slope(uint kind, float2 pos, float2 shore, float2 ripple, float seconds,
                           float pixel_m)
{
    float wind = shore.y * lerp(0.43f,1.0f,smoothstep(0.0f,0.30f,shore.x));
    [branch]
    if (kind == 0u) // Alpine Ring, wide moving patches of calmer water
    {
        float gust = sin(dot(pos,float2(0.103f,0.061f))-0.25f*seconds)
                   + cos(dot(pos,float2(0.047f,-0.185f))-0.19f*seconds);
        return ripple * (0.019f + wind*(0.092f + 0.034f*gust));
    }
    if (kind == 1u) // Cape Sol, longer directional swell
    {
        float crest = sin(dot(pos,float2(0.391f,0.177f))-1.91f*seconds)
                    + 0.35f*sin(dot(pos,float2(0.561f,0.543f))-2.54f*seconds);
        return ripple * (0.075f+0.205f*wind) + wind*float2(0.032f,0.017f)*crest;
    }
    if (kind == 2u) // Port Azure, sheltered quay, rain independent of wind
    {
        return ripple * (0.012f + 0.099f*wind);
    }
    // Marina Lights, short cross-chop around moorings interrupts light streaks.
    float chop = sin(dot(pos,float2(2.95f,-1.41f))+seconds*2.7f);
    return ripple * (0.149f+0.058f*wind) +
        float2(-0.023f,0.011f)*chop*(1.0f-wind)*(1.0f-smoothstep(0.15f,0.61f,pixel_m));
}

// Vary drainage over metres, retaining the surface grain as it resolves.
// This adjusts the BRDF only; it never feeds the driving wetness model.
float kestrel_road_retention(float2 pos, float grain, float footprint)
{
    float basin = sin(dot(pos,float2(0.93f,-0.51f))) + 0.72f*sin(dot(pos,float2(0.43f,1.73f)));
    float aggregate = (0.5f - grain)*(1.0f-smoothstep(0.005f,0.045f,footprint));
    return saturate(0.57f + (0.265f*basin + 0.46f*aggregate)*(1.0f-smoothstep(0.27f,1.2f,footprint)));
}

#endif
