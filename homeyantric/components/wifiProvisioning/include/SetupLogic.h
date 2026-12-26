#pragma once
// Setup rules that need no ESP-IDF, so test/setup_logic can check them on a computer.
#include <cstddef>
#include <cstdint>
#include <string>

namespace setup {

// Four hex digits as a five-letter Proquint word: 0x33E8 is "gazom".
std::string proquint(uint16_t value);
// Two different words from the list, such as "tulip-moss". Always 9 to 13 characters.
std::string setupWords(uint32_t randomA, uint32_t randomB);
bool validSetupWords(const std::string &words);

bool validPin(const std::string &pin);           // 4 to 8 digits
bool validTimezone(const std::string &posixTz);  // e.g. CST6CDT,M3.2.0/2,M11.1.0/2

// Wrong PIN tries: five free, then a wait that doubles from one minute to fifteen.
struct PinLimiter {
    unsigned wrong = 0;
    int64_t lockedUntilMs = 0;
    unsigned waitSeconds(int64_t nowMs) const;
    void record(bool correct, int64_t nowMs);
};

struct Subnet {
    uint32_t ip;    // host byte order
    uint32_t mask;
};
// True for pages served by a HomeYantric device or by an address on the device's own network.
bool originAllowed(const std::string &origin, const Subnet *nets, size_t netCount);

bool isPasswordReason(int reason);
std::string wifiReasonText(int reason);

struct Credentials {
    std::string ssid;
    std::string password;
    bool valid() const { return !ssid.empty(); }
    bool operator==(const Credentials &o) const { return ssid == o.ssid && password == o.password; }
};

class WifiActions {
public:
    virtual ~WifiActions() = default;
    virtual void connect(const Credentials &credentials) = 0;
    virtual void disconnect() = 0;
    virtual void openSetup() = 0;
    virtual void closeSetup() = 0;
    virtual void save(const Credentials &credentials) = 0;
    virtual void online() = 0;
};

// Decides when to join, when to open the setup network and when to save a password.
// Every call must come from one task.
class WifiMachine {
public:
    enum class State { Idle, Connecting, Connected, Error };

    static constexpr int64_t kAttemptMs = 20000;       // give up on a silent attempt
    static constexpr int64_t kSavedRetryMs = 30000;    // retry while the setup network is open
    static constexpr int64_t kDroppedRetryMs = 10000;  // retry after losing a working network
    static constexpr int64_t kPersonActiveMs = 120000; // do not disturb someone using setup
    static constexpr int64_t kForcedSetupMs = 600000;  // setup opened on purpose
    static constexpr int64_t kCloseSetupMs = 45000;    // after joining
    static constexpr int kQuickTries = 5;
    static constexpr int kNewTries = 3;

    explicit WifiMachine(WifiActions &actions) : actions_(actions) {}

    void start(const Credentials &saved, bool alreadySaved, bool forceSetup, int64_t now);
    void tryNew(const Credentials &credentials, int64_t now);
    void disconnected(const std::string &ssid, int reason, int64_t now);
    void gotAddress(int64_t now);
    void personActive(int64_t now) { lastPersonMs_ = now; }
    void beforeScan(int64_t now);
    void closeSetupNow();
    void tick(int64_t now);

    State state() const { return state_; }
    bool setupOpen() const { return setupOpen_; }
    const std::string &error() const { return error_; }
    const std::string &ssid() const { return current_.ssid; }

private:
    enum class Trying { None, Saved, New };
    void openSetup();
    void begin(int64_t now);
    void failed(int reason, int64_t now);
    bool personBusy(int64_t now) const { return lastPersonMs_ >= 0 && now - lastPersonMs_ < kPersonActiveMs; }

    WifiActions &actions_;
    Credentials saved_, current_, new_;
    bool persisted_ = false;
    bool setupOpen_ = false;
    bool everOnline_ = false;
    bool attempting_ = false;
    Trying trying_ = Trying::None;
    State state_ = State::Idle;
    std::string error_;
    int fails_ = 0;
    int64_t nextMs_ = -1;
    int64_t attemptMs_ = 0;
    int64_t lastPersonMs_ = -1;
    int64_t forcedUntilMs_ = -1;
    int64_t closeAtMs_ = -1;
};

}  // namespace setup
