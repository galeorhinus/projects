# Electronics filename migration — 2026-12-20

Owner-approved, ChatGPT. Base main `4977f3b641bbb52575b91683f98f49b5348df699`. Scope: active E005–E007 artifacts, C/B/L revision paths and corresponding separate review branch files. No design revision increment. The previous [naming policy](Design_Versioning.md) implementation is extended to filenames. Preserve legacy C/B/L keys in the [registry](Design_Registry.json); no old identifiers are reused. All paths below relative to this directory. Root E005–E007 files are renamed in place; independent revision directories are renamed, not relocated. Standard leaf filenames remain the same. E002–E004 historical studies and existing releases remain in place. Old external links to main filenames need updating; pinned pre-migration Git links remain valid.

| Old path or filename | Preferred path or filename |
| --- | --- |
| `Protoboard_7x9_E005.py/.svg` | `B-PPD-R01.py/.svg` |
| `Watering_Protoboard_E006.py/.pdf/_all.svg/_front.svg/_back.svg/_pdf.py` | `PB-PPD-R01.py/.pdf/_all.svg/_front.svg/_back.svg/_pdf.py` |
| `Watering_Schematic_E007.py/.pdf/_pdf.py` | `C-WTR-R01.py/.pdf/_pdf.py` |
| `circuits/C001_R01/` | `circuits/C-WTR-R01/` |
| `boards/B001_R01/` | `boards/B-PPD-R01/` |
| `boards/B002_R01/` | `boards/B-FHG-R01/` |
| `layouts/L001_R01/` | `layouts/PB-PPD-R01/` |
| `layouts/L002_R01/` | `layouts/PB-FHG-R01/` |
| `circuits/C001_R02/ (review)` | `circuits/C-WTR-R02/` |
| `boards/B003_R01/ (review)` | `boards/B-CMP-R01/` |
| `layouts/L003_R01/ (review)` | `layouts/FA-MIX-R01/` |
| `boards/B005_R01/ (review)` | `boards/B-THT-R01/` |
| `layouts/L005_R01/ (review)` | `layouts/HA-THT-R01/` |
| `layouts/L003_R01/Watering_B003_R01.kicad_pcb (review)` | `layouts/FA-MIX-R01/FA-MIX-R01.kicad_pcb` |
| `layouts/L005_R01/HAND_R01.kicad_pro/.kicad_sch/.kicad_pcb (review)` | `layouts/HA-THT-R01/HA-THT-R01.kicad_pro/.kicad_sch/.kicad_pcb` |

## Branch continuity

Each branch is an independent naming-only fast-forward from its reviewed source. None of the review designs are merged into main.

| Branch | Pre-migration commit | Migrated commit |
| --- | --- | --- |
| watering/l001-stage1-hx711 | [6144e57f](https://github.com/galeorhinus/projects/commit/6144e57f7554e54bd5af2affc6879a1586708c64) | [284e5a92](https://github.com/galeorhinus/projects/commit/284e5a927483d3edc5bf008ebcca999a1d4fd51f) |
| watering/hand-r01 | [22f798c1](https://github.com/galeorhinus/projects/commit/22f798c1eff02b4b246a62aa607aeec402cdf87c) | [08a995f8](https://github.com/galeorhinus/projects/commit/08a995f8a325312bf168c14b0be7a98b390c26a4) |
| watering/b003-r01-pcb-review | [17c83f59](https://github.com/galeorhinus/projects/commit/17c83f5922482c28b119ffa5b38390e69b491d32) | [12491002](https://github.com/galeorhinus/projects/commit/1249100279c684d4d4643bb268ebeef60c910a32) |
| watering/power-design-options | [91f82f93](https://github.com/galeorhinus/projects/commit/91f82f9318fac50bada377e7b77b16b229b87d8d) | [b5d76ef0](https://github.com/galeorhinus/projects/commit/b5d76ef051bee4448a90c0e9d1c878034224b7e9) |

The C002 R01 / B004 R01 / L004 R01 variable-voltage reservation is not yet assigned a technology/implementation name and retains its paths. Its branch's shared fixed-5V design uses the new names. The HAND schematic project-instance names and project metadata are updated to HA-THT-R01; the actual schematic nets, PCB tracks, pads, copper, board silk, symbol/library files and reports are preserved. Printed legacy names in existing drawings and saved verification reports intentionally remain to preserve the original evidence. The compact board has no native schematic; do not mistake the rename for a completed schematic or release. No duplicated hardware source or production files.

## Verification in scratch (not physical testing)

- Scanned 356 HomeYantric text source/document paths for old active filenames and revision directory names, including all watering source/docs and other HomeYantric text-file candidates; updated found live path references. Reviewed branch-specific dependencies.
- Git tree validation compared every non-directory path and blob SHA against the migration plan; identical-byte moves reuse original Git blobs. All unaffected paths preserved. The two KiCad board files are byte-identical.
- E005 board and E006 all/front/back generators reproduced identical SVGs; E006 PDF HTML generator reproduced identical HTML. Existing PDF/SVG exports kept unchanged.
- PB-FHG Node generation reproduced identical stock/front/back, wiring and validation outputs (19 nets, 64 terminals, no shorts/split nets). 
- Stage 1 original and renamed generators passed 27 endpoint checks and each of 34 individual link omissions as expected; HX711 SVG byte-identical; all six PDFs matched text, rendered pixels, counts of pages and links.
- HA-THT-R01 KiCad 10.0.8 verifier returned zero ERC, DRC, unconnected and schematic parity issues; 64 terminals on 19 nets and 27 isolated sockets. Native schematic project key and project filename changed only.
- FA-MIX-R01 KiCad 10.0.8 DRC before/after: identical 21 warnings if the footprint table was absent; both zero violations and unconnected items with standard footprint libraries configured in scratch. Compact board preview generator ran. Route regeneration not performed; PCB was intentionally unchanged. Power-options branch shares the same board and source.
- C-WTR schematic source and PDF HTML script executable ASTs unchanged after removing documentation strings; Python syntax checked. schemdraw unavailable here, so no new schematic render produced.
- No live hardware test, firmware build/flash, production data, electrical-interface or qualification change. Resume the physical build from the [canonical electronics handoff](../../handoff/Electronics.md), not from review-branch assembly instructions.

For rollback, restore the files from the recorded base commits (or revert the naming-only commit on the relevant branch); do not alter other concurrent development. Preserve these source refs in future handoffs.
