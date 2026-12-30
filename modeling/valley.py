"""Exposed bedrock, old settlements and the last crossing."""

from math import cos, pi, sin, tau

from details import crate, drum, footing, hazard, lamp
from kit import (
    AMBER,
    ASH,
    BLACK,
    BOTH,
    BRICK,
    CHAR,
    CLOTH,
    COPPER,
    DARK,
    GREEN,
    IRON,
    MAROON,
    OCHRE,
    RED,
    ROCK,
    STEEL,
    STONE,
    TIN,
    W,
    X,
    Y,
    Z,
    at,
    bar,
    box,
    cable,
    choice,
    cyl,
    face,
    finish,
    light,
    ring,
    start,
    tint,
    uniform,
)
from transport import lorry, wheel


def boulder(x, y, z, w, d, h, m, edges=7, tilt=0, detail=True):
    """A fractured face is continuous over the ledge and cap."""
    with at(x, y, z, rz=uniform(0, tau), ry=tilt):
        pts = []
        for i in range(edges):
            a = tau * (i + uniform(-0.19, 0.19)) / edges
            u = X * w * cos(a) + Y * d * sin(a)
            ledge = u * uniform(0.78, 1.011) + Z * h * uniform(0.33, 0.79)
            pts.append(
                [u * uniform(0.87, 1.1) - Z * 0.097, ledge, ledge * uniform(0.37, 0.91) + Z * h * 0.39]
            )
        peak = Z * h * 1.079 + X * uniform(-w * 0.18, w * 0.18)
        for j, a in enumerate(pts):
            b = pts[(j + 1) % edges]
            shade = tint(m, uniform(0.82, 1.12))
            if detail:
                face([a[0], b[0], b[1], a[1]], shade)
                face([a[1], b[1], b[2]], shade)
                face([a[1], b[2], a[2]], shade)
            else:
                face([a[0], b[0], b[2], a[2]], shade)
            face([a[2], b[2], peak], shade)


def outcrops():
    for i in [0, 1, 2, 3, 5]:
        start("stone" + str(i))
        sandstone = (STONE, 1.07, 0.814, 0.631)
        m = [ROCK, ROCK, tint(ROCK, 0.88), sandstone, sandstone, CHAR][i]
        if i == 0:
            for j in range(4):
                boulder(
                    -0.36 + 0.191 * j, 0.124 - 0.024 * j, 0.068, 0.253, 0.305, 0.43 + 0.184 * j, m, 6, 0.224
                )
        elif i == 1:
            boulder(0.01, 0.048, 0.053, 0.533, 0.531, 0.682, m, 9)
            boulder(0.329, -0.278, 0, 0.332, 0.32, 0.46, tint(m, 0.78), 6)
        elif i == 2:
            boulder(-0.259, -0.08, 0.096, 0.42, 0.474, 0.549, m, 7, -0.08)
            boulder(0.196, 0.172, 0.02, 0.427, 0.428, 0.706, m, 9)
        elif i == 3:
            for j in range(6):
                r = 0.53 - j * 0.065
                boulder(
                    0.014 * j,
                    -0.02 * j,
                    j * 0.176,
                    r,
                    r * 0.855,
                    0.228,
                    tint(m, 1 + 0.123 * cos(j * pi)),
                    7,
                    -0.149,
                )
            for j in range(3):
                boulder(
                    -0.268,
                    0.23 * j - 0.17,
                    0.096,
                    0.207,
                    0.268,
                    0.336 + j * 0.122,
                    tint(m, 0.792),
                    6,
                    0.129,
                )
        else:
            boulder(0.029, -0.061, 0.064, 0.574, 0.508, 0.438, m, 6)
            with at(0.14, 0.053, 0.133, rz=0.45, rx=0.56):
                box(0, 0, 0, 0.91, 0.54, 0.168, STONE)
                for s in BOTH:
                    box(0.492 * s, -0.019, 0.125, 0.073, 0.666, 0.239, BRICK)
        for j in range(5):
            r = uniform(0.112, 0.217)
            a = tau * j / 5
            boulder(0.45 * cos(a), 0.448 * sin(a), 0.021, r, r * 0.942, r * 1.08, m, 5, 0, False)
        finish()
    start("scree")
    boulder(0, 0, 0, 0.616, 0.558, 0.558, ROCK, 6, 0, False)
    finish()
    start("shore")
    boulder(0, 0, 0, 0.354, 0.223, 0.143, CHAR, 6, 0, False)
    boulder(0.239, 0.106, 0, 0.192, 0.144, 0.156, ROCK, 5, 0, False)
    finish()


def crossing():
    start("bridge")
    for j in range(33):
        x = (j - 16) * 0.155
        with at(x, 0, 0.018, ry=uniform(-0.035, 0.035)):
            box(0, 0, 0, 0.148, uniform(1.943, 2.045), 0.063, tint(W, uniform(0.704, 0.978)))
        if j % 3 == 0:
            for s in BOTH:
                cyl(x, s * 0.745, 0.049, 0.018, 0.014, DARK, 6)
    for s in BOTH:
        with at(rz=0 if s == 1 else pi):
            box(0, -0.912, 0.057, 5.222, 0.116, 0.176, IRON)
            box(0, -0.929, 0.369, 5.23, 0.079, 0.067, STEEL)
            box(0, -0.809, 0.075, 5.083, 0.061, 0.038, STEEL)
            for j in range(7):
                x = (j - 3) * 0.823
                box(x, -0.924, 0.197, 0.066, 0.143, 0.519, IRON)
                box(x, -0.935, 0.397, 0.095, 0.152, 0.094, COPPER)
                if j != 6:
                    for sign in BOTH:
                        bar(
                            (x, -0.93, 0.255 - 0.125 * sign),
                            (x + 0.823, -0.93, 0.255 + 0.125 * sign),
                            0.033,
                            IRON,
                        )
            for sign in BOTH:
                x = sign * 2.462
                box(x, -0.921, 0.136, 0.271, 0.302, 0.392, STONE)
                box(x, -0.921, 0.686, 0.119, 0.122, 1.165, ASH)
                box(x, -0.921, 1.279, 0.245, 0.259, 0.089, CHAR)
                cyl(x, -0.923, 1.307, 0.084, 0.173, AMBER, 8)
                cyl(x, -0.923, 1.481, 0.139, 0.086, IRON, 8, 0.037)
                ring(x, -0.923, 1.399, 0.088, 0.019, STEEL, 8)
                hazard(x, -1.089, 0.202, 0.24, 0.138)
                bar((x, -0.915, 0.961), (x * 0.792, -0.925, 0.359), 0.06, ASH)
                light(x, -0.937, 1.364, 1.415, 1.082)
            for h in (1.227, 1.132):
                cable((-2.47, -0.922, h), (2.47, -0.922, h), 0.487, 0.014, DARK, 22)
            for u in [-1.394, 0, 1.394]:
                bar((u, -0.917, 0.371), (u, -0.919, 0.692 + u * u * 0.076), 0.019, IRON)
    finish()


def sedan():
    start("wreck")
    faded = (TIN, 1.02, 0.639, 0.55)
    scar = (IRON, 0.68, 0.446, 0.408)
    # A buckled roof, torn hood and a missing right hand door.
    for i in BOTH:
        for j in BOTH:
            with at(i * 0.384, j * 0.538, 0.138, rz=uniform(-0.128, 0.122), ry=uniform(-0.161, 0.161)):
                wheel(0, 0, 0, 0.157, i, IRON, False)
        box(i * 0.396, 0, 0.206, 0.068, 1.557, 0.069, scar, True)
        box(i * 0.38, 0.161, 0.311, 0.039, 0.338, 0.179, faded)
        with at(i * 0.406, -0.186, 0.328, rz=0.429 if i > 0 else -0.006):
            box(0.061 if i > 0 else 0, 0, 0, 0.046, 0.331, 0.219, faded)
            box(0.061 if i > 0 else 0, 0, 0.093, 0.051, 0.34, 0.024, IRON)
        for end in BOTH:
            with at(i * 0.398, 0.556 * end, 0.327, ry=0.13 * i):
                box(0, 0, 0, 0.071, 0.429, 0.111, faded, True)
        for y, y2 in [(-0.373, -0.147), (0.076, 0.103), (0.512, 0.346)]:
            bar((i * 0.376, y, 0.397), (i * 0.309, y2, 0.642), 0.034, COPPER)
        bar((i * 0.388, -0.372, 0.418), (i * 0.377, 0.519, 0.426), 0.032, IRON)
        bar((i * 0.32, -0.151, 0.637), (i * 0.327, 0.344, 0.649), 0.029, TIN)
        box(i * 0.27, -0.816, 0.256, 0.158, 0.063, 0.081, BLACK)
        box(i * 0.293, 0.784, 0.299, 0.161, 0.053, 0.074, MAROON)
        box(i * 0.17, 0.088, 0.375, 0.268, 0.116, 0.213, DARK)
        for s in BOTH:
            box(0.424 * i, 0.17 + 0.321 * s, 0.371, 0.018, 0.079, 0.022, STEEL)
    box(0, 0, 0.155, 0.703, 1.584, 0.163, DARK)
    box(0, -0.578, 0.273, 0.793, 0.439, 0.14, scar)
    with at(-0.081, -0.587, 0.408, rz=0.027, ry=0.109, rx=0.128):
        box(0, 0, 0, 0.547, 0.454, 0.046, faded)
        for j in range(3):
            box(-0.116, 0.11 - 0.04 * j, 0.023, 0.288, 0.017, 0.018, IRON)
    box(0.256, -0.557, 0.379, 0.172, 0.241, 0.133, IRON)
    for i in range(3):
        box(0.247, -0.489 - 0.067 * i, 0.456, 0.11, 0.046, 0.017, STEEL)
    with at(0, 0.578, 0.378, rx=-0.139):
        box(0, 0, 0, 0.706, 0.431, 0.061, faded, True)
    with at(0, -0.812, 0.157, ry=-0.068):
        box(0, 0, 0, 0.837, 0.067, 0.066, STEEL, True)
    for j in range(4):
        box(0, -0.814, 0.231 + j * 0.024, 0.354, 0.029, 0.014, IRON)
    with at(-0.047, 0.156, 0.639, rx=-0.079, ry=0.064):
        box(-0.146, 0, 0, 0.217, 0.45, 0.026, faded)
        box(0.124, 0.139, -0.026, 0.442, 0.176, 0.033, scar)
        box(0.308, -0.051, 0.001, 0.089, 0.316, 0.026, faded)
        for j in range(3):
            bar((-0.119, -0.202 + 0.133 * j, 0.01), (0.249, -0.206 + 0.113 * j, -0.019), 0.023, IRON)
    for i in range(4):
        boulder(uniform(0.391, 0.614), uniform(-0.761, 0.741), 0, 0.096, 0.099, 0.054, CHAR, 5, 0, False)
    finish()


def truck():
    start("hauler")
    lorry(0, 0, 0)
    finish()
    start("bus")
    box(0, 0.1, 0.638, 0.912, 1.782, 0.939, OCHRE)
    box(0, 0.047, 1.117, 0.927, 1.852, 0.11, TIN)
    box(0, -0.907, 0.45, 0.884, 0.344, 0.318, OCHRE)
    box(0, -0.781, 0.838, 0.844, 0.086, 0.439, DARK)
    box(0, -0.834, 0.849, 0.021, 0.041, 0.429, STEEL)
    box(0, -1.078, 0.412, 0.501, 0.049, 0.246, DARK)
    box(0, -1.093, 0.246, 0.943, 0.087, 0.082, STEEL)
    for i in BOTH:
        for j in BOTH:
            wheel(i * 0.434, j * 0.736, 0.223, 0.219, i, IRON, False)
        box(i * 0.356, -1.08, 0.456, 0.107, 0.053, 0.099, CHAR)
        with at(i * 0.461, 0, rz=i * pi / 2):
            for j in range(6):
                box(-0.606 + j * 0.273, 0, 0.86, 0.232, 0.051, 0.312, BLACK)
            for z in (0.326, 0.562):
                box(0.056, 0.005, z, 1.772, 0.04, 0.046, IRON)
    finish()


def ruin(city=False):
    start("block" if city else "ruin")
    height = 3 if city else 2
    width = 1.53
    footing(width, width, 0.107, CHAR)
    for story in range(height):
        z = 0.123 + story * 0.72
        with at(z=z):
            for side in range(4):
                with at(rz=side * pi / 2):
                    if story == height - 1 and side in (0, 3):
                        continue
                    wall = BRICK if city else ROCK
                    box(0, -0.683, 0.083, 1.381, 0.107, 0.159, wall)
                    box(0, -0.693, 0.647, 1.473, 0.114, 0.124, wall)
                    box(0, -0.698, 0.708, 1.485, 0.141, 0.04, STONE)
                    for i in range(4):
                        box(-0.656 + 0.441 * i, -0.687, 0.399, 0.129, 0.117, 0.522, wall)
                        if i < 3 and uniform(0, 1) > 0.31:
                            box(-0.435 + 0.441 * i, -0.69, 0.158, 0.359, 0.166, 0.051, CHAR)
                            bar(
                                (-0.608 + 0.441 * i, -0.758, 0.161),
                                (-0.273 + 0.441 * i, -0.766, 0.442),
                                0.049,
                                ASH,
                            )
                if story == height - 1:
                    for j in range(3):
                        with at(0.66 * choice(BOTH), 0.453 - j * 0.36, 0.742, rz=uniform(-0.164, 0.164)):
                            box(0, 0, 0, 0.149, 0.332, uniform(0.067, 0.451), BRICK)
            if story:
                for i in range(7):
                    x = -0.616 + 0.199 * i
                    if uniform(0, 1) > 0.41:
                        box(x, 0, 0.006, 0.073, 1.352, 0.061, ASH)
    for i in range(28):
        with at(
            uniform(-0.871, 0.876),
            uniform(-0.864, 0.813),
            uniform(0.076, 0.211),
            rx=uniform(-0.35, 0.35),
            rz=uniform(-1, 1),
        ):
            box(0, 0, 0, 0.23, 0.186, 0.134, choice([CHAR, BRICK, ROCK, ASH]))
    for j in range(3):
        x = uniform(-0.471, 0.474)
        bar((x, -0.727, 0.151), (x + 0.192, 0.434, 1.461), 0.063, W)
    finish()


def stores():
    start("stores")
    for i in range(3):
        with at(rz=tau * i / 3):
            crate(0.239, 0.016, 0, 0.312, 0.29, 0.271, GREEN)
    crate(-0.118, -0.013, 0.288, 0.39, 0.293, 0.317)
    drum(0.224, 0.275, 0, IRON, 0.125, 0.436)
    lamp(-0.038, -0.135, 0.701, 0.72, 0.459)
    finish()


def valley():
    outcrops()
    crossing()
    sedan()
    truck()
    ruin()
    ruin(True)
    stores()


def loot():
    start("cache1")
    for i in range(4):
        for j in range(3):
            d = 0.624 + uniform(-0.03, 0.073)
            box(-0.247 + 0.157 * j, -0.032, 0.067 + i * 0.113, 0.139, d, 0.099, tint(W, 1.39))
    for s in BOTH:
        box(-0.086, s * 0.209, 0.236, 0.504, 0.017, 0.469, ASH)
    with at(0.168, -0.032, 0.497, rz=-0.102, ry=0.193):
        box(0, 0, 0, 0.428, 0.708, 0.042, OCHRE)
        box(0.214, 0, -0.09, 0.033, 0.708, 0.22, OCHRE)
    crate(0.226, -0.227, 0, 0.28, 0.243, 0.231)
    finish()
    start("cache2")
    box(0, 0, 0.133, 0.715, 0.53, 0.266, GREEN)
    box(0, 0, 0.273, 0.661, 0.498, 0.023, DARK)
    with at(0, 0.236, 0.29, rx=0.973):
        box(0, 0.178, 0, 0.712, 0.428, 0.073, CLOTH)
        box(0, 0.187, 0.046, 0.591, 0.286, 0.027, GREEN)
    for i in range(8):
        cyl(-0.277 + 0.046 * i, -0.096, 0.26, 0.02, 0.193, OCHRE, 6, 0.016)
    box(0.17, 0.011, 0.309, 0.197, 0.357, 0.111, STEEL)
    for s in BOTH:
        box(0.283 * s, -0.262, 0.189, 0.041, 0.032, 0.136, IRON)
    hazard(0, -0.28, 0.139, 0.275, 0.104)
    finish()
    start("cache3")
    for x, y in [(-0.173, -0.041), (0.18, 0.113), (-0.158, 0.285)]:
        drum(x, y, 0, OCHRE, 0.163, 0.481)
    for i in BOTH:
        x = 0.168 + 0.079 * i
        box(x, -0.221, 0.166, 0.126, 0.177, 0.293, MAROON)
        box(x, -0.22, 0.328, 0.047, 0.123, 0.045, RED)
        bar((x, -0.224, 0.021), (x, -0.292, 0.293), 0.03, COPPER)
    finish()
