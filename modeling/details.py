"""Shared architectural and industrial details. Front faces south (-Y)."""

import math
from itertools import pairwise
from math import cos, pi, sin, tau

from kit import (
    AMBER,
    ASH,
    BEACON,
    BLACK,
    BOTH,
    BRICK,
    BULB,
    CHALK,
    CHAR,
    CLOTH,
    COPPER,
    DARK,
    IRON,
    OCHRE,
    RED,
    STEEL,
    STONE,
    TIN,
    V,
    W,
    X,
    Y,
    Z,
    at,
    bar,
    box,
    cable,
    cyl,
    face,
    finish,
    hoop,
    light,
    meta,
    ring,
    start,
    tint,
    tube,
    uniform,
)


def ribbed(x, y, z, w, d, angle, m=TIN, sheets=3, overhang=0.02, ribs=10):
    """Patched overlapping zinc with real valleys, high ribs and a wavy lip."""
    with at(x, y, z, rx=angle):
        for i in range(sheets):
            width = w / sheets
            a = -w * 0.5 + width * i
            end = d / 2 + uniform(-overhang, overhang)
            t = tint(m, uniform(0.86, 1.13))
            uv = _uv_local(t, width, d)
            for step in range(ribs * 2):
                u = step / (ribs * 2)
                v = (step + 1) / (ribs * 2)
                z0 = (0.008 if step % 2 else -0.004) + 0.003 * (i % 2)
                z1 = (0.004 - z0) + 0.006 * (i % 2)
                x0 = a + width * u
                x1 = a + width * v
                face([(x0, -end, z0), (x1, -end, z1), (x1, d / 2, z1), (x0, d / 2, z0)], t, uv(u, v))
                bar((x0, -end, z0), (x1, -end, z1), 0.009, COPPER, 0.012)
            if i > 0:
                box(a, 0, 0.011, 0.017, d, 0.014, ASH)
            for s in BOTH:
                cyl(a + width * 0.18, s * d * 0.39, 0.005, 0.009, 0.012, STEEL, 5)


def _uv_local(m, w, h):
    from kit import _uv

    uv = _uv(m, (w, h))

    def section(a, b):
        u, v = uv[0]
        r, s = uv[2]
        l = u + (r - u) * a
        h = u + (r - u) * b
        return [(l, v), (h, v), (h, s), (l, s)]

    return section


def roof(w, d, z, rise, m=TIN, sheets=3):
    """Pitch on both sides with exposed rafters, ridge cap and torn edges."""
    hyp = math.hypot(d * 0.5, rise)
    angle = math.atan2(rise, d * 0.5)
    for side in BOTH:
        with at(rz=pi if side > 0 else 0):
            y = -d * 0.25
            h = z + rise * 0.5
            ribbed(0, y, h, w, hyp, angle, m, sheets, ribs=max(4, round(w / sheets * 17)))
            with at(0, y, h, rx=angle):
                box(0, 0, -0.032, w - 0.015, hyp - 0.03, 0.034, ASH)
                box(0, -hyp * 0.5 + 0.068, -0.07, w - 0.024, 0.058, 0.06, W)
                for i in BOTH:
                    box((w * 0.5 - 0.06) * i, 0, -0.067, 0.047, hyp - 0.025, 0.078, W)
    bar((-w / 2, 0, z + rise + 0.009), (w / 2, 0, z + rise + 0.009), 0.062, COPPER, 0.04)


def lamp(x, y, z, power=0.87, scale=1):
    """Caged wall lamp and bracket."""
    light(x, y - 0.1 * scale, z, 0.55 * scale, power)
    with at(x, y, z, scale=scale):
        box(0, -0.03, 0.135, 0.13, 0.17, 0.042, IRON)
        cyl(0, -0.106, -0.09, 0.068, 0.17, AMBER, 8)
        for s in BOTH:
            ring(0, -0.106, 0.08 * s, 0.082, 0.029, DARK, 8)
            box(0.046 * s, -0.162, 0, 0.009, 0.011, 0.17, IRON)
        cyl(0, -0.106, 0.09, 0.104, 0.05, IRON, 8, 0.066)
        cyl(0, -0.106, -0.126, 0.065, 0.039, IRON, 8)
        ring(0, -0.106, 0.008, 0.071, 0.009, COPPER, 8)


def searchlamp():
    # Rotates about its trunnion. The brass grille and focus lens cast
    # separate silhouettes inside the circular hood.
    start("searchlamp")
    tube((0, 0.14, 0), (0, -0.076, 0), 0.098, IRON, 20, 0.155)
    tube((0, 0.155, 0), (0, 0.041, 0), 0.071, DARK, 16)
    for i in range(3):
        tube((0, 0.049 * i, 0), (0, 0.049 * i + 0.009, 0), 0.136 - 0.015 * i, STEEL, 16)
    tube((0, -0.064, 0), (0, -0.144, 0), 0.156, COPPER, 24, 0.17, False)
    tube((0, -0.074, 0), (0, -0.146, 0), 0.148, DARK, 24, 0.149, False)
    tube((0, -0.091, 0), (0, -0.106, 0), 0.143, AMBER, 24)
    tube((0, -0.106, 0), (0, -0.114, 0), 0.078, BULB, 16)
    hoop((0, -0.143, 0), (0, 1, 0), 0.16, 0.022, STEEL, 24)
    for a in range(10):
        with at(ry=a * tau / 10):
            bar((0, -0.123, 0.039), (0, -0.136, 0.151), 0.009, CHAR)
            tube((0, -0.148, 0.16), (0, -0.162, 0.16), 0.008, IRON, 5)
    hoop((0, -0.128, 0), (0, 1, 0), 0.067, 0.01, IRON, 12)
    for s in BOTH:
        box(s * 0.158, 0, -0.081, 0.027, 0.053, 0.242, IRON)
        tube((s * 0.142, 0, 0), (s * 0.182, 0, 0), 0.034, STEEL, 10)
    box(0, 0, -0.193, 0.33, 0.062, 0.027, DARK)
    cyl(0, 0, -0.24, 0.039, 0.055, STEEL)
    light(0, -0.17, 0.018, 0.37, 1.43)
    meta(muzzle=[0, 0, 0.16])
    finish()


def ladder(x, y, z, end, w=0.22, side=0.025):
    for s in BOTH:
        box(x + w * s / 2, y, (end + z) / 2, side, side * 1.3, end - z, ASH)
    for i in range(round((end - z) / 0.145)):
        box(x, y - side * 0.63, z + 0.077 + i * 0.145, w + side, 0.023, 0.022, W)


def bolt(x, y, z, size=0.012):
    tube((x, y, z), (x, y - 0.012, z), size, STEEL, 6)


def sandbag(x, y, z, w=0.33, d=0.173, h=0.107):
    """Sagging hessian with pinched ends and a stitched welt at the shoulder."""
    warm = (CLOTH, 1.68, 1.35, 1.14)
    cloth = tint(warm, uniform(0.86, 1.11))
    with at(x, y, z, rz=uniform(-0.065, 0.065), rx=uniform(-0.04, 0.04)):
        rows = []
        for u, r in [(-0.54, 0.53), (-0.41, 0.93), (0.04, 1), (0.413, 0.914), (0.537, 0.48)]:
            bow = uniform(-0.018, 0.018)
            row = []
            for v, b in [
                (-0.86, -0.65),
                (-0.99, 0.063),
                (-0.85, 0.75),
                (-0.21, 0.993),
                (0.76, 0.835),
                (0.972, 0.08),
                (0.788, -0.667),
                (0.044, -1),
            ]:
                row.append(
                    (
                        w * (u + uniform(-0.014, 0.014)),
                        d * (r * v * 0.5 + bow),
                        h * (r * b * 0.5 + 0.08 * abs(u)),
                    )
                )
            rows.append(row)
        for l, r in pairwise(rows):
            for k in range(8):
                j = (k + 1) % 8
                face([l[k], r[k], r[j], l[j]], cloth)
        for row in [rows[0], rows[-1][::-1]]:
            for i in range(1, 7):
                face([row[0], row[i], row[i + 1]], cloth)
        bar((-0.471 * w, -d * 0.446, 0), (0.454 * w, -d * 0.461, h * 0.046), h * 0.047, tint(cloth, 0.69))


def lattice(w, b, z, h, t=0.08, levels=2, material=W, feet=True):
    """Square tapered trestle with crossbucks and iron tie plates."""
    for i in range(4):
        with at(rz=i * pi / 2):
            bar((-b, -b, z), (-w, -w, z + h), t, material)
            if feet:
                with at(-b, -b, z, rz=uniform(-0.06, 0.06)):
                    box(0, 0, 0.06, t * 1.96, t * 1.92, 0.12, STONE)
                    box(0, 0, 0.135, t * 1.26, t * 1.26, 0.074, IRON)
            for j in range(levels):
                v0 = z + (h * j / levels) + (0.15 if j == 0 and feet else 0.037)
                v1 = z + h * (j + 1) / levels - 0.05
                r0 = b + (w - b) * (v0 - z) / h
                r1 = b + (w - b) * (v1 - z) / h
                for s in BOTH:
                    a = s * t * 0.27
                    bar(
                        (-s * r0, -r0 + a, v0),
                        (s * r1, -r1 + a, v1),
                        t * 0.44,
                        tint(material, uniform(0.85, 1.13)),
                        t * 0.65,
                    )
                box(0, -r1 - t * 0.19, v1, 2 * r1 + t * 0.92, t * 0.55, t * 0.89, material)
                box(-r1, -r1, v1, t * 1.6, t * 1.57, t * 1.15, IRON)
                bolt(-r1, -r1 - t * 0.8, v1, t * 0.14)


def lookout():
    start("b42")
    lattice(0.469, 0.549, 0, 1.92, 0.101, material=tint(W, 1.163))
    box(0, 0, 1.913, 1.12, 1.13, 0.096, ASH)
    for i in range(10):
        box(i * 0.105 - 0.472, 0, 1.971, 0.102, 1.065, 0.022, tint(W, uniform(0.83, 1.07)))
    for i in range(4):
        with at(rz=i * pi / 2):
            box(-0.462, -0.46, 2.389, 0.073, 0.076, 0.963, tint(W, 1.03), True)
            box(0, -0.512, 2.346, 1.06, 0.054, 0.044, W, True)
            for s in BOTH:
                bar((0.461 * s, -0.459, 2.657), (0.269 * s, -0.459, 2.839), 0.056, ASH)
            boards = 3 if i in (0, 2) else 2
            for k in range(boards):
                with at(0, -0.514, 2.017 + 0.09 * k, ry=uniform(-0.013, 0.013)):
                    box(
                        0,
                        0,
                        0,
                        1.046 + uniform(-0.023, 0.023),
                        0.036,
                        0.083,
                        tint(W, uniform(0.91, 1.18)),
                        True,
                    )
                    for s in BOTH:
                        bolt(s * 0.457, -0.016, 0, 0.009)
            if i == 1:
                box(0, -0.514, 2.234, 1.057, 0.028, 0.036, ASH)
            box(0, -0.536, 2.144, 0.034, 0.049, 0.409, ASH, True)
            box(-0.493, -0.532, 2.136, 0.047, 0.038, 0.421, ASH)
            box(-0.493, -0.537, 1.957, 0.082, 0.043, 0.074, IRON)
            box(0, -0.46, 2.853, 1.056, 0.076, 0.084, W)
    ladder(0.19, -0.568, 0, 2.328, 0.205)
    lamp(0.44, -0.31, 2.709, 1.49, 0.72)
    # Scope on the opposite side from the searchlight.
    for i in BOTH:
        bar((-0.21 + i * 0.12, -0.447, 2.249), (-0.209, -0.407, 2.527), 0.026, IRON)
    tube((-0.218, -0.607, 2.495), (-0.194, -0.318, 2.555), 0.044, STEEL, 10, 0.068)
    tube((-0.194, -0.322, 2.555), (-0.186, -0.274, 2.565), 0.073, DARK)
    tube((-0.218, -0.642, 2.489), (-0.218, -0.592, 2.501), 0.056, IRON)
    tube((-0.218, -0.647, 2.489), (-0.218, -0.642, 2.489), 0.043, BLACK)
    cyl(0.37, -0.16, 1.98, 0.039, 0.285, IRON)
    light(0.575, -0.215, 2.46, 0.86, 1.41)
    cable((-0.443, 0.43, 2.794), (0.456, -0.432, 2.779), 0.206, 0.014)
    roof(1.29, 1.245, 2.857, 0.152)
    meta(lens=[0.37, 2.5, 0.16], lamps=[0.44, 2.709, 0.389])
    finish()


def window(x, y, z, w, h, cols=3, rows=2, lit=1, trim=IRON):
    """Recessed transom with a drip edge, metal glazing bars and varied panes."""
    with at(x, y, z):
        box(0, 0, 0, w + 0.062, 0.052, h + 0.067, trim)
        box(0, -0.031, 0, w + 0.018, 0.019, h + 0.018, BLACK)
        for i in range(cols):
            v = -w / 2 + (i + 0.5) * w / cols
            for j in range(rows):
                u = -h / 2 + (j + 0.5) * h / rows
                energy = uniform(0.76, 1.0) * lit
                pane = (
                    (1, 1, uniform(0.462, 0.723), uniform(0.105, 0.24), energy)
                    if lit
                    else (IRON, 0.38, 0.52, 0.63)
                )
                box(v, -0.04, u, w / cols - 0.018, 0.016, h / rows - 0.016, pane)
        for i in BOTH:
            box(0, -0.03, i * (h / 2 + 0.023), w + 0.106, 0.094, 0.043, tint(trim, 1.154))
        if lit:
            light(0, -0.112, 0, 0.55 * w + 0.2, 0.86 * lit)


def door(x, y, z, w=0.57, h=0.91, m=ASH, paired=False):
    with at(x, y, z):
        box(0, 0, h / 2, w + 0.12, 0.072, h + 0.075, CHAR)
        box(0, -0.051, h / 2, w, 0.064, h, DARK)
        n = 8 if paired else 5
        for i in range(n):
            box(
                -w / 2 + w * (i + 0.5) / n,
                -0.087,
                h / 2,
                w / n - 0.008,
                0.032,
                h - 0.019,
                tint(m, uniform(0.82, 1.16)),
            )
        for s in BOTH:
            box(0, -0.111, h * (0.5 + s * 0.363), w, 0.027, 0.061, IRON)
            box(s * (w * 0.5 + 0.029), -0.054, h / 2, 0.057, 0.09, h, STEEL)
            if paired:
                box(s * 0.021, -0.11, h / 2, 0.035, 0.028, h - 0.07, DARK)
                box(s * 0.058, -0.136, h * 0.4, 0.022, 0.045, 0.13, STEEL)
            for j in BOTH:
                bolt(s * w * 0.43, -0.127, h * (0.5 + j * 0.363))
        if not paired:
            box(w * 0.33, -0.137, h * 0.45, 0.022, 0.055, 0.125, STEEL)
        box(0, -0.041, h + 0.025, w + 0.17, 0.16, 0.064, STEEL)


def drum(x, y, z=0, m=TIN, r=0.136, h=0.39):
    cyl(x, y, z, r, h, m, 12)
    for f in (0.05, 0.32, 0.67, 0.97):
        ring(x, y, z + h * f, r + 0.006, 0.017, IRON, 12)
    cyl(x + r * 0.47, y, z + h, 0.023, 0.017, DARK, 6)


def crate(x, y, z=0, w=0.29, d=0.29, h=0.27, m=W):
    box(x, y, z + h / 2, w, d, h, tint(m, 0.81))
    for s in BOTH:
        box(x + s * w * 0.38, y, z + h / 2, 0.029, d + 0.014, h + 0.017, IRON)
        box(x, y + s * d * 0.49, z + h - 0.029, w + 0.038, 0.036, 0.045, m)
        box(x, y + s * d * 0.49, z + 0.027, w + 0.025, 0.03, 0.039, m)


def steps(x, y, z, w, h, n=3, m=STONE):
    for i in range(n):
        box(x, y - 0.105 * (n - i - 0.5), z + (i + 1) / n * h * 0.5, w, 0.108, (i + 1) * h / n, m)


def footing(w, d, h=0.12, m=STONE):
    box(0, 0, h * 0.5, w, d, h, m)
    box(0, 0, h, w - 0.046, d - 0.046, 0.025, CHAR)


def pipe(a, b, r=0.04, m=IRON):
    a, b = V(a), V(b)
    tube(a, b, r, m, 9)
    for i in [a.lerp(b, 0.1), a.lerp(b, 0.9)]:
        v = (a - b).normalized() * 0.016
        tube(i - v, i + v, r * 1.24, DARK, 9, caps=False)


def flue(x, y, z, r, h, brick=False):
    if brick:
        box(x, y, z + 0.48 * h, r * 1.92, r * 1.92, h * 0.96, BRICK)
        box(x, y, z + h - 0.092, r * 2.22, r * 2.22, 0.061, CHAR)
        box(x, y, z + h - 0.046, r * 1.50, r * 1.50, 0.031, BLACK)
    else:
        cyl(x, y, z, r, h, STEEL, 12, r * 0.889)
        for i in range(3):
            ring(x, y, z + h * (0.08 + 0.41 * i), r * (1.09 - 0.04 * i), 0.034, IRON)
        cyl(x, y, z + h, r * 0.795, 0.009, BLACK)
    light(x, y, z + h + 0.016, 0.22, 0.24)


def railing(a, b, h=0.23, m=IRON, panels=4):
    a, b = V(a), V(b)
    bar(a + h * Z, b + h * Z, 0.021, m)
    bar(a + h * Z * 0.48, b + h * Z * 0.48, 0.015, m)
    for i in range(panels + 1):
        q = a.lerp(b, i / panels)
        bar(q, q + Z * h, 0.024, m)


def dish(x, y, z, size=1, angle=0):
    with at(x, y, z, rz=angle, scale=size):
        cyl(0, 0, 0, 0.162, 0.095, DARK)
        cyl(0, 0, 0.087, 0.04, 0.256, STEEL)
        with at(0, 0, 0.26, rx=0.78):
            cyl(0, 0, 0, 0.07, 0.037, IRON)
            for i in range(16):
                t = i * tau / 16
                r = (i + 1) * tau / 16
                a = X * cos(t) + Y * sin(t)
                b = X * cos(r) + Y * sin(r)
                face([(0, 0, 0.021), a * 0.183 + Z * 0.065, b * 0.183 + Z * 0.065], tint(CHALK, 0.85))
                face(
                    [
                        a * 0.183 + Z * 0.065,
                        b * 0.183 + Z * 0.065,
                        b * 0.33 + Z * 0.18,
                        a * 0.33 + Z * 0.18,
                    ],
                    tint(CHALK, 0.96),
                )
                if not i % 4:
                    bar(a * 0.327 + Z * 0.18, (0, 0, 0.389), 0.012, IRON)
                bar(a * 0.33 + Z * 0.18, b * 0.33 + Z * 0.18, 0.012, STEEL)
            cyl(0, 0, 0.364, 0.03, 0.062, DARK, 8)


def hazard(x, y, z, w, h):
    with at(x, y, z):
        box(0, 0, 0, w + 0.018, 0.022, h + 0.015, DARK)
        n = max(1, round(w / 0.101))
        a = w / (n + 0.69)
        for i in range(n):
            u = -w / 2 + i * a
            face(
                [
                    (u, -0.012, -h / 2),
                    (u + a * 0.59, -0.012, -h / 2),
                    (u + a * 1.25, -0.012, h / 2),
                    (u + a * 0.66, -0.012, h / 2),
                ],
                OCHRE,
            )


def aerial(x, y, z, height=1):
    with at(x, y, z, scale=height):
        cyl(0, 0, 0, 0.046, 0.135, IRON)
        cyl(0, 0, 0.12, 0.016, 0.88, STEEL, 7, 0.008)
        for s in BOTH:
            box(0.039 * s, 0, 0.84, 0.16, 0.021, 0.019, IRON)
            box(0.115 * s, 0, 0.854, 0.014, 0.019, 0.187, STEEL)
        cyl(0, 0, 0.986, 0.018, 0.048, BEACON, 6)


def flag():
    start("standard")
    for i in range(19):
        for j in range(11):
            if i == 18 and j in (1, 5, 6, 10):
                continue
            pts = []
            for a, b in [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]:
                x = a / 19
                z = b / 11
                edge = 1 - 0.033 * abs(sin(b * 24.59)) if a == 19 else 1
                pts.append(
                    (
                        x * 0.889 * edge,
                        0.094 * sin(8 * x + z * 0.44) * x,
                        0.448 * z - 0.097 * x + 0.027 * sin(x * 10 - z * 2) * x,
                    )
                )
            # Three chipped slashes echo the Lastlight mark.
            stripe = 2 <= j <= 8 and 3 <= i <= 14 and (i - j // 3) in [3, 4, 7, 8, 11, 12]
            face(pts, CHALK if stripe else tint(RED, 0.924))
    finish(False)
