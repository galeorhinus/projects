#include "HouseholdDevice.h"

#include <algorithm>
#include <cstring>
#include <mutex>
#include <set>

#include "SetupLogic.h"
#include "esp_log.h"
#include "esp_random.h"
#include "esp_timer.h"
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "lwip/inet.h"
#include "lwip/sockets.h"
#include "mbedtls/gcm.h"
#include "mbedtls/sha256.h"
#include "nvs.h"

namespace home {

static const char *TAG = "Household";
static std::mutex s_mutex;  // guards everything below
static State s_state;
static setup::PinLimiter s_limiter;
// The PIN someone just typed here, kept in memory for a while so this device can join the others with it.
static std::string s_joinPin;
static int64_t s_joinPinUntilMs = 0;
static TaskHandle_t s_task = nullptr;
static std::function<std::vector<std::string>()> s_peers;

static int64_t nowMs() { return esp_timer_get_time() / 1000; }

static Bytes32 sha256(const void *data, size_t size) {
    Bytes32 out;
    mbedtls_sha256(static_cast<const uint8_t *>(data), size, out.data(), 0);
    return out;
}

static Bytes32 hashPin(const Bytes16 &salt, const std::string &pin) {
    std::vector<uint8_t> in(salt.begin(), salt.end());
    in.insert(in.end(), pin.begin(), pin.end());
    Bytes32 h = sha256(in.data(), in.size());
    for (int i = 0; i < 1000; ++i) h = sha256(h.data(), h.size());
    return h;
}

static bool sameBytes(const Bytes32 &a, const Bytes32 &b) {  // takes the same time whatever differs
    uint8_t diff = 0;
    for (size_t i = 0; i < a.size(); ++i) diff |= a[i] ^ b[i];
    return diff == 0;
}

static bool saveLocked() {
    const std::vector<uint8_t> data = serialize(s_state);
    nvs_handle_t h;
    if (nvs_open("hy_setup", NVS_READWRITE, &h) != ESP_OK) return false;
    esp_err_t err = nvs_set_blob(h, "home", data.data(), data.size());
    if (err == ESP_OK) err = nvs_commit(h);
    nvs_close(h);
    if (err != ESP_OK) ESP_LOGE(TAG, "Saving failed: %s", esp_err_to_name(err));
    return err == ESP_OK;
}

void begin() {
    std::lock_guard<std::mutex> lock(s_mutex);
    nvs_handle_t h;
    if (nvs_open("hy_setup", NVS_READONLY, &h) != ESP_OK) return;
    size_t size = 0;
    if (nvs_get_blob(h, "home", nullptr, &size) == ESP_OK) {
        std::vector<uint8_t> data(size);
        if (nvs_get_blob(h, "home", data.data(), &size) != ESP_OK || !parse(data.data(), size, &s_state))
            ESP_LOGE(TAG, "Saved household could not be read");
    }
    nvs_close(h);
}

bool hasPin() {
    std::lock_guard<std::mutex> lock(s_mutex);
    return !s_state.empty();
}

static void rememberForJoiningLocked(const std::string &pin) {
    s_joinPin = pin;
    s_joinPinUntilMs = nowMs() + 15 * 60 * 1000;
}

static Check checkPinLocked(const std::string &pin, unsigned *waitSeconds) {
    if (waitSeconds) *waitSeconds = 0;
    if (s_state.empty()) return Check::Ok;
    if (const unsigned wait = s_limiter.waitSeconds(nowMs())) {
        if (waitSeconds) *waitSeconds = wait;
        return Check::Locked;
    }
    if (pin.empty()) return Check::Wrong;  // asking, not guessing
    const bool ok = sameBytes(hashPin(s_state.pinSalt, pin), s_state.pinHash);
    s_limiter.record(ok, nowMs());
    return ok ? Check::Ok : Check::Wrong;
}

Check checkPin(const std::string &pin, unsigned *waitSeconds) {
    std::lock_guard<std::mutex> lock(s_mutex);
    const Check result = checkPinLocked(pin, waitSeconds);
    if (result == Check::Ok && !s_state.empty()) rememberForJoiningLocked(pin);
    return result;
}

bool setPin(const std::string &pin) {
    if (!setup::validPin(pin)) return false;
    {
        std::lock_guard<std::mutex> lock(s_mutex);
        const State before = s_state;
        if (s_state.empty()) esp_fill_random(s_state.key.data(), s_state.key.size());
        esp_fill_random(s_state.pinSalt.data(), s_state.pinSalt.size());
        s_state.pinHash = hashPin(s_state.pinSalt, pin);
        ++s_state.pinRev;
        s_state.passes.clear();
        if (!saveLocked()) {
            s_state = before;
            return false;
        }
        s_limiter = {};
        rememberForJoiningLocked(pin);
    }
    shareSoon();
    return true;
}

// ---- Passes ----

static bool livePass(const Pass &p) { return !p.cancelled; }

bool checkPass(const std::string &token) {
    if (token.size() != 32) return false;
    const Bytes32 hash = sha256(token.data(), token.size());
    std::lock_guard<std::mutex> lock(s_mutex);
    bool ok = false;
    for (const Pass &p : s_state.passes)
        if (livePass(p) && sameBytes(p.tokenHash, hash)) ok = true;
    return ok;
}

std::string addPass(const std::string &name, uint32_t *id) {
    uint8_t random[16];
    esp_fill_random(random, sizeof(random));
    std::string token;
    for (uint8_t b : random) {
        token += "0123456789abcdef"[b >> 4];
        token += "0123456789abcdef"[b & 15];
    }
    {
        std::lock_guard<std::mutex> lock(s_mutex);
        if (s_state.empty() || s_state.passes.size() >= kMaxPasses) return {};
        Pass p;
        p.id = esp_random();
        p.name = name.substr(0, kMaxPassName);
        p.tokenHash = sha256(token.data(), token.size());
        s_state.passes.push_back(p);
        std::sort(s_state.passes.begin(), s_state.passes.end(), [](const Pass &a, const Pass &b) { return a.id < b.id; });
        saveLocked();
        if (id) *id = p.id;
    }
    shareSoon();
    return token;
}

bool cancelPass(uint32_t id) {
    bool found = false;
    {
        std::lock_guard<std::mutex> lock(s_mutex);
        for (Pass &p : s_state.passes)
            if (p.id == id && livePass(p)) p.cancelled = found = true;
        if (found) saveLocked();
    }
    if (found) shareSoon();
    return found;
}

std::vector<Pass> passes() {
    std::lock_guard<std::mutex> lock(s_mutex);
    std::vector<Pass> out;
    std::copy_if(s_state.passes.begin(), s_state.passes.end(), std::back_inserter(out), livePass);
    return out;
}

// ---- Messages between devices ----
// Which key (8 bytes), nonce (12), tag (16), then the state encrypted with AES-256-GCM.
// Replaying an old message does no harm, because merging never goes backwards.

static constexpr size_t kIdSize = 8, kNonceSize = 12, kTagSize = 16, kHeader = kIdSize + kNonceSize + kTagSize;

static bool seal(const Bytes32 &key, const std::vector<uint8_t> &plain, std::vector<uint8_t> *out) {
    const Bytes32 id = sha256(key.data(), key.size());
    out->assign(kHeader + plain.size(), 0);
    uint8_t *p = out->data();
    memcpy(p, id.data(), kIdSize);
    esp_fill_random(p + kIdSize, kNonceSize);
    mbedtls_gcm_context gcm;
    mbedtls_gcm_init(&gcm);
    int err = mbedtls_gcm_setkey(&gcm, MBEDTLS_CIPHER_ID_AES, key.data(), 256);
    if (!err) err = mbedtls_gcm_crypt_and_tag(&gcm, MBEDTLS_GCM_ENCRYPT, plain.size(), p + kIdSize, kNonceSize, p, kIdSize,
                                              plain.data(), p + kHeader, kTagSize, p + kIdSize + kNonceSize);
    mbedtls_gcm_free(&gcm);
    return err == 0;
}

static bool openWith(const Bytes32 &key, const std::vector<uint8_t> &in, State *out) {
    if (in.size() <= kHeader) return false;
    const Bytes32 id = sha256(key.data(), key.size());
    if (memcmp(in.data(), id.data(), kIdSize) != 0) return false;
    std::vector<uint8_t> plain(in.size() - kHeader);
    mbedtls_gcm_context gcm;
    mbedtls_gcm_init(&gcm);
    int err = mbedtls_gcm_setkey(&gcm, MBEDTLS_CIPHER_ID_AES, key.data(), 256);
    if (!err) err = mbedtls_gcm_auth_decrypt(&gcm, plain.size(), in.data() + kIdSize, kNonceSize, in.data(), kIdSize,
                                             in.data() + kIdSize + kNonceSize, kTagSize, in.data() + kHeader, plain.data());
    mbedtls_gcm_free(&gcm);
    return err == 0 && parse(plain.data(), plain.size(), out);
}

// Returns true when this device learned something.
static bool absorbLocked(const State &theirs) {
    const uint32_t rev = s_state.pinRev;
    if (!merge(s_state, theirs)) return false;
    saveLocked();
    if (s_state.pinRev != rev) s_limiter = {};
    return true;
}

bool answerSync(const std::vector<uint8_t> &message, std::vector<uint8_t> *reply) {
    bool learned = false, ok = false;
    {
        std::lock_guard<std::mutex> lock(s_mutex);
        if (s_state.empty()) return false;
        std::vector<Bytes32> keys = s_state.oldKeys;
        keys.push_back(s_state.key);
        for (const Bytes32 &key : keys) {
            State theirs;
            if (!openWith(key, message, &theirs)) continue;
            learned = absorbLocked(theirs);
            ok = seal(key, serialize(s_state), reply);  // in the key the sender already has
            break;
        }
    }
    if (learned) shareSoon();  // pass it on
    return ok;
}

Check answerJoin(const std::string &pin, const std::vector<uint8_t> &data, std::vector<uint8_t> *reply, unsigned *waitSeconds) {
    State theirs;
    if (pin.empty() || !parse(data.data(), data.size(), &theirs)) return Check::Wrong;
    {
        std::lock_guard<std::mutex> lock(s_mutex);
        if (s_state.empty()) return Check::Wrong;  // it will join us once it has a PIN of its own
        const Check check = checkPinLocked(pin, waitSeconds);
        if (check != Check::Ok) return check;
        absorbLocked(theirs);
        *reply = serialize(s_state);
    }
    shareSoon();
    return Check::Ok;
}

// ---- Meeting the other devices ----

static std::string toHex(const std::vector<uint8_t> &in) {
    std::string out;
    out.reserve(in.size() * 2);
    for (uint8_t b : in) {
        out += "0123456789abcdef"[b >> 4];
        out += "0123456789abcdef"[b & 15];
    }
    return out;
}

// One small POST. Returns the HTTP status, or 0 when the device did not answer.
static int postTo(const std::string &ip, const char *path, const char *type, const std::string &body, std::vector<uint8_t> *reply) {
    sockaddr_in addr = {};
    addr.sin_family = AF_INET;
    addr.sin_port = htons(80);
    if (inet_pton(AF_INET, ip.c_str(), &addr.sin_addr) != 1) return 0;
    const int sock = socket(AF_INET, SOCK_STREAM, IPPROTO_TCP);
    if (sock < 0) return 0;
    timeval timeout = {4, 0};
    setsockopt(sock, SOL_SOCKET, SO_RCVTIMEO, &timeout, sizeof(timeout));
    setsockopt(sock, SOL_SOCKET, SO_SNDTIMEO, &timeout, sizeof(timeout));
    std::string data;
    if (connect(sock, reinterpret_cast<sockaddr *>(&addr), sizeof(addr)) == 0) {
        std::string out = std::string("POST ") + path + " HTTP/1.1\r\nHost: " + ip + "\r\nContent-Type: " + type +
                          "\r\nConnection: close\r\nContent-Length: " + std::to_string(body.size()) + "\r\n\r\n" + body;
        size_t sent = 0;
        while (sent < out.size()) {
            const int n = send(sock, out.data() + sent, out.size() - sent, 0);
            if (n <= 0) break;
            sent += n;
        }
        char buf[512];
        size_t want = std::string::npos;
        while (sent == out.size() && data.size() < want && data.size() < 8192) {
            const int n = recv(sock, buf, sizeof(buf), 0);
            if (n <= 0) break;
            data.append(buf, n);
            const size_t head = data.find("\r\n\r\n");
            if (want == std::string::npos && head != std::string::npos) {
                const size_t len = data.find("Content-Length: ");
                want = head + 4 + (len < head ? strtoul(data.c_str() + len + 16, nullptr, 10) : 0);
            }
        }
        if (want == std::string::npos || data.size() < want) data.clear();  // cut short
    }
    close(sock);
    int status = 0;
    if (data.size() < 12 || sscanf(data.c_str(), "HTTP/1.%*d %d", &status) != 1) return 0;
    if (reply) reply->assign(data.begin() + data.find("\r\n\r\n") + 4, data.end());
    return status;
}

static void meet(const std::string &ip, std::set<std::string> *refused) {
    Bytes32 key;
    std::vector<uint8_t> message, reply;
    std::string joinPin, mine;
    {
        std::lock_guard<std::mutex> lock(s_mutex);
        if (s_state.empty()) return;
        key = s_state.key;
        if (!seal(key, serialize(s_state), &message)) return;
        if (nowMs() < s_joinPinUntilMs) joinPin = s_joinPin;
        mine = toHex(serialize(s_state));
    }
    int status = postTo(ip, "/rpc/Home.Sync", "application/octet-stream", std::string(message.begin(), message.end()), &reply);
    State theirs;
    if (status == 200) {
        if (openWith(key, reply, &theirs)) {
            std::lock_guard<std::mutex> lock(s_mutex);
            if (absorbLocked(theirs)) ESP_LOGI(TAG, "Updated from %s", ip.c_str());
        }
        return;
    }
    // 409: a HomeYantric device with a different household. Join it if it has the PIN just typed here.
    if (status != 409 || joinPin.empty() || refused->count(ip + joinPin)) return;
    status = postTo(ip, "/rpc/Home.Join", "application/json", "{\"pin\":\"" + joinPin + "\",\"home\":\"" + mine + "\"}", &reply);
    if (status == 200 && parse(reply.data(), reply.size(), &theirs)) {
        std::lock_guard<std::mutex> lock(s_mutex);
        absorbLocked(theirs);
        ESP_LOGI(TAG, "Joined %s", ip.c_str());
    } else if (status == 401 || status == 429) {
        refused->insert(ip + joinPin);  // one try for each PIN, so this never locks the other device
        ESP_LOGW(TAG, "%s has a different PIN", ip.c_str());
    }
}

static void sharingTask(void *) {
    std::set<std::string> refused;
    while (true) {
        {
            std::lock_guard<std::mutex> lock(s_mutex);
            if (!s_joinPin.empty() && nowMs() >= s_joinPinUntilMs) {
                s_joinPin.clear();
                refused.clear();
            }
        }
        if (hasPin())
            for (const std::string &ip : s_peers()) meet(ip, &refused);
        // Soon after a change, and every five minutes in case one was missed.
        if (ulTaskNotifyTake(pdTRUE, pdMS_TO_TICKS(5 * 60 * 1000))) vTaskDelay(pdMS_TO_TICKS(500));
    }
}

void startSharing(std::function<std::vector<std::string>()> peers) {
    if (s_task) {
        shareSoon();
        return;
    }
    s_peers = std::move(peers);
    if (xTaskCreate(sharingTask, "household", 6144, nullptr, 3, &s_task) != pdPASS) ESP_LOGE(TAG, "Sharing did not start");
}

void shareSoon() {
    if (s_task) xTaskNotifyGive(s_task);
}

}  // namespace home
