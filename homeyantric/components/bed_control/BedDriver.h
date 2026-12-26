#pragma once
#include <string>

// Abstract interface so different hardware backends (relay, WL101/102, mock)
// can be swapped without changing higher layers.
class BedDriver {
public:
    virtual ~BedDriver() = default;

    virtual void begin() = 0;
    virtual void update() = 0;

    virtual void stop() = 0;
    virtual void moveHead(std::string dir) = 0;
    virtual void moveFoot(std::string dir) = 0;
    virtual void moveAll(std::string dir) = 0;
    virtual int32_t setTarget(int32_t head, int32_t foot) = 0;

    virtual void getLiveStatus(int32_t &head, int32_t &foot) = 0;

    virtual int32_t getSavedPos(const char* key, int32_t defaultVal) = 0;
    virtual void setSavedPos(const char* key, int32_t val) = 0;

    virtual std::string getSavedLabel(const char* key, const char* defaultVal) = 0;
    virtual void setSavedLabel(const char* key, std::string val) = 0;

    // --- Limits ---
    virtual void getLimits(int32_t &headMaxMs, int32_t &footMaxMs) = 0;
    virtual void setLimits(int32_t headMaxMs, int32_t footMaxMs) = 0;

    // Motion direction (e.g., "UP", "DOWN", "STOPPED")
    virtual void getMotionDirs(std::string &headDir, std::string &footDir) = 0;

    // True while the bed drives itself to a target and will stop there.
    virtual bool isMovingToTarget() = 0;

    // Opto input states (raw, 0 = active/low, 1 = idle/high)
    virtual void getOptoStates(int &o1, int &o2, int &o3, int &o4) = 0;

    // Last remote opto event (ms since boot) and debounce time for the event.
    virtual void getRemoteEventInfo(int64_t &eventMs, int32_t &debounceMs, int8_t &optoIdx) = 0;

    // Raw opto states (most recent GPIO read) and raw edge event info.
    virtual void getOptoRawStates(int &o1, int &o2, int &o3, int &o4) = 0;
    virtual void getRemoteEdgeInfo(int64_t &eventMs, int8_t &optoIdx, int8_t &optoState) = 0;
};
