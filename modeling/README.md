# Modeling Lastlight

The original [lookout illustration](../artwork/ironworks.png) set the target for the miniature buildings. The zinc roof should catch cold light, the lit lantern should stay readable at game distance, and the angled timbers and ladder should show through the gaps when the camera turns.

The game loads a checked-in [model library](../public/models/valley.glb). You only need Blender when changing it.

## Rebuild

Use Blender and FFmpeg with libwebp on the command line. The release was built with Blender 5.3.0 and the gltfpack version pinned in the root package lock. From the repository root run

```sh
npm ci
npm run models
node --test tests/hybrid.test.js tests/walls.test.js tests/art.test.js
npm run portable
```

The script writes the editable scene to `modeling/build/Lastlight.blend` and the uncompressed export to `modeling/build/library.glb`. Commit the browser model library at `public/models/valley.glb` and the two generated wall sheets at `artwork/fortifications.png` and `public/art/fortifications.webp`. Each build starts with a clean Blender scene. All objects share one origin to make parts interchangeable. Use local view in Blender to isolate the selected object.

For quicker modeling iterations set `LL_DRAFT=1` to skip the occlusion bake. Rebuild with that variable unset before staging the GLB.

## Geometry and materials

| File | Contents |
| --- | --- |
| [kit.py](kit.py) | Shapes, local transforms, surface coordinates, occlusion rays and glTF export |
| [details.py](details.py) | Roof sheets, lanterns, weathered lumber, doors, sandbags and the lookout |
| [settlement.py](settlement.py) | Command post, shelters, farms, mill and regional variations |
| [defense.py](defense.py) | Gates, weapon mounts, turrets, ammunition and fortifications |
| [wall_art.py](wall_art.py) | Orthographic Cycles render of the wall, gate and wire variants for the fixed camera |
| [industry.py](industry.py) and [facilities.py](facilities.py) | Power, resource production, recovery and research |
| [transport.py](transport.py) | Staghound, moving wheels, workshop and aviation |
| [valley.py](valley.py) | Wrecks, bridge, ruins, supply caches and geology |
| [bake.py](bake.py) | Library assembly and export order |

One Blender unit equals one gameplay tile. In a building's local space Blender +Z is up. The glTF exporter maps Blender coordinates `(x, y, z)` to game `(x, z, -y)`. The local muzzle axis is Blender −Y. Use **game** coordinates in `meta()` for rotating parts and lights.

Each object has a deterministic random seed. `b42` is building kind 42. `b1t3` denotes the third tier of kind 1, and `b0r2` is the command post for region 2. Distinct meshes are built for the visible upgrade steps. A tier that changes only the stats keeps the existing shape. Catalog and save identifiers still come from the simulation.

The [atlas](salvage.png) contains oak, zinc, gunmetal, concrete, brick, yellow paint, canvas, chalk paint and rock. Every mesh uses one indexed primitive. The first UV set points at the material. Vertex RGB carries tint and local ambient occlusion. The second UV set carries emission and the warm light baked around fixtures. The fragment shader adds sun or moon light, glancing highlights, snow, projected shadows and the shared searchlight and explosion field.

## Wall connections

The four bits in [walls.js](../src/walls.js) represent +X, −Z, −X and +Z in order. The straight mesh runs along X. Each successive arm in Blender turns 90° about +Z. A bend uses the first two arms, a T uses three and a crossing uses all four. A gate on a bend uses a diagonal shutter with the same transform as its frame. The lamp sockets are derived from that transform.

Keep the rows and camera framing in [wall_art.py](wall_art.py) and [walls.js](../src/walls.js) in sync. The sheet includes seven views per family. Horizontal reflection supplies the other four directions. Check the [3D](../docs/hybrid/walls.webp) and [illustrated](../docs/hybrid/walls-illustrated.webp) views of the same test colony. The plate wall at the front turns through a gate, the wire follows its own route, and the tower at the junction carries a short barricade between its legs.

## Inspect in play

Use **Alt + drag** to see both sides of a new object, then check it at standard zoom with **0**. Check silhouettes in **Last stand** where adjacent roofs overlap. **F4** hides the interface and tactical markings. **F3** identifies the active renderer. Select **Full detail** to inspect fine edges and compare **Performance** to check readability on a crowded map.

The Blood module owns occupancy, range, timing, pathing and damage. A visual change must keep the footprint and targeting reticle aligned. Use `node tests/hybrid.js` after generating the portable file to check placement, picking, camera movement and recovery in Chrome.
