# Lastlight

An original single-player zombie colony survival RTS. Defend an isolated radio post, grow a town, and survive a siege on all four fronts. The simulation runs at 20 Hz in Blood compiled to standalone WebAssembly. The included WASM has no host imports.

**[Play Lastlight in your browser](https://lastlight.scott-7e7.workers.dev/)** or **[download Lastlight.html](https://github.com/sscowden/zombiez/raw/refs/heads/main/Lastlight.html)** and open it locally. The 34.6 MB standalone file includes the simulation, models, illustrations, sound, fonts and scenarios. It works offline.

With WebGL 2, you can orbit a colony of weathered 3D buildings, moving defenses and armored cars. The people, infected and trees keep their original illustrated look. Hold **Alt** and drag to turn or tilt the view. Try **F4** for a clear look at the searchlights after dark.

**Jump into a siege** with **O → Last stand**. Press **Space** to let night fall. As the front ranks approach, press **E** and aim ahead of the horde. Keep the clock running to fire. Press **K** to explore all 93 entries in the [field catalog](CATALOG.md).

![Last stand in the hybrid renderer, with searchlights, mortar fire and attackers on four fronts](docs/hybrid/last-stand.webp)

[Opening colony](docs/hybrid/outpost.webp) · [Lookout front](docs/hybrid/tower.webp) · [Rear](docs/hybrid/lookout-rear.webp) · [Night patrol](docs/hybrid/night.webp) · Compare the same map in [3D](docs/hybrid/same-hybrid.webp) and [illustrated mode](docs/hybrid/same-illustrated.webp)

## Illustrated view

[Blackout line on night twelve](docs/eclipse.png) · [The encirclement](docs/surrounded.png) · [Mortar fire and tower lights](docs/mortar.png) · [Frostline at dawn](docs/frostline.png) · [Siege mortar details](docs/catalog.png)

Choose **Esc → Sound & display** and clear **3D buildings and scenery** to use the original fixed camera. If 3D is unavailable, the game uses the illustrations automatically. Both views use the same campaign saves. Touch supports panning, pinch zoom, camera buttons beside the radar and direct orders.

## First watch

You begin paused on **Scout**, the easiest difficulty. Every new colony defaults to Scout, with waves at 60% of Keeper strength. Select the map button beside Start day for a new seed, region, difficulty or objective. Loading a save or replaying a map keeps its difficulty. Patrol is a seven-night introduction with extra ammunition each dawn. Long watch is a ten-night campaign with a final 20,000 attackers on Keeper difficulty. **Eclipse** runs for twelve nights, with a final encirclement of 22,500 on Keeper and 24,000 on Dire. Endless keeps sending waves until the command post falls. Dire raises wave size to 120% of Keeper, up to 24,000 infected.

Open the **[field catalog](CATALOG.md)** with **K** to search buildings, troops, support, research, supplies and infected. Select a building first to view its current level, then compare upgrades. Weapon stats reflect your weather, power and ammunition. Click a locked tool to follow the research path or place the facility it requires.

**Try a [squad order](#command-a-squad) while paused.** Left-drag around the three rangers on the right of the starting colony. Rest the mouse against a screen edge to look beyond the walls. Right-click open ground to send the squad there when you resume. Press **H** for the field manual.

1. Check the red arrow on the radar. Close the gaps with walls and keep a gate for returning troops. Walls, towers and buildings block movement, including diagonal shortcuts. Units reroute around new obstacles or stop if the path closes. Move troops off a construction site before building there. Inspect the watchtower on the threatened side to upgrade it.
2. Build a foundry, quarry and ammo mill. Each cycle lasts five game seconds. The foundry makes steel from stone. An ammo mill uses steel for rounds or grenades. Keep a surplus of workers, food and power. Build turbines before expanding in cold climates.
3. Use the signal lab, foundry and barracks to research in parallel. Each facility can queue three projects. Only the project that starts work spends gold and steel. A project waiting for supplies begins automatically once both resources are available. Cancel a paid project for a full refund. Older saves recover prepaid waiting costs once on import. The exchange trades lots of timber, stone, steel, fuel and ammunition.
4. Select a gun and choose **Nearest**, **Toughest**, **Crowds**, **Runners**, **Awake only** or **Hold fire**. Crowds aims at the densest tile in range. Awake only skips sleepers. Splash damage and noise can still alert them. **U → Set targeting** or **Armory → Manage fixed guns & lights** opens Fire control. Set all existing sites of one type together. **Inspect** reveals individual orders and jumps to any position.
5. Take a scout to gold diamonds for supplies. Scouts double the haul. Use Hold fire to skirt sleeping infected. Noise from industry, clearing and gunfire builds up on the terrain and fades in quiet areas. Red tiles on the noise overlay wake sleepers. A breached residence can turn people into infected inside the perimeter.
6. On even days before the finale, check for a green distress call. Press **F** to locate it. Send a squad and hold for four uninterrupted seconds, then use **Guide home** before dusk. If the escort dies, another unit can recover the pair. Each rescue adds two residents who can work and two gold per cycle. Calling the horde ends the rescue window.
7. Aim artillery ahead of moving groups. All six support orders require live play. Pausing cancels targeting and freezes rounds already in flight. You can still build, plan troop movements and set targeting priorities while paused. The circles show impact order. Counts show the infected currently visible in the combined area, counting overlaps once. A sleeper tally warns when a blast could start a fight. A mortar salvo lands after 1.0, 1.4 and 1.8 game seconds, moving inward toward the command post. Automated siege mortars and rockets lead targets, then hit their predicted landing sites after 0.5 and 0.3 seconds. Advanced strikes require research and stock. The last night comes from all directions.

The resource bar shows **net changes per five seconds** for the current colony. Open **Supplies & power** with **Y** to see what your industry makes and consumes. For example, newly mined stone can become steel in the same cycle and then feed the mills. Firing, orders and trades can change the next balance. The grid forecast compares the current reserve with nightfall and a night without diesel. A warning appears when the grid is at risk.

**Fog of war** is an optional rule in New colony. Observers reveal nearby infected. Explored land and known caches stay charted after they leave. Build and clear within sight, and aim support anywhere charted. A dashed green ring shows sight and gold shows weapon reach. On the radar, select the percentage to recruit a scout and review exploration. Scouts see eleven tiles by day and nine at night. Powered relays and floodlights expand sight.

Blackpine channels movement over a creek crossing. In Frostline the ice is passable, and heating draws power at dusk. In Cinder Basin sunlight and fuel are plentiful, timber is scarce and dust limits gun range. Old Quarter has more than twice as many salvage sites. Inspect the field report under the day clock to see current conditions and priorities.

On **Dire**, expect 24,000 attackers on the last night of Long watch. In scripted runs on seed 42, setting watchtowers and siege mortars to **Crowds** helped Cinder Basin and Old Quarter survive the fourth night. In Frostline, try **Crowds** on watchtowers and **Toughest** on the siege mortars to intercept brutes on the ice. Newly placed guns start on Nearest. Reapplying a group order includes the new sites.

An intact perimeter keeps arriving waves and new sleepers outside. Enclose the expected approach and attackers will find the map edge on the announced side. Infection from a fallen home can still start an outbreak inside.

**Building a wall** works the same in [Hybrid 3D](docs/hybrid/walls.webp) and [Illustrated](docs/hybrid/walls-illustrated.webp). Drag along the grid and turn wherever you want a corner. Walls and gates join across shared edges. Hover over an empty tile to preview a bend or junction before you spend anything. Leave one tile open for a gate so your troops can return. Razor wire forms a separate line, and mines can sit beside either defense. After a breach, the surviving pieces adjust automatically.

Each region has a distinct radio post, shelters and farms. The civilian supply carriers are decorative and clear the streets at night. Each of the eight infantry roles and four infected types has a directional gait. The Staghound has eight driving directions, headlights and a turret flash. Watch for runners in orange, armored brutes and green-backed acid carriers in the advancing crowd.

The seed changes the shape of the forest, ruins, water and rock formations. During daylight, hire up to two work parties to remove trees and rubble. Each party reserves three workers and costs 35 gold. The crews recover timber and stone from a 3×3 patch in eight game seconds. Select a crew under the day clock to recall it and recover the payment.

**Defensive options** include steel gates that let squads through without slowing and Lancer nests that can hit six infected in a line. A lookout sees 16 tiles at level one and adds half a tile to fixed gun range across the colony. Build a motor pool after researching Mobile armor to deploy Staghounds and Bulwarks. The latter are slow armored infantry that absorb bites. A powered motor pool restores 28 HP per level to both roles every production cycle.

## Play a scenario

Press **O** or select **Scenarios** to take over a colony at a particular moment. Start paused, inspect the map and unpause when ready. Each starting position comes from a Keeper campaign using normal construction, recruitment and research costs.

| Scenario | What to try | URL ending |
| --- | --- | --- |
| Last stand | Lead 20,000 attackers into your support strikes on night ten. All 24 projects and all six support orders are available. | `#last-stand` |
| A faint signal | Press F to locate two survivors in Old Quarter and escort them home through the fog. | `#signal` |
| Across the ice | Reinforce the western crossing in Frostline before the sixth night. Remember the heating load. | `#ice` |
| Blackout line | Direct the motor pool garrison and coordinate support as 22,500 infected converge on the twelfth night. | `#eclipse` |
| Dust front | Take command during the eighth siege in Cinder Basin with gun range limited by dust. | `#dust` |

Scenario autosaving is off. **Esc → Back to campaign** restores the colony you left, including unsaved orders, while this tab stays open. To continue a scenario as a regular campaign, save to a manual slot and load it, or export it and import it later. To open a scenario directly, add its URL ending after `Lastlight.html` in your browser.

## Rebuilding after a breach

At dawn, use the **Rebuild** button under the forecast or press **J**. Check each site's cost and location before ordering. Rebuilding a whole wall line takes one click and only succeeds if you can afford and place every section. You can also restore a single structure. The original level costs the normal build price plus each upgrade. The level-one option charges only the base price. Restored guns resume their previous targeting orders.

Plans include permanent buildings and barriers destroyed by infected. Manually salvaged sites, spent mines and used wire leave no plans. Build over any part of an old footprint or choose **Dismiss plan** to remove a marker.

## Command a squad

| 1. Left-drag to select | 2. Shift-drag to add | 3. Right-click to move |
| --- | --- | --- |
| ![A selection box highlights three rangers beside the east gate](docs/hybrid/squad-select.png) | ![A second box overlaps a selected ranger and adds one more](docs/hybrid/squad-add.png) | ![Four routes lead to formation positions by the tower](docs/hybrid/squad-move.png) |
| Check the count and glowing rings before releasing. Press **Esc** to cancel. | The **+1** counts only the new ranger. The three you already selected stay in the group. | The dotted lines show each route. The squad stays selected for your next order. |

**Shift-click** a soldier to add or remove them. Press **Ctrl + 1** to save the squad, then **Alt + 1** to recall it. If your browser uses those shortcuts, click an empty numbered group button to save, click it again to recall or Ctrl-click to replace it. **L** centers the view on the selected troops. Left-click empty ground to deselect everyone without changing their orders.

## Controls

| Control | Action |
| --- | --- |
| Space, 1× / 2× / 3× | Pause, resume or change speed |
| 1–9, click | Choose a tool from the open construction tab and deploy it |
| Shift while placing, drag with a barrier selected | Repeat an order or lay a line of defenses |
| Click a structure | Upgrade, repair, salvage or open the associated panel |
| J, wrench | Repair standing buildings or rebuild lost sites in daylight. Locate jumps to an amber cross. |
| Left-click a soldier | Select that soldier |
| Left-drag a box | Select all troops inside the box |
| Shift-click a soldier | Add or remove that soldier |
| Shift-drag a box | Add troops to the current selection |
| Left-click empty ground | Clear the selection |
| Esc during selection | Cancel the box and keep the previous selection |
| R, all-troops button | Select all troops. Use again to deselect everyone. |
| Right-click the ground | Move the selected troops in formation and keep them selected |
| Shift + A, then click | Advance. Troops switch to fire at will and stop in range until the area is clear. Hold fire switches them back to a quiet move. |
| P, then click the ground | Patrol between current positions and a second point. Stop or issue a move order to end the patrol |
| Role portrait, Shift-click portrait | Select one role within a mixed squad or remove it from the selection. The bar shows combined health. |
| L, click the selection count | Center the view on the selected troops |
| Ctrl + 1–4, Alt + 1–4 | Assign and recall squads |
| F | Locate an active distress signal or escort |
| U | Map fixed gun coverage. Locate jumps to the next gap. Gold means one weapon and teal means overlapping fire. |
| B, N | Clear land or toggle the noise overlay |
| T, I, M | Research, armory and trade |
| Y, click any resource | Inspect net production, storage and the power reserve after dark |
| O | Play a scenario |
| K | Search the catalog or inspect the current selection |
| E, Q, G | Mortar, Firestrike and grenade |
| C, X, V | Scatter, Skyhook and Firebreak |
| Mouse at a screen edge or corner | Pan in that direction, including diagonally |
| Middle mouse drag, WASD | Pan the camera manually |
| Wheel, Home | Zoom or recenter on the command post |
| Alt + drag, camera button beside radar | Turn and tilt the 3D camera |
| [ and ], comma and period | Rotate in steps, lower or raise the camera |
| 0 | Restore the starting angle and zoom around the current location |
| F4 | Hide controls and tactical markings. Use F4, Esc or a tap to return. |
| Click the radar or an alert | Jump to a location |
| H, Esc, F3 | Field manual, cancel or open menu, detailed performance |
| F8 | Open debug mode for wave replay, a manual checkpoint and undo |
| Call horde | Skip the remaining daylight and its potential income |

**Edge scrolling** is on by default, even during tactical pause. Rest the mouse just inside the game window. Move closer to the edge for a faster pan or move inward to stop. At the top, aim above the resources. Scrolling stops over controls, during a drag or when you leave the window. In **Esc → Sound & display → Camera**, change **Edge speed** or turn off **Pan at screen edges with the mouse**. The default 50% matches the speed of a single WASD key at the very edge. These settings stay on this device.

**Touch controls** work without a mouse. Drag the map with one finger to pan and pinch to zoom. Tap a soldier or the all-troops button, then tap the destination to move. With a barrier tool active, drag to build a line. Cancel the tool before panning with one finger.

Sound starts after the first click or keypress. Use the speaker button to mute. OpenAI Sound supplied the outdoor ambience, horde, mortar, warning horn, helicopter, rain, electrical discharge and gun burst recordings. The mix follows the camera. Synthesized transients add detail. Two original instrumental loops from OpenAI Sound crossfade at dusk. A radio operator voices nine short field reports, including the approaching direction, breaches, low ammunition and survivor alerts. Their captions stay on when muted. Open **Esc → Sound & display** to adjust the master, radio, ambience, effects and score independently. Settings stay on this device when you transfer a colony.

The minimap shows live frames per second by default. Turn **Show FPS on the minimap** on or off under **Esc → Sound & display**. **F3** shows the frame rate alongside the renderer, infected count and simulation time per tick.

Automatic graphics mode lowers render resolution on slower devices during large waves. Full detail supersamples the 3D scene on standard-density displays and keeps the high-quality camera path active while moving. Performance uses a smaller battlefield buffer and simpler distant rock formations. All three retain sharp interface text and identical game rules. The reduced-flash setting suppresses lightning, bright impact flashes, and moving weather particles. A lost WebGL context pauses the simulation and exposes the save menu until the driver recovers.

## Retry a wave

Press **F8** or open **Esc → Debug mode** and check **Enable debug mode**. Choose **Replay night** to return to the final tick of daylight with the game paused. Adjust defenses, then resume at 1×. This works even after a defeat and when you used **Call horde**. If you loaded a battle already in progress, you can return to its load point.

- **Set checkpoint here** remembers one position during the current run. **Restore checkpoint** returns there. **Undo last rewind** recovers the position you just left.
- The latest wave stays in memory even if you first enable debug on the results screen. Manual checkpoints and undo stay in this tab for the current run.
- With debug enabled, each campaign dusk also updates **Saved colonies → Last wave** on this device. This slot is separate from Latest dawn and your three manual slots. Scenarios keep their own temporary history and leave the campaign backup alone.

## Move a colony to another computer

Use **Esc → Export save** to download a JSON file. Open the game on the other machine, choose **Esc → Import save**, and select that file. Saves preserve plans for lost structures, squad selection, patrols, advance orders, active escorts, targeting priorities, research queues and projectiles in flight. A fog-enabled game also preserves your charted territory. The local quicksave updates at dawn and when a running game goes into the background. Starting a new colony replaces the quicksave.

Choose **Esc → Saved colonies** to keep three separate manual saves. The **Latest dawn** checkpoint records the start of the newest day after a campaign night. You can reload it from the results screen after a defeat. Each save has a separate Export button. Stored colonies can be local to an origin or file path, and clearing browser data may remove them. If local storage is disabled, export a JSON file before leaving.

## Development

For a source checkout, use Node 22.12+ or 24, `npm ci` and `npm run dev`. The prebuilt module is checked in. The portable HTML has also been tested offline in Chrome, Playwright Firefox and Playwright WebKit on Linux.

Rebuilding the simulation requires [Blood 0.0.26](https://github.com/anomalyco/blood/releases/tag/v0.0.26), Clang and wasm-ld on PATH. Tested with LLVM 21 on Linux. Blood is pre-alpha. Use the pinned compiler for reproducible builds.

| Command | Result |
| --- | --- |
| `npm run wasm` | Compile the Blood simulation into `public/lastlight.wasm` |
| `npm run build` | Build a static site in `dist` for origin-root hosting |
| `npm run portable` | Rebuild the standalone `Lastlight.html` |
| `blood check`, `blood lint`, `blood test` | Run the compiler checks and native test |
| `npm test` | Rebuild and exercise the actual WASM with Node |
| `npm run test:browser` | Generate the offline build and drive Chrome through squad selection, edge scrolling, camera preferences, touch controls, sound, saves, region selection, research, a rescue and a late siege |
| `npm run test:engines` | Run additional offline checks in Playwright Firefox and WebKit using edge scrolling, squad selection, the field catalog, coverage overlay and a mortar order during Last stand |
| `npm run trial` | Play a full scripted campaign via the same paid commands as a player |
| `npm run scenarios` | Capture the five scenario starting positions from scripted campaigns |
| `npm run art` | Encode changed master PNGs as runtime WebP files using FFmpeg with libwebp |
| `npm run models` | Rebuild the models and illustrated wall sheet with Blender, gltfpack and FFmpeg. See the [modeling guide](modeling/README.md). |
| `npm run catalog` | Regenerate the Markdown field catalog from the compiled release and interface records |

For the optional engine checks, install compatible Playwright builds with `npx playwright-core install firefox webkit` and ensure their system libraries are available. For the main browser tests set `CHROME` to override `/usr/bin/google-chrome`. Set `SHOTS` to an existing directory to collect screenshots. Open the game with `?swarm=20000` for an all-sides stress test. Press Space to start. To run a scripted campaign under fog of war use `npm run trial -- '{"fog":true}'`. The overlay reports live simulation population, a smoothed cost per tick and frame rate. Stress mode disables saving.

## Offline desktop build

The optional Electron package uses the same standalone HTML and Blood simulation as the browser. It loads a local origin with its own save slots. Use JSON export and import to move a colony between the two.

From the project root, use Node 24 and run the following commands. The desktop dependencies are isolated from the browser build.

```sh
npm --prefix desktop ci
npm --prefix desktop start
npm --prefix desktop run package
```

The package command targets the host platform and writes an unsigned app under `desktop/dist/`. Both desktop commands copy the current `Lastlight.html`. After editing the game, regenerate the portable file with `npm run portable` first. On Linux x64 with a graphical display, `node tests/desktop.js` checks the packaged app, saving and the Eclipse siege. Pass an executable path to test another host build.

To run the twelve-night scripted campaign from the project root, use `npm run trial -- '{"mode":3}'`.

## Project map

- `sim/` holds the Blood game state, economy, project queues, combat, routing, squad commands and support abilities.
- `src/sim.js` provides the shared typed-array views, seeded terrain and starting placements. Its layout and the Blood Game struct must agree. A command or batch of simulation ticks uses one WASM call.
- `src/hybrid/` loads the [GLB](public/models/valley.glb) with Three.js and Meshoptimizer. The custom WebGL 2 passes draw terrain and instanced models, cache the static scene for panning, and share depth and lighting with the illustrated units. The camera, picking and animated hardware follow the same tile coordinates.
- `src/renderer.js` batches indexed WebGL 2 sprites. The renderer groups four small sprite sheets per texture layer and averages premultiplied edges at a distance. `src/raster.js` is the Canvas 2D fallback. `src/world.js` projects the battlefield. `src/terrain.js`, `src/activity.js`, `src/effects.js` and `src/weather.js` handle scenery, lighting, weather and impacts. Overlapping sprites in dense hordes share screen space, while all infected remain in the simulation.
- `src/main.js` handles the clock and input. `src/hud.js`, `src/panels.js` and `src/radar.js` provide the interface. `src/saves.js` validates and migrates save files. `src/archive.js` stores manual saves and the dawn checkpoint in IndexedDB.
- [Research and scope](RESEARCH.md), [RTS control recommendations](RESEARCH.md#rts-controls) and [art prompts](ART.md) document the references and original assets.
