# FS01 — PETG fastener hole standards

Approved by owner 2026-12-22 | ChatGPT | units: mm, nominal CAD diameters.

## Approved defaults

| Fastener | Direct-thread pilot diameter | Free-passage clearance diameter |
| --- | ---: | ---: |
| M2.5 | 2.40 | 2.90 |
| M3 | 2.90 | 3.40 |

Use these defaults for new and revised watering controller and peripheral PETG parts where ordinary M2.5/M3 machine screws thread directly into printed plastic or pass through printed clearance holes. For these two sizes only, the selected pilot is nominal screw diameter minus 0.10 mm; clearance is nominal diameter plus 0.40 mm. These are CAD inputs for the owner's tested printing process, not measured as-printed bore diameters or conventional metal tap drills. Do not add another generic hole compensation on top of the tested process. Maintain matching material, print orientation, slicer/hole compensation and other settings; requalify if these change materially.

## Evidence and limitations

Owner's physical [T02 coupon](../controller/mechanical/trials/Fastener_Hole_Coupon_T02/README.md) results: M2.5 pilot 2.4, clearance 2.9; M3 pilot 2.9, clearance 3.4. Both pilot selections are the largest tested pilot diameters; no claim about larger holes or quantified insertion/strip torque. Coupon uses vertical axes, entry-face-down print pose, 6 mm blind depth, 9 mm boss OD and 2.4 mm clearance thickness. Exact slicer settings, measured actual bores, engagement length, insertion torque, pullout strength, repeated assembly and horizontal-axis behavior were not reported. Qualify actual boss geometry, screw length, thick clearance paths, and critical structural joints; no universal depth, boss diameter, head recess, nut pocket or load rating is established by this test.

## Adoption and revision control

Apply FS01 in future designs and explicitly revised existing parts. Do not silently alter validated/released H021, C02k or other historical source, meshes, hardware interfaces, or successful prints. No change to metal threads, captive-nut specifications, pin fits, shaft journals, hydraulic passages, or fastener head seats. Exceptions justified by actual fit, strength or hardware geometry must be documented. Do not globally replace numeric literals. For EC P11 and P11-T01, next relevant revision changes ordinary direct-thread M3 pilot 2.6 to 2.9; 3.4 clearance remains. Verify individual hole roles in actual source before editing, and retain applicable depths, boss geometry and mounting axes. No existing CAD or STL updated in this standards checkpoint.

Source evidence: T02 review commit `c95418b29c84cc3fd0623d2ae0d15b424b52b509`; standards checkpoint base main `86a3a23fc7dc80e368f3995e00f716a16e18ac6f`. This register is authoritative for FS01; other documents link here instead of duplicating its values.
