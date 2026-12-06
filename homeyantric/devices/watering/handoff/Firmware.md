# Watering firmware handoff

Codex | 2026-12-06 | reviewed main at `5bd906e1`. Foundation `eecc8b8e` predated the restored production changes (`42d447c4`) and independent bench (`5dab1d12`).

| Boundary | What is implemented | What it does not establish |
| --- | --- | --- |
| Production `components/watering/Pump.cpp` | Boot-off, in-memory deadline on ESP timer time. Start runs up to 30 s; a repeated Start does not extend it; Stop clears it. Status computes elapsed seconds. Called on HTTP server task. | Not a GPIO cutoff timer, flow measurement, independent safety controller, per-outlet pump or dosing scheduler. |
| `components/network_manager/NetworkManager.cpp` | Watering-only RPC handlers; mDNS and system info publish outlet count. Network manager CMake lists watering as a dependency. | Discovery count is not a command, port selection or proof of connected hardware. |
| `components/wifiProvisioning/wifiProvisioning.cpp` | Watering-specific STA-start guard for fallback/no credentials; failed joins before provisioning completion return to setup after retries; submitting credentials clears fallback. Preserve sticky retries for stored credentials after provisioning. | Not a general rewrite for bed/light; test both first setup and later reconnect. |
| Shared `data/` | Local/remote controller cards, room/outlet metadata, Start/Stop, elapsed/max time, status polling while visible. Only accepts status with boolean running and simulated=true; failure leaves state unknown, not confirmed off. | A physical controller returning simulated=false will not work transparently. Negotiate capability before changing actuation semantics. |
| `labs/servo-center/` | Own ESP-IDF root and browser storage; GPIO4 servo, PWM off at boot, tagged USB serial commands. V1 primary curves preserved; V2 uses increasing/decreasing measurements at five marks and piecewise directional means. Separate stator and alignment records. Optional active-high timed pump support is disabled by default, no assigned pin. | Not the LAN API or H021 feedback loop. Acknowledged PWM is not sensed rotor position; qualified pump hardware, encoder feedback and production profile import remain open. |

**Next gate:** freeze RPC and discovery fixtures, investigate the two 4 MB size failures without changing deployed partitions, then verify encoder-only pins and sign/phase on the actual assembly. Keep single pump builds usable without selector or scale. Add independent no-flow and movement/fault interlock tests before considering a physical production driver. See [integration evidence](Integration.md).


**Compile baseline, Codex 2026-12-06**: all five roles/targets attempted from `f8167404`. Watering S3 passed with 1,228,944 bytes in a 4,194,304-byte OTA slot. See the [complete build record](../../../docs/validation/Production_Baseline_2026-12-06.md) for the other roles, failure details, warnings and reproduction. Build evidence only; no production code or runtime contracts changed.
