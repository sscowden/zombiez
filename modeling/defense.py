"""Perimeter fortifications, turret bases and independently traversing mounts."""

from math import cos, pi, sin, tau

from details import (
    aerial,
    bolt,
    footing,
    hazard,
    ladder,
    lamp,
    lattice,
    pipe,
    railing,
    roof,
    sandbag,
    window,
)
from kit import (
    AMBER,
    ARC,
    ASH,
    BEACON,
    BLACK,
    BOTH,
    CHAR,
    CLOTH,
    COPPER,
    DARK,
    GREEN,
    IRON,
    MAROON,
    OCHRE,
    RED,
    STEEL,
    STONE,
    TIN,
    V,
    W,
    X,
    Z,
    at,
    bar,
    box,
    cable,
    cyl,
    finish,
    light,
    meta,
    ring,
    start,
    tint,
    tube,
    uniform,
)


def watch(level=1):
    start("b6" if level == 1 else "b6t2")
    fortified = level > 1
    timber = STEEL if fortified else W
    lattice(0.402, 0.478, 0, 1.426, 0.114, 2, timber)
    box(0, 0, 1.473, 1.182, 1.15, 0.132, ASH)
    for i in range(4):
        with at(rz=i * pi / 2):
            if fortified:
                box(-0.468, -0.46, 0.122, 0.286, 0.266, 0.235, STONE)
                hazard(-0.469, -0.602, 0.131, 0.213, 0.097)
                window(0.035, -0.353, 1.994, 0.456, 0.131, 3, 1)
                box(0, -0.538, 1.672, 1.146, 0.056, 0.265, IRON)
            for j in range(3):
                with at(0, -0.559, 1.567 + 0.083 * j, ry=uniform(-0.008, 0.008)):
                    box(0, -0.005, 0, 1.126, 0.05, 0.076, tint(timber, uniform(0.87, 1.17)), True)
            for k in range(3):
                x = k * 0.532 - 0.53
                box(x, -0.595, 1.673, 0.039, 0.036, 0.347, IRON)
                for h in (1.542, 1.798):
                    bolt(x, -0.617, h)
            box(-0.492, -0.486, 1.802, 0.063, 0.063, 0.557, timber)
            box(-0.432, -0.419, 2.103, 0.075, 0.071, 0.311, timber)
            box(0, -0.566, 1.831, 1.176, 0.081, 0.054, timber)
            if i != 1 or fortified:
                box(0, -0.399, 2.153, 0.898, 0.046, 0.069, timber)
    if fortified:
        box(0, 0, 1.849, 0.693, 0.679, 0.604, IRON)
        box(0, 0, 2.177, 1.11, 1.104, 0.105, STEEL)
        for s in BOTH:
            box(s * 0.496, 0, 2.233, 0.047, 1.095, 0.065, DARK)
        aerial(-0.357, 0.328, 2.201, 0.601)
        mount = [0, 2.379, 0]
    else:
        roof(1.25, 1.159, 2.205, 0.164, TIN)
        mount = [-0.133, 1.931, 0.477]
        box(0.122, 0.432, 1.751, 0.508, 0.055, 0.447, RED)
        lamp(-0.305, -0.316, 2.072, 1.4, 0.721)
    if not fortified:
        for i in (0, 1):
            with at(rz=i * pi / 2):
                for row in range(3):
                    for n in range(3):
                        if i == 0 and n == 2:
                            continue
                        sandbag((n - 1) * 0.317 + 0.04 * (row % 2), -0.58, 1.577 + 0.095 * row)
    ladder(0.194, -0.653, 0.019, 1.841, 0.233)
    cyl(0.629, -0.121, 1.646, 0.052, 0.132, IRON)
    box(0.598, -0.12, 1.618, 0.216, 0.08, 0.05, STEEL)
    light(0.609, -0.273, 2.031, 0.942, 1.55)
    meta(
        lens=[0.667, 2.009, 0.127],
        gun=mount,
        barrel=0.405,
        lamps=[-0.309, 2.059, 0.395] if not fortified else [-0.053, 1.99, 0.38],
    )
    finish()


# Quarter turns about Blender Z line up with the four bits in src/walls.js.
# The first arm points east (+X), the second north (+Y, or -Z in the game).
JOINTS = {"": 0, "Bend": 2, "Tee": 3, "Cross": 4}


def wall(k=5, level=1, joint=""):
    start("b" + str(k) + ("t2" if level > 1 else "") + joint)
    plated = k == 18 or level > 1
    thickness = 0.238 if plated else 0.151
    height = 0.746 if plated else 0.637
    metal = STONE if level > 1 else IRON if plated else TIN
    if joint:
        # An arm stops inside the central post. No overlapping full-length
        # panels, exposed cut faces or sandbags projecting across a turn.
        for i in range(JOINTS[joint]):
            with at(rz=i * pi / 2):
                box(0.298, 0, height / 2, 0.406, thickness, height, metal)
                box(0.3, 0, 0.073, 0.408, 0.34, 0.137, CHAR)
                box(0.3, 0, height, 0.402, thickness + 0.044, 0.045, STEEL if plated else ASH)
                wall_support(0.416, height, thickness, plated)
                if plated:
                    hazard(0.259, -0.129, 0.208, 0.166, 0.095)
                    box(0.26, 0.132, height * 0.551, 0.189, 0.042, height * 0.607, tint(metal, 0.94))
                else:
                    for side in BOTH:
                        for j in [0.199, 0.318]:
                            box(j, side * 0.078, 0.388, 0.114, 0.013, 0.451, tint(TIN, uniform(0.84, 1.09)))
                        sandbag(0.32, side * 0.145, 0.118, 0.304, 0.141, 0.112)
                    cable((0.103, 0, 0.738), (0.47, 0, 0.723), 0.035, 0.014, STEEL, 4)
                    for j in [0.208, 0.354]:
                        bar((j - 0.028, 0.028, 0.637), (j + 0.029, -0.032, 0.716), 0.009, STEEL)
        post = thickness + 0.093
        box(0, 0, 0.087, 0.385, 0.385, 0.174, CHAR, True)
        box(0, 0, height / 2, post, post, height + 0.065, metal if plated else ASH, True)
        for z in (0.212, height - 0.021):
            box(0, 0, z, post + 0.02, post + 0.02, 0.053, DARK)
        box(0, 0, height + 0.057, post + 0.024, post + 0.024, 0.055, STEEL, True)
        for sx in BOTH:
            for sy in BOTH:
                cyl(sx * post * 0.337, sy * post * 0.337, height + 0.088, 0.015, 0.015, DARK, 6)
        finish()
        return
    box(0, 0, height * 0.5, 1.002, thickness, height, metal)
    box(0, 0, 0.073, 1.008, 0.34, 0.137, CHAR)
    box(0, 0, height, 1.002, thickness + 0.044, 0.045, STEEL if plated else ASH)
    for s in BOTH:
        x = s * 0.416
        wall_support(x, height, thickness, plated)
        if not plated:
            for side in BOTH:
                sandbag(x * 0.54, side * 0.143, 0.119, 0.404, 0.145, 0.11)
    if plated:
        hazard(0, -0.129, 0.208, 0.376, 0.095)
        for s in BOTH:
            box(s * 0.161, 0.132, height * 0.551, 0.273, 0.042, height * 0.607, tint(metal, 0.94))
    else:
        for side in BOTH:
            with at(rz=0 if side > 0 else pi):
                for j in range(5):
                    box((j - 2) * 0.149, -0.078, 0.388, 0.144, 0.013, 0.451, tint(TIN, uniform(0.84, 1.09)))
                sandbag(0.01, -0.147, 0.197, 0.393, 0.14, 0.111)
        cable((-0.47, -0.005, 0.723), (0.475, 0.015, 0.72), 0.047, 0.014, STEEL, 6)
        for i in range(6):
            x = (i - 2.5) * 0.153
            bar((x - 0.028, 0.028, 0.637), (x + 0.029, -0.032, 0.716), 0.009, STEEL)
    finish()


def wall_support(x, height, thickness, plated):
    box(
        x,
        0,
        height * 0.566,
        0.092,
        thickness + 0.086,
        height + (0.087 if plated else 0.055),
        CHAR if plated else ASH,
    )
    for side in BOTH:
        with at(x, 0, rz=0 if side == 1 else pi):
            y = -thickness * 0.5
            box(0, y - 0.048, 0.39, 0.047, 0.028, 0.621, STEEL)
            for i in range(3):
                bolt(0, y - 0.063, 0.185 + i * 0.217)
            if plated:
                bar((0, -0.19, 0.071), (0, -0.106, 0.482), 0.171, STONE, 0.125)


def rifle():
    start("rifle")
    box(0, 0, 0, 0.103, 0.316, 0.094, IRON)
    tube((0, -0.137, 0), (0, -0.417, 0), 0.022, STEEL, 8)
    tube((0, -0.353, 0), (0, -0.432, 0), 0.034, DARK, 9)
    cyl(0, 0, -0.146, 0.038, 0.116, IRON)
    box(-0.078, -0.013, -0.021, 0.067, 0.136, 0.106, CLOTH)
    box(0, 0.124, 0.066, 0.036, 0.061, 0.072, IRON)
    finish()


def gate_frame(bend):
    # Bring the two posts to adjacent edges, with the door between them.
    return at(0.21, 0.21, rz=-pi / 4, scale_x=0.726) if bend else at()


def gate(k=17, level=1, joint=""):
    steel = k == 40
    start("b" + str(k) + ("t2" if level > 1 else "") + joint)
    h = 0.879 if steel else 0.752
    bend = joint == "Bend"
    with gate_frame(bend) as frame:
        gate_posts(h, steel, level)
    # A spur ties into a fixed pillar, clear of the sliding shutter.
    for side in range(max(0, JOINTS[joint] - 2)):
        with at(rz=side * pi):
            bar((0, 0.5, 0.34), (-0.405, 0.063, 0.34), 0.135, IRON, 0.68)
            bar((0, 0.5, 0.69), (-0.405, 0.063, 0.69), 0.175, STEEL, 0.043)
            box(0, 0.444, 0.349, 0.203, 0.119, 0.72, CHAR)
    lamps = []
    for side in BOTH:
        x, y, up = frame @ V((0.409 * side, -0.219, h - 0.2))
        lamps.extend([x, up, -y])
    meta(lamps=lamps, gate=h - 0.109, door=("blast" if steel else "shutter") + ("Bend" if bend else ""))
    finish()


def gate_posts(h, steel, level):
    box(0, 0, 0.019, 1, 0.325, 0.034, CHAR)
    for s in BOTH:
        x = 0.409 * s
        box(x, 0, h / 2, 0.183, 0.317, h, STONE)
        box(x, 0, h - 0.07, 0.219, 0.348, 0.074, STEEL)
        box(x, 0, 0.097, 0.233, 0.403, 0.196, CHAR)
        for sign in BOTH:
            with at(x, 0, rz=0 if sign == 1 else pi):
                box(0, -0.16, 0.361, 0.074, 0.022, 0.29, STEEL)
                lamp(0, -0.159, h - 0.209, 0.88, 0.489)
                if steel:
                    hazard(0, -0.213, 0.089, 0.159, 0.093)
        cyl(x, 0, h, 0.038, 0.066, BEACON, 8)
        if level > 1:
            cyl(x, 0, h + 0.059, 0.016, 0.145, DARK, 6)
            box(x, 0, h + 0.189, 0.133, 0.094, 0.097, AMBER)


def shutter(steel=False, bend=False):
    start(("blast" if steel else "shutter") + ("Bend" if bend else ""))
    with gate_frame(bend):
        shutter_panel(steel)
    finish()


def shutter_panel(steel):
    h = 0.77 if steel else 0.643
    box(0, 0, h / 2, 0.704, 0.117, h, IRON)
    for j in range(6):
        box(0, 0, h * (j + 0.5) / 6, 0.695, 0.145, h / 6 - 0.012, tint(STEEL, uniform(0.66, 1)))
    for s in BOTH:
        box(0.292 * s, 0, h / 2, 0.046, 0.167, h, DARK)
        box(0, 0, h * (0.5 + 0.456 * s), 0.714, 0.175, 0.059, STEEL)
        with at(rz=0 if s == 1 else pi):
            if steel:
                for i in [-1, 0, 1]:
                    u = i * 0.145
                    for j in BOTH:
                        bar(
                            (u - 0.061, -0.083, h * 0.5 + 0.132 * j),
                            (u + 0.033, -0.083, h * 0.5),
                            0.022,
                            OCHRE,
                            0.058,
                        )
            else:
                bar((-0.274, -0.081, 0.054), (0.267, -0.081, h - 0.051), 0.033, STEEL, 0.051)
                hazard(0, -0.095, 0.179, 0.467, 0.097)


def entanglement(joint=""):
    start("b19" + joint)
    arms = range(JOINTS[joint]) if joint else (0, 2)
    for arm in arms:
        with at(rz=arm * pi / 2):
            for side in BOTH:
                bar((0.41, -0.143 * side, 0.027), (0.392, 0.16 * side, 0.403), 0.036, ASH)
            box(0.405, 0, 0.186, 0.058, 0.081, 0.074, IRON)
            # Three full turns per half tile. The coils meet at a common height.
            p = V((0, 0, 0.408))
            for i in range(1, 25):
                a = i * tau / 8
                q = V((i / 48, 0.173 * sin(a), 0.214 + 0.194 * cos(a)))
                bar(p, q, 0.014, STEEL)
                if i % 2:
                    bar(p - X * 0.033 - Z * 0.036, p + X * 0.033 + Z * 0.036, 0.011, IRON)
                p = q
    if joint:
        box(0, 0, 0.212, 0.074, 0.074, 0.432, ASH)
        box(0, 0, 0.408, 0.093, 0.093, 0.039, STEEL)
    finish()


def mines():
    start("b20")
    for i in range(3):
        with at(rz=tau * i / 3):
            cyl(0, -0.25, 0.018, 0.189, 0.095, IRON, 12, 0.167)
            ring(0, -0.25, 0.074, 0.19, 0.037, OCHRE, 12)
            cyl(0, -0.25, 0.105, 0.161, 0.033, STEEL)
            cyl(0, -0.25, 0.137, 0.091, 0.026, DARK)
            cyl(0, -0.25, 0.156, 0.047, 0.042, BEACON)
    finish()


def emplacement(k, level=1):
    start("b" + str(k) + ("t2" if level > 1 else ""))
    if k == 28:
        cyl(0, 0, 0, 0.643, 0.443, STONE, 8, 0.543, phase=pi / 8)
        cyl(0, 0, 0.429, 0.503, 0.191, BLACK, 8, phase=pi / 8)
        cyl(0, 0, 0.601, 0.548, 0.131, STONE, 8, 0.478, phase=pi / 8)
        for i in range(8):
            with at(rz=tau * i / 8 + pi / 8):
                box(0, -0.45, 0.539, 0.074, 0.128, 0.232, CHAR)
                box(0, -0.523, 0.32, 0.028, 0.036, 0.304, IRON)
        cyl(0, 0, 0.72, 0.198, 0.046, IRON, 12)
        ring(0, 0, 0.768, 0.167, 0.023, STEEL)
        for i in BOTH:
            box(i * 0.085, 0, 0.786, 0.02, 0.053, 0.027, DARK)
            box(i * 0.283, -0.352, 0.742, 0.158, 0.043, 0.012, OCHRE)
        meta(gun=[0, 0.532, 0], barrel=0.62, turret="slitgun")
        light(0, -0.524, 0.523, 0.486, 0.874)
    else:
        mortar = k == 23
        cyl(0, 0, 0.015, 0.592, 0.149, STONE, 16, 0.558)
        cyl(0, 0, 0.153, 0.487, 0.047, IRON, 16)
        cyl(0, 0, 0.174, 0.231, 0.217, STEEL, 12, 0.172)
        for i in range(13):
            with at(rz=tau * i / 13):
                reinforced = level > 1 or (mortar and not i % 3)
                if reinforced:
                    bar((0, -0.524, 0.095), (0, -0.464, 0.438), 0.139, CHAR, 0.188)
                    box(0, -0.517, 0.331, 0.193, 0.048, 0.207, STONE)
                    box(0, -0.551, 0.341, 0.136, 0.021, 0.135, IRON)
                    if i in (0, 6, 9):
                        hazard(0, -0.57, 0.349, 0.133, 0.065)
                else:
                    for j in range(2):
                        with at(rz=(i % 3) * 0.036 + j * 0.067):
                            box(
                                0,
                                -0.48,
                                0.189 + 0.104 * j,
                                0.229,
                                0.142,
                                0.116,
                                tint(CLOTH, uniform(0.92, 1.16)),
                                True,
                            )
                if mortar and i in (2, 6, 10):
                    cyl(0, -0.492, 0.389, 0.046, 0.099, AMBER, 8)
                    cyl(0, -0.492, 0.471, 0.056, 0.039, IRON, 8)
                    light(0, -0.542, 0.414, 0.373, 0.95)
        for s in BOTH:
            box(s * 0.137, 0.011, 0.471, 0.098, 0.212, 0.295, IRON)
            tube((s * 0.164, 0, 0.579), (s * 0.207, 0, 0.579), 0.063, STEEL, 9)
        if mortar:
            for j in range(4):
                cyl(-0.128 + 0.067 * j, 0.347, 0.214, 0.03, 0.193, OCHRE, 8, 0.021)
            meta(
                gun=[0, 0.588, 0],
                barrel=0.759 if level == 1 else 0.914,
                turret="tube" if level == 1 else "heavy",
            )
        if k == 22:
            meta(gun=[0, 0.647, 0], barrel=0.704, turret="rotary")
        if k == 41:
            box(-0.307, 0.219, 0.253, 0.191, 0.221, 0.141, CLOTH)
            meta(gun=[0, 0.648, 0], barrel=0.861, turret="lancer")
    finish()


def guns():
    # Local muzzle axis is +Z after glTF export. The run-time mount rotates
    # around the origin for yaw and elevation, including during recoil.
    start("slitgun")
    tube((0, -0.411, 0), (0, -0.638, 0), 0.027, STEEL)
    tube((0, -0.604, 0), (0, -0.658, 0), 0.041, IRON)
    finish()
    for mortar in ("tube", "heavy"):
        start(mortar)
        heavy = mortar == "heavy"
        r = 0.117 if heavy else 0.099
        length = 0.912 if heavy else 0.759
        tube((0, 0.206, 0), (0, -length, 0), r, STEEL, 18, r * 0.931)
        for y in [0, 0.188, length - 0.147]:
            tube((0, -y, 0), (0, -y - 0.03, 0), r * 1.106, IRON, 18)
        tube((0, -length + 0.072, 0), (0, -length - 0.015, 0), r * 1.095, COPPER, 18)
        tube((0, -length - 0.012, 0), (0, -length - 0.019, 0), r * 0.875, BLACK, 18)
        for s in BOTH:
            tube((0, 0.078, s * r), (0, -0.268, s * r), 0.027, IRON)
        finish()
    # Fin-stabilised shell. Local -Y points downrange.
    start("shell")
    tube((0, 0.065, 0), (0, -0.085, 0), 0.058, GREEN, 12, 0.063)
    tube((0, -0.072, 0), (0, -0.089, 0), 0.066, OCHRE, 12)
    tube((0, -0.089, 0), (0, -0.154, 0), 0.061, STEEL, 12, 0.028)
    tube((0, -0.154, 0), (0, -0.172, 0), 0.028, COPPER, 10, 0.015)
    tube((0, 0.065, 0), (0, 0.144, 0), 0.058, IRON, 12, 0.025)
    tube((0, 0.133, 0), (0, 0.195, 0), 0.029, AMBER, 10)
    for j in range(4):
        with at(ry=j * pi / 2):
            box(0.041, 0.143, 0, 0.049, 0.078, 0.012, STEEL)
    finish()
    start("lancer")
    box(0, 0.011, 0, 0.158, 0.474, 0.175, IRON)
    tube((0, 0.092, 0), (0, -0.701, 0), 0.064, STEEL, 12, 0.042)
    tube((0, -0.679, 0), (0, -0.865, 0), 0.069, DARK, 10)
    tube((0, -0.862, 0), (0, -0.871, 0), 0.042, BLACK)
    for i in range(4):
        tube((0, -0.71 - i * 0.036, 0), (0, -0.724 - i * 0.036, 0), 0.077, STEEL, 10)
    tube((0, 0.136, 0.11), (0, -0.266, 0.11), 0.032, IRON)
    for s in BOTH:
        box(0.078 * s, -0.053, -0.072, 0.039, 0.36, 0.062, STEEL)
        box(0.086 * s, 0.052, 0.072, 0.032, 0.076, 0.057, COPPER)
    finish()
    start("rotary")
    tube((0, 0.205, 0), (0, -0.18, 0), 0.143, STEEL, 12)
    box(0, 0.009, 0.127, 0.104, 0.315, 0.083, IRON)
    box(0, 0.044, 0.182, 0.087, 0.134, 0.028, OCHRE)
    for i in range(6):
        with at(ry=tau * i / 6):
            tube((0, -0.139, 0.077), (0, -0.709, 0.077), 0.029, IRON, 8)
            tube((0, -0.692, 0.077), (0, -0.724, 0.077), 0.026, STEEL, 8)
            tube((0, -0.72, 0.077), (0, -0.727, 0.077), 0.019, BLACK, 8)
    for y in (0.147, 0.26, 0.531, 0.636):
        tube((0, -y, 0), (0, -y - 0.038, 0), 0.119, STEEL, 12)
        tube((0, -y, 0), (0, -y - 0.009, 0), 0.124, DARK, 12, caps=False)
    box(-0.169, 0.093, -0.021, 0.178, 0.236, 0.187, CLOTH)
    for i in range(12):
        with at(-0.202 - 0.074 * sin(0.256 * i), 0.004 - i * 0.012, 0.051 - 0.018 * i, rx=-0.27):
            box(0, 0, 0, 0.076, 0.03, 0.016, OCHRE)
    finish()
    start("nozzle")
    tube((0, 0.173, 0), (0, -0.619, 0), 0.063, IRON, 10, 0.033)
    tube((0, -0.49, 0), (0, -0.616, 0), 0.052, COPPER, 10, 0.077)
    for s in BOTH:
        pipe((s * 0.064, 0.076, 0), (s * 0.054, -0.431, 0), 0.019, COPPER)
    cable((0, 0.13, 0), (0, 0.056, -0.18), 0.127, 0.028)
    tube((0, -0.599, 0), (0, -0.628, 0), 0.036, AMBER)
    light(0, -0.653, 0, 0.481, 1.054)
    finish()


def utilities():
    start("b24")
    lattice(0.181, 0.263, 0, 1.069, 0.058, 1, STEEL)
    box(0, 0, 1.049, 0.662, 0.544, 0.069, IRON)
    railing((-0.321, 0.218, 1.066), (0.321, 0.218, 1.066), 0.136, OCHRE, 3)
    cyl(0, 0, 1.031, 0.184, 0.139, IRON)
    box(0, -0.251, 0.994, 0.186, 0.057, 0.096, AMBER)
    meta(lens=[0, 1.343, 0], lamps=[0, 0.993, 0.266])
    finish()
    start("b21")
    footing(0.785, 0.785, 0.181, CHAR)
    cyl(0, 0, 0.186, 0.364, 0.251, IRON, 10, 0.213)
    for i in range(4):
        with at(rz=i * pi / 2):
            bar((-0.298, -0.281, 0.131), (-0.098, -0.1, 0.68), 0.097, STEEL)
            box(-0.301, -0.301, 0.327, 0.091, 0.076, 0.078, AMBER)
            light(-0.362, -0.337, 0.317, 0.423, 0.81)
    cyl(0, 0, 0.444, 0.139, 0.824, DARK)
    for j in range(10):
        ring(0, 0, 0.556 + 0.068 * j, 0.147 + 0.029 * sin(0.349 * j), 0.039, COPPER)
    cyl(0, 0, 1.217, 0.189, 0.096, STEEL)
    for i in range(3):
        with at(rz=i * tau / 3):
            bar((0, 0, 1.198), (0, -0.29, 1.398), 0.068, STEEL)
            cyl(0, -0.29, 1.373, 0.076, 0.094, ARC, 8, 0.061)
    ring(0, 0, 1.454, 0.235, 0.045, ARC, 16)
    cyl(0, 0, 1.295, 0.06, 0.241, STEEL, 12, 0.036)
    cyl(0, 0, 1.515, 0.044, 0.081, ARC, 12, 0.023)
    meta(arc=[0, 1.557, 0])
    finish()
    start("b25")
    footing(0.801, 0.811, 0.107, CHAR)
    box(0, 0, 0.176, 0.733, 0.693, 0.135, IRON)
    hazard(0, -0.366, 0.163, 0.526, 0.078)
    for s in BOTH:
        with at(s * 0.206, 0.025, 0.222):
            cyl(0, 0, 0, 0.136, 0.523, RED)
            cyl(0, 0, 0.521, 0.135, 0.058, MAROON, 12, 0.076)
            for z in (0.104, 0.44):
                ring(0, 0, z, 0.146, 0.047, STEEL)
            pipe((0, 0, 0.531), (0, 0, 0.71), 0.029, COPPER)
            tube((0, 0, 0.71), (-s * 0.179, 0, 0.728), 0.023, COPPER)
    cyl(0, 0, 0.231, 0.087, 0.66, IRON)
    cyl(0, 0, 0.849, 0.165, 0.066, STEEL)
    lamp(-0.317, -0.301, 0.296, 0.941, 0.584)
    meta(gun=[0, 1.028, 0], barrel=0.629, turret="nozzle", lamps=[-0.316, 0.294, 0.39])
    finish()
