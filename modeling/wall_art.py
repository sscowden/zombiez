"""Render the fortifications for the fixed isometric camera from the same kit as Hybrid 3D."""

from math import pi, sqrt
from pathlib import Path

import bpy
from mathutils import Vector

# Rows and columns correspond to wallFamilies and wall poses in src/walls.js.
families = ["b5", "b5t2", "b18", "b19", "b17", "b40", "b40t2"]
views = [("", 0), ("Bend", 0), ("Bend", 1), ("Bend", 3), ("Tee", 0), ("Tee", 3), ("Cross", 0)]
pitch = 0.604
span = 1.7
rise = 0.375
scene = bpy.context.scene
for obj in scene.objects:
    obj.hide_render = True

# Orthographic projection used in world.js. Each tile has the same ground
# anchor, including the asymmetric gates and the low wire coils.
eye = Vector((sqrt((1 - pitch**2) / 2), -sqrt((1 - pitch**2) / 2), pitch))
rotation = (-eye).to_track_quat("-Z", "Y")
camera = bpy.data.cameras.new("Isometric")
camera.type = "ORTHO"
camera.ortho_scale = len(views) * span
scene.camera = bpy.data.objects.new(camera.name, camera)
scene.collection.objects.link(scene.camera)
scene.camera.location = eye * 20
scene.camera.rotation_euler = rotation.to_euler()

for row, family in enumerate(families):
    for col, (suffix, turn) in enumerate(views):
        model = bpy.data.objects[family + suffix]
        origin = rotation @ Vector(((col - 3) * span, (3 - row) * span - rise, 0))
        for mesh, height in [(model, 0), (bpy.data.objects.get(model.get("door", "")), 0.026)]:
            if mesh:
                copy = bpy.data.objects.new("Tile", mesh.data)
                scene.collection.objects.link(copy)
                copy.location = origin + Vector((0, 0, height))
                copy.rotation_euler.z = turn * pi / 2

# Bring the game's vertex patina, ambient occlusion and lamp masks into Cycles.
tree = bpy.data.materials["Salvage"].node_tree
surface = tree.nodes.get("Principled BSDF")
links = tree.links
weather = tree.nodes.new("ShaderNodeVertexColor")
weather.layer_name = "Weathering"
paint = tree.nodes.new("ShaderNodeVectorMath")
paint.operation = "MULTIPLY"
links.new(tree.nodes.get("Image Texture").outputs[0], paint.inputs[0])
links.new(weather.outputs[0], paint.inputs[1])
links.new(paint.outputs[0], surface.inputs["Base Color"])
surface.inputs["Roughness"].default_value = 0.82
lamps = tree.nodes.new("ShaderNodeUVMap")
lamps.uv_map = "Radiance"
strength = tree.nodes.new("ShaderNodeSeparateXYZ")
links.new(lamps.outputs[0], strength.inputs[0])
# A little indirect skylight keeps the wood visible between closely spaced
# uprights. The shader in the 3D view adds a similar ambient term.
ambient = tree.nodes.new("ShaderNodeVectorMath")
ambient.operation = "SCALE"
ambient.inputs["Scale"].default_value = 0.32
links.new(paint.outputs[0], ambient.inputs[0])
glow = tree.nodes.new("ShaderNodeMixRGB")
links.new(strength.outputs[0], glow.inputs[0])
links.new(ambient.outputs[0], glow.inputs[1])
links.new(weather.outputs[0], glow.inputs[2])
links.new(glow.outputs[0], surface.inputs["Emission Color"])
surface.inputs["Emission Strength"].default_value = 1.0

scene.world = bpy.data.worlds.new("Sky")
scene.world.color = (0.78, 0.91, 1.04)
for direction, power, color in [((-1, -2, 3), 6, (1, 0.86, 0.7)), ((2, 1, 2), 2.2, (0.72, 0.84, 1))]:
    sun = bpy.data.lights.new("Sun", "SUN")
    sun.energy = power
    sun.color = color
    sun.angle = 0.23
    light = bpy.data.objects.new("Sun", sun)
    scene.collection.objects.link(light)
    light.rotation_euler = (-Vector(direction)).to_track_quat("-Z", "Y").to_euler()

scene.render.engine = "CYCLES"
scene.cycles.samples = 128
scene.cycles.max_bounces = 2
scene.cycles.use_denoising = False
scene.render.film_transparent = True
scene.render.resolution_x = scene.render.resolution_y = 1254
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.render.filepath = str(Path(__file__).resolve().parents[1] / "artwork/fortifications.png")
scene.view_settings.view_transform = "Standard"
bpy.ops.render.render(write_still=True)
