# HomeYantric agent instructions

Scope: this directory and descendants. Preserve existing ESP-IDF build root, component names, profiles, asset embedding, RPC contracts, mDNS discovery, and deployed bed/light behavior unless an approved change explicitly addresses them.

- At start, inspect Git status, branch, recent commits and the relevant device handoff. Read source before changing behavior; report discrepancies with documentation.
- Use separate build directories/configurations per role, target and variant; see docs/how-to-build.md. Do not erase or flash installed devices without user approval. Keep credentials and private logs out of this public repository.
- Device physical engineering belongs in devices/<device>/; production firmware stays in components/; isolated experiments in labs/. Shared UI stays in data/.
- At each meaningful checkpoint, update the owned handoff and affected specifications/test results in the same change. Record author/date, implementation ref (base commit or release tag), actual results vs proposed changes, open issues and next actions. Do not invent measurements or mark builds/tests as passed if not run.
- Fetch/pull before beginning a new change; do not overwrite another session's uncommitted work. Keep commits scoped; use branches/PRs for risky changes, no force-push. Push only as authorized. Git is shared memory for ChatGPT and Codex, not a live session sync.
- Read docs/Repository_Transition.md before moving existing paths or changing build/deployment contracts.
- Watering: consult devices/watering/handoff/Handover.md and devices/watering/AGENTS.md. Its current mechanical baseline is H021/v7.2d; verified files and checksums are in devices/watering/controller/mechanical/ and devices/watering/releases/.
