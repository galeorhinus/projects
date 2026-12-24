#pragma once
// The household PIN and the passes it gives to phones and apps.
//
// Every device holds a full copy and checks PINs and passes by itself. No device is in charge:
// copies are merged whenever two devices meet, and any order of merging gives the same result.
#include <array>
#include <cstdint>
#include <string>
#include <vector>

namespace home {

using Bytes16 = std::array<uint8_t, 16>;
using Bytes32 = std::array<uint8_t, 32>;

struct Pass {
    uint32_t id = 0;
    bool cancelled = false;
    std::string name;     // "Kitchen iPad", at most 24 bytes
    Bytes32 tokenHash{};  // the pass itself is never stored
};

struct State {
    Bytes32 key{};           // shared by the household's devices; encrypts what they send each other
    uint32_t pinRev = 0;     // 0 means no PIN yet; each change adds one
    Bytes16 pinSalt{};
    Bytes32 pinHash{};
    std::vector<Pass> passes;      // all belong to pinRev: a new PIN ends every pass
    std::vector<Bytes32> oldKeys;  // after two groups join, so members that were off can catch up

    bool empty() const { return pinRev == 0; }
    bool operator==(const State &o) const;
};

constexpr size_t kMaxPasses = 16;  // cancelled ones count until the PIN changes
constexpr size_t kMaxOldKeys = 4;
constexpr size_t kMaxPassName = 24;

// Brings `mine` up to date with `theirs`. Returns true when `mine` changed.
bool merge(State &mine, const State &theirs);
std::vector<uint8_t> serialize(const State &state);
bool parse(const uint8_t *data, size_t size, State *out);

}  // namespace home
