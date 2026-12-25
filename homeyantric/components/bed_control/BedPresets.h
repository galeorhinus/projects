#pragma once
#include <cstdint>
#include <cstring>

// Factory positions and names of the saved presets, used at first boot and by Reset.
// Flat and Max are not here: they always follow the travel limits.
struct BedPreset {
    const char *slot;   // NVS key prefix: <slot>_head, <slot>_foot, <slot>_label
    const char *cmd;    // Bed.Command that moves the bed there
    int32_t headMs;
    int32_t footMs;
    const char *label;
};

static constexpr BedPreset BED_PRESETS[] = {
    {"zg",    "ZERO_G",     10000, 40000, "Zero G"},
    {"snore", "ANTI_SNORE", 10000, 0,     "Anti-Snore"},
    {"legs",  "LEGS_UP",    0,     43000, "Legs Up"},
    {"p1",    "P1",         22000, 14000, "Work"},
    {"p2",    "P2",         16000, 25000, "TV"},
};

// The user's own button. It is empty until SAVE_P3 stores a position, a name and
// a symbol, and empty again after RESET_P3. An empty name means an empty button.
static constexpr const char *BED_OWN_SLOT = "p3";
static constexpr const char *BED_OWN_CMD = "P3";

inline const BedPreset *findBedPreset(const char *slot) {
    for (const auto &p : BED_PRESETS) {
        if (strcmp(p.slot, slot) == 0) return &p;
    }
    return nullptr;
}
