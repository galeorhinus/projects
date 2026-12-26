// The household copies must end up the same on every device, whatever order they meet in.
#include <algorithm>
#include <cstdio>
#include <random>
#include "Household.h"

using namespace home;

static int s_checks = 0, s_failed = 0;
#define CHECK(x) do { ++s_checks; if (!(x)) { ++s_failed; printf("FAILED line %d: %s\n", __LINE__, #x); } } while (0)

static Bytes32 fill(uint8_t v) { Bytes32 b; b.fill(v); return b; }

static State household(uint8_t key, uint32_t rev, uint8_t hash) {
    State s;
    s.key = fill(key);
    s.pinRev = rev;
    s.pinSalt.fill(hash);
    s.pinHash = fill(hash);
    return s;
}

static Pass pass(uint32_t id, const char *name) {
    Pass p;
    p.id = id;
    p.name = name;
    p.tokenHash = fill(uint8_t(id));
    return p;
}

static State merged(State a, const State &b) { merge(a, b); return a; }

int main() {
    // A PIN changed on one device while another was off.
    State kitchen = household(5, 3, 1), bedroom = kitchen;
    kitchen.passes = {pass(1, "Phone"), pass(2, "iPad")};
    bedroom = kitchen;
    kitchen.pinRev = 4;
    kitchen.pinHash = fill(9);
    kitchen.passes.clear();
    CHECK(merge(bedroom, kitchen));
    CHECK(bedroom == kitchen);        // the new PIN arrives and ends every pass
    CHECK(!merge(bedroom, kitchen));  // meeting again changes nothing
    State old = household(5, 3, 1);
    old.passes = {pass(1, "Phone")};
    CHECK(!merge(kitchen, old));      // an old copy never brings the old PIN or its passes back

    // Two different changes made apart settle on one, whoever asks first.
    State a = household(5, 4, 7), b = household(5, 4, 8);
    CHECK(merged(a, b) == merged(b, a));

    // A pass cancelled on one device and still live on another stays cancelled.
    a = household(5, 4, 7);
    a.passes = {pass(1, "Phone"), pass(3, "Laptop")};
    b = a;
    b.passes[0].cancelled = true;
    b.passes.push_back(pass(4, "Tablet"));
    const State ab = merged(a, b);
    CHECK(ab == merged(b, a));
    CHECK(ab.passes.size() == 3 && ab.passes[0].cancelled && !ab.passes[1].cancelled);
    CHECK(!merged(ab, a).passes.empty() && merged(ab, a).passes[0].cancelled);

    // Two households that join share one key and remember the other for devices that were off.
    a = household(9, 1, 7);
    b = household(2, 1, 7);
    CHECK(merged(a, b) == merged(b, a));
    CHECK(merged(a, b).key == fill(2) && merged(a, b).oldKeys == std::vector<Bytes32>{fill(9)});

    // A device without a PIN takes the household's; one with a PIN ignores an empty copy.
    State fresh;
    CHECK(merge(fresh, a) && fresh == a);
    CHECK(!merge(a, State{}));

    // Any order of meetings, with random changes, ends with the same copy everywhere.
    std::mt19937 rng(1);
    for (int round = 0; round < 500; ++round) {
        State d[4];
        for (int i = 0; i < 4; ++i) {
            d[i] = household(uint8_t(1 + rng() % 3), 1 + rng() % 3, uint8_t(1 + rng() % 4));
            const int count = int(rng() % 4);
            for (int k = 0; k < count; ++k) {
                const uint32_t id = 1 + 10 * uint32_t(k) + rng() % 3;
                d[i].passes.push_back(pass(id, "x"));
                d[i].passes.back().cancelled = rng() % 3 == 0;
            }
        }
        for (int pass = 0; pass < 3; ++pass) {  // everyone meets everyone
            int order[4] = {0, 1, 2, 3};
            std::shuffle(order, order + 4, rng);
            for (int i : order)
                for (int j : order)
                    if (i != j) { merge(d[j], d[i]); merge(d[i], d[j]); }
        }
        if (!(d[0] == d[1] && d[1] == d[2] && d[2] == d[3])) { CHECK(!"copies differ"); break; }
    }
    CHECK(true);

    // Saving and reading back.
    State s = merged(household(9, 7, 7), household(2, 7, 7));
    s.passes = {pass(1, "Kitchen iPad"), pass(2, "")};
    s.passes[1].cancelled = true;
    std::vector<uint8_t> data = serialize(s);
    State back;
    CHECK(parse(data.data(), data.size(), &back) && back == s);
    for (size_t n = 0; n < data.size(); ++n) CHECK(!parse(data.data(), n, &back));  // cut short
    data.push_back(0);
    CHECK(!parse(data.data(), data.size(), &back));
    State full = household(1, 1, 1);
    for (unsigned i = 0; i < 2 * kMaxPasses; ++i) full.passes.push_back(pass(i, "123456789012345678901234"));
    for (unsigned i = 0; i < kMaxOldKeys; ++i) full.oldKeys.push_back(fill(uint8_t(i + 2)));
    printf("largest copy: %zu bytes\n", serialize(full).size());
    CHECK(serialize(full).size() < 2400);  // must fit one message

    printf("%d checks, %d failed\n", s_checks, s_failed);
    return s_failed != 0;
}
