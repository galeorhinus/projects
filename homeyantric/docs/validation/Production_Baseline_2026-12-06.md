# HomeYantric production baseline — 2026-12-06

Codex, build-only checkpoint. Source for **all five** clean attempts: `f81674048090f19ea48c2ef436b8a2f4e4104b11`, the production implementation before the documentation/mechanical commits. Darwin x86_64; ESP-IDF **v5.2.2** (`3b8741b172dc951e18509698dee938304bcf1523`), Espressif Xtensa GCC 13.2.0 (20230928), esptool.py 4.10.0, mDNS 1.9.1. Separate pristine source exports, independent managed components, sdkconfig, build trees, and generated assets. No previous binary, sdkconfig, or build directory used. No production changes, upload, port probing, erase, or physical tests.

## Image results

Actual padded application binary bytes versus the smallest application slot in the **generated binary partition table** (both OTA slots have equal size). Negative margin is overflow, not usable space. A linked ELF and a generated binary are not a pass if the IDF partition check fails.

| Profile | Result | Flash | App bytes | OTA slot bytes | Used | Margin bytes | Bootloader bytes | SPIFFS image bytes |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `bed_s3` | **PASS** | 16MB | 1,279,440 | 4,194,304 | 30.50% | 2,914,864 | 21,072 | 8,257,536 |
| `bed_wrover` | **FAIL** | 4MB | 1,327,104 | 1,245,184 | 106.58% | -81,920 | 26,720 | 1,572,864 |
| `light_esp32` | **FAIL** | 4MB | 1,332,784 | 1,245,184 | 107.04% | -87,600 | 26,720 | 1,572,864 |
| `light_s3` | **PASS** | 16MB | 1,311,152 | 4,194,304 | 31.26% | 2,883,152 | 21,072 | 8,257,536 |
| `watering_s3` | **PASS** | 16MB | 1,228,944 | 4,194,304 | 29.30% | 2,965,360 | 21,072 | 8,257,536 |

The generated partition table binary and OTA initialization blob are 3,072 and 8,192 bytes respectively for each profile. SPIFFS images are padded to their partition size; that is **not** filesystem fullness. Seven SPIFFS input assets total 401,448 bytes before filesystem overhead. No runtime NVS, filesystem or heap occupancy measured.

## Failures and follow-up

- **bed_wrover** ([maintenance issue #1](https://github.com/galeorhinus/projects/issues/1)): both OTA slots overflow by 81,920 bytes; do not deploy the generated image.
- **light_esp32** ([maintenance issue #2](https://github.com/galeorhinus/projects/issues/2)): both OTA slots overflow by 87,600 bytes; do not deploy the generated image.

Investigate failing maps and per-archive sizes against a known deployed ELF, including linked BLE, role-specific services and embedded assets. Check effective compiler optimization before proposing size reductions. Treat both 4 MB profiles as release blockers; the successful S3 profiles use larger slots, not a substitute physical target. Prefer recovering size headroom without changing existing OTA offsets. Any partition redesign needs an explicit hardware/OTA migration and rollback decision; no partition or firmware adjustment was made for this baseline.

## Diagnostics

- `bed_s3`: 2 × `-Wdeprecated-declarations`, 1 × `-Wextra`, 6 × `-Wmissing-field-initializers`, 30 × `-Wunused-function`, 4 × `-Wunused-variable`.
- `bed_wrover`: 1 × `-Wextra`, 6 × `-Wmissing-field-initializers`, 30 × `-Wunused-function`, 4 × `-Wunused-variable`.
- `light_esp32`: 1 × `-Wextra`, 6 × `-Wmissing-field-initializers`, 5 × `-Wunused-function`, 3 × `-Wunused-variable`.
- `light_s3`: 1 × `-Wextra`, 6 × `-Wmissing-field-initializers`, 5 × `-Wunused-function`, 3 × `-Wunused-variable`.
- `watering_s3`: 1 × `-Wextra`, 9 × `-Wmissing-field-initializers`, 35 × `-Wunused-function`, 7 × `-Wunused-variable`.

See [per-profile compiler warnings](Production_Baseline_2026-12-06_warnings.csv). Warnings include unused role-specific code, partial hardware config initializers, provisioning enum/integer conditional and, on S3 bed, deprecated ADC attenuation. Review separately before changing working roles.

IDF also reports a CMake policy/deprecation warning for its bundled mbedTLS. Because the sources are Git exports, version discovery reports no .git directory (app version 1). ESP32 dependency solving may update the target in the scratch lockfile only. The asset helper skips its optional copy into a conventional build folder; role-tagged gzip assets are generated in the actual isolated build directory. Build tags/tool timestamps may change binary hashes between runs.

## Reproduce

Run in Bash from the **projects repository root** with this ESP-IDF installed. The initial orchestration trial ran git archive from a subdirectory and produced an empty source export; those attempts failed before CMake and are not counted as firmware results. The corrected clean runs used:

```bash
set -e
source ~/esp/esp-idf/export.sh
D=$(mktemp -d)
ref=f81674048090f19ea48c2ef436b8a2f4e4104b11
git -C "$(git rev-parse --show-toplevel)" archive "$ref:homeyantric" > "$D/src.tar"
for spec in bed:s3 bed:wrover light:esp32 light:s3 watering:s3; do
  (
    role=${spec%:*}; variant=${spec#*:}; root="$D/${role}_${variant}"
    mkdir -p "$root/src"; cd "$root/src"; tar xf "$D/src.tar"
    target=esp32; defs="configs/sdkconfig.defaults;configs/sdkconfig.defaults.$role"
    case "$variant" in
      s3) target=esp32s3; defs+=";configs/sdkconfig.defaults.partitions.esp32s3";;
      wrover) defs+=";configs/sdkconfig.defaults.wrover;configs/sdkconfig.defaults.partitions.esp32_wrover";;
    esac
    b="$root/build"
    if idf.py -B "$b" -D IDF_TARGET="$target" -D SDKCONFIG="$b/sdkconfig" \
         -D SDKCONFIG_DEFAULTS="$defs" build > "$root/build.log" 2>&1; then
      echo PASS; idf.py -B "$b" size > "$root/size.log" 2>&1
    else
      echo "FAIL: inspect $root/build.log"
    fi
  )
done
```

Keep logs, sdkconfig, ELF/map files, binaries and managed components local; this record is not an OTA release. Physical provisioning, discovery, motion, hydraulics and rollback still require separately authorized tests.
