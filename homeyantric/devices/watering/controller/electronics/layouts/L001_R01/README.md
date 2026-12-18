# L001 R01 — C001 R01 on B001 R01

Status: existing E006 v7 proposed layout, not independently built or powered. Exact references: [C001 R01](../../circuits/C001_R01/README.md), [B001 R01](../../boards/B001_R01/README.md). Legacy source snapshot `850812ab189af7ca03a2932df5ff1e12ca014a91`.

[Layout generator](../../Watering_Protoboard_E006.py), [assembly PDF](../../Watering_Protoboard_E006.pdf), [front](../../Watering_Protoboard_E006_front.svg), [mirrored back](../../Watering_Protoboard_E006_back.svg), [overview](../../Watering_Protoboard_E006_all.svg), [PDF generator](../../Watering_Protoboard_E006_pdf.py). Existing files stay at original paths.

Inherited cut: columns 6–24, 19 columns, nominal 48.3 × 70 mm; ESP32 headers columns 10/20, pin 1 row 2; 25.4 mm row separation. Bus 8=3V3, 15=GND, 22=V5. Preserve existing layout and its validation limits. The legacy checker tests connectivity using assumed topology; not rerun in this naming checkpoint. Check physical copper, cut edges, high-current conductors, clearances, mounting and power before build. No physical validation claimed.


## 2026-12-18 — Stage 1 HX711 wiring overlay (ChatGPT)

Base `45b7768c6921eb38845aada27bb78342cdec252f`. [Drawing](Stage1_HX711.svg) and [generator](generate_stage1_hx711.py).

Owner requested HX711 wiring on nominal 50 × 70 mm Stage 1 paired-pad protoboard (L001 R01/B001 R01; E006 cut 48.3 × 70 mm). J1 pins at full-stock column 6 rows 4–7: GND, 3V3, DT GPIO5, SCK GPIO6. Add three insulated jumpers (15,4)→(7,4), (9,6)→(7,6), (9,7)→(7,7), and solder bridge (8,5)↔(7,5). Existing 3V3 feed bridge (9,2)↔(8,2) and GND bus ties (10,23)↔(11,23), (12,23)↔(13,23), (14,23)↔(15,23) must already be installed. Coordinates are component-side full-stock column,row even on mirrored view. Lock notch outward, verify actual pin order and copper continuity. Original E006 net check plus four-net connectivity and separation check passed. No physical test, power-on or firmware change. No C/B/L revision increment: existing E006 connectivity and placement unchanged; B002/L002 and PCB options unaffected.
