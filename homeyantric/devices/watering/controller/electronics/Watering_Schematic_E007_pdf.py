#!/usr/bin/env python3
"""Build the E007 schematic PDF page HTML (US Letter, landscape) from the block SVGs.

Usage: python3 Watering_Schematic_E007.py svgdir
       python3 Watering_Schematic_E007_pdf.py svgdir out.html   (then print to PDF with Chromium)
"""
import os, sys

d, out = sys.argv[1], sys.argv[2]
def img(name, w):
    return f'<figure><img src="file://{os.path.abspath(os.path.join(d, name))}" style="width:{w}mm"></figure>'

doc = f'''<!DOCTYPE html><html><head><meta charset="utf-8"><title>Controller schematic E007</title>
<style>
@page {{ size: Letter landscape; margin: 10mm; }}
body {{ font-family: Helvetica, Arial, sans-serif; color: #1d2733; margin: 0; }}
.page {{ page-break-after: always; }} .page:last-child {{ page-break-after: auto; }}
h1 {{ font-size: 15pt; margin: 0 0 1mm; }} p {{ font-size: 9pt; margin: 0 0 2mm; }}
.row {{ display: flex; gap: 5mm; align-items: flex-start; flex-wrap: nowrap; }}
figure {{ margin: 0; }}
.box {{ border: 0.3mm solid #c3cad2; border-radius: 2mm; padding: 2mm 3mm; font-size: 8.6pt; }}
</style></head><body>
<div class="page">
<h1>Watering controller schematic (E007), sheet 1 of 2: ESP32, power, pump</h1>
<p>Same circuit as the E006 70 × 50 mm board layout, proposal v7, 2026-12-15. Not built. Net labels with the same name are connected.</p>
<div class="row">{img("esp32.svg", 125)}<div>{img("power.svg", 95)}{img("pump.svg", 120)}</div></div>
</div>
<div class="page">
<h1>Sheet 2 of 2: buzzer, flow sensor, connectors</h1>
<p>Connectors: GND is pin 1 on every signal connector. JST-XH 2.5 mm except J2 (servo header) and J3/J4 (2.54 mm screw terminals).</p>
<div class="row">{img("buzzer.svg", 52)}{img("flow.svg", 70)}{img("j1.svg", 52)}{img("j2.svg", 52)}</div>
<div class="row" style="margin-top:4mm">{img("j6.svg", 52)}{img("j7.svg", 52)}{img("j8.svg", 52)}
<div class="box"><b>Nets</b><br>+5V: J3 +, C1, J2, J7, J4 (pump +), D1 K, J9, U1 5V<br>3V3: U1 3V3, J1, J6, J8<br>
IO1 SDA / IO47 SCL: J6 AS5600 (0x36) and J8 OLED (0x3C)<br>IO4 servo · IO5/IO6 HX711 · IO7 pump · IO9 flow<br>
IO15–17 buttons · IO18 buzzer · GND common</div></div>
</div>
</body></html>'''
open(out, "w").write(doc)
print("ok")
