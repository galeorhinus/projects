#!/usr/bin/env python3
"""Build a print-ready US Letter PDF of the controller layout.

Page 1: board at 1:1 (2.54 mm pitch) with scale checks.
Page 2: whole drawing scaled to fit.
Pages 3+: build tables generated from the same design data.
Usage: python3 Watering_Protoboard_E006_pdf.py Watering_Protoboard_E006.py out.html, then print to PDF (Letter) with Chromium
"""
import importlib.util, sys, html

spec = importlib.util.spec_from_file_location("lay", sys.argv[1])
L = importlib.util.module_from_spec(spec); spec.loader.exec_module(L)
import re
SV = {}
for v in ("all", "front", "back"):
    L.main(f"/tmp/_{v}.svg", v)
    SV[v] = open(f"/tmp/_{v}.svg").read()
L.MIRROR = False
used = L.check()
live = L.esp_live(used)

MM_PER_PX = 2.54 / L.P
x0, x1 = L.X(L.C0) - 0.5 * L.P, L.X(L.C1) + 0.5 * L.P
y0, y1 = L.Y(1) - 2.3 * L.P, L.Y(L.ROWS) + 1.8 * L.P
def body(svg): return svg[svg.index(">", svg.index("<svg")) + 1: svg.rindex("</svg>")]
def crop(svg, region, css):
    cx0, cy0, cx1, cy1 = region
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{cx0} {cy0} {cx1-cx0} {cy1-cy0}" '
            f'style="{css}" font-family="Helvetica, Arial, sans-serif">{body(svg)}</svg>')
REG = {"front": (0, y0 - 75, x1 + 250, y1 + 40), "back": (x0 - 135, y0 - 75, x1 + 135, y1 + 40)}
def one2one(v):
    r = REG[v]
    return crop(SV[v], r, f"width:{(r[2]-r[0])*MM_PER_PX:.2f}mm;height:{(r[3]-r[1])*MM_PER_PX:.2f}mm")
def big(v):
    return crop(SV[v], REG[v], "width:100%;height:228mm")
fit = re.sub(r'(<svg[^>]*?) width="\d+" height="\d+"', r'\1 class="fit"', SV["all"], count=1)
SCALE = (
  '<svg class="scale" xmlns="http://www.w3.org/2000/svg" style="width:110mm;height:12mm" viewBox="0 0 110 12" font-family="Helvetica, Arial, sans-serif">'
  '<rect x="0" y="2" width="50" height="3" fill="#1d2733"/>'
  + "".join(f'<rect x="{k}" y="2" width="10" height="3" fill="#fff" stroke="#1d2733" stroke-width="0.2"/>' for k in (0, 20, 40))
  + '<text x="0" y="10" font-size="3">0</text><text x="45" y="10" font-size="3">50 mm</text>'
  + f'<line x1="60" y1="3.5" x2="{60 + 25.4}" y2="3.5" stroke="#1d2733" stroke-width="0.4"/>'
  + "".join(f'<line x1="{60 + k*2.54:.2f}" y1="1.5" x2="{60 + k*2.54:.2f}" y2="5.5" stroke="#1d2733" stroke-width="0.3"/>' for k in range(11))
  + '<text x="60" y="10" font-size="3">10 holes = 25.4 mm</text></svg>')

def esc(t): return html.escape(str(t))
NAMES = {"V5": "5 V", "FLOW5": "flow signal (5 V)", "BUZC": "buzzer −", "BUZB": "buzzer base",
         "GATE": "MOSFET gate", "DRAIN": "MOSFET drain / pump −"}
def net(n): return NAMES.get(n, n)

# ESP32 pins to solder
pins = []
for i in range(22):
    r = L.PIN1_ROW + i
    for c, lab, side in ((L.HL, L.LEFT[i], "L"), (L.HR, L.RIGHT[i], "R")):
        if (c, r) in live: pins.append((f"{side}{i+1}", lab, f"({c},{r})", "signal / power"))
        elif (c, r) in L.MECH: pins.append((f"{side}{i+1}", lab, f"({c},{r})", "strength only"))

DESC = {
    "J1": "HX711 on the scale: JST-XH 4-pin (2.5 mm)", "J2": "Servo: 3-pin 2.54 mm male header (servo plug: brown GND, red +, orange signal)",
    "J3": "5 V in from USB-C supply board: 2-pin 2.54 mm screw terminal, about 6 A",
    "J4": "Pump: 2-pin 2.54 mm screw terminal", "J6": "AS5600 encoder: JST-XH 4-pin", "J7": "Flow sensor YF-S401: JST-XH 3-pin",
    "J8": "Display panel (OLED + 3 buttons): JST-XH 7-pin", "J9": "Passive buzzer on chassis: JST-XH 2-pin",
    "C1": "470 µF 10 V electrolytic, upright", "Q1": "IRLZ34N, folded flat inward on Kapton",
    "D1": "1N5822 / SS34, flat, stripe at K", "R1": "220 Ω, flat under ESP32", "R2": "10 kΩ, flat under ESP32",
    "R3": "10 kΩ, flat under ESP32", "R4": "20 kΩ, flat under ESP32", "R5": "1 kΩ, flat under ESP32",
    "Q2": "S8050 / 2N2222 TO-92, bent flat under ESP32",
}
order = ["J1", "J2", "J7", "J8", "J6", "J3", "J9", "J4", "C1", "Q1", "D1", "R1", "R2", "R3", "R4", "R5", "Q2"]
part_rows = []
for p in order:
    pins_ = "; ".join(f"{lab + ' ' if lab else ''}({c},{r}) {net(n)}" for c, r, lab, n in L.PARTS[p])
    part_rows.append((p, DESC[p], pins_))

wire_rows = [(i, net(n), f"({a[0]},{a[1]})", f"({b[0]},{b[1]})") for i, (a, b, n) in enumerate(L.WIRES, 1)]
bridge_rows = [(i, f"({a[0]},{a[1]})", f"({b[0]},{b[1]})") for i, (a, b) in enumerate(L.BRIDGES, 1)]

def table(head, rows, cls=""):
    h = "".join(f"<th>{esc(x)}</th>" for x in head)
    b = "".join("<tr>" + "".join(f"<td>{esc(x)}</td>" for x in r) + "</tr>" for r in rows)
    return f'<table class="{cls}"><thead><tr>{h}</tr></thead><tbody>{b}</tbody></table>'

doc = f'''<!DOCTYPE html><html><head><meta charset="utf-8"><title>Controller 70x50 layout</title>
<style>
@page {{ size: Letter; margin: 12mm; }}
body {{ font-family: Helvetica, Arial, sans-serif; color:#1d2733; margin:0; }}
.page {{ page-break-after: always; }}
.page:last-child {{ page-break-after: auto; }}
h1 {{ font-size: 16pt; margin: 0 0 2mm; }} h2 {{ font-size: 12pt; margin: 5mm 0 2mm; }}
p, li {{ font-size: 9.5pt; margin: 1mm 0; }}
.fit {{ width: 100%; height: 225mm; }} svg {{ display:block; }}
table {{ border-collapse: collapse; width: 100%; font-size: 8.2pt; margin-bottom: 3mm; }}
th, td {{ border: 0.25mm solid #b8bec6; padding: 0.6mm 1.6mm; text-align: left; vertical-align: top; }}
th {{ background: #eef1f4; }}
tr {{ page-break-inside: avoid; }}
.two {{ columns: 2; column-gap: 6mm; }}
.two table {{ break-inside: auto; }}
.scale {{ margin-top: 3mm; }}
.note {{ color:#a33; font-weight:700; }}
</style></head><body>

<div class="page">
<h1>Controller board: overview (all layers)</h1>
<p>Parts on top and links underneath, in one view. The next pages split it into front and back.</p>
{fit}
</div>

<div class="page">
<h1>Front, 1:1 template (component side)</h1>
<p class="note">Print at 100 % / "Actual size", not "Fit to page". Check the bars with a ruler.</p>
<p>Parts and ESP32 sockets only. Black hole with no part: a wire attaches on the underside there.</p>
{one2one("front")}
{SCALE}
</div>

<div class="page">
<h1>Back, 1:1 template (solder side) — MIRRORED</h1>
<p class="note">Print at 100 % / "Actual size". This view is mirrored: the board flipped over left-to-right, as you see it when soldering. Column 24 is now on the left.</p>
<p>Wire links, solder bridges and solder points only.</p>
{one2one("back")}
{SCALE}
</div>

<div class="page">
<h1>Front, enlarged</h1>
{big("front")}
</div>

<div class="page">
<h1>Back, enlarged — MIRRORED (solder side up)</h1>
{big("back")}
</div>

<div class="page">
<h1>Build list</h1>
<p>Positions are (column, row) on the original 34 × 24 board. Parts go on top; wires and solder bridges go on the underside. Proposal v6, 2026-12-15, not yet built.</p>
<h2>Parts</h2>
{table(["Ref", "Part", "Leads (column,row) and net"], part_rows)}
<h2>Connector conventions</h2>
<p>GND is pin 1 on every signal connector, at the top end (lowest row number). JST-XH (2.5 mm) on the 2.54 mm grid drifts 0.24 mm over 7 pins, which the holes absorb. Vertical XH housings overhang the board edge about 1.5 mm; right-angle XH points the cables out sideways instead. Label each connector and its cable, and tie cables to the enclosure for strain relief.</p>
<h2>ESP32-S3 socket pins to solder</h2>
<p>Solder only these socket pins; leave the others unsoldered.</p>
<div class="two">{table(["Pin", "Name", "Hole", "Why"], pins)}</div>
</div>

<div class="page">
<h1>Build list: underside links</h1>
<h2>Buses</h2>
<p>Column 8 = 3.3 V (from ESP32 3V3). Column 15 = ground. Column 22 = 5 V (from J3). Ground hub = column 23–24, rows 8–11.</p>
<h2>Insulated wire links ({len(wire_rows)})</h2>
<p>Use 22–24 AWG for the servo +/GND and for the ground hub to bus 15 tie; thinner wire is fine for signals.</p>
{table(["#", "Net", "From", "To"], wire_rows)}
<h2>Solder bridges between neighbouring pads ({len(bridge_rows)})</h2>
<div class="two">{table(["#", "Pad", "Pad"], bridge_rows)}</div>
</div>
</body></html>
'''
open(sys.argv[2], "w").write(doc)
print("ok", len(pins), len(wire_rows), len(bridge_rows))
