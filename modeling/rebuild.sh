#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
blender -b --factory-startup --python-exit-code 1 -P modeling/bake.py
node_modules/.bin/gltfpack -i modeling/build/library.glb -o public/models/valley.glb -kn -ke -kv -cc -vtf -vpf -vn 8
blender -b modeling/build/Lastlight.blend --python-exit-code 1 -P modeling/wall_art.py
sh scripts/art.sh artwork/fortifications.png
