# Watering master handoff

Updated 2026-12-06 | H022 repository foundation (not a new mechanical release). Active controller CAD: Design D v7.2d / H021, exact archive import pending; see ../releases/H021.md. Base repository commit: 6f4c7da20e679c807ad4f94c4623d4c3fedb0aad.

## Current state
- Selector, servo cradle and enclosure are one ESP32 controller; external reservoir attachment is passive; weighing platform is optional wired sensor. Independent peripheral chats own their folders.
- D017 R02 mounting stem 3.40 mm; journal 4.00 mm. D019 R02 pin stem 2.35 mm (four pins). User confirmed fit; assembly dry fitted. No physical encoder or pressure qualification yet.
- ESP32-S3-WROOM-1 N16R8, hiBCTR 44-pin board, measured 25.40 mm header-row spacing. Permanent protoboard proposed with female socket rails and low-profile components underneath, antenna keepout. Clearance and mounting frame compatibility unverified.
- AS5600 four-wire I2C, DIR tied low if not already fixed high/low; verify with unpowered meter. GPIO8/9 proposed but GPIO8 conflicts potentially with S3 LED config. Final map pending. Silicone 28 AWG leads planned; soldering completion not confirmed.
- Production HomeYantric watering role exists, discovery only. No pump/selector/schedule control implemented in inspected main branch. Existing Kconfig max 4 conflicts with physical five outlet selector.
- Reservoir adapter and weighing platform design progress not imported; their sessions must supply actual source/measurements. Do not assume geometry.

## Next actions
1. Review foundation branch and transition guide with Codex; import exact H021 source/engineering docs and decide STL storage.
2. Establish safe GPIO map and isolated AS5600 lab; measure magnet status and raw angle, verify servo/gear freedom and calibration with pump disabled.
3. Develop permanent protoboard after physical measurements. Establish baseline build matrix before production edits.
4. Coordinate reservoir tubing and optional scale interface with peripheral sessions.

Read controller/Handover.md, Electronics.md, Firmware.md, Integration.md and peripheral handoffs for details. Update master only for cross-subsystem decisions and milestones. No build or hardware test performed in foundation.
