# Phase 1 verification

The [README](README.md) lists the controls, changes and reproducible checks. The static build is a single 884,286-byte HTML file. The physics module is unchanged from b611bf9.

## Browser coverage

- Headless Chromium ran the built HTML with WebGL via SwiftShader. A ride on Low at 568 × 320 reached Lake Village, Windmill Hill, Pine Woods, Hill Hamlet, Wildflower Meadow, Lake View and Lake Village again. The HUD showed 1.77 km and 6/6 places after 221 seconds of wall time. This run preceded the final rendering, HUD and save fixes. The route was tested locally.
- A separate ride used a saved heading toward the lake and rode off the road, dismounted, rested on shore, remounted and returned to the road. Café checks covered tea, coffee and returning to the bike.
- Phone-sized Chromium checks used 390 × 780 and 844 × 390 layouts, simultaneous touch points and a simulated blur. They covered pausing, resuming, tutorial, four cameras, sound opt-in, photo mode, three quality settings, reload, reset and Bengali conversation choices. Static play made no requests to the chat endpoints.
- The renderer failure check deliberately denied WebGL context creation and checked for a recovery message and uncaught errors. Offline play was checked by loading the bundled HTML with networking disabled and riding via pointer input.
- The optional local language model was outside this release test. Storage depends on browser permissions. Resuming after walking or sitting starts at the parked bicycle.

## Frame intervals while pedalling

Each row uses 24 animation frame intervals after warm-up in Chromium on the cloud CPU renderer. Resolution adjustment was enabled.

| Viewport | Quality | Drawing buffer at end | Median | Mean | 95th percentile |
| --- | --- | --- | --- | --- | --- |
| 1024 × 640 | Medium | 757 × 473 | 167 ms | 166 ms | 200 ms |
| 390 × 780 | Low | 264 × 529 | 50 ms | 56 ms | 67 ms |

Medium was visibly slow on this renderer. Low is the first setting to try on slower devices. Hardware GPU and physical phone performance remain unmeasured. These short runs use different viewport sizes and cannot isolate the cost of quality settings.
