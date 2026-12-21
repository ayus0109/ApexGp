# APEX GP

Double-click [dist/index.html](dist/index.html) in Chrome or Edge with WebGL 2 and hardware acceleration enabled. The file contains all game code, art and fonts. The root index.html is the development entry point.

## First race

Open Race setup, select a circuit and choose 1, 3 or 5 laps. Open Car setup & assists for tuning, AI strength, lighting, tyres and qualifying. With automatic transmission, hold W through the countdown. With manual gears, select first with E. Releasing the brake with throttle held after the first red light and before lights out incurs a jump-start penalty.

The Quick race button above the title opens the game mode menu.

| Mode | How it works |
| --- | --- |
| Quick race | Start eighth or use a one-lap qualifying heat. |
| Grand Prix weekend | Practice and three one-lap qualifying heats precede the race. The field drops to 15 then 10 drivers. If you are eliminated, continue to the race. Setup is fixed between sessions. |
| Time trial | Solo running until you exit through the pause menu. A clean lap saves a local ghost per circuit and starting weather. Match the ghost and try to turn the delta negative. |
| Team career | Name the team and choose its paint in Team HQ. Sign a teammate, run the calendar and develop five areas of the car and pit crew. Top-ten finishes earn a sponsor bonus. Open the standings in Team HQ. |

Career, setup, lap records and ghosts use browser storage. Use the same browser and file location to return to your saves. Private browsing and storage restrictions can prevent persistence. Closing the game mid-event ends the current session.

## Driving

| Action | Keyboard |
| --- | --- |
| Accelerate / brake | W / S or up / down |
| Steer | A / D or left / right |
| Shift down / up | Q / E in manual mode |
| Disengage clutch | Hold X |
| ERS boost / cycle mode | Space or left Shift / V |
| Front brake bias | [ and ] |
| In-car display | F or Tab, arrows to select and change, 1–8 to select a row |
| Request a stop / pit speed limiter | I / L |
| Camera / look back | C / hold B |
| Rewind up to 12 seconds | R |
| Mute / pause | M / P or Esc |

When the display is open, arrow keys operate it. WASD still drives. Adjust strategy, tyre choice, wing repairs and energy mode in the display. It shows surface and core temperatures in Celsius. For reverse, stop, shift down to neutral, then down again and accelerate.

Standard gamepads use the left stick, right and left triggers, shoulder buttons for shifts, A for boost, B to look back, Y for camera, X and the directional pad for the display, and Start for pause. Touch controls work best in landscape. Tap the left or right half of a display row to change it.

Steering assist helps you return to the racing line when you release the steering controls. With brake assist enabled it can slow you for a corner as well. Green line segments indicate acceleration, yellow means lift and red means brake. In changing weather, check the display for temperature and wear before deciding when to switch compounds.

Request a stop before the last 200 metres of the lap. With pit assist disabled move right at entry, slow to 80 km/h and use the limiter. Pit service changes tyres and can repair the front wing. The yellow map line marks pit lane. The teal segments mark DRS zones. In a dry race, cross a detection point within one second of the car ahead after lap one. The wing opens automatically under throttle in the activation zone. Braking closes it.

The timing tower shows signed gaps in seconds, penalties, compound codes and pit status. Purple marks the quickest sector. A personal gain is green and a slower sector is amber. The first lap includes the launch. Three separate track-limit infringements incur a five-second penalty. Race control can impose a local yellow, a virtual safety car speed target or a safety car period. Finish times in the results include time penalties. Select TV replay after a race and use Esc to exit.

## Graphics and simulation

Ultra targets 60 fps using a variable internal resolution. The game keeps the HUD at display resolution. Actual frame rate depends on the GPU, browser, weather and traffic. This setting replaces the earlier supersampling and 4x multisampling with a shader-based edge filter. Adaptive has a lower minimum resolution. Performance reduces detail and skips screen-space ambient occlusion. The two mirrors share a rear camera. Wet reflections use a reduced-resolution projection that follows the local slope and fades at distance.

Physics runs at 120 fixed steps per simulated second. Each car has four contact patches, thermal tyres, load transfer, speed-dependent aero, suspension, brake heat, energy and fuel. Handling and tyre coefficients are tuned for play. Cars use track-relative motion with constrained heading. Pit entry and service are guided. The five circuits use original layouts with shared scenery. Qualifying uses independent flying laps. After you cross the line, the simulation advances the remaining field up to 55 more simulated seconds before sorting corrected times. Remaining unfinished drivers are ranked by distance. Replays interpolate recorded poses. They do not recreate every particle and sound.

See [test results](TESTING.md) for the per-compound lap runs, acceleration checks and Ultra frame times.

## Development

Run `npm ci` and `npm run dev` for local development. Use `npm run build` to rebuild the single offline HTML file and `npm test` for simulation tests. Run `node tools/metrics.js 1 2 3 4 5` for straight-line and solo lap measurements. The acceleration run uses boost.

After building, Python Playwright and Chrome support these checks.

| Command | Coverage |
| --- | --- |
| `python tests/browser.py` | Offline race, pause, restart, mobile menu, accelerated lap, replay and saved record |
| `python tests/graphics.py` | Presets, cameras, clear and wet races |
| `python tests/gamepad.py` | Simulated standard controller |
| `python tests/features.py` | Manual gears, display, time trial, rewind and team save |
| `python tests/benchmark.py` | Eight seconds of Ultra driving at 1280 by 720. Append 2 for night rain. |

The editable steering wheel and gloves are in [models/ApexWheel.blend](models/ApexWheel.blend). To regenerate from source, run `blender --background --factory-startup --python tools/wheel.py` and rebuild. This overwrites both wheel files.

The menu illustration, mountain background, crowd, pit facade and tree textures are AI-generated artwork. Cars, circuits, branding and drivers are fictional. This is an independent offline game. Third-party notices for Three.js and the bundled fonts are embedded in the HTML.