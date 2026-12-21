# APEX GP verification

The production entry point is dist/index.html. The browser scripts use a fresh Chrome profile and load that file from disk. Run them sequentially so competing browser processes do not distort graphics timings.

## Vehicle checks

Run `node tools/metrics.js 1 2 3 4 5` from the project root. The flat acceleration test uses the player's car with automatic gears, full throttle and overtake deployment. In the dry, the medium tyre run reached 100 km/h in 2.26 s and 300 km/h in 7.98 s. In the rain the full wet run reached those speeds in 3.88 s and 13.77 s.

The solo driver uses a common conservative braking target for the dry compounds and a second, lower one for the rain tyres. These figures describe the deterministic test driver on Alpenring. They are game measurements and do not establish real car performance.

| Tyres | Conditions | First lap from grid | Second lap | Third lap |
| --- | --- | ---: | ---: | ---: |
| Soft | Clear | 82.99 s | 79.52 s | 80.12 s |
| Medium | Clear | 83.44 s | 79.80 s | 80.32 s |
| Hard | Clear | 83.81 s | 80.02 s | 80.44 s |
| Intermediate | Rain | 105.33 s | 101.11 s | 102.15 s |
| Wet | Rain | 107.38 s | 102.62 s | 103.34 s |

All five three-lap runs stayed inside the test's 7.5 m lateral threshold.

## Reproducing render measurements

Run `python tests/benchmark.py` and then `python tests/benchmark.py 2` with Chrome installed. Each uses a 1280 × 720 window, the onboard camera and the Ultra preset, with 20 cars. The test holds the accelerator and samples browser animation frames for eight seconds after the HUD exceeds 45 km/h. It reports average frame rate, median interval, the 95th percentile interval, final internal render dimensions and the WebGL error code. It also fails on external HTTP requests.

A 60 Hz display has a 16.67 ms frame budget. A median close to that budget can still hide slower frames. Hardware, power mode, browser scheduling, thermal limits, weather and pack position affect the results.

## Results on this computer

The final single-file build passed 33 Node tests. Chrome reported Intel UHD Graphics through ANGLE Direct3D 11. Each benchmark ended at 870 × 489 internal pixels in a 1280 × 720 window, with no WebGL error or external HTTP request. Ultra did not sustain 60 fps on this GPU.

| Ultra, 20 cars, onboard | Mean FPS | Median | 95th percentile |
| --- | ---: | ---: | ---: |
| Clear before rendering optimizations, 1600 × 900 internal | 19.0 | 50.0 ms | 83.5 ms |
| Clear after optimization | 53.6 | 16.7 ms | 33.4 ms |
| Night rain after optimization | 56.4 | 16.7 ms | 33.1 ms |

These are short headless browser measurements. They include the change to dynamic resolution. The results are not a fixed-resolution speed comparison or a guarantee of sustained performance.
