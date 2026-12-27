// Shared conservative rejection before either reflection filter can mix
// surfaces. The previous normal target retains the low material byte. It is
// a mismatch test only, never a sufficient reason to trust old radiance.
bool kestrel_history_accept(float2 uv, float2 previous_uv, float previous_depth, float expected_z)
{
    if ((buffer_frame.options & kestrel_render::history_cut) != 0u ||
        !is_valid_uv(previous_uv) || !all(isfinite(previous_uv)) || previous_depth <= 0.0f)
        return false;
    float old_z = linearize_depth(previous_depth);
    if (!isfinite(expected_z) || !isfinite(old_z) || abs(old_z-expected_z) > max(0.08f,0.015f*expected_z))
        return false;
    uint2 a = tex_normal[gbuffer_texel(uv)];
    uint2 b = tex_normal_previous[gbuffer_texel(screen_uv_to_render_uv(previous_uv))];
    return ((a.x ^ b.x) & 0xff000000u) == 0u &&
        dot(gbuffer_unpack_normal(a),gbuffer_unpack_normal(b)) > 0.91f;
}
