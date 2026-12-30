"""Shelters for the expedition crew, medical tents and logistics."""

from math import cos, pi, sin

from details import (
    aerial,
    crate,
    dish,
    door,
    drum,
    flue,
    footing,
    hazard,
    ladder,
    lamp,
    railing,
    ribbed,
    roof,
    steps,
    window,
)
from kit import (
    AMBER,
    ASH,
    BLACK,
    BOTH,
    CHALK,
    CHAR,
    CLOTH,
    COPPER,
    GREEN,
    IRON,
    OCHRE,
    RED,
    STEEL,
    STONE,
    TEAL,
    TIN,
    V,
    W,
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
    meta,
    start,
    tint,
    uniform,
)


def hall(w, d, height, radius, m):
    """Corrugated half-cylinder or stretched medical canvas."""
    steps = 22
    for i in range(steps):
        lo = i * pi / steps
        hi = (i + 1) * pi / steps
        a = V((w * cos(lo), 0, height + sin(lo) * radius))
        b = V((w * cos(hi), 0, height + sin(hi) * radius))
        end = Y * d
        face([a - end, a + end, b + end, b - end], tint(m, uniform(0.91, 1.091)))
        for s in BOTH:
            face([(0, d * s, height), a + end * s, b + end * s], m)
            bar(a + end * s, b + end * s, 0.021, ASH)
        for rib in [-0.31, 0.33]:
            bar(a + end * rib, b + end * rib, 0.025, STEEL)
    box(0, 0, height * 0.5, 2 * w, d * 2, height, m)
    for s in BOTH:
        box(s * w, 0, height, 0.047, d * 2, 0.053, STEEL)


def barracks():
    start("b15")
    footing(1.589, 1.798)
    hall(0.723, 0.831, 0.691, 0.615, CLOTH)
    door(0, -0.841, 0.16, 0.533, 0.761)
    steps(0, -0.942, 0, 0.712, 0.164, 2)
    lamp(0, -0.868, 1.007, 1.21, 0.653)
    window(0, 0.85, 0.569, 0.603, 0.271, 3, 2, 0.72)
    flue(0.372, 0.448, 1.032, 0.083, 0.437)
    for s in BOTH:
        with at(0.729 * s, 0, rz=s * pi / 2):
            for j in [-1, 0, 1]:
                window(0.518 * j, -0.004, 0.438, 0.271, 0.224, 2, 2, 0.95)
                crate(0.467 * j, -0.119, 0.035, 0.343, 0.219, 0.209, CLOTH)
        for j in range(3):
            box(0.541 * s, -0.938, 0.083 + 0.098 * j, 0.333, 0.193, 0.116, CLOTH, True)
    cyl(-0.784, -0.864, 0.018, 0.019, 1.661, STEEL, 8)
    meta(
        flag=[-0.784, 1.257, 0.864],
        smoke=[0.372, 1.47, -0.448],
        lamps=[0, 1.01, 0.944, 0.789, 0.44, -0.016],
    )
    finish()


def hospital():
    start("b27")
    footing(1.637, 1.518, 0.071, CHAR)
    box(0, 0, 0.44, 1.546, 1.331, 0.78, CHALK)
    for s in BOTH:
        with at(rz=pi if s == 1 else 0):
            with at(0, -0.383, 1.081, rx=0.58):
                box(0, 0, 0, 1.739, 0.951, 0.062, CHALK)
                box(0, 0, 0.034, 0.461, 0.154, 0.016, (CHALK, 0.116, 0.358, 0.228))
                box(0, 0, 0.051, 0.16, 0.47, 0.019, (CHALK, 0.116, 0.358, 0.228))
                for i in BOTH:
                    box(0.76 * i, 0, 0.04, 0.017, 0.919, 0.017, ASH)
            for i in [-1, 0, 1]:
                bar((i * 0.739, -0.682, 0.82), (i * 0.75, -0.758, 0.11), 0.029, ASH)
                if i:
                    cable((i * 0.746, -0.748, 0.823), (i * 0.809, -0.964, 0.04), 0.034, 0.014)
        with at(0.771 * s, 0, rz=s * pi / 2):
            face([(-0.722, 0, 0.798), (0.724, 0, 0.798), (0, 0, 1.356)], CHALK)
            for j in BOTH:
                window(0.361 * j, -0.018, 0.508, 0.344, 0.251, 2, 2, 1, ASH)
    window(-0.459, -0.672, 0.509, 0.297, 0.213, 2, 2, 0.95, ASH)
    window(0.459, -0.672, 0.509, 0.297, 0.213, 2, 2, 0.95, ASH)
    box(0, -0.678, 0.436, 0.484, 0.047, 0.73, BLACK)
    box(0, -0.717, 0.416, 0.391, 0.055, 0.611, (1, 0.816, 0.48, 0.161, 0.856))
    ribbed(0, -0.801, 0.899, 0.564, 0.422, 0.33, CHALK, 2, ribs=4)
    for i in BOTH:
        bar((i * 0.253, -0.722, 0.77), (i * 0.269, -0.981, 0.067), 0.028, ASH)
    light(0, -0.869, 0.44, 0.761, 1.154)
    drum(0.836, -0.54, 0, CHALK, 0.11, 0.287)
    crate(-0.633, 0.811, 0.05, 0.478, 0.218, 0.323, TEAL)
    for j in BOTH:
        with at(0.513 * j, -0.842, 0.076):
            box(0, 0, 0.167, 0.246, 0.416, 0.057, CLOTH)
            for s in BOTH:
                box(0.109 * s, 0, 0.142, 0.018, 0.487, 0.021, STEEL)
                for r in BOTH:
                    box(0.102 * s, 0.171 * r, 0.083, 0.019, 0.021, 0.163, IRON)
    meta(lamps=[0, 0.638, 0.792, 0.802, 0.502, 0.362, -0.458, 0.499, 0.692])
    finish()


def trading():
    start("b12")
    footing(1.814, 1.779)
    box(-0.118, 0.341, 0.572, 1.217, 0.876, 1.022, W)
    with at(-0.111, 0.361, 1.031):
        roof(1.431, 1.019, 0, 0.244, TIN, 3)
    door(0.183, -0.102, 0.131, 0.422, 0.681, ASH)
    window(-0.388, -0.112, 0.609, 0.432, 0.283)
    with at(0.494, 0.358, rz=pi / 2):
        window(0, 0, 0.695, 0.421, 0.249)
    for i in BOTH:
        box(-0.274 + 0.557 * i, -0.813, 0.502, 0.045, 0.051, 1.017, ASH)
        lamp(-0.272 + 0.557 * i, -0.793, 0.822, 1.019, 0.613)
    # Sagging, sewn market sail and string lights.
    for i in range(12):

        def corner(j, k):
            u = j / 12
            return (-0.845 + 1.164 * u, -0.09 - 0.771 * k, 1.051 - 0.044 * k - 0.131 * sin(pi * u))

        face([corner(i, 0), corner(i + 1, 0), corner(i + 1, 1), corner(i, 1)], tint(RED, 0.876))
        a = V(corner(i, 1))
        b = V(corner(i + 1, 1))
        face([a, b, b - Z * 0.091, a - Z * 0.091], RED if i % 3 else CHALK)
        if i % 2 == 1:
            cyl(a.x, -0.868, a.z - 0.129, 0.017, 0.041, AMBER, 6)
    light(-0.227, -0.72, 0.794, 0.928, 1.487)
    for x in [-0.619, -0.364, -0.103, 0.143]:
        crate(x, -0.669, 0.141, 0.208, 0.302, 0.219)
        for i in range(3):
            for j in range(3):
                cyl(
                    x - 0.059 + i * 0.061,
                    -0.748 + j * 0.078,
                    0.371,
                    0.036,
                    0.053,
                    choice([GREEN, RED, OCHRE]),
                    5,
                    0.023,
                )
    for i in range(3):
        crate(0.633, 0.49 - i * 0.374, 0.131, 0.364, 0.332, 0.29, CLOTH)
    drum(0.643, -0.539, 0.113, COPPER, 0.159)
    aerial(0.382, 0.622, 1.137, 0.529)
    meta(lamps=[-0.287, 0.854, 0.752, -0.787, 0.77, 0.852, 0.267, 0.818, 0.855])
    finish()


def depot():
    start("b26")
    footing(1.884, 1.776, 0.119)
    box(-0.113, 0.475, 0.539, 1.492, 0.719, 0.851, IRON)
    with at(-0.117, 0.451, 0.921):
        roof(1.697, 0.917, 0, 0.217, TIN, 3)
    door(-0.318, 0.091, 0.139, 0.806, 0.753, W, True)
    lamp(0.266, 0.072, 0.794, 1.21, 0.733)
    lamp(-0.799, 0.063, 0.791, 1.13, 0.685)
    with at(0.627, 0.46, rz=pi / 2):
        window(0, 0, 0.561, 0.459, 0.239)
    for i in range(3):
        for j in range(2):
            crate(
                -0.656 + i * 0.409,
                -0.273 - 0.374 * j,
                0.134,
                0.377,
                0.337,
                0.306,
                GREEN if (i + j) % 2 else W,
            )
            if not i or (j == 0 and i == 2):
                crate(-0.648 + i * 0.409, -0.272 - 0.371 * j, 0.462, 0.372, 0.336, 0.244, ASH)
        drum(0.694, -0.756 + 0.312 * i, 0.128, IRON if i % 2 else TEAL, 0.14, 0.46)
    box(0.41, -0.861, 0.232, 0.542, 0.053, 0.195, CHAR)
    hazard(0.412, -0.903, 0.237, 0.473, 0.087)
    box(-0.813, -0.787, 0.775, 0.039, 0.04, 1.395, IRON)
    box(-0.813, -0.777, 1.457, 0.223, 0.169, 0.123, STEEL)
    box(-0.813, -0.852, 1.459, 0.159, 0.045, 0.069, AMBER)
    meta(lamps=[-0.812, 1.461, 0.89, 0.254, 0.792, -0.023])
    finish()


def tenement(level=1):
    start("b39" + ("t" + str(level) if level > 1 else ""))
    floors = 3 + (level == 3)
    top = 0.12 + 0.686 * floors
    footing(1.732, 1.71)
    for i in range(floors):
        with at(z=0.118 + i * 0.686):
            box(0, 0, 0.333, 1.489, 1.369, 0.678, [TIN, STONE, STONE][level - 1])
            box(0, 0, 0.669, 1.597, 1.449, 0.087, CHAR)
            for j in range(4):
                with at(rz=pi / 2 * j):
                    y = -0.681 - 0.059 * (j % 2)
                    for k in range(3):
                        x = (k - 1) * 0.474
                        if i == 0 and k == 1 and j % 2 == 0:
                            continue
                        window(x, y, 0.369, 0.237, 0.257, 2, 2, choice([0.957, 0.86, 0.707, 0]), STEEL)
                    if i and (i + j) % 2:
                        box(0.099, y - 0.105, 0.134, 0.633, 0.226, 0.056, IRON)
                        railing((-0.216, y - 0.198, 0.156), (0.419, y - 0.198, 0.156), 0.167)
                    if j % 2 == 0 and i == 0:
                        door(0, y, 0.004, 0.379, 0.544)
                        steps(0, y - 0.11, -0.112, 0.419, 0.132, 2)
    ladder(0.196, 0.834, 0.144, top + 0.171, 0.223)
    for s in BOTH:
        railing((-0.707, s * 0.647, top + 0.037), (0.709, s * 0.647, top + 0.037), 0.16)
        box(-0.723 * s, -0.72, top * 0.5, 0.043, 0.063, top, STEEL)
    drum(0.387, 0.284, top + 0.074, COPPER, 0.207, 0.399)
    if level > 1:
        drum(-0.186, 0.326, top + 0.074, TEAL, 0.192, 0.398)
        dish(-0.388, -0.28, top + 0.073, 0.751, -0.349)
    else:
        flue(-0.335, -0.317, top, 0.119, 0.362)
    box(0.217, -0.307, top + 0.148, 0.319, 0.344, 0.171, IRON)
    lamp(0.332, -0.698, 0.75, 0.941, 0.577)
    meta(lamps=[0.332, 0.752, 0.759, 0.747, 1.186, -0.451, -0.462, top - 0.218, 0.685])
    finish()
