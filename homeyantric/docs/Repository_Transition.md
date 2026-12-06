# HomeYantric repository transition — H022 foundation

Foundation authored against `6f4c7da2`; merged as `eecc8b8e`. Codex reconciliation, 2026-12-06: fetched main and inspected clean HEAD `5bd906e1`. The restored engineering work is now committed, not a pending stash or an uncommitted patch. Engineering refs: `42d447c4` (manual watering simulation and provisioning recovery), `5dab1d12` (servo bench), `49caf593` (lighting wiring). HEAD also contains an unrelated writing commit; it is not a HomeYantric release. This checkpoint changes documentation only.

## Objective

One HomeYantric ESP-IDF ecosystem with shared web UI, Wi-Fi provisioning, LAN discovery and device-specific firmware; independently versioned physical devices and peripherals. No big-bang rewrite. Preserve working bed and light deployments. The watering device contains its selector, servo cradle, pump, flow measurement, ESP32 and enclosure; external reservoir adapter is passive, weighing platform is an optional wired sensor.

## Phase 0 — completed foundation (historical)

Add agent instructions, this transition plan, watering controller/peripheral directory entry points, handoffs, interface notes, and an H021 import manifest. No existing source, config, docs, build scripts, asset paths or binary names changed. Do not move bed/light material yet. Empty Git directories are represented by README files. No production build or flashing performed. This describes the foundation diff, not the later restored implementation.

## Phase 1 — import exact mechanical baseline (safe additive, separate commit)

Obtain the existing Plant_Watering_Handover_H021.zip from the ChatGPT project. SHA-256: 4707573f6ae6cdc6856ab62aaac772eae070091523aff24315117cdec92e7296. Archive has 31 files; entry point Design_D_v7_2d_Assembly.scad, four files in lib/, 19 STL files, and seven Markdown files. See devices/watering/releases/H021.md. From homeyantric on the MacBook, verify with shasum -a 256 and unzip -t. Extract to a temporary directory, then copy the complete contents to devices/watering/controller/mechanical/ (preserve case, relative paths, names and files). Existing README there is a placeholder; replace it with exact archive README. Do not overwrite any other existing work. Review source for sensitive data before adding to this public repository. Decide whether the 15 MB uncompressed printable assets should be tracked as ordinary Git blobs or kept as release assets; preserve supplied STL checksums and provenance in either case. Do not recreate missing STL geometry from historical descriptions. Preview the assembly, export a small representative part, compare against supplied STL, and record results. Commit exact imports separately, update release manifest and handoff, and tag only after approval. No part revision increment for relocation.

## Phase 2 — establish regression baseline before production edits

Record current Git SHA, ESP-IDF version, dependency lock, build commands and actual hardware targets. Inventory VS Code tasks, shell scripts, CI, OTA/flash scripts, absolute paths and submodule dependencies. Existing build guide uses separate SDKCONFIG/build dirs for bed ESP32-S3, bed ESP32/WROVER, light ESP32, light ESP32-S3, watering ESP32-S3; compile each applicable profile in fresh directories, keeping sdkconfig and generated artifacts isolated. Save outcomes; do not claim runtime validation from compilation. Test existing known-good hardware when available: bed motion/stop/limits/presets, lights controls, provisioning, mDNS, peer discovery, room labels, shared web UI, OTA where supported. No live bed movement or flash/erase without approval. If a baseline fails, document and resolve separately; don't hide it in a refactor.

## Phase 3 — watering bring-up, not a platform rewrite

Use labs/watering/ independent applications (ESP-IDF) first. First AS5600 diagnostic: 3.3 V, I2C address 0x36, raw angle/status/AGC, magnet field checks, serial output, safe pump-disconnected test. GPIO 8/9 proposed only; BoardConfig.h assigns S3 addressable LED GPIO 8, so inspect all role-specific init (including boot/provisioning) and pick/verify conflict-free pins before wiring. Confirm board N16R8 16 MB flash / 8 MB PSRAM, pin accessibility and reserved pins. Then servo power/limits, selector calibration and gear backlash; separate flow and scale tests. No high-current pump/servo power through breadboard. Driver code can be promoted to production with shared implementations where justified.

**Start with the two existing implementations; do not replace either.** The production watering role has discovery plus a simulated manual pump service, not a placeholder. The independent `labs/servo-center/` bench already handles servo calibration, alignment studies and optional timed pump experiments. New encoder/flow/scale experiments may live in `labs/watering/`; do not create a second servo bench. See [firmware handoff](../devices/watering/handoff/Firmware.md) for implementation boundaries and [interface register](../devices/watering/docs/Interface_Specifications.md) for the outlet conventions that must not be collapsed.

**Recommended integration order and gates:**

1. Import H021 as specified above and establish the five production build baselines independently; neither needs to wait for a physical pump. Keep `labs/servo-center` as a separate S3 build/test lane. Production still builds `elev8_controller`; the bench builds `servo_center` and references `../../partitions/bed_esp32s3.csv` from its own defaults. Do not relocate either project as part of baselining. Check `dependencies.lock`, the repo-root VS Code absolute CMake source path, both SPIFFS and embedded gzip assets. Do not run the legacy `myBuild.sh` (PlatformIO upload/erase commands) as a build check.
2. Preserve today's one-pump simulation as a known-good variant. Freeze the current RPC/peer contract; exercise mixed old/new peers, cached/fresh UI, first provisioning failure/recovery and already-provisioned reconnect. Review role guards: network manager requires the watering component even though only watering registers its pump handlers. Do not remove that dependency incidentally.
3. Verify the board pin map; characterize H021 with AS5600 and pump disconnected. Pair a sticker ID, stator revision, shaft orientation, index and observed ports in each report. Resolve idle versus outlet zero, sign/phase and maximum usable travel before enabling five production outlets. Validate the single-outlet default and old peers before changing Kconfig or discovery. Bench observations are evidence, not production defaults.
4. Only after pump-driver, cutoff, flow and selector interlocks have been verified, propose an explicit physical capability/API and separate UI behavior. An old Start command must not silently acquire the ability to energize hardware. Preserve simulation as the fallback; defer schedules and dosing until faults and measured flow are qualified. Keep weighing optional.
5. Defer source moves, new shared libraries and naming changes to separate reversible changes after regression evidence. Roll back individual commits/variants rather than deleting either implementation or changing deployed partitions.

**Hardware and ignore inventory.** `hardware/wiring/` is tracked lighting work: KiCad project/schematic/PCB, SKiDL scripts and netlists. It is neither the H021 archive nor an approved watering schematic. Keep its paths; inventory script-relative outputs and consumers before any move. The projects-root ignore rules cover selected archives and local dependencies; HomeYantric rules exclude root builds, managed dependencies, generated embedded assets, sdkconfig and lighting KiCad scratch files under `hardware/`. The servo lab ignores its own `build/` but not arbitrary lab `build_*/` directories. Likewise the hardware-scoped KiCad rules do not extend to `devices/`. Use temporary out-of-tree builds for new variants. Before an import/move, use `git check-ignore -v` on both intended sources and scratch outputs; add narrow ignores only where needed. Do not blanket-ignore CAD, STLs or netlists.

## Phase 4 — controlled architectural transitions (discuss with Codex)

| Change | Risk / dependency | Transition gate |
| --- | --- | --- |
| Relocate bed/light physical docs/assets into devices/bed or devices/lighting | Links, local tooling and existing conventions | Inventory references; copy or move only non-build assets first; update links in same commit; verify paths. |
| Reorganize watering firmware into drivers/service/state machine | Kconfig/CMake registration, dependency graph | Add modules incrementally; ensure role guards, avoid initializing unused GPIOs, test all role profiles. |
| Split NetworkManager.cpp device RPC handlers | Existing APIs, discovery, shared services, dependency cycles | Extract one role at a time; preserve method/path/JSON/status semantics and registration; build and regression test. |
| Split data/app.js into device UI modules | Asset embedding Python/CMake, gzip binary symbols, SPIFFS, service worker cache/version, old peers | Inventory asset dependencies; preserve existing URLs and UI behavior; update embed_assets.py, CMakeLists and handlers/cache together; test cached and fresh browsers. |
| Rename elev8_controller to homeyantric | Binary names, flash/OTA scripts, IDE tasks, deployments, project metadata | Inventory consumers and provide compatibility or explicit migration; separate PR; build/flash smoke test with approval. |
| Refactor configs, partitions or root directory | SDKCONFIG defaults, CMake cache, flash layout, deployment paths | Retain build root and old profiles until new paths validated; no partition change on deployed devices without backup/approved flash plan. |
| Credentials in BoardConfig.h | Public repository; possible exposed Wi-Fi credentials | Urgent independent security action: rotate real credentials, remove hardcoded defaults and use provisioning/local ignored config; assess history cleanup with owner. Never repeat secret values in docs or commits. |
| Shared hardware library | Unnecessary coupling before reuse exists | Keep parts in their owning device until two devices need the same stable interface. |

No phase 4 change is authorized merely by this document. Codex should propose small independent commits/PRs, identify dependencies and rollback steps, and get approval for behavior-changing changes.

## Acceptance and rollback

- Foundation diff contains additions only; existing files unchanged. Verify no build paths altered.
- Before and after each production PR, compare build matrix, relevant binary/partition expectations, RPC and discovery contracts, and UI behavior. Record compile vs physical test separately.
- Keep known-good commits/tags and firmware binaries available before any deployment. Revert individual commits if regressions occur; don't force-push main or erase NVS/flash as a default recovery.
- Handoffs stay current; code, specifications, and physical observations may disagree: flag the discrepancy and get a decision, do not silently reconcile.

## Next handoff

The source review is complete. The next owner should record the exact H021 import or its blocker, the first clean build-matrix results, and the decision on encoder pins and outlet indexing. None of the gates above authorizes moving production files, flashing devices or changing their contracts. For every meaningful checkpoint, record author/date, implementation ref, tests actually run, unverified assumptions and next action in the owning handoff. Keep unrelated writing work out of engineering commits.
