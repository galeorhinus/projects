#include "SetupLogic.h"

namespace setup {

// 256 easy words of four to six letters, so any pair is a valid Wi-Fi password.
static const char *const kWords[256] = {
    "acorn", "agate", "alder", "algae", "amber", "apple", "apron", "arrow",
    "aspen", "atlas", "bacon", "badge", "bagel", "baker", "banjo", "barge",
    "basil", "basin", "beach", "beaver", "bench", "berry", "birch", "bloom",
    "board", "bonus", "boots", "brass", "bread", "brick", "brook", "broom",
    "brush", "cable", "camel", "candy", "canoe", "cargo", "carol", "cedar",
    "chalk", "charm", "chess", "chili", "cloak", "cloud", "clove", "clover",
    "coast", "cocoa", "comet", "coral", "cotton", "cover", "crane", "cream",
    "creek", "crest", "crisp", "crown", "daisy", "dance", "delta", "denim",
    "diner", "dock", "dough", "dove", "dream", "drift", "drum", "eagle",
    "early", "earth", "easel", "elbow", "fable", "falcon", "feast", "fence",
    "fern", "ferry", "field", "finch", "flame", "flask", "fleet", "flint",
    "float", "flora", "flour", "flute", "focus", "forest", "forge", "fossil",
    "frost", "fruit", "garden", "garlic", "gecko", "ginger", "glade", "glass",
    "globe", "glove", "grain", "grape", "grass", "green", "grove", "guava",
    "guitar", "hammer", "harbor", "heron", "hill", "honey", "horse", "hotel",
    "ivory", "jacket", "jelly", "jewel", "juice", "jungle", "kayak", "kettle",
    "kiwi", "koala", "ladder", "lagoon", "lake", "lamp", "larch", "latch",
    "laurel", "leaf", "lemon", "lentil", "lilac", "linen", "llama", "locket",
    "lotus", "lunar", "magnet", "mango", "maple", "marble", "meadow", "melon",
    "mint", "mocha", "moon", "moss", "motor", "mural", "nectar", "noble",
    "north", "nutmeg", "oasis", "ocean", "olive", "onion", "opal", "orbit",
    "orchid", "otter", "oven", "paddle", "palm", "panda", "paper", "parade",
    "peach", "pearl", "pecan", "pepper", "piano", "pilot", "pine", "planet",
    "plum", "polka", "pond", "poppy", "potato", "prism", "pulse", "quail",
    "quartz", "quill", "quilt", "radar", "radish", "rain", "ridge", "river",
    "robin", "rocket", "rose", "ruby", "saddle", "sail", "salad", "salmon",
    "satin", "scarf", "shell", "silver", "sketch", "slate", "snow", "solar",
    "spice", "spoon", "spruce", "squash", "stone", "storm", "straw", "sugar",
    "summer", "sunny", "table", "tango", "teapot", "temple", "thyme", "tiger",
    "timber", "toast", "topaz", "torch", "tower", "trail", "trout", "tulip",
    "turnip", "valley", "velvet", "violet", "violin", "wagon", "walnut", "water",
    "wheat", "whale", "willow", "window", "winter", "yarrow", "zebra", "zinnia",
};

std::string proquint(uint16_t v) {
    static const char con[] = "bdfghjklmnprstvz";
    static const char vow[] = "aiou";
    return {con[v >> 12], vow[(v >> 10) & 3], con[(v >> 6) & 15], vow[(v >> 4) & 3], con[v & 15]};
}

std::string setupWords(uint32_t a, uint32_t b) {
    const uint32_t first = a % 256;
    const uint32_t second = (first + 1 + b % 255) % 256;  // never the same word twice
    return std::string(kWords[first]) + "-" + kWords[second];
}

bool validSetupWords(const std::string &words) {
    if (words.size() < 8 || words.size() > 20) return false;
    for (char c : words)
        if (!((c >= 'a' && c <= 'z') || c == '-')) return false;
    return true;
}

bool validPin(const std::string &pin) {
    if (pin.size() < 4 || pin.size() > 8) return false;
    for (char c : pin)
        if (c < '0' || c > '9') return false;
    return true;
}

bool validTimezone(const std::string &tz) {
    if (tz.size() < 4 || tz.size() > 60) return false;
    bool digit = false;
    for (size_t i = 0; i < tz.size(); ++i) {
        const char c = tz[i];
        const bool letter = (c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z');
        if (i < 3 && !letter) return false;
        if (c >= '0' && c <= '9') digit = true;
        else if (!letter && c != ',' && c != '.' && c != '/' && c != ':' && c != '-' && c != '+') return false;
    }
    return digit;
}

unsigned PinLimiter::waitSeconds(int64_t now) const {
    return now >= lockedUntilMs ? 0 : static_cast<unsigned>((lockedUntilMs - now + 999) / 1000);
}

void PinLimiter::record(bool correct, int64_t now) {
    if (correct) {
        *this = {};
        return;
    }
    if (++wrong < 5) return;
    int64_t wait = 60000;
    for (unsigned i = 5; i < wrong && wait < 900000; ++i) wait *= 2;
    lockedUntilMs = now + (wait > 900000 ? 900000 : wait);
}

static bool parseIpv4(const std::string &text, uint32_t *out) {
    uint32_t ip = 0;
    size_t pos = 0;
    for (int part = 0; part < 4; ++part) {
        unsigned value = 0;
        size_t digits = 0;
        while (pos < text.size() && text[pos] >= '0' && text[pos] <= '9' && digits < 4) {
            value = value * 10 + (text[pos++] - '0');
            ++digits;
        }
        if (digits == 0 || digits > 3 || value > 255) return false;
        ip = (ip << 8) | value;
        if (part < 3 && (pos >= text.size() || text[pos++] != '.')) return false;
    }
    *out = ip;
    return pos == text.size();
}

bool originAllowed(const std::string &origin, const Subnet *nets, size_t count) {
    static const std::string scheme = "http://";
    if (origin.compare(0, scheme.size(), scheme) != 0) return false;
    std::string host = origin.substr(scheme.size());
    const size_t colon = host.find(':');
    if (colon != std::string::npos) host.resize(colon);
    for (char &c : host)
        if (c >= 'A' && c <= 'Z') c += 'a' - 'A';

    static const std::string prefix = "homeyantric-", suffix = ".local";
    if (host.size() > prefix.size() + suffix.size() && host.compare(0, prefix.size(), prefix) == 0 &&
        host.compare(host.size() - suffix.size(), suffix.size(), suffix) == 0 &&
        host.find('.') == host.size() - suffix.size()) {
        return true;
    }
    uint32_t ip = 0;
    if (!parseIpv4(host, &ip)) return false;
    for (size_t i = 0; i < count; ++i)
        if (nets[i].ip && nets[i].mask && (ip & nets[i].mask) == (nets[i].ip & nets[i].mask)) return true;
    return false;
}

// Numbers are ESP-IDF's wifi_err_reason_t values.
bool isPasswordReason(int reason) {
    return reason == 2 || reason == 15 || reason == 202 || reason == 204;
}

std::string wifiReasonText(int reason) {
    if (isPasswordReason(reason)) return "That password did not work. Check it and try again.";
    if (reason == 201 || reason == 212)
        return "That network was not found. Check the name, and that it is a 2.4 GHz network in range.";
    if (reason == 210 || reason == 211)
        return "That network's security type did not match. Check whether it needs a password.";
    if (reason == 0) return "The router did not answer. Move closer or try again.";
    return "Could not join that network (code " + std::to_string(reason) + "). Try again.";
}

// ---- WifiMachine ----

void WifiMachine::openSetup() {
    if (setupOpen_) return;
    setupOpen_ = true;
    actions_.openSetup();
}

void WifiMachine::start(const Credentials &saved, bool alreadySaved, bool forceSetup, int64_t now) {
    saved_ = saved;
    persisted_ = alreadySaved;
    if (forceSetup || !saved_.valid()) openSetup();
    if (!saved_.valid()) return;
    trying_ = Trying::Saved;
    current_ = saved_;
    if (forceSetup) {
        forcedUntilMs_ = now + kForcedSetupMs;
        nextMs_ = forcedUntilMs_;
    } else {
        nextMs_ = now;
        tick(now);
    }
}

void WifiMachine::tryNew(const Credentials &credentials, int64_t now) {
    if (attempting_) actions_.disconnect();
    attempting_ = false;
    new_ = current_ = credentials;
    trying_ = Trying::New;
    fails_ = 0;
    error_.clear();
    state_ = State::Connecting;
    lastPersonMs_ = now;
    nextMs_ = now + 1000;  // let the phone receive its answer first
}

void WifiMachine::beforeScan(int64_t now) {
    lastPersonMs_ = now;
    if (attempting_ && trying_ == Trying::Saved) {
        actions_.disconnect();
        attempting_ = false;
        nextMs_ = now + kSavedRetryMs;
    }
}

void WifiMachine::begin(int64_t now) {
    attempting_ = true;
    attemptMs_ = now;
    nextMs_ = -1;
    if (trying_ == Trying::New) state_ = State::Connecting;
    actions_.connect(current_);
}

void WifiMachine::failed(int reason, int64_t now) {
    attempting_ = false;
    ++fails_;
    if (trying_ == Trying::New) {
        if (fails_ < (isPasswordReason(reason) && reason != 2 ? 2 : kNewTries)) {  // code 2 can be a passing glitch
            nextMs_ = now + 500;
            return;
        }
        error_ = wifiReasonText(reason);
        state_ = State::Error;
        new_ = {};
        fails_ = kQuickTries;
        if (saved_.valid()) {  // the old network was never forgotten
            trying_ = Trying::Saved;
            current_ = saved_;
            nextMs_ = now + kSavedRetryMs;
        } else {
            trying_ = Trying::None;
            nextMs_ = -1;
        }
        return;
    }
    if (fails_ < kQuickTries) {
        nextMs_ = now + 1000;
    } else if (everOnline_) {
        nextMs_ = now + kDroppedRetryMs;
    } else {
        openSetup();
        nextMs_ = now + kSavedRetryMs;
    }
}

void WifiMachine::disconnected(const std::string &ssid, int reason, int64_t now) {
    if (state_ == State::Connected) {
        state_ = State::Idle;
        trying_ = Trying::Saved;
        current_ = saved_;
        attempting_ = false;
        fails_ = 0;
        nextMs_ = now + 1000;
        return;
    }
    // Code 8 is our own disconnect. A different name is left over from an earlier attempt.
    if (!attempting_ || reason == 8 || (!ssid.empty() && ssid != current_.ssid)) return;
    failed(reason, now);
}

void WifiMachine::gotAddress(int64_t now) {
    const bool changed = !(current_ == saved_);
    if (current_.valid() && (changed || !persisted_)) {
        saved_ = current_;
        actions_.save(saved_);
        persisted_ = true;
    }
    new_ = {};
    trying_ = Trying::None;
    attempting_ = false;
    everOnline_ = true;
    state_ = State::Connected;
    error_.clear();
    fails_ = 0;
    nextMs_ = -1;
    forcedUntilMs_ = -1;
    if (setupOpen_ && closeAtMs_ < 0) closeAtMs_ = now + kCloseSetupMs;
    actions_.online();
}

void WifiMachine::closeSetupNow() {
    if (!setupOpen_ || !everOnline_) return;
    setupOpen_ = false;
    closeAtMs_ = -1;
    actions_.closeSetup();
}

void WifiMachine::tick(int64_t now) {
    if (closeAtMs_ >= 0 && now >= closeAtMs_) closeSetupNow();
    if (attempting_ && now - attemptMs_ >= kAttemptMs) {
        actions_.disconnect();
        failed(0, now);
    }
    if (nextMs_ < 0 || now < nextMs_ || attempting_ || trying_ == Trying::None) return;
    if (trying_ == Trying::Saved && setupOpen_ && !everOnline_ && personBusy(now)) {
        nextMs_ = lastPersonMs_ + kPersonActiveMs;  // joining would move the setup network's channel
        return;
    }
    begin(now);
}

}  // namespace setup
