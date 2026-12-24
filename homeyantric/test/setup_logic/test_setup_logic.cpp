// Computer-side checks of the setup rules. Run test/setup_logic/run.sh.
#include "SetupLogic.h"
#include <cstdio>
#include <cstdlib>
#include <ctime>
#include <set>
#include <vector>

using namespace setup;
static int checks = 0, failures = 0;
#define CHECK(x) do { ++checks; if (!(x)) { ++failures; printf("FAIL line %d: %s\n", __LINE__, #x); } } while (0)

struct Fake : WifiActions {
    std::vector<std::string> log;
    std::vector<Credentials> saved;
    void connect(const Credentials &c) override { log.push_back("connect " + c.ssid + "/" + c.password); }
    void disconnect() override { log.push_back("disconnect"); }
    void openSetup() override { log.push_back("open"); }
    void closeSetup() override { log.push_back("close"); }
    void save(const Credentials &c) override { log.push_back("save " + c.ssid); saved.push_back(c); }
    void online() override { log.push_back("online"); }
    int count(const std::string &s) const { int n = 0; for (auto &l : log) if (l == s) ++n; return n; }
};

static const Credentials home{"Home", "goodpass"}, wrong{"Home", "badpass1"}, other{"New", "newpass1"};

static void run(WifiMachine &m, int64_t &now, int64_t ms) {
    for (int64_t end = now + ms; now < end;) m.tick(now += 250);
}
// Fail whichever attempt is running until `ms` pass.
static void runFailing(WifiMachine &m, Fake &f, int64_t &now, int64_t ms, int reason, const char *ssid) {
    for (int64_t end = now + ms; now < end;) {
        size_t before = f.log.size();
        m.tick(now += 250);
        for (size_t i = before; i < f.log.size(); ++i)
            if (f.log[i].rfind("connect", 0) == 0) { m.disconnected(ssid, reason, now); break; }
    }
}

int main() {
    CHECK(proquint(0x33E8) == "gazom");
    CHECK(proquint(0x91C4) == "nalah");
    CHECK(proquint(0x5A07) == "jomal");
    CHECK(proquint(0xA41C) == "pibis");
    std::set<std::string> names;
    for (unsigned i = 0; i < 65536; ++i) names.insert(proquint(i));
    CHECK(names.size() == 65536);

    bool wordsOk = true;
    for (unsigned a = 0; a < 256; ++a)
        for (unsigned b = 0; b < 255; ++b) {
            const std::string w = setupWords(a, b);
            const size_t dash = w.find('-');
            if (!validSetupWords(w) || w.size() < 9 || w.size() > 13 || w.substr(0, dash) == w.substr(dash + 1)) wordsOk = false;
        }
    CHECK(wordsOk);

    CHECK(validPin("1234") && validPin("12345678"));
    CHECK(!validPin("123") && !validPin("123456789") && !validPin("12a4") && !validPin(""));
    CHECK(validTimezone("CST6CDT,M3.2.0/2,M11.1.0/2") && validTimezone("LST-5:30"));
    CHECK(!validTimezone("UTC") && !validTimezone("") && !validTimezone("CST6;rm") && !validTimezone("6CST"));

    PinLimiter lim;
    for (int i = 0; i < 4; ++i) lim.record(false, 1000);
    CHECK(lim.waitSeconds(1000) == 0);
    lim.record(false, 1000);
    CHECK(lim.waitSeconds(1000) == 60 && lim.waitSeconds(61000) == 0);
    lim.record(false, 61000);
    CHECK(lim.waitSeconds(61000) == 120);
    for (int i = 0; i < 40; ++i) lim.record(false, 61000);
    CHECK(lim.waitSeconds(61000) == 900);
    lim.record(true, 61000);
    CHECK(lim.waitSeconds(61000) == 0);

    const Subnet nets[] = {{0xC0A80132, 0xFFFFFF00}, {0xC0A80401, 0xFFFFFF00}};
    auto ok = [&](const char *o) { return originAllowed(o, nets, 2); };
    CHECK(ok("http://192.168.1.77") && ok("http://192.168.1.77:80") && ok("http://192.168.4.1"));
    CHECK(ok("http://homeyantric-51.local") && ok("http://HomeYantric-Gazom.local"));
    CHECK(!ok("http://192.168.2.77") && !ok("http://8.8.8.8") && !ok("https://example.com") && !ok("null") && !ok(""));
    CHECK(!ok("http://homeyantric-51.local.evil.com") && !ok("http://homeyantric-a.evil.local") && !ok("http://evil.com"));
    CHECK(!ok("http://192.168.1.77.evil.com") && !ok("http://192.168.1") && !ok("http://192.168.1.777"));

    CHECK(isPasswordReason(15) && isPasswordReason(2) && !isPasswordReason(201));

    {   // New device: opens setup, a wrong password is reported and never saved, then the right one is.
        Fake f; WifiMachine m(f); int64_t now = 0;
        m.start({}, false, false, now);
        CHECK(m.setupOpen() && f.count("open") == 1);
        m.tryNew(wrong, now);
        CHECK(f.log.back() == "open");  // nothing yet, so the phone gets its answer
        runFailing(m, f, now, 10000, 15, "Home");
        CHECK(m.state() == WifiMachine::State::Error && f.saved.empty());
        CHECK(m.error().find("password") != std::string::npos);
        size_t quiet = f.log.size();
        run(m, now, 300000);
        CHECK(f.log.size() == quiet);
        m.tryNew(home, now);
        CHECK(m.state() == WifiMachine::State::Connecting && m.error().empty());
        run(m, now, 2000);
        m.gotAddress(now);
        CHECK(f.saved.size() == 1 && f.saved[0] == home && f.count("online") == 1);
        CHECK(f.count("close") == 0);
        run(m, now, 46000);
        CHECK(f.count("close") == 1 && !m.setupOpen());
    }
    {   // Slow router after a power cut: setup opens, and the saved Wi-Fi is still retried until it answers.
        Fake f; WifiMachine m(f); int64_t now = 0;
        m.start(home, true, false, now);
        CHECK(f.log[0] == "connect Home/goodpass");
        m.disconnected("Home", 201, now);
        runFailing(m, f, now, 600000, 201, "Home");
        CHECK(f.count("open") == 1);
        CHECK(f.count("connect Home/goodpass") > 20);
        run(m, now, 31000);
        m.gotAddress(now);
        CHECK(f.saved.empty() && f.count("online") == 1);
    }
    {   // Someone using the setup page is not disturbed, then retries go on.
        Fake f; WifiMachine m(f); int64_t now = 0;
        m.start(home, true, false, now);
        m.disconnected("Home", 201, now);
        runFailing(m, f, now, 20000, 201, "Home");
        m.personActive(now);
        int before = f.count("connect Home/goodpass");
        runFailing(m, f, now, 119000, 201, "Home");
        CHECK(f.count("connect Home/goodpass") == before);
        runFailing(m, f, now, 40000, 201, "Home");
        CHECK(f.count("connect Home/goodpass") > before);
    }
    {   // Setup opened on purpose: old Wi-Fi survives a failed change and comes back by itself.
        Fake f; WifiMachine m(f); int64_t now = 0;
        m.start(home, true, true, now);
        CHECK(f.count("open") == 1 && f.count("connect Home/goodpass") == 0);
        m.tryNew(other, now);
        runFailing(m, f, now, 10000, 15, "New");
        CHECK(m.state() == WifiMachine::State::Error && f.saved.empty());
        run(m, now, 125000);
        CHECK(f.log.back() == "connect Home/goodpass");
        m.gotAddress(now);
        CHECK(f.saved.empty() && m.ssid() == "Home");
    }
    {   // Nobody uses it: back to the saved Wi-Fi after ten minutes.
        Fake f; WifiMachine m(f); int64_t now = 0;
        m.start(home, true, true, now);
        run(m, now, 599000);
        CHECK(f.count("connect Home/goodpass") == 0);
        run(m, now, 2000);
        CHECK(f.count("connect Home/goodpass") == 1);
    }
    {   // A successful change replaces the old one.
        Fake f; WifiMachine m(f); int64_t now = 0;
        m.start(home, true, true, now);
        m.tryNew(other, now);
        run(m, now, 2000);
        m.gotAddress(now);
        CHECK(f.saved.size() == 1 && f.saved[0] == other);
    }
    {   // Wi-Fi lost later: keeps retrying without opening setup.
        Fake f; WifiMachine m(f); int64_t now = 0;
        m.start(home, true, false, now);
        m.gotAddress(now);
        m.disconnected("Home", 200, now);
        runFailing(m, f, now, 600000, 201, "Home");
        CHECK(f.count("open") == 0 && f.count("connect Home/goodpass") > 40);
        run(m, now, 11000);
        m.gotAddress(now);
        CHECK(f.count("online") == 2);
    }
    {   // Credentials from older firmware are copied once they are proved.
        Fake f; WifiMachine m(f); int64_t now = 0;
        m.start(home, false, false, now);
        CHECK(f.saved.empty());
        m.gotAddress(now);
        CHECK(f.saved.size() == 1);
    }
    {   // A router that never answers, and late events from an attempt we replaced.
        Fake f; WifiMachine m(f); int64_t now = 0;
        m.start(home, true, false, now);
        m.tryNew(other, now);
        m.disconnected("Home", 8, now);
        m.disconnected("Home", 201, now);
        CHECK(m.state() == WifiMachine::State::Connecting);
        run(m, now, 1500);
        m.disconnected("Home", 201, now);
        CHECK(m.state() == WifiMachine::State::Connecting);
        run(m, now, 70000);
        CHECK(m.state() == WifiMachine::State::Error && m.error().find("router") != std::string::npos);
    }
    {   // Scanning interrupts a retry of the saved Wi-Fi, never a new attempt.
        Fake f; WifiMachine m(f); int64_t now = 0;
        m.start(home, true, false, now);
        m.beforeScan(now);
        CHECK(f.log.back() == "disconnect");
        m.tryNew(other, now);
        run(m, now, 2000);
        m.beforeScan(now);
        CHECK(f.log.back() == "connect New/newpass1");
    }
    printf("%d checks, %d failed\n", checks, failures);
    return failures ? 1 : 0;
}
