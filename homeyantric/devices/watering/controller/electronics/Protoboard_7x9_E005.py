#!/usr/bin/env python3
"""Paired-pad protoboard (owner's 7 x 9 cm board), top view, rendered to SVG.

Counted from the owner's photo (2026-12-15). Columns 1-34 left to right,
rows 1-24 top to bottom, 2.54 mm pitch. Usage: python3 Protoboard_7x9_E005.py out.svg
"""
import sys

P = 26
COLS, ROWS = 34, 24
OX, OY = 70, 200          # px of hole (col 1, row 1)

# Column map, left to right: S = single square pad (rows 2-23 only),
# a/b = left/right hole of a 2-hole pair pad, B = long bus strip.
LAYOUT = (["S"] + ["a", "b"] * 3 + ["B"] + ["a", "b"] * 3 + ["B"] + ["a", "b"] * 3
          + ["B"] + ["a", "b"] * 3 + ["B"] + ["a", "b"] * 2 + ["S"])
assert len(LAYOUT) == COLS

def X(c): return OX + (c - 1) * P
def Y(r): return OY + (r - 1) * P

out = []
def add(s): out.append(s)

COPPER = "#f3f1ea"
BUS_COL = ["#e0703a", "#d9a326", "#3f9a5a", "#3a7bc8"]

def board():
    x0, y0 = X(1) - 1.6 * P, Y(1) - 2.9 * P
    x1, y1 = X(COLS) + 1.6 * P, Y(ROWS) + 1.6 * P
    add(f'<rect x="{x0}" y="{y0}" width="{x1-x0}" height="{y1-y0}" rx="6" fill="#1f5fc4"/>')
    for cx, cy in ((x0 + 0.8 * P, y0 + 0.8 * P), (x1 - 0.8 * P, y0 + 0.8 * P),
                   (x0 + 0.8 * P, y1 - 0.8 * P), (x1 - 0.8 * P, y1 - 0.8 * P)):
        add(f'<circle cx="{cx}" cy="{cy}" r="{0.55*P}" fill="#f4f1ea" stroke="#d9dde3" stroke-width="2"/>')
    # 12 large ringed holes along the top edge, 2 pitches apart, in two groups of 6.
    ty = Y(1) - 1.55 * P
    for k in range(6):
        for base in (2.5, 22.5):
            cx = X(base + 2 * k)
            add(f'<circle cx="{cx}" cy="{ty}" r="{0.42*P}" fill="{COPPER}"/>')
            add(f'<circle cx="{cx}" cy="{ty}" r="{0.24*P}" fill="#2a2d33"/>')
    add(f'<text x="{X(17.5)}" y="{ty+5}" class="silk" text-anchor="middle">7cm*9cm</text>')
    return x0, y0, x1, y1

def pads():
    bus_i = 0
    for c, kind in enumerate(LAYOUT, start=1):
        if kind == "B":
            add(f'<rect x="{X(c)-0.36*P}" y="{Y(1)-0.42*P}" width="{0.72*P}" height="{(ROWS-1)*P+0.84*P}" rx="{0.36*P}" fill="{COPPER}" stroke="{BUS_COL[bus_i]}" stroke-width="3"/>')
            add(f'<text x="{X(c)}" y="{Y(ROWS)+1.15*P}" class="bus" fill="#fff" text-anchor="middle">BUS {bus_i+1}</text>')
            bus_i += 1
        elif kind == "a":
            for r in range(1, ROWS + 1):
                add(f'<rect x="{X(c)-0.42*P}" y="{Y(r)-0.36*P}" width="{1.84*P}" height="{0.72*P}" rx="{0.36*P}" fill="{COPPER}"/>')
        elif kind == "S":
            for r in range(2, ROWS):
                add(f'<rect x="{X(c)-0.38*P}" y="{Y(r)-0.36*P}" width="{0.76*P}" height="{0.72*P}" fill="{COPPER}"/>')
    for c, kind in enumerate(LAYOUT, start=1):
        rows = range(2, ROWS) if kind == "S" else range(1, ROWS + 1)
        for r in rows:
            add(f'<circle cx="{X(c)}" cy="{Y(r)}" r="{0.15*P}" fill="#2a2d33"/>')

def labels(x0, y0, x1, y1):
    for c in range(1, COLS + 1):
        add(f'<text x="{X(c)}" y="{y0-10}" class="ax" text-anchor="middle">{c}</text>')
    for r in range(1, ROWS + 1):
        add(f'<text x="{x0-10}" y="{Y(r)+4}" class="ax" text-anchor="end">{r}</text>')
        add(f'<text x="{x1+10}" y="{Y(r)+4}" class="ax">{r}</text>')
    # group brackets under the board
    groups = [(1, 1, "single"), (2, 7, "3 pairs"), (8, 8, ""), (9, 14, "3 pairs"), (15, 15, ""),
              (16, 21, "3 pairs"), (22, 22, ""), (23, 28, "3 pairs"), (29, 29, ""), (30, 33, "2 pairs"),
              (34, 34, "single")]
    by = y1 + 22
    for a, b, t in groups:
        if not t: continue
        add(f'<path d="M{X(a)-8} {by} L{X(a)-8} {by+7} L{X(b)+8} {by+7} L{X(b)+8} {by}" stroke="#56606b" fill="none" stroke-width="1.5"/>')
        add(f'<text x="{(X(a)+X(b))/2}" y="{by+24}" class="sm" text-anchor="middle">{t}</text>')

def legend(y):
    items = [
        ("pair", "Pair pad: the 2 holes side by side in one row are joined (24 rows × 14 pairs = 336 pairs)."),
        ("bus", "Bus strip: all 24 holes in the column are joined. 4 strips, columns 8, 15, 22 and 29."),
        ("sq", "Single square pad, on its own: columns 1 and 34, rows 2–23 (22 a side)."),
        ("big", "Large ringed hole along the top: 12, in two groups of 6, about 2 holes (5.08 mm) apart."),
        ("mnt", "Mounting hole in each corner (4)."),
    ]
    for i, (k, t) in enumerate(items):
        yy = y + i * 30
        if k == "pair":
            add(f'<rect x="40" y="{yy-9}" width="{1.84*P*0.8}" height="16" rx="8" fill="{COPPER}" stroke="#9aa3ad"/>')
            for dx in (48, 48 + P * 0.8):
                add(f'<circle cx="{dx}" cy="{yy-1}" r="3.5" fill="#2a2d33"/>')
        elif k == "bus":
            add(f'<rect x="44" y="{yy-12}" width="16" height="24" rx="8" fill="{COPPER}" stroke="#e0703a" stroke-width="2"/>')
        elif k == "sq":
            add(f'<rect x="44" y="{yy-9}" width="17" height="16" fill="{COPPER}" stroke="#9aa3ad"/><circle cx="52.5" cy="{yy-1}" r="3.5" fill="#2a2d33"/>')
        elif k == "big":
            add(f'<circle cx="52" cy="{yy-1}" r="10" fill="{COPPER}" stroke="#9aa3ad"/><circle cx="52" cy="{yy-1}" r="5.5" fill="#2a2d33"/>')
        else:
            add(f'<circle cx="52" cy="{yy-1}" r="11" fill="#fff" stroke="#9aa3ad" stroke-width="2"/>')
        add(f'<text x="86" y="{yy+4}" class="tb">{t}</text>')
    y += len(items) * 30 + 14
    notes = [
        "Counted from your photo of the component side. Each row has 34 hole positions: 1 single + 28 pair holes + 4 bus + 1 single.",
        "Not known from one photo: whether the back has copper too, whether the large top holes or squares connect to anything,",
        "and the exact outline (7 × 9 cm is read from the silkscreen). A meter check on one pair, one bus and two squares would settle it.",
        "Column 1 / 34 squares stop one row short at each end; rows 1 and 24 only have pair and bus holes.",
    ]
    for t in notes:
        add(f'<text x="40" y="{y}" class="sm">{t}</text>'); y += 18
    return y

def main(path):
    x0, y0, x1, y1 = board()
    pads()
    labels(x0, y0, x1, y1)
    yend = legend(y1 + 80)
    W, H = int(x1 + 60), int(yend + 16)
    head = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" font-family="Helvetica, Arial, sans-serif">
<style>
.h1{{font-size:24px;font-weight:700;fill:#1d2733}} .sm{{font-size:13px;fill:#4a5560}} .ax{{font-size:11px;fill:#6b737c}}
.tb{{font-size:14px;fill:#2b3642}} .silk{{font-size:13px;fill:#cfe0ff;letter-spacing:1px}} .bus{{font-size:11px;font-weight:700}}
</style>
<rect width="{W}" height="{H}" fill="#f4f1ea"/>
<text x="40" y="40" class="h1">Protoboard layout: paired pads with 4 bus strips</text>
<text x="40" y="64" class="sm">Your 7 × 9 cm board, component side, as in the photo · 34 columns × 24 rows at 2.54 mm · counted 2026-12-15</text>
'''
    with open(path, "w") as f:
        f.write(head + "\n".join(out) + "\n</svg>\n")

if __name__ == "__main__":
    main(sys.argv[1])
