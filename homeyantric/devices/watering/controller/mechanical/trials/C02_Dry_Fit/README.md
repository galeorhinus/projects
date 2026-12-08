# Design D C02 — integrated mount dry-fit trial

2026-12-08 | ChatGPT | Base d6e502d02354423695e60e02bdcbf4d69e79202c. Owner approved reducing part count after C01 print feedback. C01 and H021 remain intact. No released component revision, hydraulic, GPIO, firmware or enclosure change. Unpowered dry-fit only.

## Owner feedback and design response

- Owner identified unnecessary removable servo ear bridge: integrate into common base with 45-degree underside gusset and Ø2.7 pilots for both ears, retaining Z66.25 servo seat. Ø25 extraction relief centred on servo axis provides nominal 0.5 radial clearance to Ø24 adapter flange. Remove two bridge screws and two captive nuts.
- Owner reported C01 cartridge corner broke during support removal. Replace weak stepped junction with continuous sloping solid transition, inside original 24.6 rail channel. Keep 1.8 flange thickness at clamp seating surfaces to preserve fastener stack and gear clearance; not a 3 mm thick flange throughout.
- Owner proposed combining PCB bridge/cartridge and printing on side with rectangular columns. Integrated carrier with outer radial face x=11 on bed; 25 mm inner column spacing, open inward end for gear and axle insertion. Two PCB bridge screws eliminated.
- Owner requested 0.5 mm extra bridge thickness upward and matching magnet elevation. PCB underside43.2, top44.7, bridge underside40.7, thickness2.5. New insert OD7.55, height3.1, floor1.1, pocket Ø4.1 x2.0. Magnet top40.58; nominal sensor underside41.7 and gap1.12 unchanged.
- Owner questioned servo gear clearance; C01 taper-to-corner nominal ~0.045 radial. C02 subtracts concave Ø22 cylinder concentric with servo at engaged position, nominal ~1.25 radial clearance at underside. Preserve four PCB pilots and original gear centre20, 20:20 m1 gears, ratio -1 (trial only), encoder azimuth105, servo42, hydraulic mounting axes and pump collar. No independent bridge or PCB retaining pins.

## Parts and print orientation

Only three replacements needed if C01 rotor, adapter, driven gear, axle already printed. Seven total printed parts instead of nine.

| Part | Pose | Bounds mm | Faces |
|---|---|---|---:|
| base | mating plane down | 92.2551 x 64.4895 x 37.25 | 9856 |
| carrier | side, outer radial face down | 13.9 x 37.6 x 22.3 | 3144 |
| insert | pocket up | 7.55 x 7.55 x 3.1 | 764 |

Run bash export_stl.sh for replacements; pass all to also export the unchanged four parts. Source blob e563c3cb4c02292e428bee44244e0d9b5daed5ab. Native source includes exact C01 study and H021 library dependencies. Standalone SCAD and replacement STL files provided in chat; binary files not transferred via connector. Side print aims to eliminate support at broken junction; inspect slicer for horizontal holes, reliefs, nut pockets and local overhangs, use local supports only if needed. Not proven support-free.

## Assembly and fastening

Use C01 fastener schedule except A (2 M3x14), I (2 M2.5x6) and B's two near-ear captive nuts are eliminated. Both servo ears use proposed M3x10 with appropriate washers in printed Ø2.7 pilots. Retain E/F/G/H/K/L; D disc screw arrangement provisional. J remains candidate M2.5x4 low-profile with thin washers; raised board reduces flange clearance above PCB to 2.3 nominal (including head/washer stack). Verify actual screw heads, penetration and gear freedom. The G rail clamp washer stack remains 1.3–1.5 nominal for M3x8, verify actual seating.
Before installing carrier on base, insert gear/axle horizontally from inward end without magnet insert or PCB. Fix axle with flush M2.5 countersunk screw from below, install raised magnet insert through central opening, then PCB. Do not force. Install rail nuts before attaching base. For servo service retract carrier 4 mm or remove it entirely, remove four ear screws, lift servo/adapter vertically. No forced back-driving. Verify actual servo disc thread and screw head intrusion, axle retention, magnet press fit, PCB connector/access, backlash and hydraulic clamping before any powered test.

## Digital validation

Local source verified identical C01 and study blob hashes before modification. OpenSCAD --hardwarnings full CGAL renders of three replacement parts successful, each single connected watertight consistently wound and print Z0. Standalone assembly, service, carrier_detail, gear_insert CSG modes compiled. Sampled horizontal sections every .25 mm at logical120 and carrier offsets0,1,2,3,4: no positive overlap found for base/carrier, base/gear, carrier/adapter, carrier/gear, base/adapter, base/servo, base/PCB, carrier/servo, PCB/adapter. Conservative horizontal insertion capsule for gear hub R4 Z33.7..36, tooth R11 Z36..39.5, axle R2.75 Z33.5..37.3, sweep x=-24..0, sampled every .1 mm, no overlap. Conservative vertical extraction disk at 4 mm retreat, R6.5 below gear Z36, R11 up to flange Z47, R12 above, sampled .2 mm Z32..75: no overlap with base/carrier/PCB. Nominal CAD only; no continuous full hardware motion or fastener collision qualification, actual fit/strength, slicer, sensor, torque and pressure tests pending. Keep shell off. No production calibration change; H021 ratio -1.4 remains released baseline.

Next: print replacement three, check support removal and physical insertion/extraction, fasteners, magnetic field before powered or pressurized testing.
