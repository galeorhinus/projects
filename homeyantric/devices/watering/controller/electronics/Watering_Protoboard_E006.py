#!/usr/bin/env python3
"""Proposed 70 x 50 mm protoboard layout: valve controller + HX711 on one ESP32-S3.

Board: owner's paired-pad protoboard (34 cols x 24 rows), cut to columns 6-24
(19 columns, 48.3 mm) at full height (70 mm). ESP32-S3 N16R8 DevKitC on socket
headers in columns 10 and 20 (25.4 mm apart), pin 1 in row 2, antenna up, USB
down, straddling bus strip 15. Parts on top, wire links and solder bridges on
the bottom. The script checks every net before drawing.

Usage: python3 Watering_Protoboard_E006.py out.svg [all|front|back]
"""
import sys

# ------------------------------------------------------------------ board model
FULL = (["S"] + ["a", "b"] * 3 + ["B"] + ["a", "b"] * 3 + ["B"] + ["a", "b"] * 3
        + ["B"] + ["a", "b"] * 3 + ["B"] + ["a", "b"] * 2 + ["S"])
KIND = {c: FULL[c - 1] for c in range(1, 35)}
C0, C1 = 6, 24            # kept columns
ROWS = 24
HL, HR = 10, 20           # header columns
PIN1_ROW = 2

LEFT = ["3V3","3V3","RST","IO4","IO5","IO6","IO7","IO15","IO16","IO17","IO18",
        "IO8","IO3","IO46","IO9","IO10","IO11","IO12","IO13","IO14","5V","GND"]
RIGHT = ["GND","TX","RX","IO1","IO2","IO42","IO41","IO40","IO39","IO38","IO37",
         "IO36","IO35","IO0","IO45","IO48","IO47","IO21","IO20","IO19","GND","GND"]

def pad_of(c, r):
    k = KIND[c]
    if k == "B": return ("bus", c)
    if k == "a": return ("pair", c, r)
    if k == "b": return ("pair", c - 1, r)
    return ("single", c, r)

# ------------------------------------------------------------------ design
# Top-side parts: name -> list of (col, row, pin label, intended net)
PARTS = {
    # left edge: everything that goes out to the scale, servo, flow sensor and panel
    "J1": [(6, 4, "GND", "GND"), (6, 5, "VCC", "3V3"), (6, 6, "DT", "IO5"), (6, 7, "SCK", "IO6")],
    "J2": [(6, 9, "GND", "GND"), (6, 10, "+5V", "V5"), (6, 11, "SIG", "IO4")],
    "J7": [(6, 13, "GND", "GND"), (6, 14, "+5V", "V5"), (6, 15, "SIG", "FLOW5")],
    "J8": [(6, 16, "GND", "GND"), (6, 17, "3V3", "3V3"), (6, 18, "SDA", "IO1"), (6, 19, "SCL", "IO47"),
           (6, 20, "BTN1", "IO15"), (6, 21, "BTN2", "IO16"), (6, 22, "BTN3", "IO17")],
    "J9": [(24, 18, "BZ−", "BUZC"), (24, 19, "BZ+", "V5")],   # passive buzzer on the chassis
    # right edge: encoder, 5 V input and the pump loop
    "J6": [(24, 3, "GND", "GND"), (24, 4, "VCC", "3V3"), (24, 5, "SDA", "IO1"), (24, 6, "SCL", "IO47")],
    "J3": [(24, 7, "+5V", "V5"), (24, 8, "GND", "GND")],
    "C1": [(22, 11, "+", "V5"), (23, 11, "−", "GND")],
    "Q1": [(24, 14, "G", "GATE"), (24, 15, "D", "DRAIN"), (24, 16, "S", "GND")],
    "D1": [(23, 19, "K", "V5"), (23, 23, "A", "DRAIN")],
    "J4": [(24, 20, "+", "V5"), (24, 21, "−", "DRAIN")],
    # under the ESP32, all lying flat
    "R1": [(12, 8, "", "IO7"), (12, 12, "", "GATE")],
    "R2": [(14, 12, "", "GATE"), (14, 16, "", "GND")],
    "R3": [(13, 2, "", "FLOW5"), (13, 6, "", "IO9")],
    "R4": [(14, 6, "", "IO9"), (14, 10, "", "GND")],
    "R5": [(17, 15, "", "IO18"), (17, 19, "", "BUZB")],
    "Q2": [(16, 18, "E", "GND"), (16, 19, "B", "BUZB"), (16, 20, "C", "BUZC")],
}
# Bottom-side insulated wire links: (from, to, net)
WIRES = [
    ((9, 6), (7, 6), "IO5"),
    ((9, 7), (7, 7), "IO6"),
    ((9, 5), (7, 11), "IO4"),
    ((15, 4), (7, 4), "GND"),       # centre ground bus -> HX711 GND
    ((15, 9), (7, 9), "GND"),       # centre ground bus -> servo GND (servo return, thick)
    ((15, 13), (7, 13), "GND"),     # centre ground bus -> flow sensor GND
    ((15, 16), (7, 16), "GND"),     # centre ground bus -> panel GND
    ((8, 6), (23, 4), "3V3"),       # 3.3 V bus -> encoder VCC
    ((21, 2), (23, 3), "GND"),      # R1 GND -> encoder GND
    ((21, 5), (23, 5), "IO1"),
    ((21, 18), (23, 6), "IO47"),
    ((18, 5), (7, 18), "IO1"),      # SDA to the panel (OLED)
    ((18, 18), (7, 19), "IO47"),    # SCL to the panel (OLED)
    ((9, 9), (7, 20), "IO15"),
    ((9, 10), (7, 21), "IO16"),
    ((9, 11), (7, 22), "IO17"),
    ((9, 12), (16, 15), "IO18"),    # buzzer drive -> R5
    ((17, 20), (23, 18), "BUZC"),   # Q2 collector -> buzzer connector J9 BZ-
    ((7, 15), (13, 3), "FLOW5"),    # flow signal -> R3 (divider)
    ((13, 7), (9, 16), "IO9"),      # divider output -> IO9 (L15)
    ((11, 12), (23, 14), "GATE"),
    ((23, 15), (23, 21), "DRAIN"),
    ((23, 16), (24, 10), "GND"),    # MOSFET source -> ground hub (pump return)
    ((22, 12), (7, 10), "V5"),      # 5 V bus -> servo +
    ((22, 13), (7, 14), "V5"),      # 5 V bus -> flow sensor +
    ((22, 21), (9, 22), "V5"),      # 5 V bus -> ESP32 5V pin (L21)
    ((23, 10), (15, 24), "GND"),    # ground hub -> centre ground bus (thick)
]
# Bottom-side solder bridges between neighbouring pads: (a, b)
BRIDGES = [
    ((9, 2), (8, 2)),                       # L1 3V3 -> bus 8 (3.3 V rail)
    ((7, 5), (8, 5)), ((7, 17), (8, 17)),   # HX711 VCC and panel 3V3 -> bus 8
    ((23, 7), (22, 7)),                     # 5 V in -> bus 22
    ((24, 8), (24, 9)), ((24, 9), (24, 10)), ((24, 10), (24, 11)),  # ground hub rows 8-11
    ((23, 19), (22, 19)), ((23, 20), (22, 20)),  # D1 cathode and pump + -> bus 22
    ((24, 21), (24, 22)), ((24, 22), (24, 23)),  # pump - pads joined
    ((10, 8), (11, 8)),                     # IO7 pin pad -> under the ESP32
    ((12, 12), (13, 12)),                   # gate node
    ((14, 16), (15, 16)), ((14, 10), (15, 10)), ((16, 18), (15, 18)),  # to bus 15 (GND)
    ((20, 23), (19, 23)), ((18, 23), (17, 23)), ((16, 23), (15, 23)),  # R22 GND -> bus 15
    ((10, 23), (11, 23)), ((12, 23), (13, 23)), ((14, 23), (15, 23)),  # L22 GND -> bus 15
    ((13, 2), (13, 3)),                     # R3 input pads
    ((13, 6), (13, 7)),                     # divider node pads
    ((20, 5), (19, 5)), ((20, 18), (19, 18)),  # IO1 / IO47 pin pads inward for the panel
]
NET_COL = {"V5": "#e0457b", "5V": "#e0457b", "FLOW5": "#6d4c41", "IO9": "#00838f",
           "IO15": "#7e57c2", "IO16": "#7e57c2", "IO17": "#7e57c2", "IO18": "#c0ca33", "BUZC": "#8d6e63", "BUZB": "#c0ca33",
           "3V3": "#d23a32", "GND": "#262a30", "IO5": "#1f9e89", "IO6": "#9aa3ad",
           "IO4": "#f08a24", "V_SERVO": "#b5179e", "IO1": "#2f9a46", "IO47": "#e6c619",
           "IO7": "#2f6db5", "DRAIN": "#8a5a2b", "V_PUMP": "#7b3fbf", "GATE": "#2f6db5"}

# ------------------------------------------------------------------ check
def check():
    parent = {}
    def f(x):
        parent.setdefault(x, x)
        while parent[x] != x:
            parent[x] = parent[parent[x]]; x = parent[x]
        return x
    def u(a, b): parent[f(a)] = f(b)
    used = {}
    def use(c, r, who):
        assert C0 <= c <= C1 and 1 <= r <= ROWS, (who, c, r)
        assert KIND[c] != "S" or 2 <= r <= 23, (who, c, r)
        assert (c, r) not in used, f"hole {(c, r)} used by {used[(c, r)]} and {who}"
        used[(c, r)] = who
    labels = {}
    for i in range(22):
        r = PIN1_ROW + i
        for c, lab in ((HL, LEFT[i]), (HR, RIGHT[i])):
            use(c, r, f"ESP {lab}")
            n = {"GND": "GND", "5V": "V5"}.get(lab, lab)   # ESP32 5V pin is fed straight from the 5 V bus
            labels.setdefault(n, []).append(pad_of(c, r))
            if lab in ("3V3", "GND"):   # joined inside the ESP32 board
                u(pad_of(c, r), ("esp", lab))
    for name, pins in PARTS.items():
        for c, r, _, net in pins:
            use(c, r, name)
            labels.setdefault(net, []).append(pad_of(c, r))
    for a, b, net in WIRES:
        use(*a, f"wire {net}"); use(*b, f"wire {net}")
        u(pad_of(*a), pad_of(*b))
        labels.setdefault(net, []).append(pad_of(*a))
    for a, b in BRIDGES:
        assert abs(a[0] - b[0]) + abs(a[1] - b[1]) == 1, ("bridge not adjacent", a, b)
        u(pad_of(*a), pad_of(*b))
    # header pins must not sit on a bus
    for c in (HL, HR): assert KIND[c] != "B"
    roots = {}
    for net, pads in labels.items():
        rs = {f(p) for p in pads}
        assert len(rs) == 1, f"net {net} is split: {pads}"
        roots[net] = rs.pop()
    inv = {}
    for net, r in roots.items():
        inv.setdefault(r, []).append(net)
    shorts = [v for v in inv.values() if len(v) > 1]
    assert not shorts, f"shorted nets: {shorts}"
    return used

# ------------------------------------------------------------------ drawing
P = 30
OX, OY = 190, 250
MIRROR = False   # True draws the underside as seen with the board flipped left-to-right
def X(c): return OX + ((C1 - c) if MIRROR else (c - C0)) * P
def Y(r): return OY + (r - 1) * P
COPPER = "#fff1cf"   # tinned pad, light copper so it reads on the pale board
out = []
def add(s): out.append(s)

def board(used):
    bridged = {pad_of(*p) for ab in BRIDGES for p in ab}
    used_pads = {pad_of(*h) for h in used} | bridged
    x0, x1 = min(X(C0), X(C1)) - 0.5 * P, max(X(C0), X(C1)) + 0.5 * P
    y0, y1 = Y(1) - 2.3 * P, Y(ROWS) + 1.8 * P
    add(f'<rect x="{x0}" y="{y0}" width="{x1-x0}" height="{y1-y0}" fill="#eef4fc" stroke="#9db8de" stroke-width="1.5"/>')
    ty = Y(1) - 1.4 * P
    for k in range(6):
        for base in (2.5, 22.5):
            cx = base + 2 * k
            if C0 - 0.5 <= cx <= C1 + 0.5:
                add(f'<circle cx="{X(cx)}" cy="{ty}" r="{0.42*P}" fill="{COPPER}" opacity="0.55"/>')
                add(f'<circle cx="{X(cx)}" cy="{ty}" r="{0.24*P}" fill="#2a2d33" opacity="0.6"/>')
    for c in range(C0, C1 + 1):
        k = KIND[c]
        if k == "B":
            add(f'<rect x="{X(c)-0.34*P}" y="{Y(1)-0.4*P}" width="{0.68*P}" height="{(ROWS-1)*P+0.8*P}" rx="{0.34*P}" fill="{COPPER}" stroke="#c9a86a" stroke-width="0.8"/>')
        elif k == "a":
            for r in range(1, ROWS + 1):
                if ("pair", c, r) in used_pads:
                    add(f'<rect x="{X(c)-0.4*P}" y="{Y(r)-0.34*P}" width="{1.8*P}" height="{0.68*P}" rx="{0.34*P}" fill="{COPPER}" stroke="#c9a86a" stroke-width="0.8"/>')
                else:   # unused pad: outline only
                    add(f'<rect x="{X(c)-0.4*P}" y="{Y(r)-0.34*P}" width="{1.8*P}" height="{0.68*P}" rx="{0.34*P}" fill="none" stroke="#aebbcb" stroke-width="1.2"/>')
        for r in range(1, ROWS + 1):
            if (c, r) in used:
                add(f'<circle cx="{X(c)}" cy="{Y(r)}" r="{0.14*P}" fill="#15171a"/>')
            else:   # unused hole: open ring
                add(f'<circle cx="{X(c)}" cy="{Y(r)}" r="{0.11*P}" fill="none" stroke="#9aa7b8" stroke-width="1.2"/>')
    # dimensions
    add(f'<line x1="{x0}" y1="{y0-34}" x2="{x1}" y2="{y0-34}" stroke="#56606b" stroke-width="1.3" marker-start="url(#a)" marker-end="url(#a)"/>')
    add(f'<text x="{(x0+x1)/2}" y="{y0-42}" class="dim" text-anchor="middle">48.3 mm (19 columns, 6–24 of the full board)</text>')
    add(f'<line x1="{x1+238}" y1="{y0}" x2="{x1+238}" y2="{y1}" stroke="#56606b" stroke-width="1.3" marker-start="url(#a)" marker-end="url(#a)"/>')
    add(f'<text x="{x1+250}" y="{(y0+y1)/2}" class="dim" text-anchor="middle" transform="rotate(90 {x1+250} {(y0+y1)/2})">70 mm (full height, 24 rows)</text>')
    for c in range(C0, C1 + 1):
        add(f'<text x="{X(c)}" y="{y0-10}" class="ax" text-anchor="middle">{c}</text>')
    for r in range(1, ROWS + 1):
        rx = x0 - (100 if MIRROR else 8)
        add(f'<text x="{rx}" y="{Y(r)+4}" class="ax" text-anchor="end">{r}</text>')
        if MIRROR:
            add(f'<text x="{x1+100}" y="{Y(r)+4}" class="ax">{r}</text>')
    for c, t in ((8, "3.3 V"), (15, "GND"), (22, "+5 V")):
        add(f'<text x="{X(c)}" y="{Y(ROWS)+1.25*P}" class="bus" text-anchor="middle">{t}</text>')
    return x0, y0, x1, y1

def bridges():
    for a, b in BRIDGES:
        add(f'<line x1="{X(a[0])}" y1="{Y(a[1])}" x2="{X(b[0])}" y2="{Y(b[1])}" stroke="#8f99a3" stroke-width="9" stroke-linecap="round"/>')
        add(f'<line x1="{X(a[0])}" y1="{Y(a[1])}" x2="{X(b[0])}" y2="{Y(b[1])}" stroke="#7d868f" stroke-width="2"/>')

def wire_path(a, b, k):
    """Route a link through the gaps between pads: down to the row gap,
    along it to the column gap beside the far end, then in to the hole."""
    (c1, r1), (c2, r2) = a, b
    x1, y1, x2, y2 = X(c1), Y(r1), X(c2), Y(r2)
    if r1 == r2 and abs(c1 - c2) <= 2:
        return [(x1, y1), (x2, y2)]
    off = ((k % 5) - 2) * 2.2
    sy = 1 if r2 >= r1 else -1
    yg = y1 + sy * 0.5 * P + off
    side = 1 if x1 > x2 else -1
    xc = x2 + side * 0.5 * P + off
    if c1 == c2:
        xc = x1 + 0.5 * P + off
    return [(x1, y1), (x1, yg), (xc, yg), (xc, y2), (x2, y2)]

def wires():
    for i, (a, b, net) in enumerate(WIRES, 1):
        col = NET_COL[net]
        pts = wire_path(a, b, i)
        d = "M" + " L".join(f"{x:.1f} {y:.1f}" for x, y in pts)
        add(f'<path d="{d}" stroke="#0b1d3a" stroke-width="5.5" fill="none" stroke-linejoin="round" stroke-linecap="round" opacity="0.55"/>')
        add(f'<path d="{d}" stroke="{col}" stroke-width="3" fill="none" stroke-dasharray="7 3" stroke-linejoin="round" stroke-linecap="round"/>')
        for x, y in (pts[0], pts[-1]):
            add(f'<circle cx="{x}" cy="{y}" r="4.5" fill="{col}" stroke="#fff" stroke-width="1.2"/>')

MECH = {(HL, 2), (HL, 23), (HR, 2), (HR, 23), (HL, 12), (HR, 12)}  # corners + middle: hold the sockets

def esp_live(used):
    bridged = {pad_of(*p) for ab in BRIDGES for p in ab}
    other = {pad_of(*h) for h, who in used.items() if not who.startswith('ESP')}
    live = {h for h, who in used.items() if who.startswith('ESP') and pad_of(*h) in (other | bridged)}
    return live

def esp(live, outline=True):
    if outline:
        top = Y(PIN1_ROW) - 3.0 * P
        pcb_top = Y(PIN1_ROW) - 0.72 * P
        bot = Y(PIN1_ROW + 21) + 0.72 * P
        xl, xr = X(15) - 5.5 * P, X(15) + 5.5 * P
        add(f'<rect x="{X(15)-3.6*P}" y="{top}" width="{7.2*P}" height="{pcb_top-top}" fill="#3b4b43" fill-opacity="0.35" stroke="#e8ecef" stroke-dasharray="5 4" stroke-width="1.5"/>')
        add(f'<text x="{X(15)}" y="{top+0.9*P}" class="esp2" text-anchor="middle">antenna: keep clear below</text>')
        add(f'<rect x="{xl}" y="{pcb_top}" width="{xr-xl}" height="{bot-pcb_top}" rx="4" fill="#0f1720" fill-opacity="0.10" stroke="#33475b" stroke-dasharray="5 4" stroke-width="1.8"/>')
        for x in (-2.6, 2.6):
            add(f'<rect x="{X(15)+x*P-0.9*P}" y="{bot-0.5*P}" width="{1.8*P}" height="{1.0*P}" rx="3" fill="#c0c8cc" fill-opacity="0.7"/>')
        add(f'<text x="{X(15)}" y="{Y(10)}" class="esp" text-anchor="middle">ESP32-S3</text>')
        add(f'<text x="{X(15)}" y="{Y(10)+16}" class="esp2" text-anchor="middle">N16R8 on socket headers</text>')
        add(f'<text x="{X(15)}" y="{Y(10)+32}" class="esp2" text-anchor="middle">(outline; board shown under it)</text>')
        add(f'<text x="{X(12.4)}" y="{bot+1.45*P}" class="esp2d" text-anchor="middle">USB-C ↓</text>')
        used = {"3V3", "IO4", "IO5", "IO6", "IO7", "GND", "IO1", "IO47", "IO9", "IO15", "IO16", "IO17", "IO18", "5V"}
    for i in range(22):
        r = PIN1_ROW + i
        m = -1 if MIRROR else 1
        for c, lab, dx, anc in ((HL, LEFT[i], 0.55 * m, "start" if m > 0 else "end"), (HR, RIGHT[i], -0.55 * m, "end" if m > 0 else "start")):
            on = (c, r) in live
            if on:
                add(f'<rect x="{X(c)-5}" y="{Y(r)-5}" width="10" height="10" fill="#111" stroke="#d6b35a" stroke-width="1.5"/>')
                add(f'<circle cx="{X(c)}" cy="{Y(r)}" r="2.6" fill="#d6b35a"/>')
            elif (c, r) in MECH:
                add(f'<rect x="{X(c)-5}" y="{Y(r)-5}" width="10" height="10" fill="#111" stroke="#9aa7b8" stroke-width="1.5"/>')
                add(f'<circle cx="{X(c)}" cy="{Y(r)}" r="2.6" fill="#9aa7b8"/>')
            else:
                add(f'<rect x="{X(c)-4.5}" y="{Y(r)-4.5}" width="9" height="9" fill="none" stroke="#7f8ea0" stroke-width="1.1"/>')
            add(f'<text x="{X(c)+dx*P}" y="{Y(r)+4}" class="pin{" on" if on else ""}" text-anchor="{anc}">{lab}</text>')

def header(name, pins, title, side):
    cs = [p[0] for p in pins]; rs = [p[1] for p in pins]
    c = cs[0]
    add(f'<rect x="{X(c)-0.45*P}" y="{Y(min(rs))-0.45*P}" width="{0.9*P}" height="{(max(rs)-min(rs))*P+0.9*P}" rx="3" fill="#15171a"/>')
    for c_, r_, lab, net in pins:
        add(f'<rect x="{X(c_)-3.5}" y="{Y(r_)-3.5}" width="7" height="7" fill="#d6b35a"/>')
        tx = X(c_) + side * 0.75 * P
        add(f'<text x="{tx}" y="{Y(r_)+4}" class="pl" text-anchor="{"start" if side>0 else "end"}">{lab}</text>')
    my = (Y(min(rs)) + Y(max(rs))) / 2
    tx = X(c) + side * (2.4 * P)
    lines = title.split("|")
    for k, t in enumerate(lines):
        add(f'<text x="{tx}" y="{my - 8*(len(lines)-1) + k*16 + 4}" class="{"jt" if k==0 else "js"}" text-anchor="{"start" if side>0 else "end"}">{t}</text>')

def resistor_flat(a, b, label, bands, lab_side):
    xa, ya, yb = X(a[0]), Y(a[1]), Y(b[1])
    add(f'<line x1="{xa}" y1="{ya}" x2="{xa}" y2="{yb}" stroke="#a9a9a9" stroke-width="2.4"/>')
    m = (ya + yb) / 2
    add(f'<rect x="{xa-7}" y="{m-20}" width="14" height="40" rx="6" fill="#d9c08c" stroke="#8c7444"/>')
    for k, cc in enumerate(bands):
        add(f'<rect x="{xa-7}" y="{m-14+k*8}" width="14" height="4" fill="{cc}"/>')
    add(f'<text x="{xa+lab_side*14}" y="{m+4}" class="cl" text-anchor="{"start" if lab_side>0 else "end"}">{label}</text>')

def standing(a, b, body, label, lab_xy):
    xa, ya, xb, yb = X(a[0]), Y(a[1]), X(b[0]), Y(b[1])
    add(f'<line x1="{xa}" y1="{ya}" x2="{xb}" y2="{yb}" stroke="#a9a9a9" stroke-width="2.4"/>')
    add(f'<circle cx="{xa}" cy="{ya}" r="8" fill="{body}" stroke="#555"/>')
    add(f'<text x="{lab_xy[0]}" y="{lab_xy[1]}" class="cl" text-anchor="middle">{label}</text>')

def diode_flat(a, b, kpos):
    xa, ya, yb = X(a[0]), Y(a[1]), Y(b[1])
    add(f'<line x1="{xa}" y1="{ya}" x2="{xa}" y2="{yb}" stroke="#a9a9a9" stroke-width="2.4"/>')
    m = (ya + yb) / 2
    add(f'<rect x="{xa-7}" y="{m-18}" width="14" height="36" rx="4" fill="#202326"/>')
    sy = m - 18 if kpos == "top" else m + 13
    add(f'<rect x="{xa-7}" y="{sy}" width="14" height="5" fill="#ddd"/>')

def ulabel(c, r, t, anchor="start"):
    add(f'<text x="{X(c)}" y="{Y(r)+4}" class="ul" text-anchor="{anchor}">{t}</text>')

def parts():
    header("J1", PARTS["J1"], "J1 HX711 (scale)|JST-XH 4", -1)
    header("J2", PARTS["J2"], "J2 Servo|3-pin header", -1)
    header("J7", PARTS["J7"], "J7 Flow sensor|JST-XH 3", -1)
    header("J8", PARTS["J8"], "J8 Display panel|JST-XH 7", -1)
    header("J9", PARTS["J9"], "J9 Buzzer|JST-XH 2", 1)
    header("J6", PARTS["J6"], "J6 AS5600|JST-XH 4", 1)
    header("J3", PARTS["J3"], "J3 5 V in|2.54 mm screw terminal", 1)
    header("J4", PARTS["J4"], "J4 Pump|2.54 mm screw terminal", 1)
    # under the ESP32
    resistor_flat((12, 8), (12, 12), "", ["#d22", "#d22", "#a52"], 1)
    resistor_flat((14, 12), (14, 16), "", ["#8b4513", "#000", "#f80"], 1)
    resistor_flat((13, 2), (13, 6), "", ["#8b4513", "#000", "#f80"], 1)
    resistor_flat((14, 6), (14, 10), "", ["#d22", "#000", "#f80"], 1)
    resistor_flat((17, 15), (17, 19), "", ["#8b4513", "#000", "#d22"], 1)
    ulabel(12.45, 9.6, "R1 220"); ulabel(13.6, 14.6, "R2", "end"); ulabel(13.6, 15.4, "10k", "end")
    ulabel(12.6, 3.6, "R3", "end"); ulabel(12.6, 4.4, "10k", "end")
    ulabel(14.45, 7.6, "R4"); ulabel(14.45, 8.4, "20k")
    ulabel(17.45, 16.6, "R5"); ulabel(17.45, 17.4, "1k")
    # Q2 TO-92, bent flat
    add(f'<rect x="{X(16)-0.62*P}" y="{Y(18)-0.45*P}" width="{0.5*P}" height="{2.9*P}" rx="6" fill="#222"/>')
    for k in range(3):
        add(f'<circle cx="{X(16)}" cy="{Y(18+k)}" r="3.5" fill="#d0d0d0"/>')
    ulabel(15.2, 21.2, "Q2", "end"); ulabel(15.2, 22.0, "S8050", "end")
    # C1 470 uF upright at the right edge
    cx, cy = (X(22) + X(23)) / 2, Y(11)
    add(f'<circle cx="{cx}" cy="{cy}" r="{1.5*P}" fill="#1d3b6e" fill-opacity="0.9" stroke="#9fb6d9" stroke-width="2"/>')
    add(f'<path d="M{cx+1.0*P} {cy-1.1*P} A {1.5*P} {1.5*P} 0 0 1 {cx+1.0*P} {cy+1.1*P}" stroke="#cfd8e3" stroke-width="5" fill="none"/>')
    add(f'<text x="{cx-6}" y="{cy+4}" class="ul" text-anchor="middle">C1</text>')
    add(f'<text x="{X(24)+2.4*P}" y="{Y(11)-4}" class="jt" text-anchor="start">C1 470 µF 10 V</text>')
    add(f'<text x="{X(24)+2.4*P}" y="{Y(11)+12}" class="js" text-anchor="start">+ in bus 22, − in ground hub</text>')
    add(f'<text x="{X(24)+0.75*P}" y="{Y(9.5)+4}" class="pl" text-anchor="start">GND hub</text>')
    # Q1 legs in col 24, body folded flat inward on insulating tape
    add(f'<rect x="{X(20.6)}" y="{Y(13)}" width="{X(23.6)-X(20.6)}" height="{4*P}" rx="2" fill="#1d1f22" fill-opacity="0.88"/>')
    add(f'<rect x="{X(18.4)}" y="{Y(13)+0.4*P}" width="{X(20.6)-X(18.4)}" height="{3.2*P}" rx="2" fill="#b8bec3" fill-opacity="0.9"/>')
    add(f'<circle cx="{X(18.95)}" cy="{Y(15)}" r="5" fill="#8a9096"/>')
    for k, t in enumerate("GDS"):
        add(f'<line x1="{X(23.6)}" y1="{Y(14+k)}" x2="{X(24)}" y2="{Y(14+k)}" stroke="#d0d0d0" stroke-width="3"/>')
        add(f'<circle cx="{X(24)}" cy="{Y(14+k)}" r="4" fill="#d0d0d0"/>')
        add(f'<text x="{X(24)+0.75*P}" y="{Y(14+k)+4}" class="pl" text-anchor="start">{t}</text>')
    add(f'<text x="{X(22.1)}" y="{Y(15)+4}" class="ul" text-anchor="middle">Q1</text>')
    add(f'<text x="{X(24)+2.4*P}" y="{Y(15)-12}" class="jt" text-anchor="start">Q1 IRLZ34N</text>')
    add(f'<text x="{X(24)+2.4*P}" y="{Y(15)+4}" class="js" text-anchor="start">folded flat inward</text>')
    add(f'<text x="{X(24)+2.4*P}" y="{Y(15)+19}" class="js" text-anchor="start">on Kapton (tab = drain)</text>')
    diode_flat((23, 19), (23, 23), "top")
    add(f'<text x="{X(24)+2.4*P}" y="{Y(22.4)+4}" class="js" text-anchor="start">D1 1N5822 flat beside J4,</text>')
    add(f'<text x="{X(24)+2.4*P}" y="{Y(22.4)+18}" class="js" text-anchor="start">stripe on row 19</text>')

def legend(y):
    add(f'<text x="30" y="{y}" class="h2">How to read it</text>'); y += 24
    rows = [
        ("pads", "Solid pad with a black hole: in use. Outlined pad or open-ring hole: not used."),
        ("wire", "Dashed coloured line: insulated wire link on the underside, coloured by signal."),
        ("bridge", "Short grey bar: solder bridge between two neighbouring pads on the underside."),
        ("esp", "Dashed outline: ESP32-S3 on sockets (cols 10, 20). Gold pin: solder, it carries a signal. Grey pin: solder"),
        ("none", "for strength only (corners and middle). Hollow square: socket pin left unsoldered."),
    ]
    for k, t in rows:
        if k == "wire":
            add(f'<line x1="32" y1="{y-4}" x2="72" y2="{y-4}" stroke="#2f6db5" stroke-width="3.5" stroke-dasharray="7 4"/>')
        elif k == "bridge":
            add(f'<line x1="40" y1="{y-4}" x2="64" y2="{y-4}" stroke="#c0c6cc" stroke-width="9" stroke-linecap="round"/>')
        elif k == "none":
            pass
        elif k == "esp":
            add(f'<rect x="34" y="{y-13}" width="36" height="18" fill="none" stroke="#56606b" stroke-dasharray="5 4"/>')
        else:
            add(f'<rect x="34" y="{y-12}" width="36" height="16" rx="8" fill="{COPPER}" stroke="#9aa3ad"/>')
        add(f'<text x="84" y="{y}" class="tb">{t}</text>'); y += 24
    y += 6
    add(f'<text x="30" y="{y}" class="h2">Underside wire links (column, row)</text>'); y += 20
    names = {"V5": "5 V", "5V": "ESP 5V", "FLOW5": "flow signal", "BUZC": "buzzer −", "GATE": "gate", "DRAIN": "drain"}
    half = (len(WIRES) + 1) // 2
    for i, (p, q, net) in enumerate(WIRES):
        cx = 30 if i < half else 500
        yy = y + (i % half) * 18
        add(f'<line x1="{cx}" y1="{yy-4}" x2="{cx+22}" y2="{yy-4}" stroke="{NET_COL[net]}" stroke-width="3.5" stroke-dasharray="6 3"/>')
        add(f'<text x="{cx+30}" y="{yy}" class="tb">{names.get(net, net)}: ({p[0]},{p[1]}) → ({q[0]},{q[1]})</text>')
    y += half * 18 + 4
    add(f'<text x="30" y="{y}" class="sm">Solder bridges ({len(BRIDGES)}) are the grey bars in the drawing.</text>'); y += 24
    y += 6
    add(f'<text x="30" y="{y}" class="h2">GPIO plan (one ESP32-S3, no conflicts)</text>'); y += 22
    gp = [("IO4", "servo", "#f08a24"), ("IO7", "pump MOSFET", "#2f6db5"),
          ("IO1 / IO47", "I2C: AS5600 (0x36) and OLED (0x3C) share it", "#2f9a46"),
          ("IO5 / IO6", "HX711 DT / SCK", "#1f9e89"), ("IO9", "flow sensor (via 10k/20k divider)", "#00838f"),
          ("IO15 / 16 / 17", "panel buttons, to GND, internal pull-ups", "#7e57c2"),
          ("IO18", "passive buzzer, PWM tones via Q2", "#c0ca33"), ("IO48", "board RGB LED, free status light", "#888")]
    for a, b, cc in gp:
        add(f'<rect x="32" y="{y-11}" width="12" height="12" fill="{cc}"/><text x="52" y="{y}" class="tb"><tspan font-weight="700">{a}</tspan>  {b}</text>'); y += 20
    y += 6
    add(f'<text x="30" y="{y}" class="h2">Parts</text>'); y += 20
    for t in ["2 × 22-pin female sockets. JST-XH 2.5 mm: J1 4, J6 4, J7 3, J8 7, J9 2. J2 3-pin male header. J3, J4 2-pin 2.54 mm screw terminals",
              "Under the ESP32, flat: R1 220, R2 10k, R3 10k, R4 20k, R5 1k, Q2 S8050 (or 2N2222)",
              "Edge: Q1 IRLZ34N on Kapton, D1 1N5822/SS34, C1 470 µF 10 V. 1N4148 across the buzzer if it is magnetic"]:
        add(f'<text x="30" y="{y}" class="tb">{t}</text>'); y += 19
    y += 6
    notes = [
        "Avoided: strapping pins IO0, IO3, IO45, IO46; IO35–37 (PSRAM); IO19/20 (USB); IO8 (existing indicator role).",
        "Power: J3 5 V in -> bus 22 (the 5 V rail) -> pump, servo, flow sensor, buzzer and the ESP32 5V pin directly.",
        "Buses: left 8 = 3.3 V (from pin 3V3), centre 15 = ground, right 22 = 5 V. J3 GND -> hub (right rows 8–11) -> bus 15.",
        "Use thicker wire (22–24 AWG) for servo + and GND and the hub-to-bus-15 tie: servo current runs there.",
        "Still free: cols 16–19 rows 2–13 under the ESP32, bus 22 holes for more 5 V taps, and many unused pins.",
        "Connectors: GND is pin 1, at the top end, on every signal connector. JST-XH 2.5 mm pitch fits 2.54 mm holes up to 7 pins.",
        "Firmware: one image must combine VC2 (valve, pump) and WT1 (HX711) plus flow, buttons, buzzer and OLED.",
    ]
    for t in notes:
        add(f'<text x="30" y="{y}" class="sm">{t}</text>'); y += 18
    return y

def back_view(used):
    """Underside: solder points, wire links and bridges only."""
    for (c, r), who in used.items():
        add(f'<circle cx="{X(c)}" cy="{Y(r)}" r="5.2" fill="#c9ced4" stroke="#6b737c" stroke-width="1"/>')
    bridges(); wires()
    for name, pins in PARTS.items():
        xs = [X(c) for c, r, _, _ in pins]; ys = [Y(r) for c, r, _, _ in pins]
        mx, my = sum(xs) / len(xs), sum(ys) / len(ys)
        s_ = 1 if mx > X(15) else -1
        if name.startswith("J"):
            add(f'<text x="{mx + s_*2.5*P}" y="{my+4}" class="jt" text-anchor="{"start" if s_ > 0 else "end"}">{name}</text>')
            for c, r, lab, _ in pins:
                add(f'<text x="{X(c) + s_*0.45*P}" y="{Y(r)+3.5}" class="bl" text-anchor="{"start" if s_ > 0 else "end"}">{lab}</text>')
        else:
            add(f'<text x="{mx+7}" y="{my-7}" class="ul">{name}</text>')
    for i in range(22):
        r = PIN1_ROW + i
        for c, lab in ((HL, LEFT[i]), (HR, RIGHT[i])):
            if (c, r) in used:
                s_ = 1 if X(c) > X(15) else -1
                add(f'<text x="{X(c) - s_*0.5*P}" y="{Y(r)+3.5}" class="pin on" text-anchor="{"end" if s_ > 0 else "start"}">{lab}</text>')

def main(path, view="all"):
    global MIRROR
    MIRROR = (view == "back")
    out.clear()
    used = check()
    live = esp_live(used)
    shown = {h: w for h, w in used.items() if not (w.startswith('ESP') and h not in live and h not in MECH)}
    x0, y0, x1, y1 = board(shown)
    if view == "all":
        bridges(); wires(); esp(live); parts()
        yend = legend(y1 + 50)
        title = "Proposed 70 × 50 board: full controller"
    elif view == "front":
        esp(live); parts()
        yend = y1 + 30
        title = "Front (component side): parts and ESP32 sockets only"
    else:
        back_view(shown)
        add(f'<text x="{(x0+x1)/2}" y="{y0-58}" class="mir" text-anchor="middle">MIRRORED: board flipped over, solder side up</text>')
        yend = y1 + 30
        title = "Back (solder side): wire links and solder bridges"
    W, H = int(x1 + 275), int(yend + 14)
    head = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" font-family="Helvetica, Arial, sans-serif">
<defs><marker id="a" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10z" fill="#56606b"/></marker></defs>
<style>
.h1{{font-size:24px;font-weight:700;fill:#1d2733}} .h2{{font-size:16px;font-weight:700;fill:#2b3642}}
.sm{{font-size:12.5px;fill:#4a5560}} .ax{{font-size:10px;fill:#6b737c}} .dim{{font-size:12px;fill:#56606b}}
.tb{{font-size:13px;fill:#2b3642}} .bus{{font-size:10px;font-weight:700;fill:#1d2733}}
.pin{{font-size:9px;fill:#b9c6d2;stroke:#0f1720;stroke-width:2.5px;paint-order:stroke}} .pin.on{{fill:#fff;font-weight:700;font-size:10px}}
.esp{{font-size:17px;font-weight:700;fill:#fff;stroke:#0f1720;stroke-width:3px;paint-order:stroke}}
.esp2{{font-size:11px;fill:#eef2f5;stroke:#0f1720;stroke-width:2.5px;paint-order:stroke}} .esp2d{{font-size:11px;fill:#1d2733;font-weight:700}}
.pl{{font-size:11px;fill:#0f3d8a;font-weight:700;stroke:#ffffff;stroke-width:3px;paint-order:stroke}}
.jt{{font-size:13px;font-weight:700;fill:#1d2733}} .js{{font-size:11.5px;fill:#4a5560}} .cl{{font-size:11px;fill:#fff}} .mir{{font-size:15px;font-weight:700;fill:#b3261e}} .bl{{font-size:10px;fill:#fff;font-weight:700;stroke:#0f1720;stroke-width:2.5px;paint-order:stroke}} .ul{{font-size:11px;font-weight:700;fill:#ffd54a;stroke:#0f1720;stroke-width:3px;paint-order:stroke}}
</style>
<rect width="{W}" height="{H}" fill="#f4f1ea"/>
<text x="30" y="38" class="h1">{title}</text>
<text x="30" y="60" class="sm">Paired-pad protoboard cut to columns 6–24 · ESP32-S3 on sockets, pin 1 in row 2, straddling bus 15</text>
<text x="30" y="78" class="sm">Valve, pump, scale, flow sensor and display panel on one ESP32 · proposal v7, not built · 2026-12-15</text>
'''
    with open(path, "w") as fh:
        fh.write(head + "\n".join(out) + "\n</svg>\n")

if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else "all")
