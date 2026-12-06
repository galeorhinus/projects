# HomeYantric repository transition — H022 foundation

Date: 2026-12-06. Status: proposed staged migration; foundation is documentation only. Base main commit: 6f4c7da20e679c807ad4f94c4623d4c3fedb0aad. Review with Codex on the MacBook before changing production files.

## Objective

One HomeYantric ESP-IDF ecosystem with shared web UI, Wi-Fi provisioning, LAN discovery and device-specific firmware; independently versioned physical devices and peripherals. No big-bang rewrite. Preserve working bed and light deployments. The watering device contains its selector, servo cradle, pump, flow measurement, ESP32 and enclosure; external reservoir adapter is passive, weighing platform is an optional wired sensor.

## Phase 0 — additive now (this branch)

Add agent instructions, this transition plan, watering controller/peripheral directory entry points, handoffs, interface notes, and an H021 import manifest. No existing source, config, docs, build scripts, asset paths or binary names changed. Do not move bed/light material yet. Empty Git directories are represented by README files. No production build or flashing performed. Merge only after review.

## Phase 1 — import exact mechanical baseline (safe additive, separate commit)

Obtain the existing Plant_Watering_Handover_H021.zip from the ChatGPT project. SHA-256: 4707573f6ae6cdc6856ab62aaac772eae070091523aff24315117cdec92e7296. Archive has 31 files; entry point Design_D_v7_2d_Assembly.scad, four files in lib/, 19 STL files, and seven Markdown files. See devices/watering/releases/H021.md. From homeyantric on the MacBook, verify with shasum -a 256 and unzip -t. Extract to a temporary directory, then copy the complete contents to devices/watering/controller/mechanical/ (preserve case, relative paths, names and files). Existing README there is a placeholder; replace it with exact archive README. Do not overwrite any other existing work. Review source for sensitive data before adding to this public repository. Decide whether the 15 MB uncompressed printable assets should be tracked as ordinary Git blobs or kept as release assets; preserve supplied STL checksums and provenance in either case. Do not recreate missing STL geometry from historical descriptions. Preview the assembly, export a small representative part, compare against supplied STL, and record results. Commit exact imports separately, update release manifest and handoff, and tag only after approval. No part revision increment for relocation.

## Phase 2 — establish regression baseline before production edits

Record current Git SHA, ESP-IDF version, dependency lock, build commands and actual hardware targets. Inventory VS Code tasks, shell scripts, CI, OTA/flash scripts, absolute paths and submodule dependencies. Existing build guide uses separate SDKCONFIG/build dirs for bed ESP32-S3, bed ESP32/WROVER, light ESP32, light ESP32-S3, watering ESP32-S3; compile each applicable profile in fresh directories, keeping sdkconfig and generated artifacts isolated. Save outcomes; do not claim runtime validation from compilation. Test existing known-good hardware when available: bed motion/stop/limits/presets, lights controls, provisioning, mDNS, peer discovery, room labels, shared web UI, OTA where supported. No live bed movement or flash/erase without approval. If a baseline fails, document and resolve separately; don't hide it in a refactor.

## Phase 3 — watering bring-up, not a platform rewrite

Use labs/watering/ independent applications (ESP-IDF) first. First AS5600 diagnostic: 3.3 V, I2C address 0x36, raw angle/status/AGC, magnet field checks, serial output, safe pump-disconnected test. GPIO 8/9 proposed only; BoardConfig.h assigns S3 addressable LED GPIO 8, so inspect all role-specific init (including boot/provisioning) and pick/verify conflict-free pins before wiring. Confirm board N16R8 16 MB flash / 8 MB PSRAM, pin accessibility and reserved pins. Then servo power/limits, selector calibration and gear backlash; separate flow and scale tests. No high-current pump/servo power through breadboard. Driver code can be promoted to production with shared implementations where justified.

The repo currently has watering Kconfig/CMake placeholder, watering role/profile, discovery outlet metadata, and a discovery-only UI. Existing docs describe three/four-outlet pinch valve and Kconfig range 1–4; H021 specifies five-outlet rotary hydraulic selector (five positions plus inlet). Change docs and Kconfig together only after confirming UI/API compatibility; preserve single-outlet profile default. Add independent single/selector profile defaults if needed. Keep optional weighing feedback explicit and safe when absent/disconnected. Keep pump fail-off at boot, on selector movement/fault, no-flow/timeout; validate with pump disconnected first. No automatic schedule until controlled dosing is proven. Introduce production modules incrementally using existing service/driver conventions. Agree on API contracts and capability reporting before exposing control in UI; maintain old peers' compatibility. Verify all unaffected build roles after each integration.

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

## Codex discussion starter

Read this plan, inspect the current branch and local working tree, check the actual dependency and build graph, and propose an ordered set of small changes with regression tests and rollback points. Do not move existing source or change deployed firmware contracts until we agree on the transition. Start by importing exact H021 assets if available, establishing baseline builds and creating an isolated encoder lab.
