# Lastlight

A single-player zombie colony survival RTS for a modern WebGL 2 browser. The simulation is written in Blood and compiled to standalone WebAssembly. The included WASM has no host imports.

## Play

Open **Lastlight.html** in Chrome or another modern WebGL 2 browser. The single-file build includes the art, audio, fonts, JavaScript and WASM. It works offline. From a source checkout, run `npm ci` and `npm run dev` to serve the game with the prebuilt module. Use Node 22.12+ or 24.

Protect the radio bunker for seven nights. Start paused, cover the eastern approach with a tower and close the breaks in the perimeter. Farms provide food, shelters add workers and gold, and production buildings provide timber and stone. Income arrives every five seconds. Guns wake nearby infected. A destroyed shelter releases more of them inside the perimeter.

| Control | Action |
| --- | --- |
| Space, 1× / 2× / 3× | Pause or resume, change speed |
| 1–7, click | Select and place a structure or ranger |
| Shift, drag with Wall selected | Repeat placement, draw walls |
| Click a building | Upgrade, repair or salvage |
| R, then click or right-click | Rally the ranger squad |
| Q, then click | Instant Firestrike with a 35-second cooldown |
| E, then click | Aim a three-shell mortar salvo with a separate 20-second cooldown |
| Drag, WASD, wheel, Home | Pan, zoom and recenter |
| H, Esc, F3 | Field manual, cancel or open menu, performance |
| Call horde | Skip the remaining daylight and its potential income |

Watchtowers sweep the approaches and point their lights at targets when firing. Aim the mortar a little ahead of an advancing group. The three reticles show where the shells will land after 1.0, 1.4 and 1.8 game seconds. Each impact moves closer to the bunker. You can queue a salvo while paused or save while shells are in flight.

Sound starts after your first click or keypress. The forest ambience, horde and mortar effects were created with OpenAI Sound and mixed with synthesized effects. The horde gets louder as awake infected move closer to the camera. Headphones help you hear which side they are approaching from. Use the speaker button to mute all audio.

The game saves locally at dawn and when the tab becomes hidden. The menu also saves and loads one slot. A browser may isolate saves by file path or site origin. Local storage must be enabled for persistence. A new colony replaces the saved slot.

## Develop

- Install [Blood 0.0.26](https://github.com/anomalyco/blood/releases/tag/v0.0.26), Clang and wasm-ld. Tested with LLVM 21 on Linux. Make the tools available on PATH. The build script also checks the user-local tool directories on this machine.
- `npm run wasm` compiles the Blood simulation into public/lastlight.wasm. Rerun after simulation edits.
- `npm run build` creates a static site in dist. Serve at the origin root with `npm run preview`.
- `npm run portable` creates the self-contained Lastlight.html in the project root.
- `blood check`, `blood lint` and `blood test` validate Blood code. `npm test` compiles and exercises the actual WASM with Node, including three winning matches, a defeat, deterministic replay, construction and infection.
- `npm run test:browser` generates the portable build and drives Chrome using Playwright. Set CHROME to override /usr/bin/google-chrome. Set SHOTS to an existing directory to keep test screenshots.
- Add `?swarm=20000` to the URL for a one-off all-sides stress test. Press Space to start. The overlay reports live simulation population, smoothed millisecond cost per tick and frame rate. The camera culls off-screen units and collapses nearly coincident sprites in dense crowds. Stress mode disables saving.

## Project map

- sim/game.blood contains costs, orders, wave sizes, upgrades and resource accounting. sim/combat.blood handles routing, targeting, unit movement, area damage, infection, victory and defeat.
- src/sim.js owns the typed-array views, map layout and starting placements. Both the JS view layout and Blood Game struct must change together. Blood receives one command or a batch of simulation steps per call.
- src/renderer.js draws the sprite atlases with indexed WebGL 2 sprite batches. src/world.js handles the camera. src/effects.js projects searchlights, tracers and shell trajectories. src/terrain.js prepares the ground layer from the seeded grid.
- src/main.js handles the simulation clock, saves and input. src/hud.js and src/radar.js provide the controls and minimap.
- [Research and scope](RESEARCH.md) and [art prompts](ART.md) record the design sources and the original art workflow.

## Performance notes

At 1440 × 900 a two-second headless Chrome sample using SwiftShader averaged 49 FPS in the opening scene and 44 FPS in the 20,000-infected stress scene. The stress sample includes simulation and rendering. The displayed simulation timer was around 2.4 ms per 50 ms tick. These are short local measurements. Hardware, viewing distance and crowd density will affect performance. Stress mode is a rendering and simulation exercise, not a balanced survival challenge.
