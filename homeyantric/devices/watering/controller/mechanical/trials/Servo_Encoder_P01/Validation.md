# P01 validation — 2026-12-07

OpenSCAD 2021.01, source SHA-256 `b61f5b4aff184dd5562e1e89cd77027d558e8001a9cde295e225533bf0e31b50`, Git blob `0d21ce2c47ed6d58316fd919468d7a46c48a7f18`. CSG evaluation passed with --hardwarnings for assembly and service. Eight full STL renders passed; trimesh 4.11.1 found one connected watertight consistently wound solid per part, Z0 to numerical tolerance. Print bounds in mm; volumes mm³.

| part | triangles | extents | volume |
| --- | ---: | --- | ---: |
| base | 6848 | 82.25 x 92.1697 x 32.25 | 27471.945 |
| ear_bridge | 1612 | 31.5 x 20 x 7 | 4041.578 |
| cartridge | 5856 | 68 x 38 x 14.2 | 12404.470 |
| pcb_bridge | 4672 | 54 x 23 x 2.45 | 1759.414 |
| drive | 5424 | 35 x 35 x 10.8 | 5840.976 |
| driven | 3928 | 34.999 x 34.8318 x 8.6 | 3109.986 |
| axle | 1148 | 9 x 9 x 9.3 | 253.157 |
| insert | 764 | 11.2 x 11.2 x 2.6 | 229.584 |

Gear section (actual exported mesh, nominal centre32.5, opposite rotation): 145 samples over one tooth pitch, no polygon area overlap; minimum inter-profile distance 0.0944 mm (not measured backlash). All eight solids sampled in horizontal sections every 0.25 mm, offset from exact interface planes, pairwise intersection area threshold 0.001 mm². No overlap detected at engaged, +0.5 adjustment, +5 retracted, or +5 with drive lifted 2/10/20/32 mm and near bridge removed. This is sampled solid geometry at one assembly phase, NOT a continuous 3D collision sweep; servo/PCB/metal disc, fasteners, cable envelopes, hydraulic stack and hardware excluded from this pairwise check. Reference models are not measurement evidence. Actual H021 rotor mesh extracted from verified archive SHA256 4707573f6ae6cdc6856ab62aaac772eae070091523aff24315117cdec92e7296; nominal aligned key/adapter section intersections empty at 0,0.5,1 mm rotor lift, 0.13 mm sample spacing. Ø7 driver cylinders over the three selector mounting points showed no base-only overlap at 0.5 mm Z sample spacing. Full actual cover/servo/fastener/hardware interference, print support removal, mechanical strength, backlash, magnetic field and fit unverified. No powered tests or firmware build. Cartridge flange supports required.
