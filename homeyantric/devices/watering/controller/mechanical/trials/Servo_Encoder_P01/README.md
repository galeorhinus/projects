# Design D servo/encoder P01 — dry-fit prototype

2026-12-07 | ChatGPT | Base `e7ca4fccc378c277028f55fe350a74c2f2925332`. Owner approved common base/servo saddle attached to the existing selector, with an independently removable encoder cartridge attached to that base. Shell size relaxed. This is a standalone fit-test iteration, not a released assembly or production design. H021 remains untouched, and D006 R13 T60 is a separate trial.

## Architecture and dimensions

- One-piece base and main servo saddle; original selector plane Z29, three independent M3 mounting axes (-11.5,-22), (23.5,-8), (5,24), 5 mm base, original servo seat Z61.25, servo phase 42°. Ø26 central opening and four Ø6.5 clamp-tip reliefs. Pump keepout only, not an integrated pump mount.
- **Removable near-ear bridge** added because the proposed Ø35 drive gear intersects the original near-ear fastener/seat footprint during vertical extraction. Main saddle remains one piece; removable crossbar fastens to tower using two screws. Leave near servo ear attached to the bridge if convenient. Fixed far supports stay outside the gear sweep. All fastener pilots are provisional; verify real ear span/hole sizes and seating.
- Encoder cartridge slides radially along guide rails on the common base, not the hydraulic selector. Nominal tongue width 30, guide spacing 30.8, 0.4 clearance per side. Four M3 clamp slots with captive base nuts, nominal mesh adjustment 0–0.5 outward, 5 mm retraction (5.5 combined max). Radial slots permit mesh adjustment and retraction but do not yet provide a repeatable positive mesh stop; add calibrated stop/shim after dry fit. Do not overtighten or rely on friction for unattended operation. Tighten all clamps before movement.
- Gear pair 26:26, module 1.25, PA20°, nominal thinning 0.10 per gear, OD35 each, centre distance32.5, external ratio -1.0. Both bands Z40–44, angle datum 132° encoder azimuth. Drive retains AF8.15 indexed key, PCD14 Ø3.2 screws, original bearing plane Z35.2 and top Z46; nominal 8.7 straight engagement, 1.6/0.6 gap at zero/full 1 mm lift. Ø24 lower barrel restores screw-bearing material. 60° from vertical taper under tooth band, barrel-down print. Sensor magnet position nominally unchanged.
- Encoder axle now Ø6 journal, Ø6.3 gear bore, Ø9 head in Ø9.4 pocket. Seat axle at Z32 with M3 countersunk screw from below; printed pilot Ø2.7. Gear bottom Z35.4, cartridge centre surface Z35.2. Head top Z41.3, insert bottom Z41.5, nominal gap0.2. New Ø11.2 insert in Ø11.4 seat, original Ø4.1 magnet pocket and 0.6 floor; measured H021 magnet Ø3.99×1.98 retained. PCB underside Z46.7; nominal estimated sensing gap1.12, requires actual field check. Avoid ferromagnetic hardware near magnet; verify field with installed fastener.
- Independently removable PCB bridge on four outboard towers; board hole pattern16×16, reference board23×23, thickness1.5. M2.5 pilot Ø2.2 and short screws (candidate M2.5×4 with suitable washer); verify screw tips never protrude into gear envelope. Bridge pilot/fastening and connector clearance provisional. No glued axle.
- No shell, pump mount, control frame, electronics or firmware changes. Existing ratio -1.4 remains the H021 contract; trial -1.0 needs coordination/recalibration before functional use.

## Parts and export

Names below are trial identifiers, not new released D-series revisions.

| Part option | Function | Print pose |
| --- | --- | --- |
| base | common base + main servo saddle (D007 successor) | base down |
| ear_bridge | detachable near servo ear seat | underside down |
| cartridge | retractable encoder carrier | tongue down, **supports needed under elevated side flanges** |
| pcb_bridge | removable board mount | PCB face down |
| drive | new horn adapter (D006 successor) | lower barrel down |
| driven | encoder gear (D016 successor) | tooth face down |
| axle | screw-retained axle (D017 successor) | head down |
| insert | magnet holder (D018 successor) | pocket up |

Open Servo_Encoder_P01.scad; part=assembly or service for visual inspection. Service view retracts 5 mm, lifts servo 20 mm and moves near bridge aside. Individual outputs are already oriented at print Z0. Run `bash export_stl.sh` to export the eight files into STL/. Do not export assembly/service for printing. On the cartridge use slicer supports from bed beneath the flanges and clean flat bearing surfaces; inspect all screw pockets, gear taper, first layers and short PCB screw pilots. No slicer validation yet.

## Dry-fit sequence

1. Keep pump and servo unpowered; leave shell off. Install captive base nuts before fastening base to selector with the three existing independent screws. Verify actual clamp protrusions, screw head/driver access, clearance and seating; never loosen the hydraulic clamping screws.
2. Assemble servo and horn adapter outside mount; verify disc fasteners seat, rotor key slides, screw engagement and axial lift. Attach near-ear bridge to servo ear, then install servo/bridge onto saddle (or remove bridge first and refit). Tighten two tower screws and two far-ear screws; confirm actual hardware clearance.
3. Install axle through encoder gear, retain from cartridge underside with recessed M3 screw, insert magnet carrier and inspect rotation/endplay. Install removable PCB bridge and short board screws, route wiring outward. No force, adhesive in bearing, or gear contact with screw tips.
4. Place cartridge onto rails retracted, insert four clamping screws, slide inward while gently aligning free encoder teeth. Adjust mesh without binding; lock all clamps. Check backlash through safe travel. To service, loosen/retract cartridge, remove near bridge tower screws and far ear screws, lift servo/horn; remove cartridge independently if desired. Recheck mesh and field after service.
5. Record fit issues before adding pump or power. Sensor-only AS5600 field/gap checks and pump-disabled supervised calibration later, after mechanical validation. Do not force servo shaft.

## Status

Eight parts digitally rendered, sampled mesh checks documented in Validation.md. Actual servo disc, board, screw lengths, thread pullout, slide fit, positive repeatable mesh stop, structural stiffness, full hardware collision sweep and physical print/fit still open. No release increment until approved fit. Source and export script committed; generated STL bytes not transferred via GitHub connector, regenerate on MacBook.
