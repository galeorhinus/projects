# Design D C01 dry-fit print trial

2026-12-07 | ChatGPT | Base `885939525be3f8f3ec25826b16a8f77e5097b68f`. Owner requested all new parts positioned for overnight printing. Separate unpowered fit trial; no official revision, release or production interface changes. H021 and earlier studies remain unchanged.

## Geometry and changes
Reuses compact axial study rotor/adapter/driven/axle/insert geometry: +5 mm shaft and servo rise, 20:20 m1 Ø22 pair, centre20, ratio -1, Ø13 neck and Ø24 upper flange. Servo angle42, encoder angle **105** (changed from study's90 to clear mounting hardware). Servo seat Z66.25, shaft top49.4, adapter Z32..51, gear Z36..40, driven Z36..39.5, PCB underside42.7. New common base with original pump collar (bores29.2/27.8, Z29..44.5) and side pilots; old electronics shelf omitted. Base envelope92.2551×64.4895×37.25 mm exceeds old shell depth, so shell/control frame excluded. New detachable near-ear bridge, two nut-backed M3 cartridge clamps, radial slots and nominal inner stops, 4 mm service retreat. Rail channel24.6, cartridge lower tongue29.3..33.5, two separate PCB bridge towers. Nominal stop requires fit and backlash verification; no structural qualification. Three independent selector mounting axes preserved. Mount 3 seat reduced from Z34 to31.5 with Ø6.5 countersink, proposed M3×12 countersunk screw (head included), mounts1/2 retain M3×14 ordinary screws. Verify screw lengths and no bottoming at Z17.5, actual hydraulic clamp protrusions and seating. No alterations to four hydraulic clamps.

## Parts and print poses
Use `bash export_stl.sh` to generate individual STLs in STL/. In user's chat ZIP the nine parts and combined nine-body plate (150.30×105.55×49.40 mm bounds) are provided; source and script are authoritative. Binary exports not uploaded through connector. Do not export assembly/service for printing.

| Part | Print orientation | Mesh bounds (mm) | Triangles |
|---|---|---|---:|
| base | mating plane down |92.2551×64.4895×37.25|9600|
| ear_bridge | underside down |18.5×20×7|1612|
| cartridge | tongue down, supports under side flanges |18.5×37.6×11.4|3024|
| pcb_bridge | flat down |21.3×37×2|2372|
| rotor | hydraulic face down |40×40×49.4|2476|
| adapter | flange down |24×24×19|5144|
| driven | tooth face down |21.9992×21.9992×5.8|3376|
| axle | head down |5.5×5.5×3.8|1148|
| insert | pocket up; optional reuse H021 |7.55×7.55×2.6|764|

All Z0 print orientations within 1 micron numerical tolerance. Inspect slicer preview, nut pockets, adapter overhangs and driven gear recess; supports under cartridge flanges required. Brim if needed for rotor/axle. No G-code or printer profile, slicer validation or physical print result.

## Fit sequence and limits
Retain stator, frame, cover, washer, springs/seals, servo, metal disc, pump, PCB/magnet. Install captive M3 rail nuts before mounting base. Confirm base screw heads seated and tips clear, pump collar fit, and untouched hydraulic clamps. Top-entry M3 pilots on adapter are provisional: inspect real disc holes, central screw intrusion, screw length/head clearance and fastening compatibility. Do not force incompatible fasteners or energize. Fit near-ear bridge with captive M3 nuts and tower pilots; far servo posts use Ø2.7 pilots. Attach axle with recessed M2.5 screw from below (candidate M2.5×6 countersunk, verify); check gear freedom/endplay and magnet gap. Fit removable PCB bridge with short M2.5 screws; screws must not protrude into gear envelope, inspect actual connector. Slide carrier, gently mesh, tighten two clamps. To service retract4 mm, remove near bridge tower screws and far ear screws, lift servo/adapter. No forced servo back-drive. Keep old shell off. No powered or pressurized testing until fastening, torque capacity, hydraulic seal, field, calibration and full service paths verified. H021 ratio -1.4 calibration must not be reused.

## Validation
Source Git blob `66f4e9c5ae10d77f3e37aa707736ff4353c4c307`, SHA256 `4c3190163e7d82605565d2523b92434b6ae1c2c2071431f158974f2b7d417610`. Verified local C01 study/library blobs match repository. OpenSCAD full individual renders with --hardwarnings; trimesh 4.11.1 all nine single connected, watertight and consistently wound. Sampled horizontal sections every0.25 mm at logical120: no printed-solid overlap area >0.001 mm² in engaged, +4 retreat, +4 with22 mm lift/near bridge removed, or rotor lift1. Sampled nominal servo body/ear and PCB board envelopes at0.2 mm no printed-part overlap engaged/retracted. Base-only Ø7 driver cylinder at all three independent mounting axes clear, mount3 above31.55. This is not continuous motion or full hardware collision checking; real metal disc/fasteners, connector, spring stack, torque, strength, print, field and physical fit remain unverified. Gear geometry unchanged from C01 study. Combined plate verified nine separated watertight bodies. User ZIP SHA256 b9fc6c744f0a8f3b6937f199c1198a07793f747fce669e2b77a0c8e0efd3eebf. No firmware changes.

Next: owner dry-fit results, adjust mount and fastening, verify sensor-only and pump-disabled motion before further shell work. Do not promote to released component revisions without approval.
