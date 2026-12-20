# PB-PPD-R01 — L001 R01 — C001 R01 on B001 R01

Legacy technical key: L001 R01.

Status: existing E006 v7 proposed layout, not independently built or powered. Exact references: [C001 R01](../../circuits/C-WTR-R01/README.md), [B001 R01](../../boards/B-PPD-R01/README.md). Legacy source snapshot `850812ab189af7ca03a2932df5ff1e12ca014a91`.

[Layout generator](../../PB-PPD-R01.py), [assembly PDF](../../PB-PPD-R01.pdf), [front](../../PB-PPD-R01_front.svg), [mirrored back](../../PB-PPD-R01_back.svg), [overview](../../PB-PPD-R01_all.svg), [PDF generator](../../PB-PPD-R01_pdf.py). Active files use preferred names; original files are preserved in Git history.

Inherited cut: columns 6–24, 19 columns, nominal 48.3 × 70 mm; ESP32 headers columns 10/20, pin 1 row 2; 25.4 mm row separation. Bus 8=3V3, 15=GND, 22=V5. Preserve existing layout and its validation limits. The legacy checker tests connectivity using assumed topology; not rerun in this naming checkpoint. Check physical copper, cut edges, high-current conductors, clearances, mounting and power before build. No physical validation claimed.


## 2026-12-18 — Stage 1 HX711 wiring overlay (ChatGPT)

Base `45b7768c6921eb38845aada27bb78342cdec252f`. [Drawing](Stage1_HX711.svg) and [generator](generate_stage1_hx711.py).

Owner requested HX711 wiring on nominal 50 × 70 mm Stage 1 paired-pad protoboard (L001 R01/B001 R01; E006 cut 48.3 × 70 mm). J1 pins at full-stock column 6 rows 4–7: GND, 3V3, DT GPIO5, SCK GPIO6. Add three insulated jumpers (15,4)→(7,4), (9,6)→(7,6), (9,7)→(7,7), and solder bridge (8,5)↔(7,5). Existing 3V3 feed bridge (9,2)↔(8,2) and GND bus ties (10,23)↔(11,23), (12,23)↔(13,23), (14,23)↔(15,23) must already be installed. Coordinates are component-side full-stock column,row even on mirrored view. Lock notch outward, verify actual pin order and copper continuity. Original E006 net check plus four-net connectivity and separation check passed. No physical test, power-on or firmware change. No C/B/L revision increment: existing E006 connectivity and placement unchanged; B002/L002 and PCB options unaffected.

## 2026-12-18 — Stage 1 connector guides (Codex)

Base `b65726b2ffe027c511d69f460fef60c644b42a6f`.

Run `python3 generate_stage1_guides.py` from this directory with ReportLab and PyMuPDF installed. Tested with ReportLab 4.4.10 and PyMuPDF 1.26.6. Set `OPEN_SANS_DIR` to the directory containing OpenSans-Regular.ttf, OpenSans-Semibold.ttf and OpenSans-Bold.ttf if needed. Optional positional arguments are the E006 Python source, C001 netlist JSON and output directory, in order. The default destination is `stage1_exports/`. Keep generated PDFs out of source control.

The [generator](generate_stage1_guides.py) creates a four-page guide per connector and a 24-page combined guide. The owner selected J1 scale, J2 servo, J3 power, J4 pump and J6 encoder only. Check J3 first for the shared supply and ground links. Each guide shows the component side, mirrored underside, link list and power-off checks. Coordinates always refer to the original board. The paths between marked endpoints are schematic. Use a PDF reader with form support to save checkmarks.

All 27 endpoint paths passed in the E006 paired-pad model. Removing each of the 15 jumpers and 19 bridges individually caused a failed path. Physical continuity, clearances and powered operation remain unverified.
