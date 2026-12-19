# Six-pin USB-C receptacle breakout — shared candidate component

2026-12-19 | ChatGPT | base `9b55d77eff9f113802bc6f2f293246bf3f8d65e6`. Owner supplied actual board photograph with caliper and a listing dimension image, wants one in weighing platform and two in controller (scale and power). Component identity generic; no supplier part number or datasheet verified. This record is mechanical reference, not a released electrical interface.

| Parameter (mm) | Value | Evidence |
|---|---:|---|
| PCB width (across receptacle) | 21.76 | owner caliper; listing 22 |
| PCB depth | 13 | listing; photo estimate ~12.3 |
| Overall depth, including shell | 14 | listing; photo estimate ~14.2 |
| Overall height | 5 | listing, confirm underside solder |
| Mounting hole spacing | 16.3 | listing annotation; photo estimate ~16.6, verify both axes |
| Hole diameter | ~3.5 | photo estimate |
| Hole center from connector-side PCB edge | ~2.5 | photo estimate |
| Shell width | ~9.1 | photo estimate |
| PCB thickness | 1.6 | provisional assumption, measure |
| Shell projection | 1 | derived from listing; photograph suggested ~1.9, verify |
| Pad pitch | 2.54 | provisional estimate |

[OpenSCAD reference](USB_C_Breakout_6pin.scad): solid simplified envelope with two mounting holes and six pad holes, connector faces -Y; not a mount or production electrical model. Pocket candidate 22.2×13.4, M3 locating screws subject to physical fit, separate underside solder/wire clearance and mating plug envelope. Measure connector Z axis, shell, overhang, hole spacing and pad/plug envelopes before final design.

Pads visible: VBUS, GND, CC1, D−, D+, CC2. Two resistors visibly marked 512; actual CC circuit and values, continuity, sourcing/sinking role, voltage/current rating not verified. Do not assume direct compatibility between scale and power ports or that a passive C-to-C link implements the required role or power negotiation. No pin mapping assigned. Existing HX711 J1 3V3/GND/DT/SCK and J3 power design unchanged pending owner/electronics coordination. Do not connect unqualified ports to ordinary USB equipment or power supplies. Evaluate physically keyed alternative for raw HX711 signals, or a standards-compatible electrical design; labels alone cannot ensure electrical compatibility. Before approving power use, verify supply, negotiation, board and connector current rating and real peak load. No powered, printed or electrical qualification.

Owner intention: three instances; controller ports clearly separated and identified. Only mechanical reference accepted here; for scale integration see W2.9 proposal in weighing-platform review branch.
