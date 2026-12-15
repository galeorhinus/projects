#!/usr/bin/env python3
"""E004 - valve bench breadboard wiring view (E003 geometry), rendered to SVG.
Usage: python3 Watering_Breadboard_E004.py out.svg

Geometry follows Watering_Breadboard_E003.scad: two 830-point boards side by
side, the ESP32-S3 straddling them (headers at +/-5 pitch, first pin in row 5,
antenna up), one centre rail kept between the boards, an outer rail on each
board. Units below are breadboard pitches (2.54 mm); x = 0 is the centre line.
"""
import sys

P = 20            # px per pitch
ROWS = 63
OX = 520          # px of x = 0
OY = 215          # px of row 1

def X(x): return OX + x * P
def Y(r): return OY + (r - 1) * P

LEFT = ["3V3","3V3","RST","IO4","IO5","IO6","IO7","IO15","IO16","IO17","IO18",
        "IO8","IO3","IO46","IO9","IO10","IO11","IO12","IO13","IO14","5V","GND"]
RIGHT = ["GND","TX","RX","IO1","IO2","IO42","IO41","IO40","IO39","IO38","IO37",
         "IO36","IO35","IO0","IO45","IO48","IO47","IO21","IO20","IO19","GND","GND"]
FIRST = 5          # row of pin 1 (E003 first_row=4, zero-based)
def pin_row(n): return FIRST + n - 1

INNER = [3, 4, 5, 6, 7]          # inner bank, |x| in pitches
OUTER = [10, 11, 12, 13, 14]     # outer bank
RAIL_OUT = (15.7, 16.7)          # outer rail lines |x| (blue inner, red outer)
RAIL_C = (-0.5, 0.5)             # centre rail: red at -0.5, blue at +0.5

def rail_rows():
    # 50 holes per conductor in groups of 5, offset 2 rows (E003 rail()).
    return [k + k // 5 + 2 + 1 for k in range(50)]
RR = rail_rows()
def rail_row_near(r):
    return min(RR, key=lambda q: abs(q - r))

out = []
def add(s): out.append(s)

# ---------------------------------------------------------------- wires
# colour, confirmed?  Confirmed = Parag told us the colour.
RED, BLK = "#d23a32", "#262a30"
UNK = "#8b929a"
wires = []
def wire(n, pts, col, confirmed, frm, to, label_at=None):
    wires.append(dict(n=n, pts=pts, col=col, ok=confirmed, frm=frm, to=to,
                      lab=label_at if label_at is not None else len(pts) // 2))

def board_bg():
    W = 46 * P
    add(f'<rect x="0" y="0" width="{OX*2+80}" height="{Y(ROWS)+680}" fill="#f4f1ea"/>')
    for s in (-1, 1):
        x0, x1 = sorted((X(s * 2), X(s * 17.6)))
        add(f'<rect x="{x0}" y="{Y(1)-1.2*P}" width="{x1-x0}" height="{(ROWS+1.4)*P}" rx="8" fill="#fbfaf6" stroke="#d6d2c6"/>')
        # centre channel of each board
        c0, c1 = sorted((X(s * 8.1), X(s * 8.9)))
        add(f'<rect x="{c0}" y="{Y(1)-0.6*P}" width="{c1-c0}" height="{(ROWS+0.2)*P}" fill="#e3e0d6"/>')
    # retained centre rail strip
    add(f'<rect x="{X(-1.4)}" y="{Y(1)-1.2*P}" width="{2.8*P}" height="{(ROWS+1.4)*P}" rx="6" fill="#fbfaf6" stroke="#d6d2c6"/>')

def holes():
    for r in range(1, ROWS + 1):
        for s in (-1, 1):
            for c in INNER + OUTER:
                add(f'<rect x="{X(s*c)-3}" y="{Y(r)-3}" width="6" height="6" fill="#9aa0a6"/>')
        if r % 5 == 0 or r == 1:
            for s in (-1, 1):
                add(f'<text x="{X(s*9.6 if s>0 else s*9.6)}" y="{Y(r)+3}" class="rn" text-anchor="middle">{r}</text>')
    # rails
    for xs, cols in (((-RAIL_OUT[1], -RAIL_OUT[0]), (RED, "#2f6db5")),
                     ((RAIL_OUT[0], RAIL_OUT[1]), ("#2f6db5", RED)),
                     (RAIL_C, (RED, "#2f6db5"))):
        for x, c in zip(xs, cols):
            off = 0.5 if c == RED and abs(x) > 1 else 0
            lx = X(x) + (-0.5 * P if (c == RED and x < 0 and abs(x) > 1) else 0)
            for r in RR:
                add(f'<rect x="{X(x)-3}" y="{Y(r)-3}" width="6" height="6" fill="#9aa0a6"/>')
    def railline(x, c, side):
        add(f'<line x1="{X(x)+side*0.38*P}" y1="{Y(1)-0.8*P}" x2="{X(x)+side*0.38*P}" y2="{Y(ROWS)+0.8*P}" stroke="{c}" stroke-width="2"/>')
    railline(-16.7, RED, -1); railline(-15.7, "#2f6db5", 1)
    railline(16.7, "#2f6db5", 1); railline(15.7, RED, -1)
    railline(-0.5, RED, -1); railline(0.5, "#2f6db5", 1)
    # bank / board labels
    add(f'<text x="{X(-9)}" y="{Y(1)-3.4*P}" class="h2" text-anchor="middle">Breadboard A (830)</text>')
    add(f'<text x="{X(9)}" y="{Y(1)-3.4*P}" class="h2" text-anchor="middle">Breadboard B (830)</text>')

def rail_tag(x, r, text, col):
    add(f'<text x="{X(x)}" y="{Y(r)}" class="rt" fill="{col}" text-anchor="middle" transform="rotate(-90 {X(x)} {Y(r)})">{text}</text>')

def esp32():
    top = Y(FIRST) - 3.3 * P
    bot = Y(pin_row(22)) + 1.0 * P
    add(f'<rect x="{X(-5.5)}" y="{top}" width="{11*P}" height="{bot-top}" rx="4" fill="#24384a" opacity="0.93"/>')
    add(f'<rect x="{X(-3.6)}" y="{top-2.3*P}" width="{7.2*P}" height="{2.6*P+18}" rx="3" fill="#3b4b43"/>')
    add(f'<rect x="{X(-2.5)}" y="{top+0.4*P}" width="{5.0*P}" height="{6.2*P}" rx="2" fill="#bcc4c8"/>')
    add(f'<text x="{X(0)}" y="{top+3.8*P}" class="chip" text-anchor="middle">N16R8</text>')
    add(f'<text x="{X(0)}" y="{top-1.3*P}" class="sm" fill="#ffffff" text-anchor="middle">antenna</text>')
    add(f'<text x="{X(0)}" y="{Y(15)}" class="esp" text-anchor="middle">ESP32-S3</text>')
    add(f'<text x="{X(0)}" y="{Y(16)+4}" class="sm" fill="#e9eef2" text-anchor="middle">DevKit, dual USB-C</text>')
    for x in (-2.6, 2.6):
        add(f'<rect x="{X(x)-0.9*P}" y="{bot-0.6*P}" width="{1.8*P}" height="{1.2*P}" rx="3" fill="#c0c8cc"/>')
    for i in range(22):
        r = pin_row(i + 1)
        for s, lab in ((-1, LEFT[i]), (1, RIGHT[i])):
            used = lab in ("3V3", "IO4", "IO7", "GND", "IO1", "IO47") and not (
                (s < 0 and lab == "3V3" and i == 1) or (s > 0 and lab == "GND" and i > 0) or
                (s < 0 and lab == "GND" and i != 21))
            add(f'<circle cx="{X(s*5)}" cy="{Y(r)}" r="4.2" fill="#d6b35a" stroke="#7d6420"/>')
            add(f'<text x="{X(s*3.75)}" y="{Y(r)+3.5}" class="pin{" used" if used else ""}" text-anchor="middle">{lab}</text>')
    # USB cable to computer
    ux = X(-2.6)
    add(f'<path d="M{ux} {bot+0.6*P} L{ux} {bot+4.2*P}" stroke="#555" stroke-width="7" fill="none" stroke-linecap="round" opacity="0.75"/>')
    add(f'<text x="{ux-8}" y="{bot+4.6*P}" class="sm" text-anchor="end">USB to computer</text>')

def comp_resistor(x, r1, r2, label, bands):
    xa, ya, yb = X(x), Y(r1), Y(r2)
    add(f'<line x1="{xa}" y1="{ya}" x2="{xa}" y2="{yb}" stroke="#9a9a9a" stroke-width="2.2"/>')
    m = (ya + yb) / 2
    add(f'<rect x="{xa-6}" y="{m-15}" width="12" height="30" rx="5" fill="#d9c08c" stroke="#8c7444"/>')
    for k, b in enumerate(bands):
        add(f'<rect x="{xa-6}" y="{m-11+k*6}" width="12" height="3" fill="{b}"/>')
    for yy in (ya, yb):
        add(f'<circle cx="{xa}" cy="{yy}" r="3.2" fill="#b5b5b5"/>')
    add(f'<text x="{xa-10}" y="{m+4}" class="cl" text-anchor="end">{label}</text>')

def comp_mosfet(x, rg):
    # TO-220 standing up, legs G D S in rows rg..rg+2 (top view)
    add(f'<rect x="{X(x)-0.75*P}" y="{Y(rg)-0.75*P}" width="{1.5*P}" height="{2+2.5*P}" rx="2" fill="#1d1f22"/>')
    add(f'<rect x="{X(x)+0.75*P}" y="{Y(rg)-0.75*P}" width="{0.35*P}" height="{2+2.5*P}" fill="#b8bec3"/>')
    for k, t in enumerate("GDS"):
        add(f'<circle cx="{X(x)}" cy="{Y(rg+k)}" r="3.4" fill="#c9c9c9"/>')
        add(f'<text x="{X(x)-0.45*P}" y="{Y(rg+k)+4}" class="sm" fill="#fff" font-weight="700" text-anchor="middle">{t}</text>')
    add(f'<text x="{X(x)}" y="{Y(rg+2)+1.45*P}" class="cl b" text-anchor="middle">IRLZ34N</text>')

def comp_buzzer(x, rneg, rpos):
    cy = (Y(rneg) + Y(rpos)) / 2
    add(f'<circle cx="{X(x)}" cy="{cy}" r="{2.35*P}" fill="#16181b" stroke="#000"/>')
    add(f'<circle cx="{X(x)}" cy="{cy}" r="{0.5*P}" fill="#333"/>')
    add(f'<text x="{X(x)}" y="{Y(rneg)+5}" class="wl" fill="#fff" text-anchor="middle">−</text>')
    add(f'<text x="{X(x)}" y="{Y(rpos)+5}" class="wl" fill="#fff" text-anchor="middle">+</text>')
    add(f'<text x="{X(-9.8)}" y="{cy-6}" class="cl b" text-anchor="end">Active buzzer</text>')
    add(f'<text x="{X(-9.8)}" y="{cy+10}" class="cl" text-anchor="end">(pump stand-in)</text>')

def comp_diode(x, ra, rk):
    xa, ya, yk = X(x), Y(ra), Y(rk)
    add(f'<line x1="{xa}" y1="{ya}" x2="{xa}" y2="{yk}" stroke="#9a9a9a" stroke-width="2.2"/>')
    m = (ya + yk) / 2
    add(f'<rect x="{xa-6}" y="{m-14}" width="12" height="28" rx="3" fill="#202326"/>')
    add(f'<rect x="{xa-6}" y="{m+7}" width="12" height="5" fill="#d8d8d8"/>')   # stripe = cathode
    for yy in (ya, yk):
        add(f'<circle cx="{xa}" cy="{yy}" r="3.2" fill="#b5b5b5"/>')

def box(x0, y0, w, h, title, lines, fill="#ffffff", stroke="#8a8578"):
    add(f'<rect x="{x0}" y="{y0}" width="{w}" height="{h}" rx="8" fill="{fill}" stroke="{stroke}"/>')
    add(f'<text x="{x0+10}" y="{y0+20}" class="bt">{title}</text>')
    for i, t in enumerate(lines):
        add(f'<text x="{x0+10}" y="{y0+38+i*15}" class="sm">{t}</text>')

# ---------------------------------------------------------------- layout
def build():
    board_bg(); holes(); esp32()
    rail_tag(-17.6, 30, "SERVO +5 V", RED); rail_tag(-14.9, 30, "GND", "#2f6db5")
    rail_tag(-1.35, 52, "+5.25 V PUMP", RED); rail_tag(1.35, 52, "GND", "#2f6db5")
    rail_tag(17.6, 30, "unused", "#999"); rail_tag(14.9, 30, "unused", "#999")

    # --- pump driver on board A inner bank, below the ESP32
    R_GPIO, R_G, R_D, R_S = 36, 40, 41, 42
    R_BN, R_BP = 46, 49
    comp_resistor(-6, R_GPIO, R_G, "220 Ω", ["#d22", "#d22", "#a52"])
    comp_resistor(-7, R_G, R_S, "10 kΩ", ["#8b4513", "#000", "#f80"])
    comp_mosfet(-5, R_G)
    comp_buzzer(-7, R_BN, R_BP)
    comp_diode(-4, R_BN, R_BP)
    add(f'<text x="{X(-4)}" y="{Y(R_BP)+1.7*P}" class="cl b" text-anchor="middle">Diode 1N5822 / SS34</text>')
    add(f'<text x="{X(-4)}" y="{Y(R_BP)+2.5*P}" class="cl" text-anchor="middle">stripe (cathode) to +5.25 V</text>')

    # --- servo plug, board A outer bank
    S_SIG, S_P, S_N = 7, 8, 9
    for r, c in ((S_SIG, "#f08a24"), (S_P, RED), (S_N, "#6b3b1f")):
        add(f'<path d="M{X(-12)} {Y(r)} L{X(-19.5)} {Y(r)}" stroke="{c}" stroke-width="4" fill="none" stroke-dasharray="7 4"/>')
    add(f'<rect x="{X(-12)-7}" y="{Y(S_SIG)-9}" width="14" height="{2*P+18}" rx="2" fill="#222"/>')
    box(X(-25.6), Y(S_SIG) - 30, 118, 92, "Servo", ["signal / + / −", "plug, 3 rows", "(lead colours", " assumed)"])

    # --- AS5600 off board to the right
    ax, ay = X(19.6), Y(5) - 18
    box(ax, ay, 122, 9.2 * P, "AS5600", ["encoder board", "on the valve", "3.3 V"], fill="#e6efe9", stroke="#587e70")
    pads = {"VCC": Y(11), "GND": Y(12.5), "SDA": Y(14), "SCL": Y(15.5)}
    for k, yy in pads.items():
        add(f'<circle cx="{ax}" cy="{yy}" r="5" fill="#d6b35a" stroke="#7d6420"/>')
        add(f'<text x="{ax+10}" y="{yy+4}" class="cl b">{k}</text>')

    # --- supplies
    sx, sy = X(-25.6), Y(56)
    box(sx, sy, 150, 66, "Servo supply 5 V", ["external, own adapter"], fill="#fff6f4")
    px, py = X(-8.6), Y(ROWS) + 2.4 * P
    box(px, py, 172, 52, "Pump supply 5.25 V", ["separate from servo"], fill="#fff6f4")

    # ---------------------------------------------------------- wires
    rA = lambda r: rail_row_near(r)
    wire(1, [(X(7), Y(pin_row(4))), (X(7.6), Y(pin_row(4))), (X(7.6), Y(1)-2.0*P),
             (X(18.2), Y(1)-2.0*P), (X(18.2), pads["SDA"]), (ax, pads["SDA"])],
         "#2f9a46", True, "ESP32 IO1 (R4, row 8)", "AS5600 SDA", label_at=4)
    wire(2, [(X(7), Y(pin_row(17))), (X(18.8), Y(pin_row(17))), (X(18.8), pads["SCL"]), (ax, pads["SCL"])],
         "#e6c619", True, "ESP32 IO47 (R17, row 21)", "AS5600 SCL", label_at=1)
    wire(3, [(X(-7), Y(pin_row(1))), (X(-7.6), Y(pin_row(1))), (X(-7.6), Y(1)-2.6*P),
             (X(17.0), Y(1)-2.6*P), (X(17.0), pads["VCC"]), (ax, pads["VCC"])],
         RED, False, "ESP32 3V3 (L1, row 5)", "AS5600 VCC", label_at=3)
    wire(4, [(X(7), Y(pin_row(1))), (X(17.6), Y(pin_row(1))), (X(17.6), pads["GND"]), (ax, pads["GND"])],
         BLK, False, "ESP32 GND (R1, row 5)", "AS5600 GND", label_at=1)
    wire(5, [(X(-7), Y(pin_row(4))), (X(-8.5), Y(pin_row(4))), (X(-8.5), Y(S_SIG)), (X(-10), Y(S_SIG))],
         UNK, False, "ESP32 IO4 (L4, row 8)", "servo signal (row 7)", label_at=1)
    wire(6, [(X(-14), Y(S_P)), (X(-16.7), Y(rA(S_P)))], RED, False, "servo + (row 8)", "A rail +5 V")
    wire(7, [(X(-13), Y(S_N)), (X(-13), Y(S_N)+0.9*P), (X(-15.7), Y(rA(S_N+1)))], BLK, False, "servo − (row 9)", "A rail GND", label_at=1)
    wire(8, [(X(-7), Y(pin_row(22))), (X(-8.5), Y(pin_row(22))), (X(-8.5), Y(pin_row(22))+0.6*P),
             (X(-15.7), Y(pin_row(22))+0.6*P), (X(-15.7), Y(rA(pin_row(22)+1)))],
         BLK, False, "ESP32 GND (L22, row 26)", "A rail GND", label_at=3)
    wire(9, [(X(-7), Y(pin_row(7))), (X(-9.2), Y(pin_row(7))), (X(-9.2), Y(R_GPIO)), (X(-7), Y(R_GPIO))],
         UNK, False, "ESP32 IO7 (L7, row 11)", "220 Ω (row 36)", label_at=2)
    wire(10, [(X(-3), Y(R_S)), (X(0.5), Y(rA(R_S)))], BLK, False, "MOSFET S (row 42)", "centre rail GND")
    wire(11, [(X(-3), Y(R_D)), (X(-2.2), Y(R_D)), (X(-2.2), Y(R_BN)), (X(-3), Y(R_BN))],
         UNK, False, "MOSFET D (row 41)", "buzzer − / diode anode (row 46)", label_at=2)
    wire(12, [(X(-3), Y(R_BP)), (X(-0.5), Y(rA(R_BP)))], RED, False, "buzzer + / diode stripe (row 49)", "centre rail +5.25 V")
    wire(13, [(X(-15.7), Y(rA(58))), (X(-11.0), Y(rA(58))+0.5*P), (X(-2.0), Y(rA(58))+0.5*P), (X(0.5), Y(rA(58)))],
         BLK, False, "A rail GND", "centre rail GND (common ground)", label_at=2)
    wire(14, [(sx+150, sy+26), (X(-16.7), Y(rA(58)))], RED, False, "servo supply +", "A rail +5 V")
    wire(15, [(sx+150, sy+46), (X(-15.7), Y(rA(61)))], BLK, False, "servo supply −", "A rail GND")
    wire(16, [(px+40, py), (X(-0.5), Y(rA(62)))], RED, False, "pump supply +", "centre rail +5.25 V")
    wire(17, [(px+120, py), (X(0.5), Y(rA(62)))], BLK, False, "pump supply −", "centre rail GND")

    for w in wires:
        d = "M" + " L".join(f"{x:.1f} {y:.1f}" for x, y in w["pts"])
        add(f'<path d="{d}" stroke="#00000033" stroke-width="7" fill="none" stroke-linejoin="round" stroke-linecap="round"/>')
        dash = "" if w["ok"] else ' stroke-dasharray="9 5"'
        add(f'<path d="{d}" stroke="{w["col"]}" stroke-width="4.5" fill="none" stroke-linejoin="round" stroke-linecap="round"{dash}/>')
        for x, y in (w["pts"][0], w["pts"][-1]):
            add(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="3.6" fill="{w["col"]}" stroke="#fff" stroke-width="1.2"/>')
    for w in wires:
        i = w["lab"]
        a, b = w["pts"][i - 1], w["pts"][i]
        mx, my = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
        add(f'<circle cx="{mx:.1f}" cy="{my:.1f}" r="10" fill="#fff" stroke="{w["col"]}" stroke-width="2.5"/>')
        add(f'<text x="{mx:.1f}" y="{my+4:.1f}" class="wn" text-anchor="middle">{w["n"]}</text>')

def legend_and_table(y0):
    add(f'<text x="30" y="{y0}" class="h2">Wires</text>')
    add(f'<line x1="30" y1="{y0+22}" x2="80" y2="{y0+22}" stroke="#2f9a46" stroke-width="4.5"/>')
    add(f'<text x="90" y="{y0+26}" class="sm">solid = colour confirmed by Parag</text>')
    add(f'<line x1="330" y1="{y0+22}" x2="380" y2="{y0+22}" stroke="{RED}" stroke-width="4.5" stroke-dasharray="9 5"/>')
    add(f'<text x="390" y="{y0+26}" class="sm">dashed = colour assumed</text>')
    add(f'<line x1="580" y1="{y0+22}" x2="630" y2="{y0+22}" stroke="{UNK}" stroke-width="4.5" stroke-dasharray="9 5"/>')
    add(f'<text x="640" y="{y0+26}" class="sm">grey = colour unknown</text>')
    y = y0 + 52
    for w in wires:
        add(f'<circle cx="42" cy="{y-4}" r="9" fill="#fff" stroke="{w["col"]}" stroke-width="2.5"/>')
        add(f'<text x="42" y="{y}" class="wn" text-anchor="middle">{w["n"]}</text>')
        dash = "" if w["ok"] else ' stroke-dasharray="7 4"'
        add(f'<line x1="60" y1="{y-4}" x2="92" y2="{y-4}" stroke="{w["col"]}" stroke-width="4.5"{dash}/>')
        add(f'<text x="102" y="{y}" class="tb">{w["frm"]}  →  {w["to"]}</text>')
        y += 22
    y += 12
    notes = [
        "Board geometry, pin map and header position are from E003 (header pin 1 in row 5, antenna up, USB down).",
        "Confirmed: SDA green on IO1, SCL yellow on IO47, servo signal on IO4, pump gate from IO7, all grounds common.",
        "Assumed: where the pump parts, servo plug and supply leads sit, which rail carries which supply,",
        "and every dashed or grey wire colour. Send a photo or the real colours and I will redraw.",
        "Keep real pump current off the breadboard (TODO: measure MOSFET temperature at pump current).",
    ]
    for t in notes:
        add(f'<text x="30" y="{y}" class="sm">{t}</text>'); y += 17
    return y

def main(path):
    build()
    yend = legend_and_table(Y(ROWS) + 6.5 * P)
    W, H = OX * 2 + 60, yend + 20
    head = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" font-family="Helvetica, Arial, sans-serif">
<style>
.h1{{font-size:24px;font-weight:700;fill:#1d2733}} .h2{{font-size:17px;font-weight:700;fill:#2b3642}}
.sm{{font-size:12.5px;fill:#4a5560}} .rn{{font-size:10px;fill:#8a8f94}} .rt{{font-size:11px;font-weight:700;letter-spacing:1px}}
.pin{{font-size:9.5px;fill:#9fb0bf}} .pin.used{{fill:#fff;font-weight:700}} .esp{{font-size:16px;font-weight:700;fill:#fff}}
.chip{{font-size:13px;font-weight:700;fill:#33414d}} .cl{{font-size:12px;fill:#2b3642;stroke:#fbfaf6;stroke-width:3.5px;paint-order:stroke;stroke-linejoin:round}} .b{{font-weight:700}}
.bt{{font-size:14px;font-weight:700;fill:#1d2733}} .wn{{font-size:11px;font-weight:700;fill:#1d2733}} .wl{{font-size:16px;font-weight:700}}
.tb{{font-size:13px;fill:#2b3642}}
</style>
<rect width="{W}" height="{H}" fill="#f4f1ea"/>
<text x="30" y="40" class="h1">Valve bench breadboard wiring</text>
<text x="30" y="62" class="sm">ESP32-S3 valve board (VC2) · servo IO4 · AS5600 IO1/IO47 · pump switch IO7 · drawn on E003 geometry · 2026-12-15</text>
'''
    body = "\n".join(out[1:])  # skip first bg rect (replaced by full one)
    with open(path, "w") as f:
        f.write(head + body + "\n</svg>\n")

if __name__ == "__main__":
    main(sys.argv[1])
