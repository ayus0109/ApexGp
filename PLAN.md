# APEX GP upgrade

Audit found a fixed circuit in circuit.js, separate speed control for the ten-car field in race.js, shared tyre materials and an expensive supersampled HDR pass in optics.js. Preserve the single-file build and the original art.

1. A — Add setup.js, tyres.js and power.js. Integrate four contact patches, gearbox, energy and wing controls in dynamics.js, race.js, main.js, aero.js, car.js, cockpit.js and view.js. Measure acceleration and stops with tests/physics.test.js.
2. B — Share physics with 20 drivers through ai.js, pits.js, rules.js and race.js. Check incidents, stops and classification in tests/rules.test.js.
3. C — Move layouts into circuits/index.js. Adapt circuit.js, track.js, line.js, water.js, sunset.js and main.js for track changes. Check every circuit using tests/calendar.test.js.
4. D — Add career.js, storage.js and sessions.js. Integrate progression, sessions, replay and rewind in main.js and race.js. Verify with tests/sessions.test.js.
5. E — Revise view.js, optics.js, effects.js, car.js, mirrors.js, cockpit.js, index.html, style.css and main.js for cameras, graphics scaling, controls and timing. Measure frame intervals in tests/benchmark.py.
6. F — Add powertrain, radio and proximity audio in audio.js. Run npm test and npm run build after each phase, then exercise the offline file with tests/browser.py, tests/gamepad.py and tests/graphics.py.
