# APEX GP

[**Play in your browser**](https://apex-gp-iota.vercel.app/) · [Offline build](dist/index.html) · [Driving guide](docs/driving.md) · [Developer guide](CONTRIBUTING.md)

[![Test and build](https://github.com/ayus0109/ApexGp/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/ayus0109/ApexGp/actions/workflows/ci.yml)

Race 19 AI drivers across five original circuits, chase your fastest lap against a ghost, or run a team through a season. APEX GP is a single-player open-wheel racing game built with Three.js. It runs in the browser and also ships as a single offline file.

[![A race in APEX GP](docs/gameplay.jpg)](https://apex-gp-iota.vercel.app/)

## First race

1. Open **Race setup** and choose a circuit, weather and race length. Try **Racing line → Corners** to learn where to brake.
2. Select **Apply setup** and **Start race**. With automatic gears, hold **W** through the countdown.
3. Steer with **A** and **D** and brake with **S**. Press **C** to cycle through six cameras or **R** to rewind up to 12 seconds.

The game also supports standard controllers and touch input. See the [driving guide](docs/driving.md) for the full controls, pit stops and race strategy.

## Choose a session

Select **Quick race** above the event title to switch modes.

| Mode | What to expect |
| --- | --- |
| Quick race | Start eighth or qualify in a single flying lap. Race for 1, 3 or 5 laps. |
| Grand Prix weekend | Practice, three knockout qualifying rounds and a race. The qualifying field narrows from 20 drivers to 15, then 10. |
| Time trial | Run solo against your best clean lap for the circuit and starting weather. |
| Team career | Choose a livery colour, sign a teammate and spend race earnings on the car and pit crew. |

## Playing offline

Download [dist/index.html](dist/index.html) with GitHub’s **Download raw file** button. Open the saved file in Chrome or Edge with hardware acceleration and WebGL 2 enabled. All assets, fonts and code are embedded.

Your browser stores career progress, setup, lap records and ghosts locally. The hosted game and the downloaded copy have separate saves. Use the same browser profile and file location to keep playing. Closing the tab ends an active session.

## How it works

The simulation runs at 120 steps per second. Each car models four tyre contact patches, surface and core temperatures, brake heat, load transfer, aerodynamics, fuel use and energy recovery. The game uses track-relative motion and guided pit service. The handling is tuned for play.

**Adaptive** adjusts the scene resolution while keeping the HUD sharp. **Ultra** targets 60 fps with more detail. **Performance** reduces detail and disables screen-space ambient occlusion. Frame rates depend on hardware, weather and traffic. See [benchmarks and test methods](TESTING.md).

## Run from source

Use Node.js 24 and npm.

```sh
git clone https://github.com/ayus0109/ApexGp.git
cd ApexGp
npm ci
npm run dev
```

Open the URL printed by Vite. Run `npm test` for simulation tests and `npm run build` to regenerate the offline file. The [developer guide](CONTRIBUTING.md) covers the source layout, Blender models and browser checks.

## Credits

The cars, drivers, teams and circuits are fictional. The menu illustration, mountain background, crowd, pit façade and tree textures use AI-generated artwork. The offline build embeds the notices for Three.js and the bundled fonts.
