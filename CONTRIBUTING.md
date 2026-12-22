# Developing APEX GP

Use Node.js 24 and npm. Run commands from the repository root. Blender and Python are optional unless you want to regenerate assets or run the browser checks.

## Local workflow

```sh
npm ci
npm run dev
```

Open the local URL Vite prints. The root `index.html` loads source modules through Vite. The self-contained game is [dist/index.html](dist/index.html).

| Area | Start here |
| --- | --- |
| Menus, input and game loop | [src/main.js](src/main.js), [src/mfd.js](src/mfd.js), [src/style.css](src/style.css) |
| Car dynamics and configuration | [src/dynamics.js](src/dynamics.js), [src/tyres.js](src/tyres.js), [src/power.js](src/power.js), [src/setup.js](src/setup.js) |
| Race simulation | [src/race.js](src/race.js), [src/ai.js](src/ai.js), [src/pits.js](src/pits.js), [src/rules.js](src/rules.js) |
| Race weekends, ghosts and career | [src/sessions.js](src/sessions.js), [src/career.js](src/career.js), [src/storage.js](src/storage.js) |
| Circuit layouts and sampling | [src/circuits/index.js](src/circuits/index.js), [src/circuit.js](src/circuit.js) |
| Scene, track and cars | [src/view.js](src/view.js), [src/track.js](src/track.js), [src/car.js](src/car.js), [src/cockpit.js](src/cockpit.js) |
| Post-processing and audio | [src/optics.js](src/optics.js), [src/effects.js](src/effects.js), [src/audio.js](src/audio.js) |

## Test and package

```sh
npm test
npm run build
```

The [CI workflow](.github/workflows/ci.yml) runs a clean install, Node tests and a production build, then verifies that the output contains a single nonempty HTML file. Vite embeds the game assets and third-party notices using [vite.config.js](vite.config.js). Keep asset imports local so the downloaded game works without a network connection.

When changing the game, rebuild and include the updated `dist/index.html` in your change. Open it directly in a WebGL 2 browser and try the affected mode. For fixes, describe how to reproduce the bug and add a focused regression test where possible.

## Browser and performance checks

Install Google Chrome and Python 3. In a Python virtual environment, run `python -m pip install playwright`. After building, run the relevant scripts one at a time. They load the production HTML from disk.

| Command | Checks |
| --- | --- |
| `python tests/browser.py` | Offline race, mobile menu, pause, restart, finish, replay and saved record |
| `python tests/features.py` | Time trial, manual shifting, in-car display, rewind, career and circuit changes |
| `python tests/gamepad.py` | Input from a simulated standard controller |
| `python tests/graphics.py` | Graphics presets, cameras and weather |
| `python tests/benchmark.py` | Eight seconds of Ultra rendering in clear weather |
| `python tests/benchmark.py 2` | The same benchmark in night rain |

Use `node tools/metrics.js 1 2 3 4 5` for straight-line acceleration and solo laps on all five compounds. For performance changes, record the GPU, viewport, internal render size, weather and frame times. See [TESTING.md](TESTING.md) for the benchmark method and example results.

## Blender models

| Model | Editable scene | Generator | Runtime mesh |
| --- | --- | --- | --- |
| Wheel and gloves | [ApexWheel.blend](models/ApexWheel.blend) | [wheel.py](tools/wheel.py) | `src/wheel.bin` |
| Exterior aero | [ApexAero.blend](models/ApexAero.blend) | [bodywork.py](tools/bodywork.py) | `src/aero.bin` |
| Full race car | [Racer.blend](models/Racer.blend) | [car.py](tools/car.py) | `src/racer.bin` |
| All circuit surfaces | [Courses.blend](models/Courses.blend) | [courses.py](tools/courses.py) | `src/circuits/venues.bin` |

Keep the generator, editable scene and runtime mesh together. Back up manual edits before regenerating. With Blender and Node.js on your path, run the following from the repository root. The car reuses the aero generator and steering wheel pack. Courses sample the same paths as the simulation.

```sh
blender --background --factory-startup -t 2 --python tools/wheel.py
blender --background --factory-startup -t 2 --python tools/bodywork.py
blender --background --factory-startup -t 2 --python tools/car.py
blender --background --factory-startup -t 2 --python tools/courses.py
npm test
npm run build
```

### Blender Bridge

Use a fresh Bridge command for each scene. Declare outputs named `scene` and `mesh` with the matching filenames above. Pass input data in the command and run the following steps in the same Python namespace.

- **Car** - Run `tools/bodywork.py`, set `steering_data` to the bytes of `src/wheel.bin`, then run `tools/car.py` and call `export_car(bb_output_path("scene"), bb_output_path("mesh"))`.
- **Circuits** - Run `node tools/course-samples.js` locally. Assign its parsed JSON to `courses` before running `tools/courses.py` and calling `export_courses(bb_output_path("scene"), bb_output_path("mesh"))`.

Copy the outputs to the paths in the table. Run the tests and build, then check cockpit and chase views at both steering extremes.
