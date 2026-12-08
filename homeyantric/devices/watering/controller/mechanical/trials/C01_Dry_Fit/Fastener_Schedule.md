# C01 dry-fit fastener schedule — 2026-12-08

Base 94739d6286e8c529e7e8fa7b92bc6164b154f381; source C01_Dry_Fit.scad blob 66f4e9c5ae10d77f3e37aa707736ff4353c4c307 and Compact_Axial_Study.scad blob 6493c61cdb63aabf9a4aa51a0f656f879e2fb5be. This is a proposed assembly schedule derived from nominal CAD, not a physically verified hardware BOM. No geometry changes. All lengths mm; ordinary screws measured under head, countersunk screws include head. Confirm washer thickness and real seating before use.

| ID | Interface | Qty | Candidate | Retention and check |
|---|---|---:|---|---|
| A | Removable ear bridge to near tower | 2 | M3x14 ordinary | 7 mm bridge, 7 mm nominal penetration into 10 mm deep Ø2.7 pilot |
| B | Servo near ear to removable bridge | 2 | M3x10 ordinary, approx 0.5 washer | Captive M3 nuts AF5.7 recess, 3 mm depth; assumed 2.75 mm ear, check actual nut/tip clearance |
| C | Far servo ear to fixed posts | 2 | M3x10 ordinary | 2.75 nominal ear, 7.25 penetration without washer, 10 mm Ø2.7 pilot; washers as needed |
| D | Metal disc to adapter flange | 4 | M3x5 ordinary, provisional | Top-entry, assumes 2 mm disc with Ø3.2 clearance holes; 3 mm engagement in 3.5 mm Ø2.7 pilot. Verify actual disc threading/hole pattern, central screw and head clearance. No approved torque capacity. |
| E | Common base to selector, normal pads | 2 | M3x14 ordinary (reuse) | Existing captive frame M3 nuts, seat Z34, tip Z20; blind bottom Z17.5 |
| F | Common base to selector, lowered pad | 1 | M3x12 countersunk (proposed) | Seat top Z31.5, tip Z19.5, verify actual flush head profile, bottoming and cartridge relief |
| G | Cartridge to rails | 2 | M3x8 ordinary with ~1.3–1.5 mm total flat washer stack | Nut backed; flange top35.8, base underside29, AF5.7 pocket top31.8. Nominal tip29.1–29.3. Bare M3x8 would protrude 1.2 below base. Check actual engagement, nut recess and head/washer clearance to PCB bridge. Alternative length only if measured stack permits. |
| H | Printed axle to cartridge (from below) | 1 | M2.5x6 countersunk | 4.2 mm nominal grip from29.3 to33.5; 1.8 mm nominal penetration into Ø2.2 pilot up to36.0. Screw head flush, endplay free; verify short engagement and strength. |
| I | PCB bridge to cartridge towers | 2 | M2.5x6 ordinary low head | 2 mm bridge and 4 mm nominal engagement into 4.5 mm available Ø2.2 pilot; no bottoming; actual screw length/washer stack verify |
| J | PCB to bridge | 4 | M2.5x4 low-profile with 0.5–0.8 washer | 1.5 mm PCB, 2 mm bridge, Ø2.2 through pilots; washer spans Ø3.65 PCB holes. Nominal tip flush or recessed with washer. Check head height under flange (2.8 mm total nominal clearance); no protrusion toward gear, no board damage. Prefer nonmagnetic hardware near sensor, verify field. |
| K | Hydraulic stack clamps | 4 | Existing fitted M3 nominal 33.5 under-head length | Reuse fitted screws/nuts, do not alter. Original H021 trim specification; not untrimmed M3x35 or M3x45. |
| L | Disc to servo spline | 1 | Original manufacturer servo centre screw | Thread/length unknown; reuse correct supplied hardware; verify head intrusion into adapter socket and key lift clearance. |

Additional original pump collar side pilots Ø2.6 retained; old shell/PCB tray mounting excluded. Do not install shell hardware in dry-fit trial.

Printed fastening/retention items: C01 axle (Ø4 journal, not M4 screw), printed magnet insert (reuse D018 R02), existing printed thrust washer, printed bridges and cartridge. No D019 printed PCB pins in C01. Nut recesses are for real metal M3 nuts, not printed nuts. Two near ear, two rail, three existing selector-mount and four existing hydraulic clamp nuts (11 total, seven reused). Magnet press fit only if verified; no adhesive in bearing. Do not force screws into unverified holes. All fit and loaded torque checks remain pending; unpowered dry-fit with shell off.
