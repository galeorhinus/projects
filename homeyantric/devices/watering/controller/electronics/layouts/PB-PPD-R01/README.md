# PB-PPD-R01 — paired-pad protoboard implementation

Legacy technical key: L001 R01; C001 R01 on B001 R01. See [naming policy](../../Design_Versioning.md).

Status: E006 v7 layout, active owner-reported physical assembly in progress; not qualified. Exact references: [C001 R01](../../circuits/C-WTR-R01/README.md), [B001 R01](../../boards/B-PPD-R01/README.md). Legacy source snapshot `850812ab189af7ca03a2932df5ff1e12ca014a91`.

[Layout generator](../../PB-PPD-R01.py), [assembly PDF](../../PB-PPD-R01.pdf), [front](../../PB-PPD-R01_front.svg), [mirrored back](../../PB-PPD-R01_back.svg), [overview](../../PB-PPD-R01_all.svg), [PDF generator](../../PB-PPD-R01_pdf.py). Active files use preferred names; original files are preserved in Git history.

Inherited cut: columns 6–24, 19 columns, nominal 48.3 × 70 mm; ESP32 headers columns 10/20, pin 1 row 2; 25.4 mm row separation. Bus 8=3V3, 15=GND, 22=V5. Preserve existing layout and its validation limits. The legacy checker tests connectivity using assumed topology; not rerun in this naming checkpoint. Check physical copper, cut edges, high-current conductors, clearances, mounting and power before build. No full physical/electrical qualification claimed.

## 2026-12-19 — physical L001 assembly checkpoint

Owner reports Stage 1 and Stage 2 wiring completed, only J1 HX711 connector installed. Remaining Stage 1 connector installation and subsystem checks are next; Stage 2 connectors deferred. Physical columns are drawing columns +6. No full continuity or powered validation confirmed. See [canonical electronics handoff](../../../../handoff/Electronics.md) for exact pin order, guide branch, safety gates, pump measurements and separate PCB work. Documentation only; base `b6cc58440096b4118f4d1082c692aed6cc524654`.

## 2026-12-20 — current physical build reference

Preferred name PB-PPD-R01; no revision increment. Owner-confirmed physical coordinates are E006 drawing columns +6, rows +1 (the earlier column-only note is superseded). J1 installed; next J2, then remaining Stage 1 connector/subsystem checks, Stage 2 connectors deferred. [Canonical handoff and latest verification coordinates](../../../../handoff/Electronics.md#2026-12-19--confirmed-physical-coordinate-offset-chatgpt). No source or hardware changes.

## 2026-12-20 — PB-PPD-R01 J2 servo wiring checkpoint (ChatGPT)

Base `71bc98082b0fabd11b074c4c812cb1abe11d34ff`. Owner found a legacy physical jumper (13,4)–(15,6), corresponding to drawing (7,3)–(9,5); the authoritative PB-PPD-R01 layout instead requires (7,11)–(9,5). Guided relocation of the (13,4) end to (13,12), retaining (15,6). Owner answered yes when asked whether all three J2 continuity checks passed after the jumper correction: (12,10)–(21,10) GND, (12,11)–(28,13) 5V, and (12,12)–(16,6) IO4. Physical coordinates use confirmed drawing +6 columns/+1 row. No numeric meter readings, explicit pairwise isolation results, connector soldering confirmation, or powered servo test yet; do not infer those from the continuity report. This corrects physical assembly to match the existing design, not a schematic or layout revision.

Next: confirm J2 header soldered and repeat continuity and isolation checks; install J3 two-pin power terminal at (30,8) 5V and (30,9) GND after power-off checks to (16,23) 5V and (16,24) GND, respectively. Verify 5V, GND and 3V3 rail isolation, actual component population/polarity and rated heavy supply/return paths before applying external regulated current-limited 5V. USB and external 5V must not be connected simultaneously until backfeed isolation is independently verified. Test servo unloaded with pump disconnected, following the existing diagnostic source and flash-approval gate. Stage 2 connectors remain deferred.

## Superseding physical build checkpoint — 2026-12-20

Use [PB-PPD-R02](../PB-PPD-R02/README.md) for the current physical Stage 1 assembly, especially J3 and J6. R01 source and drawings are retained unchanged as historical reference. R02 is provisional and Stage 2 is not audited.
