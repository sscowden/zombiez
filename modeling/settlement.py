"""Architecture for the outpost, and its regional variations."""

from math import pi, tau

from details import (
    aerial,
    crate,
    dish,
    door,
    drum,
    flue,
    footing,
    ladder,
    lamp,
    pipe,
    railing,
    ribbed,
    roof,
    sandbag,
    steps,
    window,
)
from kit import (
    AMBER,
    ASH,
    BEACON,
    BLUE,
    BOTH,
    BRICK,
    CHALK,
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
    TEAL,
    TIN,
    W,
    at,
    bar,
    box,
    cable,
    choice,
    cyl,
    face,
    finish,
    light,
    meta,
    start,
    tint,
    tube,
    uniform,
)


def command(region=0):
    start("b0" + ("r" + str(region) if region else ""))
    masonry = [STONE, CHAR, STONE, BRICK][region]
    siding = [IRON, BLUE, MAROON, TEAL][region]
    footing(2.827, 2.765, 0.15, CHAR)
    box(0, 0, 0.694, 2.357, 2.376, 1.21, masonry)
    box(0, 0, 1.33, 2.517, 2.514, 0.108, STONE)
    box(0, 0, 1.408, 2.446, 2.432, 0.072, siding)
    for i in range(4):
        with at(rz=pi / 2 * i):
            # Sloping reinforced concrete buttresses anchor the deck.
            for s in BOTH:
                x = s * 0.918
                bar((x, -1.315, 0.118), (x, -1.15, 1.29), 0.382, masonry, 0.304)
                box(x, -1.262, 0.459, 0.308, 0.286, 0.157, CHAR)
                box(x, -1.19, 1.244, 0.359, 0.338, 0.112, CHAR)
                for r in BOTH:
                    box(x + r * 0.129, -1.195, 1.35, 0.023, 0.411, 0.227, IRON)
                if i != 0:
                    box(x * 0.724, -1.253, 0.851, 0.264, 0.061, 0.61, siding)
            box(0, -1.239, 1.211, 2.526, 0.089, 0.105, STEEL)
            if i == 0:
                door(0, -1.205, 0.157, 0.843, 0.833, IRON, True)
                steps(0, -1.289, 0, 1.1, 0.148, 2)
                for s in BOTH:
                    lamp(0.594 * s, -1.237, 0.879, 0.96, 0.9)
                    light(0.594 * s, -1.346, 0.82, 0.571, 1.61)
                    for row in range(4):
                        for j in BOTH:
                            sandbag(
                                s * (0.843 + (row % 2) * 0.031) + 0.148 * j,
                                -1.446 + 0.016 * row,
                                0.178 + 0.084 * row,
                                0.302,
                            )
                    bar((s * 0.401, -1.339, 0.846), (s * 0.03, -1.339, 0.318), 0.042, STEEL, 0.024)
                    bar((s * 0.401, -1.339, 0.318), (s * 0.03, -1.339, 0.846), 0.042, STEEL, 0.024)
            elif i == 2:
                window(0, -1.193, 0.853, 1.213, 0.267, 6)
                crate(-0.425, -1.349, 0.147, 0.364, 0.297, 0.36)
                drum(0.397, -1.331, 0.147)
            else:
                window(0, -1.193, 0.886, 1.096, 0.22, 6, 1, 0.61)
                pipe((0.49, -1.251, 0.21), (0.49, -1.251, 1.18))
                if i == 1:
                    ladder(-0.144, -1.298, 0.251, 1.58, 0.25)
                    for row in range(3):
                        for j in range(2):
                            sandbag(
                                0.296 + j * 0.348 + 0.064 * (row % 2), -1.414, 0.201 + row * 0.087, 0.354
                            )
                else:
                    drum(-0.117, -1.336, 0.158, TEAL)
            railing((-1.112, -1.153, 1.431), (1.112, -1.153, 1.431), 0.227, STEEL)
    box(0, -0.055, 1.778, 1.804, 1.669, 0.844, siding)
    for i in range(4):
        with at(0, -0.055, rz=pi / 2 * i):
            y = -0.841 - 0.069 * (i % 2)
            for s in BOTH:
                window(0.39 * s, y, 1.839, 0.654, 0.313, 4, 2, 1 if i == 0 or s < 0 else 0.84)
            lamp(-0.739, y, 1.572, 0.92, 0.61)
            box(0, y, 2.12, 1.79, 0.096, 0.072, STEEL)
            box(-0.84, y, 1.812, 0.081, 0.11, 0.744, IRON)
            if i == 1:
                ladder(0, y - 0.175, 1.448, 2.369, 0.194, 0.024)
    box(0, -0.055, 2.223, 1.965, 1.858, 0.12, CHAR)
    box(0, -0.055, 2.294, 1.842, 1.711, 0.041, IRON)
    for s in BOTH:
        railing((-0.895, 0.754 * s, 2.31), (0.895, 0.754 * s, 2.31), 0.179, STEEL)
    dish(-0.563, -0.282, 2.31, 1.26, -0.47)
    # Three-sided radio mast with red oxide diagonals and lightning rod.
    with at(0.218, 0.157, 2.3):
        for i in range(3):
            with at(rz=tau * i / 3):
                a = 0.194
                bar((a, 0, 0), (0.088, 0, 1.307), 0.041, MAROON)
                for j in range(5):
                    lo = 0.25 * j
                    r = a - 0.078 * lo
                    bar((r, 0, lo), (-r * 0.5, 0.866 * r, lo), 0.029, STEEL)
                    bar((r, 0, lo), (-(r - 0.02) * 0.5, 0.866 * (r - 0.02), lo + 0.25), 0.021, RED)
                if i:
                    cable((0.134, 0, 0.76), (0.711, 0, 0), 0.041, 0.012)
        cyl(0, 0, 1.302, 0.131, 0.063, IRON)
        cyl(0, 0, 1.372, 0.056, 0.131, BEACON, 10)
        cyl(0, 0, 1.475, 0.019, 0.198, IRON)
        light(0, 0, 1.417, 0.464, 1.14)
    aerial(-0.563, 0.564, 2.33, 0.83)
    pipe((0.721, -0.416, 2.291), (0.721, -0.416, 3.273), 0.02)
    cable((0.721, -0.416, 3.184), (0.26, 0.115, 3.56), 0.116)
    for x in BOTH:
        cyl(x * 1.096, -1.077, 1.442, 0.098, 0.281, IRON)
        light(x * 1.176, -1.304, 1.874, 0.935, 1.47)
    if region == 1:
        for s in BOTH:
            with at(0, s * 0.75, 2.338, rz=pi if s == 1 else 0):
                box(0, 0, 0, 1.824, 0.176, 0.103, CHALK)
                for i in range(10):
                    cyl(
                        uniform(-0.775, 0.775),
                        -0.155,
                        -0.063,
                        0.018,
                        uniform(-0.185, -0.057),
                        CHALK,
                        4,
                        0.001,
                    )
    if region == 2:
        drum(0.452, 0.527, 2.312, COPPER, 0.196, 0.36)
    if region == 3:
        for side in BOTH:
            for j in range(11):
                with at(side * 1.081 + uniform(-0.12, 0.13), -1.39, 1.411 - j * 0.083, rz=uniform(-1, 1)):
                    box(0, 0, 0, 0.12, 0.074, 0.131, GREEN)
    # A pintle mount with clear sight lines over the forward parapet.
    cyl(0.039, -0.637, 2.337, 0.142, 0.061, IRON, 12)
    cyl(0.039, -0.637, 2.4, 0.071, 0.096, STEEL, 10)
    cyl(-0.576, -0.506, 2.342, 0.161, 0.079, CHAR, 12)
    cyl(-0.576, -0.506, 2.4, 0.129, 0.061, STEEL)
    for side in BOTH:
        box(-0.576 + 0.093 * side, -0.506, 2.46, 0.043, 0.081, 0.197, IRON)
    meta(
        battery=[-0.576, 2.536, 0.506],
        gun=[0.039, 2.587, 0.637],
        barrel=0.432,
        flag=[0.729, 2.824, 0.414],
        beacon=[0.218, 3.73, -0.157],
        lamps=[
            -0.594,
            0.88,
            1.374,
            0.594,
            0.88,
            1.374,
            -0.439,
            1.82,
            0.902,
            0.53,
            1.82,
            0.902,
            0.944,
            1.82,
            0.251,
        ],
        spots=[-1.096, 1.949, 1.077, 1.096, 1.949, 1.077],
    )
    finish()


def shelter(region=0, level=1):
    start("b1" + ("r" + str(region) if region else "") + ("t" + str(level) if level > 1 else ""))
    panel = [W, BLUE, STONE, BRICK][region] if level == 1 else [None, None, TIN, STONE][level]
    trim = TEAL if region == 3 else ASH
    footing(1.704, 1.671, 0.096)
    top = 1.095 + (level - 1) * 0.398
    box(0, 0.069, top * 0.5, 1.565, 1.347, top, panel)
    for s in BOTH:
        for i in BOTH:
            box(s * 0.752, 0.063 + i * 0.661, top * 0.5, 0.067, 0.086, top, trim, True)
        with at(0.791 * s, 0.07, rz=s * pi / 2):
            window(0, 0, 0.749, 0.574, 0.328, 3, 2)
            if level > 1:
                window(0, 0, top - 0.2, 0.561, 0.228, 3, 1, 0.78)
            if s == 1:
                drum(-0.454, -0.109, 0.096, COPPER, 0.122, 0.329)
                drum(0.499, -0.097, 0.096, CHAR, 0.096, 0.342)
            else:
                pipe((0.557, -0.097, 0.15), (0.557, -0.097, 1.062))
    if level == 1 and region in (0, 1):
        # Inset the edge of each plank to break up large flat faces.
        for side in BOTH:
            with at(0.786 * side, 0.066, 0, rz=side * pi / 2):
                for j in range(10):
                    y = -0.59 + j * 0.132
                    if abs(y) > 0.32:
                        box(y, -0.003, 0.586, 0.126, 0.025, 0.989, tint(panel, uniform(0.72, 1.1)))
                    else:
                        box(y, -0.003, 0.295, 0.126, 0.025, 0.386, tint(panel, uniform(0.72, 1.1)))
        for s in BOTH:
            box(s * 0.394, -0.63, 0.334, 0.748, 0.037, 0.044, ASH)
    window(-0.386, -0.618, 0.706, 0.426, 0.314, 2)
    door(0.23, -0.622, 0.12, 0.47, 0.794)
    steps(0.233, -0.716, 0, 0.653, 0.127, 2, W)
    lamp(-0.036, -0.704, 0.904, 1.42, 0.658)
    window(0.189, 0.752, 0.74, 0.734, 0.274, 4)
    box(0.16, 0.754, 0.665, 0.76, 0.061, 0.522, IRON)
    for j in range(5):
        box(-0.151 + 0.153 * j, 0.784, 0.692, 0.119, 0.106, 0.365, W)
    if level > 1:
        for i in BOTH:
            window(0.358 * i, -0.62, top - 0.2, 0.48, 0.232, 3, 1, 0.84)
        if level == 3:
            drum(-0.483, 0.413, top + 0.17, TEAL, 0.219, 0.432)
    if region == 2 and level == 1:
        box(0, 0.066, top + 0.035, 1.69, 1.54, 0.095, STONE)
        with at(-0.414, 0.054, top + 0.26, rx=0.32):
            box(0, 0, 0, 0.712, 1.135, 0.051, CHAR)
            box(0, 0, 0.029, 0.692, 1.077, 0.008, BLUE)
            for i in range(6):
                box(0, i * 0.2 - 0.5, 0.034, 0.694, 0.011, 0.01, STEEL)
        drum(0.45, 0.398, top + 0.076, COPPER, 0.249, 0.422)
    else:
        for s in BOTH:
            face(
                [
                    (-0.78, 0.067 + s * 0.67, top),
                    (0.78, 0.067 + s * 0.67, top),
                    (0, 0.067 + s * 0.67, top + 0.39),
                ],
                trim,
            )
        with at(0, 0.072, top, rz=pi / 2):
            roof(1.618, 1.793, 0, 0.412, TIN if not region else [None, CHALK, TIN, IRON][region], 3)
        flue(0.391, 0.414, top + 0.034, 0.125, 0.699, True)
    ribbed(-0.056, -0.724, 1.087, 1.514, 0.396, 0.351, COPPER if region == 2 else TIN, 3, ribs=8)
    for s in BOTH:
        box(-0.062 + s * 0.652, -0.892, 0.566, 0.044, 0.048, 0.974, W)
        bar((-0.062 + s * 0.652, -0.914, 0.658), (-0.062 + s * 0.49, -0.914, 0.926), 0.041, trim)
    light(-0.03, -0.841, 0.881, 0.615, 1.28)
    for i in range(4):
        for j in range(min(3, 5 - i)):
            x = -0.526 + 0.116 * j + 0.053 * i
            tube((x, -0.737, 0.199 + i * 0.106), (x, -1.012, 0.199 + i * 0.106), 0.056, W, 7)
    if region != 2 or level > 1:
        meta(smoke=[0.391, top + 0.717, -0.414])
    meta(lamps=[-0.037, 0.908, 0.78, 0.856, 0.748, -0.07])
    finish()


def greens(x, y, z, w, d, rows=3, plants=5):
    with at(x, y, z):
        box(0, 0, 0.084, w, d, 0.168, ASH)
        box(0, 0, 0.171, w - 0.065, d - 0.054, 0.025, (W, 0.38, 0.32, 0.26))
        for s in BOTH:
            box(s * w * 0.471, 0, 0.178, 0.039, d, 0.053, W)
        for i in range(rows):
            for j in range(plants):
                h = uniform(0.224, 0.446)
                with at(
                    w * ((i + 0.5) / rows - 0.5), d * ((j + 0.5) / plants - 0.5), 0.181, rz=uniform(0, tau)
                ):
                    stalk = (CLOTH, 0.82, 1.22, 0.64)
                    box(0, 0, h / 2, 0.018, 0.02, h, stalk)
                    for n in range(7):
                        with at(z=h * (n + 0.36) / 7, rz=2.4 * n):
                            q = uniform(0.079, 0.143)
                            leaf = choice(
                                [
                                    stalk,
                                    (CHALK, 0.28, 0.52, 0.09),
                                    (OCHRE, 0.49, 0.65, 0.26),
                                    (CHALK, 0.33, 0.63, 0.23),
                                ]
                            )
                            face(
                                [
                                    (0, 0, 0),
                                    (0.66 * q, -0.041, 0.072),
                                    (q, 0.014, 0.09),
                                    (0.49 * q, 0.044, 0.047),
                                ],
                                leaf,
                            )
                            if n == 4 and uniform(0, 1) > 0.48:
                                cyl(0.034, 0, 0, 0.032, 0.052, choice([RED, OCHRE]), 5, 0.025)


def farm(region=0, level=1):
    start("b2" + ("r" + str(region) if region else "") + ("t2" if level > 1 else ""))
    border = [CHAR, BLUE, BRICK, BRICK][region]
    metal = STEEL if level == 1 else CHALK
    footing(1.778, 1.815, 0.093)
    for i in BOTH:
        box(0.751 * i, 0.03, 0.214, 0.137, 1.662, 0.307, border)
        box(0.752 * i, 0.039, 0.395, 0.147, 1.758, 0.06, STONE)
        box(0.555 * i, -0.759, 0.215, 0.456, 0.139, 0.296, border)
        greens(i * 0.473, 0.006, 0.155, 0.419, 1.422, 2)
        with at(rz=(i + 1) * pi / 2):
            for j in range(6):
                x = -0.765 + j * 0.306
                if i == 1 or j not in (2, 3):
                    box(x, -0.767, 0.631, 0.029, 0.036, 1.011, metal)
                bar((-0.773, x, 1.108), (0, x, 1.552), 0.034, metal)
            for z in (1.11, 0.745):
                if i == 1 or z > 1:
                    box(0, -0.773, z, 1.625, 0.047, 0.038, metal)
            box(-0.385, 0, 1.334, 0.033, 1.599, 0.041, metal)
        cyl(0.523 * i, 0, 1.21, 0.015, 0.051, AMBER)
        light(0.536 * i, 0, 0.949, 1.236, 1.054)
    for s in BOTH:
        for i in range(6):
            box(0.769 * s, i * 0.306 - 0.766, 0.68, 0.038, 0.038, 0.876, metal)
        box(0.765 * s, 0, 0.739, 0.041, 1.561, 0.029, metal)
        box(0.766 * s, 0, 1.112, 0.055, 1.632, 0.056, metal)
    # The ridge runs down the length of the glasshouse.
    for i in BOTH:
        box(i * 0.251, -0.807, 0.578, 0.047, 0.047, 0.988, IRON)
        lamp(i * 0.773, -0.804, 0.99, 0.84, 0.72)
    box(0, -0.812, 1.077, 0.57, 0.046, 0.077, ASH)
    box(0, -0.816, 1.233, 0.236, 0.042, 0.216, IRON)
    for j in range(5):
        box(0, -0.848, 1.169 + j * 0.035, 0.199, 0.037, 0.021, STEEL)
    steps(0, -0.754, 0, 0.514, 0.166, 2, W)
    box(0, 0, 1.569, 0.075, 1.659, 0.058, STEEL)
    for s in BOTH:
        for r in BOTH:
            with at(0.414 * s, 0.397 * r, 1.149):
                box(0, 0, 0.069, 0.09, 0.447, 0.041, IRON)
                tube((0, -0.214, 0.017), (0, 0.214, 0.017), 0.024, AMBER, 7)
                light(0, 0, -0.106, 1.126, 1.71)
    drum(0.909, 0.601, 0, TEAL, 0.153, 0.598)
    pipe((0.888, 0.595, 0.612), (0.885, 0.598, 1.135), 0.029)
    pipe((0.886, 0.595, 1.136), (0.682, 0.595, 1.138), 0.027)
    if level > 1:
        flue(-0.78, 0.45, 0, 0.119, 1.671)
        for i in range(3):
            crate(-0.826, i * 0.275 - 0.477, 0, 0.248, 0.27, 0.377)
    if region == 2:
        ribbed(-0.11, -0.799, 1.192, 1.654, 0.879, 0.15, (CLOTH, 1.39, 0.693, 0.451))
    if region == 3:
        for j in range(8):
            cyl(0.789, -0.618 + 0.181 * j, 1.07, 0.097, 0.238, GREEN, 6, 0.016)
    meta(lamps=[-0.768, 0.993, 0.89, 0.768, 0.993, 0.89, 0.28, 1.18, -0.08])
    finish()


def glass():
    # A separate alpha-blended skin keeps the vegetables visible inside.
    start("glass")
    g = (IRON, 0.37, 0.53, 0.62, 0.403)
    for s in BOTH:
        with at(rz=(s + 1) * pi / 2):
            face(
                [
                    (-0.755, -0.766, 1.105),
                    (0.755, -0.766, 1.105),
                    (0.755, -0.766, 0.385),
                    (-0.755, -0.766, 0.385),
                ],
                g,
            )
            face(
                [(-0.766, -0.766, 1.108), (-0.766, 0.766, 1.108), (0, 0.766, 1.552), (0, -0.766, 1.552)], g
            )
            face(
                [
                    (-0.765, -0.766, 0.397),
                    (-0.765, 0.766, 0.397),
                    (-0.765, 0.766, 1.108),
                    (-0.765, -0.766, 1.108),
                ],
                g,
            )
            face([(-0.765, -0.766, 1.108), (0.765, -0.766, 1.108), (0, -0.766, 1.552)], g)
    finish(False)


def mill(level=1):
    start("b3" if level == 1 else "b3t2")
    footing(1.793, 1.715, 0.074, CHAR)
    box(0, 0.694, 0.536, 1.593, 0.138, 1.081, ASH)
    box(-0.784, 0, 0.537, 0.083, 1.384, 1.08, W)
    box(0.775, 0.256, 0.498, 0.072, 0.793, 1, TIN)
    for s in BOTH:
        box(s * 0.777, -0.674, 0.566, 0.082, 0.083, 1.128, W)
        bar((s * 0.78, -0.674, 0.747), (s * 0.452, -0.674, 1.08), 0.067, W)
        bar((s * 0.78, -0.674, 1.055), (0, -0.674, 1.546), 0.062, W)
        lamp(s * 0.686, -0.677, 0.897, 0.93, 0.73)
    box(0, -0.68, 1.082, 1.673, 0.064, 0.086, W)
    box(0, 0, 0.447, 1.16, 0.54, 0.086, IRON)
    box(0, 0, 0.247, 0.946, 0.395, 0.371, ASH)
    tube((0, -0.09, 0.492), (0, -0.141, 0.492), 0.279, STEEL, 24)
    for i in range(20):
        with at(0, -0.112, 0.491, ry=i * pi / 10):
            face([(-0.047, 0, 0.266), (0.046, 0, 0.268), (-0.011, 0, 0.316)], STEEL)
    tube((0, -0.129, 0.49), (0, -0.169, 0.49), 0.074, DARK)
    with at(rz=pi / 2):
        roof(1.796, 1.892, 1.059, 0.516, TIN, 3)
    flue(0.492, 0.514, 1.108, 0.093, 0.747, level > 1)
    for i in range(3):
        for j in range(4 - i):
            x = -0.871 + 0.169 * j + 0.082 * i
            h = 0.16 + i * 0.142
            tube((x, -0.059, h), (x, uniform(-0.977, -0.882), h), 0.082, ASH, 8)
            tube((x, -0.978, h), (x, -0.988, h), 0.068, W, 8)
    for i in range(6):
        for j in range(3):
            box(
                0.129 + 0.252 * j,
                -0.77 + uniform(-0.05, 0.047),
                0.127 + i * 0.055,
                0.241,
                0.47,
                0.049,
                tint(W, 1.27),
            )
    for i in BOTH:
        box(0.362 + 0.233 * i, -0.786, 0.244, 0.046, 0.592, 0.448, ASH)
    if level > 1:
        box(0.072, 0.734, 1.351, 0.457, 0.284, 0.536, IRON)
        flue(-0.373, 0.555, 1.218, 0.086, 0.659)
        cable((0.493, 0.519, 1.702), (-0.335, 0.55, 1.613), 0.096, 0.017)
    light(0, -0.239, 0.798, 0.936, 1.21)
    meta(smoke=[0.492, 1.863, -0.514], lamps=[-0.685, 0.897, 0.76, 0.683, 0.897, 0.76])
    finish()
