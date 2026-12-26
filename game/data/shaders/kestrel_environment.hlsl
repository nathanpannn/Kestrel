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

// Water is opaque. The authored depth and seabed variation live in mesh UV,
// independent of the world-space ripple coordinates and camera movement.
void kestrel_water_bed(uint kind, float2 shore, float3 base, out float3 bed)
{
    float3 shallows = kind == 0u ? float3(0.093f,0.325f,0.317f) :
                      kind == 1u ? float3(0.070f,0.388f,0.358f) :
                      kind == 2u ? float3(0.052f,0.139f,0.143f) :
                                   float3(0.038f,0.148f,0.189f);
    float deep = smoothstep(0.03f, 0.97f, shore.x);
    float contact = lerp(0.61f, 1.0f, smoothstep(0.00f, 0.11f, shore.x));
    bed = lerp(shallows, base * float3(0.66f,0.66f,0.82f), deep);
    bed *= contact * lerp(0.86f,1.14f,saturate(shore.y));
}

#endif
