"""Generates frontend/assets/js/bodymap-data.js — the original WorkHard body map.

Every shape is authored as a list of points for the left half of the figure
(the figure is symmetric around x = 100) and turned into a smooth closed
Catmull-Rom curve. The female figure is derived from the same points with a
height-dependent horizontal warp plus a few dedicated shapes (chest, hair, abs).

Run:  python scripts/build_bodymap.py
"""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "frontend" / "assets" / "js" / "bodymap-data.js"
CX = 100.0


# ---------------------------------------------------------------- geometry
def smooth(points, closed=True, tension=0.5):
    """Closed Catmull-Rom spline through points -> SVG path data."""
    pts = points
    n = len(pts)
    d = f"M{pts[0][0]:.1f},{pts[0][1]:.1f}"
    rng = range(n) if closed else range(n - 1)
    for i in rng:
        p0 = pts[(i - 1) % n]
        p1 = pts[i]
        p2 = pts[(i + 1) % n]
        p3 = pts[(i + 2) % n]
        c1 = (p1[0] + (p2[0] - p0[0]) * tension / 3, p1[1] + (p2[1] - p0[1]) * tension / 3)
        c2 = (p2[0] - (p3[0] - p1[0]) * tension / 3, p2[1] - (p3[1] - p1[1]) * tension / 3)
        d += f"C{c1[0]:.1f},{c1[1]:.1f} {c2[0]:.1f},{c2[1]:.1f} {p2[0]:.1f},{p2[1]:.1f}"
    return d + ("Z" if closed else "")


def mirror(points):
    return [(2 * CX - x, y) for x, y in points][::-1]


def sym(half):
    """half: left-half outline from top centre to bottom centre -> full closed outline."""
    right = [(2 * CX - x, y) for x, y in half[::-1]][1:-1]
    return half + right


def ellipse(cx, cy, rx, ry, n=16):
    import math
    return [(cx + rx * math.cos(2 * math.pi * i / n), cy + ry * math.sin(2 * math.pi * i / n)) for i in range(n)]


def rrect(x1, y1, x2, y2, r=3):
    return [(x1 + r, y1), (x2 - r, y1), (x2, y1 + r), (x2, y2 - r), (x2 - r, y2), (x1 + r, y2), (x1, y2 - r), (x1, y1 + r)]


# ------------------------------------------------------- female body warp
FEMALE_SCALE = [  # (y, horizontal scale of distance from centre)
    (0, 0.94), (58, 0.93), (70, 0.88), (110, 0.87), (148, 0.82),
    (176, 0.98), (198, 1.08), (236, 1.05), (292, 0.97), (420, 0.95),
]


def f_scale(y):
    for (y0, s0), (y1, s1) in zip(FEMALE_SCALE, FEMALE_SCALE[1:]):
        if y0 <= y <= y1:
            t = (y - y0) / (y1 - y0)
            return s0 + (s1 - s0) * t
    return FEMALE_SCALE[-1][1]


def warp(points, sex, anchor=None):
    """Female: scale x toward centre per height. Limbs pass `anchor` (y) so the whole
    limb moves with its attachment point instead of being squashed."""
    if sex == "male":
        return points
    if anchor is not None:
        s = f_scale(anchor)
        # shift limb so its attachment follows the torso, keep limb width ~94%
        ax = min(x for x, _ in points)
        ref = sum(x for x, _ in points) / len(points)
        new_ref = CX - (CX - ref) * s
        return [(new_ref + (x - ref) * 0.92, y) for x, y in points]
    return [(CX - (CX - x) * f_scale(y), y) for x, y in points]


# ------------------------------------------------------------- base body
def base_parts(sex):
    """Returns list of (points, kind, anchor) for skin shapes (left side unless kind=='full')."""
    torso_half = [(100, 54), (90, 55), (82, 60), (66, 63), (56, 69), (54, 82), (60, 104),
                  (65, 124), (69, 146), (69, 164), (66, 184), (67, 200), (84, 206), (100, 210)]
    parts = [
        (ellipse(100, 30, 15.5, 19.5, 20), "full", None),          # head
        (sym([(100, 44), (91, 45), (90, 58), (100, 60)]), "full", None),  # neck
        (sym(torso_half), "full", None),
    ]
    upper_arm = [(60, 66), (50, 69), (45, 84), (42, 112), (42, 138), (53, 142), (57, 120), (60, 98)]
    forearm = [(42, 136), (37, 160), (35, 196), (41, 205), (48, 200), (53, 168), (54, 140)]
    hand = [(35, 198), (31, 214), (33, 228), (39, 233), (44, 226), (47, 204)]
    thigh = [(67, 188), (63, 220), (65, 258), (71, 294), (93, 294), (98, 262), (99, 212), (99, 200)]
    shin = [(70, 288), (67, 320), (71, 360), (77, 396), (89, 396), (93, 360), (96, 320), (94, 288)]
    foot = [(76, 392), (70, 404), (71, 413), (93, 414), (92, 392)]
    for pts, anchor in ((upper_arm, 66), (forearm, 66), (hand, 66)):
        parts.append((pts, "arm", anchor))
    for pts in (thigh, shin, foot):
        parts.append((pts, "leg", None))
    return parts


# ---------------------------------------------------------------- muscles
def muscles(sex, view):
    m: dict[str, list] = {}

    def add(slug, pts, full=False, kind="torso"):
        m.setdefault(slug, []).append((pts, full, kind))

    if view == "front":
        add("traps", [(91, 52), (82, 60), (68, 63), (84, 66), (92, 61)])
        add("shoulders", [(66, 64), (56, 68), (50, 80), (49, 96), (55, 93), (62, 81), (70, 70)], kind="arm")
        if sex == "male":
            add("chest", [(98, 72), (74, 69), (62, 80), (63, 96), (75, 105), (98, 103)])
        else:
            add("chest", [(98, 74), (78, 72), (64, 82), (64, 98), (72, 108), (86, 110), (97, 102)])
        add("biceps", [(54, 98), (48, 104), (45, 122), (46, 135), (53, 134), (57, 118), (58, 102)], kind="arm")
        add("forearms", [(45, 144), (40, 160), (38, 188), (42, 197), (48, 189), (52, 162), (52, 146)], kind="arm")
        rows = [(110, 125), (128, 143), (146, 161), (164, 190)] if sex == "male" else [(116, 134), (137, 155), (158, 190)]
        for i, (y1, y2) in enumerate(rows):
            add("abdominals", rrect(86.5, y1, 98, y2, 3.5 if i < len(rows) - 1 else 5))
        add("obliques", [(83, 108), (71, 110), (67, 122), (70, 146), (72, 164), (83, 176), (84, 142)])
        add("quads", [(70, 200), (66, 226), (68, 258), (75, 284), (81, 281), (81, 242), (77, 212)], kind="leg")
        add("quads", [(81, 206), (85, 242), (84, 282), (92, 282), (96, 256), (97, 222), (92, 207)], kind="leg")
        add("calves", [(72, 302), (69, 326), (72, 350), (77, 349), (78, 322), (76, 303)], kind="leg")
        add("calves", [(92, 302), (94, 326), (91, 350), (87, 348), (88, 322)], kind="leg")
    else:
        add("traps", sym([(100, 50), (90, 56), (68, 63), (79, 70), (92, 90), (100, 114)]), full=True)
        add("shoulders", [(66, 64), (56, 68), (50, 80), (50, 96), (57, 91), (64, 78)], kind="arm")
        add("lats", [(79, 73), (63, 81), (61, 100), (67, 125), (77, 146), (93, 152), (95, 122), (90, 96)])
        add("triceps", [(55, 76), (47, 88), (44, 112), (45, 134), (52, 135), (57, 112), (58, 90)], kind="arm")
        add("forearms", [(45, 144), (40, 160), (38, 188), (42, 197), (48, 189), (52, 162), (52, 146)], kind="arm")
        add("lowerback", sym([(100, 120), (96, 121), (92, 152), (86, 172), (91, 182), (100, 184)]), full=True)
        add("glutes", [(98, 184), (81, 179), (68, 191), (67, 214), (79, 227), (98, 222)], kind="leg")
        add("hamstrings", [(70, 228), (66.5, 252), (72, 285), (83, 287), (86.5, 252), (85, 230)], kind="leg")
        add("hamstrings", [(88.5, 230), (90.5, 258), (88.5, 286), (95, 280), (98.5, 246), (97.5, 229)], kind="leg")
        add("calves", [(72, 300), (68, 326), (73, 356), (82, 354), (84, 322), (81, 300)], kind="leg")
        add("calves", [(85, 300), (88, 322), (91, 352), (86, 356), (84, 324)], kind="leg")
    return m


def hair_back(sex, view):
    """Shapes drawn behind the head (long hair)."""
    if sex == "female" and view == "front":
        return [sym([(100, 9), (88, 12), (81, 26), (80, 44), (78, 60), (86, 62), (100, 56)])]
    return []


def hair(sex, view):
    if sex == "male":
        cap = [(84.5, 26), (86, 14), (94, 9), (106, 9), (114, 14), (115.5, 26), (112, 18), (100, 15), (88, 18)]
        if view == "back":
            cap = [(84.5, 30), (85.5, 15), (94, 9.5), (106, 9.5), (114.5, 15), (115.5, 30), (110, 36), (100, 38), (90, 36)]
        return [cap]
    if view == "front":
        return [[(85, 30), (85.5, 15), (93, 8.5), (107, 8.5), (114.5, 15), (115, 30), (112, 20), (104, 16), (92, 17), (88, 22)],
                ellipse(100, 7, 8, 6, 12)]
    return [[(84, 36), (84.5, 16), (93, 8), (107, 8), (115.5, 16), (116, 36), (110, 42), (100, 43), (90, 42)],
            ellipse(100, 7, 8, 6, 12)]


# --------------------------------------------------------------- assemble
def transform(pts, sex, full, kind):
    if kind == "arm":
        return warp(pts, sex, anchor=66)
    return warp(pts, sex)


def build(sex, view):
    base = []
    for pts, kind, anchor in base_parts(sex):
        if kind == "full":
            base.append(smooth(warp(pts, sex)))
        else:
            p = transform(pts, sex, False, kind)
            base.append(smooth(p))
            base.append(smooth(mirror(p)))
    hair_paths = [smooth(h) for h in hair(sex, view)]
    hair_back_paths = [smooth(h) for h in hair_back(sex, view)]
    groups = {}
    for slug, shapes in muscles(sex, view).items():
        paths = []
        for pts, full, kind in shapes:
            p = transform(pts, sex, full, kind)
            paths.append(smooth(p))
            if not full:
                paths.append(smooth(mirror(p)))
        groups[slug] = paths
    return {"hairBack": hair_back_paths, "base": base, "hair": hair_paths, "muscles": groups}


def main():
    data = {f"{s}-{v}": build(s, v) for s in ("male", "female") for v in ("front", "back")}
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(
        "/* Generated by scripts/build_bodymap.py — original WorkHard body map. Do not edit by hand. */\n"
        "window.BODYMAP = " + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n",
        encoding="utf-8",
    )
    print(f"wrote {OUT.relative_to(ROOT)} ({OUT.stat().st_size // 1024} KB)")
    return data


if __name__ == "__main__":
    main()
