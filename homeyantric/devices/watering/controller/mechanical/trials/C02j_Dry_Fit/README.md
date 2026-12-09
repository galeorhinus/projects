# C02j — wider screwdriver slot axle trial

2026-12-08 | ChatGPT | Parent 14ac20562e7916e7f78094802f02f1947123056d. Owner clarified slot width increase from0.9 to1.3 mm, depth at least0.6 without excessive weakening. Supersedes C02i deep/narrow slot candidate supplied in chat. C02h native geometry is source basis; retain requested pilot Ø2.4 (from previous Ø2.3 alternative), default journal Ø4.1, optional Ø4.0. Only axle changes.

## Geometry
Slot3.6 long ×1.3 wide ×0.6 deep, floor Z36.7; length reduced to keep all four corners inside even Ø4.0 journal (corner radius1.914). Head Ø5.5 ×0.7, overall height3.8, Z33.5..37.3 unchanged. Blind pilot Ø2.4 ends at Z36.2, leaving0.5 axial web to slot floor and0.3 nominal margin to M2.5×4 tip Z35.9. Journal4.1 default, bore4.3, clearance0.2 diametral. Original journal4.0 optional for fit. All other C02g interfaces retained. Slot dimension and web are geometric candidates, not proof of strength. Larger pilot reduces thread bite; verify screw grip without overtightening. Install magnet insert and PCB after tightening. Head-down print pose retained; inspect small slot bridge in slicer.

## Validation
C02h local native blob matched Git 0e307c34e979a7b19e9e1886ce541fd7d9340fb5. C02j native blob9a6594e4ed0cd0abde5aab14e971806c74ac56ab matches local native source. OpenSCAD --hardwarnings CGAL renders of both axle variants simple; standalone assembly CSG compile passed. Trimesh4.11.1 both one connected watertight consistently wound solid,1164 faces,5.5×5.5×3.8 mm, print bottom within0.000001mm of Z0. Default volume42.50379 mm³, alternate40.53310. No physical fit, screw torque, slicer or magnetic tests. Unpowered fit only; verify free rotation and secure retention. No release or shared interface changes.

## Export
Run bash export_stl.sh for both axle alternatives. Default C02j_axle.stl, alternate C02j_axle_journal_4p0.stl. Standalone assembly supplied in chat.
