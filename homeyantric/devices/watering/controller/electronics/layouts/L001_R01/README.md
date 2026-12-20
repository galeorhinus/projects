# PB-PPD-R01 — paired-pad protoboard implementation

Legacy technical key: L001 R01; C001 R01 on B001 R01. See [naming policy](../../Design_Versioning.md).

Status: E006 v7 layout, active owner-reported physical assembly in progress; not qualified. Exact references: [C001 R01](../../circuits/C001_R01/README.md), [B001 R01](../../boards/B001_R01/README.md). Legacy source snapshot `850812ab189af7ca03a2932df5ff1e12ca014a91`.

[Layout generator](../../Watering_Protoboard_E006.py), [assembly PDF](../../Watering_Protoboard_E006.pdf), [front](../../Watering_Protoboard_E006_front.svg), [mirrored back](../../Watering_Protoboard_E006_back.svg), [overview](../../Watering_Protoboard_E006_all.svg), [PDF generator](../../Watering_Protoboard_E006_pdf.py). Existing files stay at original paths.

Inherited cut: columns 6–24, 19 columns, nominal 48.3 × 70 mm; ESP32 headers columns 10/20, pin 1 row 2; 25.4 mm row separation. Bus 8=3V3, 15=GND, 22=V5. Preserve existing layout and its validation limits. The legacy checker tests connectivity using assumed topology; not rerun in this naming checkpoint. Check physical copper, cut edges, high-current conductors, clearances, mounting and power before build. No full physical/electrical qualification claimed.

## 2026-12-19 — physical L001 assembly checkpoint

Owner reports Stage 1 and Stage 2 wiring completed, only J1 HX711 connector installed. Remaining Stage 1 connector installation and subsystem checks are next; Stage 2 connectors deferred. Physical columns are drawing columns +6. No full continuity or powered validation confirmed. See [canonical electronics handoff](../../../../handoff/Electronics.md) for exact pin order, guide branch, safety gates, pump measurements and separate PCB work. Documentation only; base `b6cc58440096b4118f4d1082c692aed6cc524654`.

## 2026-12-20 — current physical build reference

Preferred name PB-PPD-R01; no revision increment. Owner-confirmed physical coordinates are E006 drawing columns +6, rows +1 (the earlier column-only note is superseded). J1 installed; next J2, then remaining Stage 1 connector/subsystem checks, Stage 2 connectors deferred. [Canonical handoff and latest verification coordinates](../../../../handoff/Electronics.md#2026-12-19--confirmed-physical-coordinate-offset-chatgpt). No source or hardware changes.
