#include "Household.h"

#include <algorithm>
#include <cstring>

namespace home {

static bool samePass(const Pass &a, const Pass &b) {
    return a.id == b.id && a.cancelled == b.cancelled && a.name == b.name && a.tokenHash == b.tokenHash;
}

bool State::operator==(const State &o) const {
    return key == o.key && pinRev == o.pinRev && pinSalt == o.pinSalt && pinHash == o.pinHash &&
           oldKeys == o.oldKeys && passes.size() == o.passes.size() &&
           std::equal(passes.begin(), passes.end(), o.passes.begin(), samePass);
}

bool merge(State &mine, const State &theirs) {
    if (theirs.empty()) return false;
    if (mine.empty()) {
        mine = theirs;
        return true;
    }
    const State before = mine;

    // The smaller key wins, so both sides choose the same one without asking anyone.
    std::vector<Bytes32> keys = mine.oldKeys;
    keys.insert(keys.end(), theirs.oldKeys.begin(), theirs.oldKeys.end());
    keys.push_back(mine.key);
    keys.push_back(theirs.key);
    mine.key = std::min(mine.key, theirs.key);
    std::sort(keys.begin(), keys.end());
    keys.erase(std::unique(keys.begin(), keys.end()), keys.end());
    keys.erase(std::remove(keys.begin(), keys.end(), mine.key), keys.end());
    if (keys.size() > kMaxOldKeys) keys.resize(kMaxOldKeys);
    mine.oldKeys = keys;

    // The latest PIN wins. Two changes made apart have the same number, and the larger hash wins.
    const uint32_t myRev = mine.pinRev;
    if (theirs.pinRev > myRev || (theirs.pinRev == myRev && theirs.pinHash > mine.pinHash)) {
        mine.pinRev = theirs.pinRev;
        mine.pinSalt = theirs.pinSalt;
        mine.pinHash = theirs.pinHash;
    }
    if (myRev < mine.pinRev) mine.passes.clear();
    if (theirs.pinRev == mine.pinRev) {
        for (const Pass &p : theirs.passes) {
            auto it = std::find_if(mine.passes.begin(), mine.passes.end(), [&](const Pass &q) { return q.id == p.id; });
            if (it == mine.passes.end()) mine.passes.push_back(p);
            else if (p.cancelled) it->cancelled = true;  // a cancelled pass never comes back
        }
        std::sort(mine.passes.begin(), mine.passes.end(), [](const Pass &a, const Pass &b) { return a.id < b.id; });
        // Over the limit, keep the cancelled ones: forgetting one could let it back in.
        while (mine.passes.size() > 2 * kMaxPasses) {
            auto live = std::find_if(mine.passes.rbegin(), mine.passes.rend(), [](const Pass &p) { return !p.cancelled; });
            if (live == mine.passes.rend()) mine.passes.pop_back();
            else mine.passes.erase(std::next(live).base());
        }
    }
    return !(mine == before);
}

// Version byte, key, PIN, then counted lists. Numbers are little-endian.
static constexpr uint8_t kVersion = 1;

std::vector<uint8_t> serialize(const State &s) {
    std::vector<uint8_t> out;
    auto raw = [&](const uint8_t *p, size_t n) { out.insert(out.end(), p, p + n); };
    auto u32 = [&](uint32_t v) { for (int i = 0; i < 4; ++i) out.push_back(uint8_t(v >> (8 * i))); };
    out.push_back(kVersion);
    raw(s.key.data(), s.key.size());
    u32(s.pinRev);
    raw(s.pinSalt.data(), s.pinSalt.size());
    raw(s.pinHash.data(), s.pinHash.size());
    out.push_back(uint8_t(s.oldKeys.size()));
    for (const auto &k : s.oldKeys) raw(k.data(), k.size());
    out.push_back(uint8_t(s.passes.size()));
    for (const Pass &p : s.passes) {
        u32(p.id);
        out.push_back(p.cancelled);
        out.push_back(uint8_t(p.name.size()));
        raw(reinterpret_cast<const uint8_t *>(p.name.data()), p.name.size());
        raw(p.tokenHash.data(), p.tokenHash.size());
    }
    return out;
}

bool parse(const uint8_t *data, size_t size, State *out) {
    size_t pos = 0;
    bool ok = true;
    auto raw = [&](uint8_t *p, size_t n) {
        if (!ok || size - pos < n) { ok = false; return; }
        memcpy(p, data + pos, n);
        pos += n;
    };
    auto u8 = [&] { uint8_t v = 0; raw(&v, 1); return v; };
    auto u32 = [&] { uint8_t b[4] = {}; raw(b, 4); return uint32_t(b[0]) | b[1] << 8 | b[2] << 16 | uint32_t(b[3]) << 24; };

    State s;
    if (u8() != kVersion) return false;
    raw(s.key.data(), s.key.size());
    s.pinRev = u32();
    raw(s.pinSalt.data(), s.pinSalt.size());
    raw(s.pinHash.data(), s.pinHash.size());
    const unsigned keys = u8();
    if (!ok || s.pinRev == 0 || keys > kMaxOldKeys) return false;
    s.oldKeys.resize(keys);
    for (auto &k : s.oldKeys) raw(k.data(), k.size());
    const unsigned passes = u8();
    if (!ok || passes > 2 * kMaxPasses) return false;
    for (unsigned i = 0; i < passes && ok; ++i) {
        Pass p;
        p.id = u32();
        p.cancelled = u8() != 0;
        p.name.resize(u8());
        if (p.name.size() > kMaxPassName) return false;
        raw(reinterpret_cast<uint8_t *>(p.name.data()), p.name.size());
        raw(p.tokenHash.data(), p.tokenHash.size());
        s.passes.push_back(p);
    }
    if (!ok || pos != size) return false;
    *out = s;
    return true;
}

}  // namespace home
