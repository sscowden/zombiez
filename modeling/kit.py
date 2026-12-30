"""Lastlight props. Coordinates are Blender metres (one metre = one tile).
The camera looks from +X, -Y. Exported glTF uses X, Z, -Y."""

import os
import random
from contextlib import contextmanager
from math import cos, sin, sqrt, tau
from pathlib import Path

import bpy
from mathutils import Matrix
from mathutils import Vector as V
from mathutils.bvhtree import BVHTree

ROOT = Path(__file__).resolve().parent
W, TIN, IRON, STONE, BRICK, OCHRE, CLOTH, CHALK, ROCK = range(9)
# Material descriptors include color filters in addition to the common atlas.
DARK = (IRON, 0.45, 0.45, 0.48)
BLACK = (IRON, 0.20, 0.22, 0.25)
STEEL = (IRON, 1.45, 1.44, 1.38)
ASH = (W, 0.60, 0.62, 0.65)
COPPER = (TIN, 1.04, 0.73, 0.55)
MAROON = (OCHRE, 0.70, 0.32, 0.30)
RED = (CHALK, 0.94, 0.14, 0.075)
BLUE = (CHALK, 0.25, 0.46, 0.64)
TEAL = (CHALK, 0.22, 0.43, 0.42)
GREEN = (CLOTH, 0.75, 0.96, 0.77)
CHAR = (STONE, 0.41, 0.42, 0.47)
AMBER = (0, 1, 0.62, 0.23, 0.98)
BULB = (0, 1, 0.80, 0.50, 1)
BEACON = (0, 1, 0.065, 0.01, 1)
ARC = (0, 0.28, 0.82, 1, 1)
HUD = (0, 0.21, 0.91, 0.77, 0.72)
X, Y, Z = V((1, 0, 0)), V((0, 1, 0)), V((0, 0, 1))
BOTH = (-1, 1)
rng = random.Random()
uniform = rng.uniform
choice = rng.choice


def tint(mat, value):
    if isinstance(mat, int):
        return (mat, value, value, value)
    return (mat[0], *(v * value for v in mat[1:4]), *mat[4:])


mat = None


def prepare():
    global mat
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mat = bpy.data.materials.new("Salvage")
    mat.use_nodes = True
    tree = mat.node_tree
    shader = tree.nodes.get("Principled BSDF")
    image = tree.nodes.new("ShaderNodeTexImage")
    image.image = bpy.data.images.load(str(ROOT / "salvage.png"))
    image.location = (-470, 220)
    tree.links.new(image.outputs[0], shader.inputs["Base Color"])


_transform = Matrix.Identity(4)


@contextmanager
def at(x=0, y=0, z=0, rz=0, ry=0, rx=0, scale=1, scale_x=1):
    """Compose local placement, yaw, pitch and size of a subassembly."""
    global _transform
    old = _transform
    _transform = (
        old
        @ Matrix.Translation((x, y, z))
        @ Matrix.Rotation(rz, 4, "Z")
        @ Matrix.Rotation(ry, 4, "Y")
        @ Matrix.Rotation(rx, 4, "X")
        @ Matrix.Diagonal((scale * scale_x, scale, scale, 1))
    )
    try:
        yield _transform
    finally:
        _transform = old


class Part:
    def __init__(self, name):
        self.name = name
        self.points = []
        self.faces = []
        self.surface = []
        self.uv = []
        self.light = []
        self.extra = {}


def start(name):
    global part
    assert _transform == Matrix.Identity(4)
    rng.seed("lastlight:" + name)
    part = Part(name)


def meta(**data):
    part.extra.update(data)


def light(x, y, z, radius=0.7, power=0.7):
    part.light.append((_transform @ V((x, y, z)), radius, power))


def _uv(material, size, offset=None):
    m = material if isinstance(material, int) else material[0]
    # Grain runs along the length of planks, irrespective of orientation.
    factor = (1.1, 1.65, 1.2, 1.6, 2.15, 1.4, 1.45, 1.55, 1.1)[m]
    a, b = [min(0.947, max(0.06, i / factor)) for i in size]
    o, p = offset or (uniform(0.024, 0.976 - a), uniform(0.024, 0.976 - b))
    return [
        ((m % 3 + o + i * a) / 3, 1 - (m // 3 + p + j * b) / 3) for i, j in [(0, 0), (1, 0), (1, 1), (0, 1)]
    ]


def face(points, material, coords=None):
    pts = [_transform @ V(p) for p in points]
    idx = len(part.points)
    part.points.extend(pts)
    part.faces.append(tuple(range(idx, idx + len(pts))))
    part.surface.append(material)
    if not coords:
        a, b = (pts[1] - pts[0]).length, (pts[-1] - pts[0]).length
        if b > a and (material == W or isinstance(material, tuple) and material[0] == W):
            coords = _uv(material, (b, a))[::-1]
            coords = [coords[i] for i in (0, 3, 2, 1)]
        else:
            coords = _uv(material, (a, b))
    part.uv.extend(coords[: len(pts)])


def prism(p, u, v, w, m):
    """Six planar faces with independent grain directions."""
    a, b, c = u * 0.5, v * 0.5, w * 0.5
    for i, j, k in [(a, b, c), (b, c, a), (c, a, b)]:
        for sign in BOTH:
            q = p + k * sign
            face((q - i - j * sign, q + i - j * sign, q + i + j * sign, q - i + j * sign), m)


def eased(a, b, u, v, w, h, m):
    """Bevel long weathered edges. Light catches worn end grain."""
    d = min(w, h) * 0.116
    r = w / 2
    t = h / 2
    ring = [
        u * x + v * y
        for x, y in (
            (-r, -t + d),
            (-r + d, -t),
            (r - d, -t),
            (r, -t + d),
            (r, t - d),
            (r - d, t),
            (-r + d, t),
            (-r, t - d),
        )
    ]
    for i, k in enumerate(ring):
        j = ring[(i + 1) % 8]
        edge = tint(m, 1.19) if i % 2 == 0 else m
        face((a + k, a + j, b + j, b + k), edge)
    for p, s in ((a, -1), (b, 1)):
        face((p + ring[0], p + ring[2 * s], p + ring[4], p + ring[6 * s]), m)
        for i in range(0, 8, 2):
            face((p + ring[i], p + ring[(i + s) % 8], p + ring[(i + 2 * s) % 8]), m)


def box(x, y, z, w, d, h, m=W, bevel=False):
    if bevel:
        p = V((x, y, z))
        if w > h:
            eased(p - X * w / 2, p + X * w / 2, Y, Z, d, h, m)
        else:
            eased(p - Z * h / 2, p + Z * h / 2, X, Y, w, d, m)
        return
    prism(V((x, y, z)), X * w, Y * d, Z * h, m)


def frame(a, b):
    a, b = V(a), V(b)
    v = b - a
    u = (Z if abs(v.normalized().z) < 0.99 else Y).cross(v).normalized()
    return a, b, u, v.normalized().cross(u)


def bar(a, b, width, m=IRON, thick=None):
    a, b, u, v = frame(a, b)
    if width >= 0.036 and (m == W or isinstance(m, tuple) and m[0] == W):
        eased(a, b, u, v, width, thick or width, m)
    else:
        prism((a + b) * 0.5, b - a, u * width, v * (thick or width), m)


def tube(a, b, r, m=IRON, n=10, r2=None, caps=True, phase=0):
    a, b, u, v = frame(a, b)
    if r2 is None:
        r2 = r
    circle = [u * cos(i * tau / n + phase) + v * sin(i * tau / n + phase) for i in range(n)]
    low = [a + r * k for k in circle]
    high = [b + r2 * k for k in circle]
    uv = _uv(m, ((a - b).length, r * tau))
    for i in range(n):
        j = (i + 1) % n
        f, g = i / n, (i + 1) / n
        us, vs = uv[0]
        ue, ve = uv[2]
        t = vs + (ve - vs) * f
        t2 = vs + (ve - vs) * g
        face((low[i], low[j], high[j], high[i]), m, [(us, t), (us, t2), (ue, t2), (ue, t)])
    if caps:
        # Planar mapping across the entire cap avoids a pinwheel of seams.
        for center, plane, radius, order in [(a, low, r, -1), (b, high, r2, 1)]:
            (s, t), _, (end_s, end_t), _ = _uv(m, (2 * radius, 2 * radius))
            cu, cv = (s + end_s) / 2, (t + end_t) / 2
            rim = [(cu + (end_s - s) * p.dot(u) / 2, cv + (end_t - t) * p.dot(v) / 2) for p in circle]
            for i in range(n):
                j = (i + order) % n
                face((center, plane[i], plane[j]), m, [(cu, cv), rim[i], rim[j]])


def cyl(x, y, z, r, h, m=IRON, n=12, r2=None, caps=True, phase=0):
    tube((x, y, z), (x, y, z + h), r, m, n, r2, caps, phase)


def ring(x, y, z, r, thick, m=IRON, n=12):
    cyl(x, y, z - thick * 0.5, r, thick, m, n, caps=False)


def cable(a, b, sag=0.1, width=0.012, m=DARK, steps=8):
    p = V(a)
    for i in range(1, steps + 1):
        f = i / steps
        q = V(a).lerp(V(b), f) - Z * (4 * sag * f * (1 - f))
        bar(p, q, width, m)
        p = q


def hoop(center, normal, r, width, m=IRON, n=16):
    p = V(center)
    _, _, a, b = frame(center, p + V(normal))
    last = p + a * r
    for i in range(1, n + 1):
        q = p + r * (a * cos(tau * i / n) + b * sin(tau * i / n))
        bar(last, q, width, m)
        last = q


# Hemisphere samples are constant so consecutive builds have matching shading.
samples = [
    V(
        (
            cos(2.399963 * i) * sqrt(1 - ((i + 0.5) / 36) ** 2),
            sin(2.399963 * i) * sqrt(1 - ((i + 0.5) / 36) ** 2),
            (i + 0.5) / 36,
        )
    )
    for i in range(36)
]


def finish(ao=True):
    p = part
    mesh = bpy.data.meshes.new(p.name)
    mesh.from_pydata(p.points, [], p.faces)
    mesh.update()
    mesh.materials.append(mat)
    obj = bpy.data.objects.new(p.name, mesh)
    bpy.context.collection.objects.link(obj)
    for key, value in p.extra.items():
        obj[key] = value
    atlas = mesh.uv_layers.new(name="Atlas")
    atlas.data.foreach_set("uv", [v for q in p.uv for v in q])
    # Warm bounce and unlit fixtures live in the second set of texture coordinates.
    irradiance = mesh.uv_layers.new(name="Radiance", do_init=False)
    mesh.uv_layers.active_index = 0
    color = mesh.color_attributes.new(name="Weathering", type="FLOAT_COLOR", domain="POINT")
    rgb = []
    aux = []
    tree = BVHTree.FromPolygons(p.points, p.faces) if ao and not os.getenv("LL_DRAFT") else None
    cache = {}
    for f, mat_id in zip(mesh.polygons, p.surface):
        m = tint(mat_id, 1)
        emission = m[4] if len(m) > 4 else 0
        n = f.normal
        center = f.center
        t = n.orthogonal().normalized()
        b = n.cross(t)
        rays = [t * d.x + b * d.y + n * d.z for d in samples] if tree else []
        for id in f.vertices:
            pt = p.points[id]
            occ = 1
            bounce = 0
            if not emission:
                if tree:
                    # Bring samples slightly inside the plane so adjoining faces
                    # do not cast spurious shadows along an exposed seam.
                    src = pt.lerp(center, 0.068) + n * 0.0025
                    key = tuple(round(a, 3) for a in (*pt, *n))
                    if key not in cache:
                        shade = 0
                        for ray in rays:
                            dist = tree.ray_cast(src, ray, 0.67)[3]
                            if dist is not None:
                                shade += 1 / (1 + dist * 4.8)
                        cache[key] = 1 - 0.73 * shade / len(rays)
                    occ = cache[key]
                for source, radius, power in p.light:
                    delta = source - pt
                    if delta.length < radius:
                        bounce += (
                            power
                            * (1 - delta.length / radius) ** 2
                            * (0.25 + 0.75 * max(0, n.dot(delta.normalized())))
                        )
            rgb.extend([min(1, max(0, c * occ * (1 if emission else 0.58))) for c in m[1:4]] + [1])
            aux.extend([emission, 1 - min(1, bounce)])
    color.data.foreach_set("color", rgb)
    irradiance.data.foreach_set("uv", aux)
    mesh.update()
    print("model", p.name, len(p.faces), "faces", flush=True)
    return obj


def export():
    folder = ROOT / "build"
    folder.mkdir(exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=str(folder / "library.glb"),
        export_format="GLB",
        export_image_format="WEBP",
        export_image_quality=94,
        export_vertex_color="ACTIVE",
        export_extras=True,
        export_animations=False,
        export_texcoords=True,
        export_normals=True,
        export_yup=True,
    )
    # Lay out the kit in a separate Blender scene for art direction.
    for i, obj in enumerate(bpy.context.scene.objects):
        obj.location = (5 * (i % 9), -5 * (i // 9), 0)
    bpy.ops.wm.save_as_mainfile(filepath=str(folder / "Lastlight.blend"), compress=True)
