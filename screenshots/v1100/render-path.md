# Kestrel Windows render path

## Colour and presentation

The active scene rectangle varies with the accepted upscaler input. The render base sets the size of the scene allocation. The final output sets the size of the reconstructed image, display effects and UI. At 3840 × 2160 output, all three experimental base and scale combinations request 1920 × 1080 input. Log the accepted rectangle separately because a driver can clamp it.

| Base | Scale | Requested input | Frame colour allocation |
| --- | --- | --- | --- |
| 1920 × 1080 | 100% | 1920 × 1080 | 15.82 MiB |
| 2560 × 1440 | 75% | 1920 × 1080 | 28.13 MiB |
| 3840 × 2160 | 50% | 1920 × 1080 | 63.28 MiB |
| 3840 × 2160 | 100% | 3840 × 2160 | 63.28 MiB |

For the desktop path, follow `game/source/rendering/renderer.cpp`, `passes/post.cpp` and `resources/renderer_resources.cpp` under the same directory. These figures describe texture payloads, calculated from the dimensions and formats. Driver alignment, swap-chain surfaces, upscaler internals, geometry, light buffers and other allocations are additional.

| Stage | Allocation at 3840 × 2160 | Lifetime and consumer |
| --- | --- | --- |
| Scene, transparent geometry and particles | `frame_render`, RGBA16F at the base size | Reused until the base changes. The selected upscaler consumes the active rectangle. |
| Reconstruction | `frame_output`, RGBA16F with 9 levels, 84.37 MiB | Reused until output size changes. Only the lens path requires scene mips for its refraction reads. |
| Post-processing scratch | `frame_output_2`, RGBA16F, 63.28 MiB | Reused across effects. With TAAU, another full-size history swaps with scratch to protect the next temporal sample. |
| Wet lens | `lens_rain_layer`, 1280 × 720 RGBA16F, 7.03 MiB | Created with the output when enabled. Defocus borrows bloom level zero. Composition updates wet pixels of the current scene in place. |
| Auto exposure and bloom | `bloom`, 1280 × 720 RGBA16F with 7 levels, 9.37 MiB | Exposure reads the full scene. Bloom overwrites the borrowed mip, downsamples, reconstructs and composites into scratch. |
| Colour transform | Full output size using both frame buffers | Tone mapping, grading, sharpening and display dithering run ahead of UI. A final copy is required only if effect parity leaves the result in scratch. |
| UI and presentation | Output size, optional quarter-width and quarter-height backdrop | Overlays use the final colour target. The renderer acquires a swap-chain image, blits to the back buffer and submits. A submission timestamp does not establish when a display showed the frame. |

At 4K with lens effects loaded, the previous 1920 × 1080 bloom and lens combination used about 36.91 MiB of texture payload. The smaller combination uses about 16.41 MiB. At 1440p the broad layers remain 1280 × 720. Allocating the lens at startup can add 7.03 MiB to the initial dry 1440p footprint. The 4K comparison switch is `--kestrel-full-lens-buffer`.

## Isolated rendering tests

- `--kestrel-cold-rain` leaves emitter creation and roof queue growth until use. `--kestrel-no-lens`, `--kestrel-no-spray`, `--kestrel-half-rain` and `--kestrel-no-reflections` isolate the corresponding weather layers when the current build supports the diagnostic.
- `--kestrel-rain-field` uses Tier 2 variable-rate shading for rain over distant, depth-continuous backgrounds. Only eligible 2 × 2 footprints share shading. Scene coverage stays full resolution. This path reuses the existing rate image and retains no rain history. Unsupported hardware and conflicts with global VRS fall back to the engine path.
- `--kestrel-spray-budget` uses projected mist area to thin overlapping airborne plumes. The estimate uses emitter size, population, camera distance and field of view. The sheet, splash and grip calculation stay independent.
- `--kestrel-weather-memory` logs DXGI process usage and budget on phase changes, after 180 frames and every 900 frames. Phase 0 means dry, 1 rain, 2 downpour and 3 drying. Compare equivalent points on successive cycles.
- `--kestrel-static-crowns` disables the extra motion on marked cards. Compare the same Ember and Sakura sections with wind enabled. Inspect branches, trunks, depth, velocity, shadow alignment and reset frames.
- `--kestrel-history-guard` enables material, depth, normal and motion consistency tests for NRD and FidelityFX reflection history. The additional reset checks respond to cuts, exposure mode changes or jumps greater than a factor of two in the camera exposure value.
- `--kestrel-marina-probe` tests a local analytic fit to two fixed lamp lobes at Marina. The fit is bounded to the first bay and appears only without traced reflections. This approximates those two lights from their authored positions and colours.
- `r.kestrel_shadow_budget` and `r.kestrel_reflection_budget` take values between 0 and 1. Zero keeps the existing sample budget. Increasing the values lowers distant shadow samples and favours cached lighting for broad, low-contrast daylight reflections. They do not change input size, allocate surfaces or reset history.

Repeat each comparison with the other experimental switches disabled. Inspect moving clips and verify the actual display trace, GPU timing and memory before drawing performance conclusions.
