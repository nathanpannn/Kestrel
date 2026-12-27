// Shared frame options, upper bits only. Preserve the engine's flags 0..9,
// the constant-buffer ABI, and all history allocations during quality changes.
#ifndef KESTREL_RENDER_OPTIONS
#define KESTREL_RENDER_OPTIONS
namespace kestrel_render
{
    static const unsigned int water_probe      = 1u << 10;
    static const unsigned int validate_history = 1u << 11;
    static const unsigned int rain_field       = 1u << 12;
    static const unsigned int still_crowns     = 1u << 13;
    static const unsigned int history_cut      = 1u << 14;
    static const unsigned int reflection_shift = 16u;
    static const unsigned int shadow_shift     = 24u;
    static const unsigned int owned_bits       = 0xffff7c00u;
}
#endif
