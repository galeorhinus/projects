# W1.0 preliminary specifications — 2026-12-10

Owner approved two identical T halves, rotated 180°, handle registration and central HX711, one cable to top controller. Primary function low-water detection, not dosing. Jug Ozarka 2.5 US gal /9.46 L, reversed so handle faces platform. Photo caliper handle width18.63 and indicated span97.27 mm; exact latter reference endpoints and actual contact elevations unverified. Published shipping envelope304×156×257 not precise CAD geometry. Existing scale owner-rated10 kg total, four sensors; actual individual ratings/type/mounts unknown. Gross full jug plus accessories may exceed rating; do not fill to capacity until verified. Narrow support polygon and top controller require stability check.

Frame study: width100, crossbar40, R10, length220 assembled, span180, lateral pitch76, spine28, height16, handle clearance20×5, pocket38×17×8, underside main groove8×5, transverse5×4, joint16 overlap with nominal0.3 clearances, two transverse M3 through holes3.4. All provisional except photo readings; no sensor pockets, cover, PCB retention, final fastener length or overload stops yet. One half117.7×100×16. HX711 HW-031 photo pitch-derived PCB approx23.8×15.5, thickness1.6 assumed, components ~2.5 estimated; direct solder preferred. One populated pocket, other junction storage; removable cover, no potting during tests. Candidate four-conductor 3.3V/GND/DT/SCK cable, verify board operation and logic, connector and GPIO pending; not a released interface. Three-wire half-bridge sensor topology only a hypothesis. Route flexible wires without force shunts. No changes to controller or shared interface.

## W1.1 overrides (provisional)
Two M4 stop mounting locations per half X±30/Y=-100; bore4.5, captive hex7.3 AF ×3.5, top access Ø12×5. External frame and remaining W1.0 dimensions unchanged. Stop hardware length/clearance, mounting load path and adjustment unresolved. 7–8 kg centered gross engagement candidate only; no qualified load limit.

## W1.2-T01 preliminary sensor geometry
Photo readings (mm): width25.97, length25.89, sheet0.97, central tongue18.07, internal U width21.46, slot1.76, rear crossbar5.46, overall height7.63; three wires. Actual bearing plane offsets and sensor ratings unknown. Coupon slot26.4×26.3×1.3, lip1.2×2, central cavity22×4, rear ledge3, wire exit5, M2.5 pilot2.1 and candidate washer7 OD. Physical fit pending. Full W1.2 candidate: M5 stops, bottom-loaded captive nut, plastic web, recessed upper locknut; final screw length and dimensions not approved. No qualified load limit.

## W1.2-T02 override
Rail roof angle30° above bed, rise0.693 mm across1.2 mm overlap, minimum slot1.3, tip thickness1.307; all other T01 values retained. Physical printability and retention pending.

## W1.2-T03 override
Right column X11.3–20.1, Y−5 to0.2. Slot cut continues through column with 30° roof. Screw axis X12.5/Y−2.5, M2.5×8, pilot2.1, no washer required in nominal geometry. Main slot and bearing dimensions unchanged. Verify floor clearance, screw fit, sensor withdrawal and roof printability physically.

## W1.2 integrated prototype overrides
Source [W1.2](cad/Weighing_Platform_W1.2.scad). Print coordinate Z0 jug-facing, Z16 nominal underside; integrated mount local depth19.5 and seat16.2. Two identical halves; overall100×220, each100×117.7×19.5. Original handle20×5 and joint16/0.3/3.4 through holes retained. Outer insertion along X; mouth X±45, illustrative foot centers X±32 / Y±90, ~64 lateral pitch (previous76), 180 longitudinal. Slot26.4×26.3×1.3 min, roof30°, cavity22×4, rear wire channel5, M2.5×8 retaining pin axis in local X12.5/Y−2.5, Ø2.1 pilot and Ø4.8 head recess2.6. No physical fit confirmation of T03. Local raised pads/side ears alter outline inside bounding box. Stops at X±25/Y−66 per half, Ø5.5 bore, bottom hex8.3AF×4.3, top Ø16×6 access; plastic web5.7. M5×16 socket cap candidate, Ø8.5×5 head assumed, actual foot clearance and stop gap unverified. Electronics pocket38×17×8, cover main26.5×40, side pod extends X30, cover thickness4.5, six M2.5 fasteners per cover (6 mm candidate), four main and two pod. Measured cable OD3.1, heat-shrink OD4.7, owner reports sleeve worked; captive Ø5×16 pocket, Ø3.4 exit, 0.65 radial shoulder, flared exit, sleeve axial length and pull resistance not measured. Cover split plane Z13, cover outer Z17.5. One HX711 populated, other junction, PCB preview only; dedicated PCB clips not implemented. Cable routing, actual foot clearance, nut tools, print overhangs, joint hardware, support polygon and load qualification pending. No final shared electrical interface or controller-side CAD change.

## W1.3 inverted fit prototype overrides
Z0 operating bottom/print bed; Z16 jug bearing plane. Footprint100×220, half100×117.7, raised registers nominal4 high, 19.5 clear width, 2.5 wall, 16 long per half at Y−18. Owner reports handle flush with base; actual recess geometry unmeasured. Top channels5×5 and 8×5, HX711 pocket38×17×8; cover4.5 thick, top Z15.5. Cable collar retains Ø5×16/Ø3.4 for measured4.7/3.1 cable. Sensors X±32/Y−90, top-entry 26.4×26.4 location, seatZ1.5, 22×23.4 foot aperture, cap35×34×12.7, bearing faceZ2.8 (0.33 nominal unloaded clearance), four M2.5×6 candidate screws per cap, pillarsZ12, cover screws retained. Cap replaces T03 slide-in retaining pin; strength and bearing contacts untested. M5 stop positions retained, bottom nut8.3AF×4.3, Ø10.2 entry1.5 deep, 30° taper to Ø5.5 bore; upper access Ø16×6. Remaining straight web approximately3.0 mm after taper, not load-qualified. Actual feet, nut insertion, screw travel, cap overhangs and cable clearance unverified. No shared interface change.

## W1.3a CAD review overrides
Side-entry local U across slot, V inward; mouth X±45, plate slot26.4×26.4×1.3, lower seat Z1.5, central opening22, foot clearance length23.4 from mouth plus open approach, flat upper bearing land0.8 followed by30° incline. M2.5×12 candidate top-access pin, Ø2.1 pilot, Ø4.8×3 head recess, local U12.5/V−2.5. Sensor caps deleted. Handle registers, covers, nominal frame and M5 stop dimensions retained. Nominal foot4.5 high and gauge2.16 high are illustrative split of measured7.63 total, not independent measurements. **Stop clearance unresolved:** nominal loaded foot projection about2.67 versus minimum M5 head projection3.5 under assumed 5mm head and1.5 recess; may require revision before load testing. Bearing strength and actual clearance unverified. No STL until owner explicitly approves CAD.

## W1.3b CAD review overrides
Footprint110×228, frame16, crossbar48, unchanged sensor spacing64×180. Outer long crossbar edge chamfer8×8, tilted about X ±45°, print contact width11.314, measured digital contact area1183.636 mm² per half A. Central compartment38×17×8 centered at Y0, single 4.5 thick cover below support plane by0.5, fastened to A only; B mirror across Y0, unused mirrored pilots. Central structural wings48 wide, M3 candidate through bolts on X±17.5 Z5.5 axes along Y, 18 nominal grip and 9×9 open tool pockets; M3×25 candidate, fit unverified. Register center shifted from ±18 to ±30 to clear cover, unchanged19.5 internal width and4 height. Slot26.4×26.4×1.3, upper bearing lands2 each, shoulder relief22.4×0.6, central relief18×2 from upper shelf; actual gauge height must be checked (estimated2.16). Insertion mouth extends to X±55. Closed top with rounded 5×8 rear wire riser, 5mm branches R6 centerline, 8mm trunk,5 deep. Cable collar retained Ø5×16 / Ø3.4; body halves split at cable axis and cover captures above. M5 bottom head recess deepened1.5→3.5, upper nut access6→5, nominal web3.2, candidate M5×12 instead of16, no calibration or hardware proof. No change to measured sensor dimensions or shared controller interface. SCAD only until explicit design approval.

## W1.3c cover fastener override
Two M2.5 locations in assembly coordinates (−10.5,−14) on A and (10.5,14) on B, optional (22,−5) on A with extra_cover_screw=true (default false). Pilot Ø2.1×5, cover clearance Ø2.8, head recess Ø4.8×2.6 retained. Optional location 0.4 mm inward relative to W1.3b pod pilot to improve edge margin; no unused pilots. Frame A/B remain mirrored in main structure, fastener locations differ. Independent M3 structural bolts unchanged. Cover now engages both halves; remove it before separating them. Physical collar clamping, screw grip and gauge relief unresolved.

## W1.3d joint and cover overrides
28 mm central spine; replace 48 mm central wings with exposed lugs (local nominal width10, height11, depth6 per half, root R4 clipped to fastening plane), bolt axes X−22/+35, Z5.5, along Y. Asymmetric X positions clear cable pod while A/B are exact mirrors across Y0. Through bore3.4; hex recess5.8AF×2.7 at both external faces; nominal bearing-to-bearing grip6.6; M3×12 candidate (head5.5×3, nut5.5AF×2.4 assumptions), shorter than previous proposal due recessed seats. Four cover screws at X−10.5/Y±14 and X22/Y±5; pilot and recess dimensions unchanged. Cable pod widened16→18 across Y; collar unchanged. Main footprint110×228, sensor interfaces and 45° chamfer unchanged. No new load or shared interface qualification.

## W1.3e overrides
Lug plan corners R1.5, top chamfer0.5, height9 (was11), bolt Z4.5 (was5.5); X positions, M3 recesses and grip unchanged. Nominal hex vertical ligament ~1.15 mm before local relief/chamfer; unqualified. Outlet Ø4.5 relief from X29 to42, frame flare removed to avoid overlapping facets, lid flare retained, sleeve pocket and cable interface unchanged. Cover hollow with 2mm skin, 2.5mm skirt height, nominal 1.5mm skirt walls, R3.2 screw bosses and solid cable rib. Estimated PCB headroom5.5mm from pocket floor, nominal PCB assembly height4.1, two open 8mm radiused entry notches. Prior external cover outline and 4 screw positions retained. Actual PCB, bundle routing, clamping and strength pending. SCAD only.

## W1.3e print authorization
Owner approved W1.3e for printing, superseding SCAD-only status for this revision only. Print poses print_45, print_45_B, cover_underside; one each. Geometry unchanged. Approval is for unloaded physical fit, not operational load qualification. Future CAD revisions still require explicit STL approval.

## W1.3f printability override
Lead-in run24, radius1.5, lug floor0.4 (nominal tool clearance starts Z0.5), tapered cable pod lead-in height11.5. Upper sensor lands2 wide, plate slot26.4×26.4×1.3 and central18×2 relief retained; shallow shoulder0.6 over2.2 horizontal run, approximate minimum print slope29.74 degrees; lower lip opening widens0.4 per side near seat over0.4 rise, reducing unloaded retaining land only. M5 head entry transitions over1.2 mm into union of hex profile and Ø8.8 circle; nut recess and upper bearing roof retained. Cover unchanged; joint bolt axes and footprint unchanged. Sensor coupon is clipped frame region, not standalone release. Physical fit and existing loaded gauge clearance concern remain.

## W1.4 cartridge override
Four identical cartridges rotated into position (not mirrored); two mirrored chassis halves. Local U width, V horizontal insertion, Z operating up. Cartridge Z0–10, bottom31.6, top33.3498, 5° per side from vertical, V−8 to30.5 length38.5, clearance0.15 per side horizontal, rear0.2, flat roof Z10 and chassis roof thickness6. No axial taper: positive vertical capture, friction against withdrawal not assured. Slot26.4×26.4×1.3, 22.4×0.6 shoulder clearance and 18×2 central relief restored rectangular, foot opening22×23.4 to rear; existing sensor pin candidate M2.5×6 recessed2.7 in cartridge, install before cartridge insertion. Rear 5×2 wire passage to relocated rounded chassis riser and existing wiring trench. Sensor pitch64×180, operating bearing elevation, stops, joint, cover and main footprint unchanged. Cartridge print rear face down (V insertion axis vertical), chassis retained45°. Estimated loaded gauge interference persists, no fit or retention qualification. No new shared interface.

## W1.4 print authorization
Approval for unloaded fit trial only; print_45 (1), print_45_B (1), cartridge_print (4), cover_underside (1; W1.3e cover reusable). No geometry changes. Future revisions still require explicit STL approval. Support-free printing, cartridge retention and previous gauge/stop/load concerns unresolved.

## W1.4 physical fit observations — 2026-12-11
Owner confirms satisfactory printing and qualitative cartridge-to-chassis friction fit; keep existing 5° cross-section and 0.15mm nominal horizontal clearance per side for next study. Metal frame fit slightly loose, axis and magnitude unmeasured. No new numerical fit spec or operational load qualification adopted. W1.4 remains the printed baseline; proposed W1.4a refinements are under discussion.

## W1.4a CAD review overrides
Width100 (was110), cartridge V−4.1 to26.4 length30.5 (was38.5), unchanged height10/bottom31.6/5°/clearance0.15 per side and sensor pitch64×180. Rear-open sensor slot width26.4, closed outer wall4.1, rear chassis stop0.2 beyond cartridge end. Slot height1.15 vs1.30, nominal clearance0.18 vs0.33 over measured0.97 plate, lower seat1.65, upper bearing plane Z2.8 unchanged. Single relief22.4×2.3 replaces18×2 plus22.4×0.6 shoulders; proposed depth increased0.3 for estimated gauge clearance. No sensor pin; print cartridge closed outer face down. Wire gates 3mm long, throat0.60, lead flare0.35 and full-width floor0.8, nominal 0.07mm interference with measured wire OD0.67; physical insertion and insulation safety unverified. Existing handle registers unchanged. All dimensions provisional pending fit; no STL authorization for W1.4a.

## W1.4b CAD review override — 2026-12-11
Upper closed-end cartridge shelf relief extends 0.25 mm in negative local V; remaining nominal closed wall at relief elevation 3.85 mm (was4.10). Lower sensor slot, foot opening, side bearing lands, rear stop, sensor pitch, dovetail and original handle register unchanged. Owner visual feedback, not measured physical interference. No STL approval.

## W1.4c handle registration CAD review — 2026-12-11
Cumulative source retains W1.4b shelf relief. Owner directs handle registration height20 above jug bearing plane Z16, top internal width18.3, bottom18.8 and longitudinal clear span90. Inner end-stop faces Y±45, top Z36, outer width23.8; retain 2.5mm nominal wall at base, 2.75mm at top, side engagement length16 inward from each end. Split end returns with 10mm central opening over existing 8mm wiring trunk are engineering choices to preserve wire access. Existing cover, cartridge, sensor pitch, footprint and stops unchanged. Actual handle end profile, 20mm insertion depth, plastic deformation/force, wall strength, printability and jug bearing contact unverified. Do not allow registration to carry vertical load or create a force shunt. No STL until explicit approval; no shared interface change.

## W1.4d open-ended handle registration override — 2026-12-11
Owner rejects inward 90-degree returns: handle is uniformly approximately18.3mm wide. Remove returns entirely. Straight 16mm side walls on each half; height20, internal width18.3 top/18.8 bottom unchanged. Reinforce outward: base thickness4.0 (chosen within 28mm spine), top2.75, overall base26.8, top23.8. 90mm now denotes distance between outer longitudinal ends (Y±45), not end-stop clearance. No positive longitudinal stop; actual end-profile engagement and friction must be verified. All non-registration geometry including W1.4b cartridge relief unchanged. CAD-only; no STL authorization or physical qualification.

## W1.4e longer filleted handle registration override — 2026-12-11
Owner requests longer walls toward cover, rounded inner bottom and improved root strength. Side length23.5 (was16), Y−45 to−21.5 and mirrored, nominal cover gap1.5 and recess gap1.3; unchanged90mm outer span. Height20 and entry18.3 retained; floor opening18.8 retained, R2.5 inner quarter-circle widens to23.8 at Z18.5, then smooth inward taper to18.3 at Z36. Candidate rounded handle shape not measured. Continuous outward reinforcement: local root outer X±16 (32 overall vs28 spine), tapered to unchanged top outer width23.8, supported by 6mm-deep continuous underside buttress blending into existing spine; nominal minimum horizontal wall thickness2.75. No discrete ribs or end returns. Other geometry unchanged, W1.4b cartridge relief retained. Local widening, fillet clearance, handle engagement, strength, cover/tool access, slicer and physical fit unverified. CAD review only, no STL authorization.

## W1.4f R5 rounded handle registration override — 2026-12-11
Owner specifies R5 inside roots and nominal flat floor13.8; opposing quarter circles give23.8 cavity width at5mm above floor, held to6.5mm (chosen within requested6–7), then smooth taper to18.3 at height20. Existing central wire channel remains open; floor width describes the nominal profile. Outward profile transitions from32mm overall base to29.3 at6.5 and23.8 at top, preserving minimum nominal horizontal wall thickness2.75; base root thickness9.1 per side before wire-channel cut. Length23.5, outer span90, nominal cover gap1.5, buttress depth6 retained. W1.4b upper closed-end cartridge relief0.25 retained, side shelves and capture unchanged. CAD only; handle clearance, strength, complete assembly render and printability pending. No STL approval.

## W1.4g narrower rounded handle registration override — 2026-12-11
Owner specifies nominal flat floor11.3, R3.5 inner roots and maximum cavity18.8. R3.5 tangent gives18.3 at3.5 above floor; chosen smooth outward flare0.25 per side from3.5 to6.5 above floor reaches18.8, then smooth taper to18.3 at20. Nominal floor interrupted by existing wiring trunk as before. Preserve W1.4f exterior profile (32 base,29.3 at6.5,23.8 at top), 6 deep buttress, length23.5, span90, cover gap1.5. Nominal root horizontal thickness10.35 per side before wire cuts; minimum2.75 at top. Cartridge W1.4b upper end-shelf relief0.25 retained. Analytical profile/source checks only, no render, physical test or STL approval.

## W1.4h stiffened chamfered registration override — 2026-12-11
Owner clarified jug handle, not printed wall, supplies insertion compliance. Increase nominal upper wall thickness2.75→4.0 outward; preserve18.3 retaining throat now at19.25 above floor. Apply 0.75×45° chamfers to inner and outer longitudinal top edges; top mouth19.8, remaining top land2.5 per side, overall outer width26.3 at throat and24.8 at top. Interior maximum below lead-in remains18.8 at6.5, floor11.3/R3.5 unchanged; 20 height,23.5 length,90 span,1.5 cover gap,32 base and lower buttress unchanged. Cartridge0.25 shelf relief retained. Nominal analytical thickness≥4 below chamfer, 2.5 at very top. No structural/fit or full CAD render validation; no STL authorization.

## W1.4h print authorization and digital checks — 2026-12-11
Owner explicitly approved W1.4h and requested STLs. Unchanged CAD, four unique binary STL meshes (seven printed parts; cover reusable), see [print record](W1.4h_Print_Record.md). Full individual part CGAL renders and mesh checks passed. Nominal seated cartridge/chassis and cover/chassis intersections empty; nominal loaded sensor/ cartridge shows bearing contact surfaces only, no positive-volume interference. Actual fit, sensor insertion sweep, slicer support requirements and load qualification pending. Empty-jug fit only; no filled-jug operation before qualification.

## W1.4i HC02 snap-fit and R6.5 root print trial — 2026-12-11
Owner reports HC02 snap-fit and widths satisfactory; lower radius remains mismatched. Owner authorizes applying HC02 profile with provisional R6.5 correction to main model and STL export. Nominal 8mm trench, 18 at Z6.5, 15 at Z13.5, 18.3 at Z19.25, 19.8 at Z20. R6.5 arc tangent at X±9/Z6.5, clipped at X±4/Z0.175445 to preserve trench; short vertical transition to floor. Exterior, longitudinal dimensions, cartridge and cover unchanged. [Print record](W1.4i_Print_Record.md): CGAL and mesh checks passed; seated cartridge/cover intersections empty. Actual R6.5 fit, insertion, strength, slicer and load qualification pending. Owner-approved print trial only.

## 2026-12-12 — HX711 bench wiring checkpoint

Owner reports assembled four-sensor HX711 wiring and connection to ESP32-S3. See [electronics bench wiring](../../controller/electronics/Current_Specifications.md#2026-12-12--hx711-bench-wiring-checkpoint) for actual reported resistance values, corrected map and caveats. Cable red=3V3, black=GND, green=DT/IO5, white=SCK/IO6 for bench only. No powered measurements, load calibration or release of shared connector/GPIO interface. Existing empty-jug and load qualification restrictions retained.

## 2026-12-12 — WT1 diagnostic and calibration method (Claude, base `3ebbd722`)

Bench calibration model: grams = (counts − tare) / factor, with factor in counts per gram of either sign, from known weights placed at the centre. Further weights check linearity against a least-squares fit through the tare. Captures that set or check a level must be steady (the two halves of the capture agree within max(5σ, 20 counts)). Corner loading compares one known weight at the centre and the four sensor corners; Stage E records zero drift and constant-load creep. See the [WT1 README](../../../../labs/watering/weight-test/README.md). No calibration, corner, linearity, drift or capacity values exist yet. The donor 10 kg gross rating is not the printed platform's capacity, and the existing mechanical load gates (stops, retention, stability, no filled jug) are unchanged.

## 2026-12-12 — material and first calibration observations

- **Print material:** PETG, owner-reported.
- **First WT1 bench calibration** (524.4 g reference weight at the centre, ESP32-S3 MAC 98:88:E0:04:4A:00):
  - factor −345.1 counts/g (Δ −180946.5 counts), about 1.61 mV/V for a 10 kg full scale;
  - noise σ: 23.8 counts unloaded, 29.7 counts loaded, about 0.07–0.09 g per conversion.
- **Repeatability and creep** (owner readings from the dashboard):
  - return to zero about 0.5 g, sign not recorded;
  - the re-placed weight read 524.1 g, then crept to 524.9 g, about 0.15 %; time span not recorded.
- **Status:** these are single observations, not qualification. Corner loading, linearity with a second known mass, and long-term creep at a realistic load in the intended location remain open. PETG creep rises with temperature, so avoid warm placements until tested.

## 2026-12-13 — pump-out test; low-water warning requirement (Claude)

Measured with the WT1 logger (factor −345.0544 counts/g; reference 8175.2 g = 175 g jug + 8000 g water, set 2026-12-12 22:07). Open jug, 35 mm opening, room about 72 °F all night, overload stops removed.

- **Requirement (owner):** the low-water warning must come up **500 mL before the level at which the pump can no longer draw**. That level is **not yet measured**.
- **Why this run does not measure it:** the 12 V pump ran from a 5 V supply. Flow stopped abruptly at 10:04:05 because the pump lost supply voltage, not because it sucked air. The water left in the jug therefore shows where the supply failed, not the intake limit.
- **Re-measure with the production intake:** run the pump at its rated voltage until it sucks air, with the reservoir adapter's final intake geometry.
- **Readings after the stop:**
  - pump off: 1154.4 g (σ 0.15 g);
  - pump assembly (pump + lid) lifted off at about 10:07:55: 898.7 g. That is the 175 g jug + about 724 g of water. The ±25 g uncertainty below applies.
- **Uncertainty: about ±25 g.**
  - The overnight drift (−19 g) is not yet explained, so the absolute zero may be off by that much.
  - The reading fell 24 g as the pump was switched off (1178 → 1154 g).
  - The pump assembly weighed 245.2 g going on but 255.7 g coming off. The extra 10.5 g is probably water inside the pump and its tube, not yet confirmed.

### Pump-out flow, same run

- **Flow: 11.75 g/s, about 0.705 L/min.** A straight-line fit over 09:55:00–10:03:30 gives a residual σ of 3.7 g. One-minute rates stayed between 11.70 and 11.88 g/s, steady to about ±1 % from 8.0 kg down to 1.2 kg of water.
- **Supply:** a 12 V pump on a **5 V supply**, so the rate is not representative of rated operation. The outlet height and hose length were not recorded.
- **Pump assembly weight:** 245.2 g by step on (8153.8 → 8398.9 g) and 255.7 g by step off.

### Overnight hold at 8175 g (2026-12-12 22:07 → 2026-12-13 09:48)

- **Recording:** about 418,000 valid samples, 0 timeouts, 0 invalid, 0 saturated, no reconnects.
- **Creep:** a rise of +2.6 g in the first 30–45 minutes.
- **Drift:** after the creep, a steady fall of about 2.4 g/h, reaching −18.9 g after 10.5 h.
- **Not evaporation:** a 35 mm opening at 72 °F loses well under 0.1 g/h.
- **Zero check after unloading:**
  - empty jug: 151.2 g;
  - jug removed: the jug weighs 174.7 g by difference, so the span is intact;
  - bare platform: −24.1 g, recovering to −20.8 g within 40 min, then flat (−21.0 g at 11:18).
- **Conclusion:** the overnight fall was a **zero shift of about −21 g** in the load cells or the PETG frame, not a load shunt. It is 0.26 % of 8 kg, and only about 3 g recovered in 70 min.
- **Second cycle (2026-12-13):** about 8.3 kg for about 3 h, cut short by a jug leak. The bare zero went from −22.4 g before to about −21.3 g after, so it moved about +1 g. The −21 g shift is therefore first-load settling, not a shift on every fill. This rests on one short repeat. [Details](../../../../labs/watering/weight-test/VALIDATION.md).
- **Leak:** the jug, cap or funnel leaked at about 1 g/min. The weight showed the leak clearly as a smooth, accelerating loss. Sealing must be confirmed before long holds and before the reservoir is used.
- **For production:** re-zero when the empty jug is known to be in place, or budget about ±25 g. That is well inside the 500 mL low-water margin.

### Overload stops

The stop screws were taking part of the load: 2385 g read against 4681 g, and 5.7 kg against about 9.5 kg. They were removed for these tests. They must be reset with a gap under a full jug before the platform is qualified.

The 8175 g calibration check read 8175.20 g. A least-squares fit through the tare gives −345.0628 counts/g, worst error 0.01 g. Full record: [WT1 validation](../../../../labs/watering/weight-test/VALIDATION.md).
