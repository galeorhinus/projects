# Reservoir adapter (passive peripheral)

Owns the bottle attachment, integrated refill funnel and silicone dip-tube guide; no mechanical dependency on controller housing. Version independently from Design D.

Start with [Handover.md](Handover.md), [Current_Specifications.md](Current_Specifications.md), and [Development_Log.md](Development_Log.md).

- Current experimental model: [V4.1 continuous reinforcement slope](cad/Reservoir_Funnel_V4.1_Sloped_Anchor.scad).
- Last physically accepted neck fit: [V2.1 docking ring](cad/Reservoir_Adapter_V2.1_Docking_Ring.scad). Retain as baseline; V3.2 printed with local interference; V3.5 user-reported successful; V4.1 physical validation pending.
- All recovered SCAD revisions in `cad/`; preserve historical files. The `prints/` and `validation/` paths are reserved for original print exports/section images; transfer still pending. See [checksum manifest](Original_Artifacts_SHA256.txt). Do not re-export a source and label it as the original.
- For a new experimental export use OpenSCAD 2021.01+ with `pose="print"` and `section_view=false` for V3.x–V4.x (V4.1 defaults to this). Example: `openscad -D 'pose="print"' -D 'section_view=false' -o /tmp/V4.1_new_export.stl cad/Reservoir_Funnel_V4.1_Sloped_Anchor.scad`. Validate resulting mesh and slicer before printing; historical exports may have mesh cleanup not in source. `pose="operating"` enables installed CAD orientation.
- Shared tubing/architecture: [interface register](../../docs/Interface_Specifications.md). Confirm actual tube and hydraulic fit before commissioning.
