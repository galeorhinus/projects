const UI_BUILD_TAG = "__UI_BUILD_TAG__";
const UI_ROLE = "__UI_ROLE__";
const UI_ROLES = "__UI_ROLES__";
const roles = UI_ROLES ? UI_ROLES.split(',').filter(Boolean) : [UI_ROLE];
// Expose build info globally for easy cache verification
window.UI_BUILD_TAG = UI_BUILD_TAG;
window.UI_ROLE = UI_ROLE;
window.UI_ROLES = roles.slice();
let autoPeerHosts = [];
let peerHosts = [];
let peerList = [];
let wateringTargets = [];
const pumpCards = new Map();
let bedTargets = [];
let bedTargetsById = {};
let lightTargets = [];
let lightTargetsById = {};
let currentBedTargetId = null;
var PEER_CACHE_KEY = 'peerCacheV1';
var PEER_STALE_MS = 60000;
var PEER_EXPIRE_MS = 5 * 60 * 1000;
var bedSummaryCollapsed = true;
var bedLastStatus = {
    headPos: 0,
    footPos: 0,
    headDir: "STOPPED",
    footDir: "STOPPED",
    uptimeText: "-",
    lastSeenText: "-"
};
var relayLogEnabled = false; // toggle for relay/UI logs
var peerLogEnabled = false; // toggle for peer lookup logs
var uiPressLogEnabled = false; // toggle for UI press logs
var sseLogEnabled = false; // toggle for SSE remote logs
function logUiEvent(msg) {
    if (!msg) return;
    console.log(msg);
    fetch('/rpc/Bed.Log', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ msg: msg })
    }).catch(function(_) {});
}
logUiEvent("UI startup v2 " + UI_BUILD_TAG + " @ " + new Date().toISOString());

function setRelayLog(enabled) {
    relayLogEnabled = !!enabled;
    console.log("Relay logging " + (relayLogEnabled ? "enabled" : "disabled"));
}
function setPeerLog(enabled) {
    peerLogEnabled = !!enabled;
    console.log("Peer logging " + (peerLogEnabled ? "enabled" : "disabled"));
    fetch('/rpc/Log.Settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ peer_log: peerLogEnabled })
    }).catch(function(_) {});
}
function setUiPressLog(enabled) {
    uiPressLogEnabled = !!enabled;
    console.log("UI press logging " + (uiPressLogEnabled ? "enabled" : "disabled"));
}
function setSseLog(enabled) {
    sseLogEnabled = !!enabled;
    console.log("SSE logging " + (sseLogEnabled ? "enabled" : "disabled"));
}

function refreshLogStorage() {
    fetch('/rpc/Log.Stats')
        .then(function(resp){ return resp.json(); })
        .then(function(res){
            var el = document.getElementById('log-storage-value');
            if (!el || !res) return;
            if (res.status !== 'ok') {
                el.textContent = 'Unavailable';
                return;
            }
            var used = typeof res.used_bytes === 'number' ? res.used_bytes : 0;
            var total = typeof res.total_bytes === 'number' ? res.total_bytes : 0;
            if (total <= 0) {
                el.textContent = 'Unknown';
                return;
            }
            var pct = Math.round((used / total) * 100);
            el.textContent = (used / 1024 / 1024).toFixed(1) + ' MB / ' +
                (total / 1024 / 1024).toFixed(1) + ' MB (' + pct + '%)';
        })
        .catch(function(){
            var el = document.getElementById('log-storage-value');
            if (el) el.textContent = 'Unavailable';
        });
}

function clearLogs() {
    fetch('/rpc/Log.Cleanup', { method: 'POST' })
        .then(function(resp){ return resp.json(); })
        .then(function(res){
            refreshLogStorage();
            if (res && res.status === 'ok') {
                console.log('Logs cleared');
            } else {
                console.warn('Log cleanup failed', res);
            }
        })
        .catch(function(err){
            console.warn('Log cleanup error', err);
        });
}

var bedEventSource = null;
var bedSseConnected = false;
function setBedSseStatus(connected) {
    bedSseConnected = !!connected;
    var el = document.getElementById('bed-sse-status');
    if (!el) return;
    el.classList.toggle('is-offline', !bedSseConnected);
    el.textContent = bedSseConnected ? 'LIVE' : 'OFF';
}
function setLightSseStatus(connected) {
    var el = document.getElementById('light-sse-status');
    if (!el) return;
    el.classList.toggle('is-offline', !connected);
    el.textContent = connected ? 'LIVE' : 'OFF';
}
function setupEventStream() {
    if (!hasLocalRole('bed')) return;
    if (bedEventSource) return;
    try {
        bedEventSource = new EventSource('/rpc/Events');
        setBedSseStatus(false);
        bedEventSource.onopen = function() { setBedSseStatus(true); };
        bedEventSource.addEventListener('remote_event', function(ev) {
            if (!ev || !ev.data) return;
            var payload = {};
            try { payload = JSON.parse(ev.data); } catch (_) { return; }
            var optoValues = [payload.opto1, payload.opto2, payload.opto3, payload.opto4];
            if (optoValues.every(function(v){ return typeof v === 'number'; })) {
                updateRemoteButtonsFromOptos(optoValues);
            }
            if (typeof payload.opto === 'number') {
                var optoState = optoValues[payload.opto];
                if (optoState === 0) {
                    var headDir = (optoValues[0] === 0 && optoValues[1] === 1) ? "UP"
                        : (optoValues[1] === 0 && optoValues[0] === 1) ? "DOWN" : "STOPPED";
                    var footDir = (optoValues[2] === 0 && optoValues[3] === 1) ? "UP"
                        : (optoValues[3] === 0 && optoValues[2] === 1) ? "DOWN" : "STOPPED";
                    if (headDir !== "STOPPED" && headDir === footDir) {
                        applyRemotePulse("ALL_" + headDir);
                    } else if (payload.opto === 0 && headDir !== "STOPPED") {
                        applyRemotePulse("HEAD_" + headDir);
                    } else if (payload.opto === 1 && headDir !== "STOPPED") {
                        applyRemotePulse("HEAD_" + headDir);
                    } else if (payload.opto === 2 && footDir !== "STOPPED") {
                        applyRemotePulse("FOOT_" + footDir);
                    } else if (payload.opto === 3 && footDir !== "STOPPED") {
                        applyRemotePulse("FOOT_" + footDir);
                    }
                    if (sseLogEnabled) {
                        logUiEvent("Remote press active opto=" + optoPins[payload.opto] + " ts=" + new Date().toISOString());
                    }
                }
            }
        });
        bedEventSource.addEventListener('remote_edge', function(ev) {
            if (!ev || !ev.data) return;
            var payload = {};
            try { payload = JSON.parse(ev.data); } catch (_) { return; }
            var rawValues = [payload.raw1, payload.raw2, payload.raw3, payload.raw4];
            if (rawValues.every(function(v){ return typeof v === 'number'; })) {
                updateRemoteButtonsFromOptos(rawValues);
            }
            if (typeof payload.opto === 'number' && payload.state === 0) {
                var headDir = (rawValues[0] === 0 && rawValues[1] === 1) ? "UP"
                    : (rawValues[1] === 0 && rawValues[0] === 1) ? "DOWN" : "STOPPED";
                var footDir = (rawValues[2] === 0 && rawValues[3] === 1) ? "UP"
                    : (rawValues[3] === 0 && rawValues[2] === 1) ? "DOWN" : "STOPPED";
                if (headDir !== "STOPPED" && headDir === footDir) {
                    applyRemotePulse("ALL_" + headDir);
                } else if ((payload.opto === 0 || payload.opto === 1) && headDir !== "STOPPED") {
                    applyRemotePulse("HEAD_" + headDir);
                } else if ((payload.opto === 2 || payload.opto === 3) && footDir !== "STOPPED") {
                    applyRemotePulse("FOOT_" + footDir);
                }
                if (sseLogEnabled) {
                    logUiEvent("Remote press edge opto=" + optoPins[payload.opto] + " ts=" + new Date().toISOString());
                }
            }
        });
        bedEventSource.addEventListener('ping', function(_) {});
        bedEventSource.onerror = function() {
            console.warn('Events stream disconnected; retrying...');
            setBedSseStatus(false);
            setLightSseStatus(false);
        };
    } catch (e) {
        console.warn('Events stream unavailable', e);
        setBedSseStatus(false);
        setLightSseStatus(false);
    }
}

// --- Peer discovery helpers ---
function loadPeerHosts() {
    try {
        var stored = localStorage.getItem('peerHosts');
        if (stored) peerHosts = JSON.parse(stored);
    } catch (e) {
        peerHosts = [];
    }
}
function setPeerHosts(hosts) {
    if (!Array.isArray(hosts)) return;
    peerHosts = hosts.filter(Boolean);
    localStorage.setItem('peerHosts', JSON.stringify(peerHosts));
    refreshPeersInternal();
}
loadPeerHosts();

function peerCacheKey(peer) {
    var host = peer && (peer.isLocal ? "local" : (peer.host || peer.ip || ""));
    var rolesKey = (peer && peer.roles) ? peer.roles.slice().sort().join(',') : "";
    return host + "|" + rolesKey;
}

function loadPeerCache() {
    try {
        var raw = localStorage.getItem(PEER_CACHE_KEY);
        if (!raw) return [];
        var parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
        return [];
    }
}

function savePeerCache(list) {
    try {
        localStorage.setItem(PEER_CACHE_KEY, JSON.stringify(list));
    } catch (e) {}
}

function cacheEntryToPeer(entry) {
    if (!entry || (!entry.host && !entry.ip && !entry.isLocal)) return null;
    var roles = Array.isArray(entry.roles) ? entry.roles : (entry.roles ? entry.roles.split(',').filter(Boolean) : []);
    return {
        host: entry.host || "",
        ip: entry.ip || "",
        device_name: entry.device_name || "",
        room: entry.room || "Unknown",
        fw: entry.fw || "",
        type: entry.type || "",
        model: entry.model || "",
        wiring_type: entry.wiring_type || "",
        wiring_order: entry.wiring_order || "",
        outlets: entry.outlets || 0,
        wiring_count: entry.wiring_count || 0,
        roles: roles,
        isLocal: !!entry.isLocal,
        last_seen: entry.last_seen || 0
    };
}

function peerToCacheEntry(peer, lastSeen) {
    return {
        host: peer.host || "",
        ip: peer.ip || "",
        device_name: peer.device_name || "",
        room: peer.room || "Unknown",
        fw: peer.fw || "",
        type: peer.type || "",
        model: peer.model || "",
        wiring_type: peer.wiring_type || "",
        wiring_order: peer.wiring_order || "",
        outlets: peer.outlets || 0,
        wiring_count: peer.wiring_count || 0,
        roles: Array.isArray(peer.roles) ? peer.roles.slice() : [],
        isLocal: !!peer.isLocal,
        last_seen: lastSeen || Date.now()
    };
}

function mergePeerCache(currentPeers) {
    var now = Date.now();
    var cached = loadPeerCache();
    var cacheMap = new Map();
    cached.forEach(function(entry) {
        var peer = cacheEntryToPeer(entry);
        if (!peer) return;
        var key = peerCacheKey(peer);
        if (!key) return;
        cacheMap.set(key, entry);
    });
    (currentPeers || []).forEach(function(peer) {
        var key = peerCacheKey(peer);
        if (!key) return;
        cacheMap.set(key, peerToCacheEntry(peer, now));
    });
    var merged = [];
    cacheMap.forEach(function(entry) {
        var age = now - (entry.last_seen || 0);
        if (age <= PEER_EXPIRE_MS) {
            merged.push(entry);
        }
    });
    savePeerCache(merged);
    return merged;
}

function applyCachedPeers() {
    var now = Date.now();
    var cached = loadPeerCache();
    if (!cached.length) return;
    var live = cached.filter(function(entry) {
        return (now - (entry.last_seen || 0)) <= PEER_EXPIRE_MS;
    });
    if (!live.length) return;
    peerList = live.map(cacheEntryToPeer).filter(Boolean);
    buildTargetsFromPeers();
    ensureActiveModule();
    updateTabVisibility();
    var nextLightRenderKey = lightTargets.map(getLightCacheKey).sort().join(';');
    if (nextLightRenderKey !== lightRenderKey) {
        lightRenderKey = nextLightRenderKey;
        renderLightRooms();
    }
    renderLightFilters();
    updateBedTargetLabel();
}

function normalizePeerHost(peer) {
    var h = peer.host || peer.ip || "";
    if (!h) return "";
    if (peer.host && peer.host.indexOf('.') === -1) {
        h = peer.host + '.local';
    }
    return h;
}

function targetLabel(role, peer) {
    var name = peer.device_name || peer.host || "Unknown";
    var room = peer.room || "";
    if (peer.isLocal) name = "Local";
    if (room && room.toLowerCase() !== "unknown") {
        return role.toUpperCase() + ": " + name + " - " + room;
    }
    return role.toUpperCase() + ": " + name;
}

function buildTargetsFromPeers() {
    wateringTargets = [];
    bedTargets = [];
    bedTargetsById = {};
    lightTargets = [];
    lightTargetsById = {};
    lightCacheKeyById = {};

    peerList.forEach(function(peer) {
        (peer.roles || []).forEach(function(role) {
            if (role === "watering") {
                if (!wateringTargets.some(function(t) { return t.host === peer.host && t.isLocal === peer.isLocal; })) {
                    wateringTargets.push(peer);
                }
                return;
            }
            if (role !== "bed" && role !== "light") return;
            var id = role + ":" + (peer.isLocal ? "local" : peer.host);
            var target = {
                id: id,
                role: role,
                host: peer.host,
                device_name: peer.device_name || peer.host || "Unknown",
                room: peer.room || "Unknown",
                fw: peer.fw || "",
                type: peer.type || "",
                model: peer.model || "",
                wiring_type: peer.wiring_type || "",
                wiring_order: peer.wiring_order || "",
                wiring_count: peer.wiring_count || 0,
                isLocal: !!peer.isLocal,
                last_seen: peer.last_seen || 0
            };
            if (role === "bed" && !bedTargetsById[id]) {
                bedTargetsById[id] = target;
                bedTargets.push(target);
            }
            if (role === "light" && !lightTargetsById[id]) {
                lightTargetsById[id] = target;
                lightTargets.push(target);
                lightCacheKeyById[id] = getLightCacheKey(target);
                if (target.last_seen && !lightLastSeenById[lightCacheKeyById[id]]) {
                    lightLastSeenById[lightCacheKeyById[id]] = target.last_seen;
                }
            }
        });
    });
}

function ensureActiveModule() {
    if (currentModule === 'watering' && wateringTargets.length) return;
    if (currentModule === 'light' && lightTargets.length > 0) {
        return;
    }
    if (currentModule.startsWith('bed:') && bedTargetsById[currentModule]) {
        currentBedTargetId = currentModule;
        return;
    }
    if (lightTargets.length > 0) {
        currentModule = 'light';
        return;
    }
    if (bedTargets.length > 0) {
        var localBed = bedTargets.find(function(t){ return t.isLocal; }) || bedTargets[0];
        currentBedTargetId = localBed.id;
        currentModule = currentBedTargetId;
        return;
    }
    if (wateringTargets.length) currentModule = 'watering';
}

function updateBedTargetLabel() {
    var targetEl = document.getElementById('bed-summary-target');
    var roomEl = document.getElementById('bed-summary-room');
    var hostEl = document.getElementById('bed-summary-host');
    var fwEl = document.getElementById('bed-summary-fw');
    var pillRoomEl = document.getElementById('bed-pill-room');
    var subtitleEl = document.getElementById('bed-summary-subtitle');
    if (!targetEl || !roomEl || !hostEl || !fwEl) return;
    if (!currentBedTargetId || !bedTargetsById[currentBedTargetId]) {
        targetEl.textContent = "Unknown";
        roomEl.textContent = "Unknown";
        hostEl.textContent = "-";
        fwEl.textContent = "-";
        if (pillRoomEl) pillRoomEl.textContent = "";
        if (subtitleEl) subtitleEl.textContent = "Summary";
        return;
    }
    var t = bedTargetsById[currentBedTargetId];
    targetEl.textContent = t.device_name || t.host || "Unknown";
    roomEl.textContent = t.room || "Unknown";
    hostEl.textContent = t.isLocal ? "local" : (t.host || "-");
    fwEl.textContent = t.fw || "-";
    if (pillRoomEl) {
        pillRoomEl.textContent = formatRoomShort(t.room);
    }
    if (subtitleEl) {
        subtitleEl.textContent = t.device_name || t.host || "Summary";
    }
}

function formatRoomShort(room) {
    if (!room) return "";
    var trimmed = String(room).trim();
    if (!trimmed || trimmed.toLowerCase() === "unknown") return "";
    if (trimmed.length <= 4) return trimmed.toUpperCase();
    var parts = trimmed.split(/\s+/).filter(Boolean);
    if (!parts.length) return "";
    var initials = parts.map(function(p){ return p[0]; }).join("").toUpperCase();
    return initials.slice(0, 4);
}

function setBedSummaryCollapsed(collapsed) {
    bedSummaryCollapsed = !!collapsed;
    var card = document.getElementById('bed-summary');
    if (card) {
        card.classList.toggle('is-collapsed', bedSummaryCollapsed);
    }
    var pill = document.querySelector('.bed-status-chip');
    if (pill) {
        pill.classList.toggle('is-open', !bedSummaryCollapsed);
    }
    try {
        localStorage.setItem('bedSummaryCollapsed', bedSummaryCollapsed ? '1' : '0');
    } catch (e) {}
}

function toggleBedSummary() {
    setBedSummaryCollapsed(!bedSummaryCollapsed);
}

function loadBedSummaryState() {
    try {
        var stored = localStorage.getItem('bedSummaryCollapsed');
        if (stored === null) {
            bedSummaryCollapsed = true;
        } else {
            bedSummaryCollapsed = stored === '1';
        }
    } catch (e) {
        bedSummaryCollapsed = true;
    }
    setBedSummaryCollapsed(bedSummaryCollapsed);
}

function formatSecondsShort(value) {
    var num = Math.round((parseFloat(value) || 0) * 10) / 10;
    var text = num.toFixed(1).replace(/\.0$/, "");
    return text + "s";
}

function updateBedSummaryStatus(isOnline) {
    var statusEl = document.getElementById('bed-pill-status');
    if (!statusEl) return;
    statusEl.textContent = isOnline ? "ON" : "OFF";
    statusEl.classList.toggle('is-offline', !isOnline);
}

function updateBedSummaryFromStatus(result) {
    var posEl = document.getElementById('bed-summary-positions');
    var motionEl = document.getElementById('bed-summary-motion');
    var uptimeEl = document.getElementById('bed-summary-uptime');
    var lastSeenEl = document.getElementById('bed-summary-last-seen');
    if (!posEl || !motionEl || !uptimeEl || !lastSeenEl) return;
    bedLastStatus.headPos = parseFloat(result.headPos) || 0;
    bedLastStatus.footPos = parseFloat(result.footPos) || 0;
    bedLastStatus.headDir = result.headDir || "STOPPED";
    bedLastStatus.footDir = result.footDir || "STOPPED";
    bedLastStatus.uptimeText = formatDuration(result.uptime || 0);
    bedLastStatus.lastSeenText = lastConnectedText || "-";
    posEl.textContent = "Head " + formatSecondsShort(bedLastStatus.headPos) + ", Foot " + formatSecondsShort(bedLastStatus.footPos);
    if (bedLastStatus.headDir === "STOPPED" && bedLastStatus.footDir === "STOPPED") {
        motionEl.textContent = "Idle";
    } else {
        motionEl.textContent = "Head " + bedLastStatus.headDir + ", Foot " + bedLastStatus.footDir;
    }
    uptimeEl.textContent = bedLastStatus.uptimeText || "-";
    lastSeenEl.textContent = bedLastStatus.lastSeenText || "-";
}

function setActiveModule(mod) {
    if (offlineShown && mod === currentModule) return;
    if (mod.startsWith('bed:')) {
        currentBedTargetId = mod;
        if (window.BedLooks) BedLooks.reset();
        lastStatusOkTs = Date.now();
        offlineShown = false;
        updateBedTargetLabel();
        updateBedSummaryStatus(true);
        logUiEvent("Bed target set to " + mod);
    }
    currentModule = mod;
    updateTabVisibility();
}

function renderTabs() {
    var container = document.getElementById('tab-switch');
    if (!container) return;
    container.innerHTML = '';

    if (bedTargets.length > 0) {
        bedTargets.forEach(function(t){
            var btn = document.createElement('button');
            btn.className = 'tab-btn';
            btn.dataset.module = t.id;
            btn.innerHTML = '<i class="fas fa-bed"></i><span class="tab-label">' + targetLabel('bed', t) + '</span>';
            btn.addEventListener('click', function(){ setActiveModule(t.id); });
            if (currentModule === t.id) btn.classList.add('active');
            container.appendChild(btn);
        });
    }
    if (lightTargets.length > 0) {
        var lightBtn = document.createElement('button');
        lightBtn.className = 'tab-btn';
        lightBtn.dataset.module = 'light';
        lightBtn.innerHTML = '<i class="fas fa-lightbulb"></i><span class="tab-label">Lights</span>';
        lightBtn.addEventListener('click', function(){ setActiveModule('light'); });
        if (currentModule === 'light') lightBtn.classList.add('active');
        container.appendChild(lightBtn);
    }
    if (wateringTargets.length) {
        var btn = document.createElement('button');
        btn.className = 'tab-btn';
        btn.dataset.module = 'watering';
        btn.textContent = 'Watering';
        btn.classList.toggle('active', currentModule === 'watering');
        btn.addEventListener('click', function() { setActiveModule('watering'); });
        container.appendChild(btn);
    }
}

function renderLightRooms() {
    var roomsEl = document.getElementById('light-rooms');
    var subtitleEl = document.getElementById('light-subtitle');
    if (!roomsEl) return;
    roomsEl.innerHTML = '';
    if (subtitleEl) {
        subtitleEl.textContent = lightTargets.length ? (lightTargets.length + " device(s)") : "No devices found";
    }
    if (!lightTargets.length) return;

    var groups = {};
    lightTargets.forEach(function(t){
        lightCacheKeyById[t.id] = getLightCacheKey(t);
        var room = t.room || "Unknown";
        if (!groups[room]) groups[room] = [];
        groups[room].push(t);
    });

    var template = document.getElementById('light-card-template');
    if (!template || !template.content) return;
    Object.keys(groups).sort().forEach(function(room){
        if (lightRoomFilter !== 'all' && room !== lightRoomFilter) return;
        var groupEl = document.createElement('div');
        groupEl.className = 'light-room-group';
        groupEl.dataset.room = room;
        if (lightRoomCollapsed[room]) {
            groupEl.classList.add('is-collapsed');
        }
        var headerEl = document.createElement('div');
        headerEl.className = 'light-room-header';
        var titleEl = document.createElement('div');
        titleEl.className = 'light-room-title';
        titleEl.textContent = "Room: " + room + " (" + groups[room].length + ")";
        var actionsEl = document.createElement('div');
        actionsEl.className = 'light-room-actions';
        var toggleBtn = document.createElement('button');
        toggleBtn.type = 'button';
        toggleBtn.className = 'light-room-action';
        toggleBtn.textContent = lightRoomCollapsed[room] ? 'Expand' : 'Collapse';
        toggleBtn.addEventListener('click', function() {
            lightRoomCollapsed[room] = !lightRoomCollapsed[room];
            renderLightRooms();
        });
        var allOffBtn = document.createElement('button');
        allOffBtn.type = 'button';
        allOffBtn.className = 'light-room-action';
        allOffBtn.dataset.action = 'all-off';
        allOffBtn.textContent = 'All Off';
        allOffBtn.addEventListener('click', function() {
            groups[room].forEach(function(t) { sendLightCmd('OFF', t.id); });
        });
        var allOnBtn = document.createElement('button');
        allOnBtn.type = 'button';
        allOnBtn.className = 'light-room-action';
        allOnBtn.dataset.action = 'all-on';
        allOnBtn.textContent = 'All On';
        allOnBtn.addEventListener('click', function() {
            groups[room].forEach(function(t) { sendLightCmd('ON', t.id); });
        });
        actionsEl.appendChild(toggleBtn);
        actionsEl.appendChild(allOffBtn);
        actionsEl.appendChild(allOnBtn);
        headerEl.appendChild(titleEl);
        headerEl.appendChild(actionsEl);
        groupEl.appendChild(headerEl);

        var gridEl = document.createElement('div');
        gridEl.className = 'light-room-grid';
        groups[room].forEach(function(t){
            var card = template.content.firstElementChild.cloneNode(true);
            card.dataset.id = t.id;
            card.dataset.cacheKey = lightCacheKeyById[t.id] || "";
            card.dataset.detailKey = getLightDetailKey(t);
            var title = card.querySelector('.light-device-title');
            var deviceName = card.querySelector('.light-device-name');
            var deviceHost = card.querySelector('.light-device-host');
            var deviceRoom = card.querySelector('.light-device-room');
            var deviceFw = card.querySelector('.light-device-fw');
            var toggleBtn = card.querySelector('.light-toggle-btn');
            var detailBtn = card.querySelector('.light-detail-btn');
            var detailClose = card.querySelector('.light-detail-close');
            var brightnessSlider = card.querySelector('.light-brightness-slider');
            var brightnessValues = card.querySelectorAll('.light-brightness-value');
            var brightnessFill = card.querySelector('.light-brightness-fill');
            var brightnessDown = card.querySelector('.light-brightness-step--down');
            var brightnessUp = card.querySelector('.light-brightness-step--up');
            var rgbControls = card.querySelector('.light-rgb-controls');
            var rgbSliders = card.querySelectorAll('.light-rgb-slider');
            var rgbWheel = card.querySelector('.light-color-wheel');
            var rgbExpand = card.querySelector('.light-rgb-expand');
            var presetEditBtn = card.querySelector('.light-rgb-presets-edit');
            var presetButtons = card.querySelectorAll('.light-preset-btn');
            var digitalControls = card.querySelector('.light-digital-controls');
            var digitalFillButtons = card.querySelectorAll('.light-digital-fill');
            var digitalPaletteWrap = card.querySelector('.light-digital-palettes');
            var digitalModeButtons = card.querySelectorAll('.light-digital-mode-btn');
            var digitalChaseButton = card.querySelector('.light-digital-chase');
            var digitalWipeButton = card.querySelector('.light-digital-wipe');
            var digitalPulseButton = card.querySelector('.light-digital-pulse');
            var digitalRainbowButton = card.querySelector('.light-digital-rainbow');
            var digitalStopButton = card.querySelector('.light-effect-stop');
            var effectModeButtons = card.querySelectorAll('.light-effect-mode');
            var effectDirectionButtons = card.querySelectorAll('.light-effect-direction');
            var effectButtons = card.querySelectorAll('.light-effect-btn');
            var effectSpeedSlider = card.querySelector('.light-effect-speed-slider');
            var effectSpeedValue = card.querySelector('.light-effect-speed-value');
            var cacheKey = lightCacheKeyById[t.id] || getLightCacheKey(t);
            if (t.wiring_type) {
                var wiringFromPeer = normalizeLightWiring({ type: t.wiring_type, order: t.wiring_order, count: t.wiring_count });
                lightWiringByKey[cacheKey] = wiringFromPeer;
                applyLightWiringToCard(card, wiringFromPeer);
            }
            ensureLightInitState(cacheKey);
            if (title) title.textContent = t.device_name || "Light";
            if (deviceName) deviceName.textContent = t.device_name || "Unknown";
            if (deviceHost) deviceHost.textContent = t.isLocal ? "local" : (t.host || "Unknown");
            if (deviceRoom) deviceRoom.textContent = t.room || "Unknown";
            if (deviceFw) deviceFw.textContent = t.fw || "Unknown";
            updateLightToggleInfo(card, lightWiringByKey[cacheKey] || null);
            if (toggleBtn) toggleBtn.addEventListener('click', function(){
                lightCmdInFlightById[t.id] = true;
                toggleBtn.disabled = true;
                sendLightCmd('TOGGLE', t.id);
            });
            if (brightnessSlider) {
                brightnessSlider.value = 0;
                brightnessSlider.addEventListener('change', function(e){
                    var value = parseInt(e.target.value || "0", 10);
                    if (lightBrightnessDebounceById[t.id]) {
                        clearTimeout(lightBrightnessDebounceById[t.id]);
                        lightBrightnessDebounceById[t.id] = null;
                    }
                    sendLightBrightness(t.id, value);
                });
                brightnessSlider.addEventListener('input', function(e){
                    var value = parseInt(e.target.value || "0", 10);
                    if (brightnessValues && brightnessValues.length) {
                        brightnessValues.forEach(function(el){ el.textContent = value + "%"; });
                    }
                    if (brightnessFill) updateLightBrightnessFill(brightnessFill, value, t.id);
                    updateLightStepDisabled(card, value, card.classList.contains('is-offline'));
                    updateLightToggleStatus(card, lightWiringByKey[cacheKey] || null, value);
                    queueLightBrightnessSend(t.id, value);
                });
            }
            if (brightnessDown) {
                brightnessDown.addEventListener('click', function() {
                    applyBrightnessStep(t.id, brightnessSlider, brightnessValues, -1);
                });
            }
            if (brightnessUp) {
                brightnessUp.addEventListener('click', function() {
                    applyBrightnessStep(t.id, brightnessSlider, brightnessValues, 1);
                });
            }
            if (rgbControls && rgbSliders && rgbSliders.length) {
                rgbSliders.forEach(function(slider) {
                    slider.addEventListener('input', function(e) {
                        var value = parseInt(e.target.value || "0", 10);
                        var channel = e.target.dataset.channel || '';
                        updateLightRgbLevel(t.id, channel, value);
                        var row = e.target.closest('.light-rgb-row');
                        if (row) {
                            var fill = row.querySelector('.light-rgb-fill');
                            if (fill) fill.style.width = value + "%";
                        }
                        queueLightRgbSend(t.id);
                    });
                    slider.addEventListener('change', function() {
                        if (lightRgbDebounceById[t.id]) {
                            clearTimeout(lightRgbDebounceById[t.id]);
                            lightRgbDebounceById[t.id] = null;
                        }
                        sendLightRgb(t.id);
                    });
                });
                initLightColorWheel(card, t.id);
                updateLightRgbUI(card, ensureLightRgbLevels(t.id));
            }
            if (rgbExpand) {
                rgbExpand.addEventListener('click', function() {
                    openLightWheelModal(t.id);
                });
            }
            if (presetEditBtn) {
                presetEditBtn.addEventListener('click', function() {
                    openLightSceneEditor(t.id);
                });
            }
            if (presetButtons && presetButtons.length) {
                presetButtons.forEach(function(button) {
                    attachLightPresetHandlers(button, t.id);
                });
            }
            if (digitalFillButtons && digitalFillButtons.length) {
                if (!lightDigitalColorById[t.id]) {
                    lightDigitalColorById[t.id] = { r: 128, g: 0, b: 0 };
                }
                digitalFillButtons.forEach(function(button) {
                    button.addEventListener('click', function() {
                        var color = button.dataset.color || 'r';
                        var payload = { r: 0, g: 0, b: 0, count: getDigitalCountForTarget(t.id) };
                        if (color === 'g') payload.g = 128;
                        else if (color === 'b') payload.b = 128;
                        else if (color === 'w') {
                            payload.r = 128;
                            payload.g = 128;
                            payload.b = 128;
                        } else if (color === 'ww') {
                            payload.r = 160;
                            payload.g = 120;
                            payload.b = 60;
                        } else payload.r = 128;
                        lightDigitalColorById[t.id] = { r: payload.r, g: payload.g, b: payload.b };
                        lightRgbLevelsById[t.id] = {
                            r: Math.round(payload.r / 2.55),
                            g: Math.round(payload.g / 2.55),
                            b: Math.round(payload.b / 2.55)
                        };
                        if (payload.r || payload.g || payload.b) {
                            lightRgbLastColorById[t.id] = {
                                r: lightRgbLevelsById[t.id].r,
                                g: lightRgbLevelsById[t.id].g,
                                b: lightRgbLevelsById[t.id].b
                            };
                        }
                        lightPaletteById[t.id] = '';
                        lightGradientById[t.id] = '';
                        lightDigitalOutputModeById[t.id] = 'solid';
                        markLightDigitalLocalChange(t.id);
                        applyLightSolidSelection(card, button);
                        setEffectButtonsFromRgb(card, lightDigitalColorById[t.id]);
                        updateLightRgbUI(card, lightRgbLevelsById[t.id]);
                        updateLightToggleStatusImmediate(card, t.id);
                        stopDigitalEffectThen(t.id, function() {
                            sendLightDigitalTest(t.id, payload);
                        });
                    });
                });
            }
            if (digitalPaletteWrap) {
                renderLightPaletteButtons(card, t.id);
                ensureLightPalettes(t.id);
            }
            if (digitalModeButtons && digitalModeButtons.length) {
                digitalModeButtons.forEach(function(button) {
                    button.addEventListener('click', function() {
                        setLightPaletteMode(card, t.id, button.dataset.mode || 'pattern', true);
                    });
                });
                applyLightPaletteModeSelection(card, getLightPaletteMode(t.id));
            }
            var digitalPatternButtons = card.querySelectorAll('.light-digital-pattern-btn');
            if (digitalPatternButtons && digitalPatternButtons.length) {
                digitalPatternButtons.forEach(function(button) {
                    button.addEventListener('click', function() {
                        setLightPatternStyle(card, t.id, button.dataset.pattern || 'stripes', true);
                    });
                });
                applyLightPatternStyleSelection(card, getLightPatternStyle(t.id));
            }
            if (effectModeButtons && effectModeButtons.length) {
                effectModeButtons.forEach(function(button) {
                    button.addEventListener('click', function() {
                        setLightEffectMode(card, t.id, button.dataset.mode || 'once');
                    });
                });
                setLightEffectMode(card, t.id, getLightEffectMode(t.id));
            }
            if (effectDirectionButtons && effectDirectionButtons.length) {
                effectDirectionButtons.forEach(function(button) {
                    button.addEventListener('click', function() {
                        setLightEffectDirection(card, t.id, button.dataset.direction || 'forward');
                    });
                });
                setLightEffectDirection(card, t.id, getLightEffectDirection(t.id));
            }
            if (digitalChaseButton) {
                digitalChaseButton.addEventListener('click', function() {
                    applyLightEffectSelection(card, digitalChaseButton);
                    updateEffectButtonsForTarget(card, t.id);
                    lightLastEffectById[t.id] = { type: 'chase', buttonClass: 'light-digital-chase' };
                    lightDigitalOutputModeById[t.id] = 'effect';
                    markLightDigitalLocalChange(t.id);
                    updateLightToggleStatusImmediate(card, t.id);
                    runLightEffect(card, t.id, 'chase', 'light-digital-chase');
                });
            }
            if (digitalWipeButton) {
                digitalWipeButton.addEventListener('click', function() {
                    applyLightEffectSelection(card, digitalWipeButton);
                    updateEffectButtonsForTarget(card, t.id);
                    lightLastEffectById[t.id] = { type: 'wipe', buttonClass: 'light-digital-wipe' };
                    lightDigitalOutputModeById[t.id] = 'effect';
                    markLightDigitalLocalChange(t.id);
                    updateLightToggleStatusImmediate(card, t.id);
                    runLightEffect(card, t.id, 'wipe', 'light-digital-wipe');
                });
            }
            if (digitalPulseButton) {
                digitalPulseButton.addEventListener('click', function() {
                    applyLightEffectSelection(card, digitalPulseButton);
                    updateEffectButtonsForTarget(card, t.id);
                    lightLastEffectById[t.id] = { type: 'pulse', buttonClass: 'light-digital-pulse' };
                    lightDigitalOutputModeById[t.id] = 'effect';
                    markLightDigitalLocalChange(t.id);
                    updateLightToggleStatusImmediate(card, t.id);
                    runLightEffect(card, t.id, 'pulse', 'light-digital-pulse');
                });
            }
            if (digitalRainbowButton) {
                digitalRainbowButton.addEventListener('click', function() {
                    applyLightEffectSelection(card, digitalRainbowButton);
                    updateEffectButtonsForTarget(card, t.id);
                    lightLastEffectById[t.id] = { type: 'rainbow', buttonClass: 'light-digital-rainbow' };
                    lightDigitalOutputModeById[t.id] = 'effect';
                    markLightDigitalLocalChange(t.id);
                    updateLightToggleStatusImmediate(card, t.id);
                    runLightEffect(card, t.id, 'rainbow', 'light-digital-rainbow');
                });
            }
            if (digitalStopButton) {
                digitalStopButton.addEventListener('click', function() {
                    applyLightEffectSelection(card, digitalStopButton);
                    lightLastEffectById[t.id] = { type: 'stop', buttonClass: 'light-effect-stop' };
                    lightDigitalOutputModeById[t.id] = 'solid';
                    markLightDigitalLocalChange(t.id);
                    updateLightToggleStatusImmediate(card, t.id);
                    sendLightDigitalStop(t.id);
                });
            }
            if (effectSpeedSlider && effectSpeedValue) {
                effectSpeedSlider.value = String(lightDigitalDefaultDelayMs);
                effectSpeedValue.textContent = lightDigitalDefaultDelayMs + 'ms';
                effectSpeedSlider.addEventListener('input', function() {
                    var next = parseInt(effectSpeedSlider.value || "30", 10);
                    lightDigitalDefaultDelayMs = next;
                    effectSpeedValue.textContent = next + 'ms';
                    if (lightEffectSpeedDebounceById[t.id]) {
                        clearTimeout(lightEffectSpeedDebounceById[t.id]);
                    }
                    lightEffectSpeedDebounceById[t.id] = setTimeout(function() {
                        lightEffectSpeedDebounceById[t.id] = null;
                        runLastLightEffect(card, t.id);
                    }, 120);
                });
            }
            if (detailBtn) {
                detailBtn.addEventListener('click', function() {
                    var next = !card.classList.contains('is-detail-open');
                    setLightDetailOpen(card, next);
                });
            }
            if (detailClose) {
                detailClose.addEventListener('click', function() {
                    setLightDetailOpen(card, false);
                });
            }
            if (brightnessValues && brightnessValues.length) {
                brightnessValues.forEach(function(el){ el.textContent = "0%"; });
            }
            updateLightStepDisabled(card, 0, false);
            if (brightnessFill) updateLightBrightnessFill(brightnessFill, 0, t.id);
            updateLightLoading(card, cacheKey);
            gridEl.appendChild(card);
            setLightDetailOpen(card, loadLightDetailOpen(card.dataset.detailKey || cacheKey));
            updateLightCardState(
                t.id,
                '',
                'Ready',
                0,
                { skipLastSeen: true }
            );
            var wiring = getLightWiringForTarget(t.id);
            if (wiring) {
                applyLightWiringToCard(card, wiring);
            }
            ensureLightWiring(t);
            var infoBtn = card.querySelector('.light-info-btn');
            if (infoBtn) {
                infoBtn.addEventListener('click', function() {
                    card.classList.toggle('is-info-open');
                });
            }
        });
        groupEl.appendChild(gridEl);
        roomsEl.appendChild(groupEl);
    });
    updateLightStatusPill();
    updateLightRoomActionStates();
}

function renderLightFilters() {
    var filtersEl = document.getElementById('light-filters');
    if (!filtersEl) return;
    filtersEl.innerHTML = '';
    if (!lightTargets.length) return;

    var counts = {};
    lightTargets.forEach(function(t){
        var room = t.room || "Unknown";
        counts[room] = (counts[room] || 0) + 1;
    });
    if (lightRoomFilter !== 'all' && !counts[lightRoomFilter]) {
        lightRoomFilter = 'all';
    }
    var rooms = Object.keys(counts).sort();
    var allBtn = document.createElement('button');
    allBtn.type = 'button';
    allBtn.className = 'light-filter-chip' + (lightRoomFilter === 'all' ? ' active' : '');
    allBtn.textContent = 'All (' + lightTargets.length + ')';
    allBtn.addEventListener('click', function() {
        lightRoomFilter = 'all';
        renderLightFilters();
        renderLightRooms();
    });
    filtersEl.appendChild(allBtn);
    rooms.forEach(function(room){
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'light-filter-chip' + (lightRoomFilter === room ? ' active' : '');
        btn.textContent = room + ' (' + counts[room] + ')';
        btn.addEventListener('click', function() {
            lightRoomFilter = room;
            renderLightFilters();
            renderLightRooms();
        });
        filtersEl.appendChild(btn);
    });
}

function addLocalPeers(localInfo) {
    var localRoles = roles.slice();
    var deviceName = "Local";
    var room = "Local";
    var host = "";
    var infoRoles = "";
    if (localInfo) {
        if (typeof localInfo.roles === "string") infoRoles = localInfo.roles;
        if (!infoRoles && typeof localInfo.role === "string") infoRoles = localInfo.role;
        if (infoRoles) {
            localRoles = infoRoles.split(',').filter(Boolean);
        }
        deviceName = localInfo.device_name || deviceName;
        room = localInfo.room || room;
        host = localInfo.host || host;
    }
    localRoles.forEach(function(role){
        peerList.push({
            host: host,
            device_name: deviceName,
            room: room,
            fw: (localInfo && localInfo.fw) ? localInfo.fw : UI_BUILD_TAG,
            type: role,
            model: (localInfo && localInfo.model) ? localInfo.model : "local",
            wiring_type: (localInfo && localInfo.wiring_type) ? localInfo.wiring_type : "",
            wiring_order: (localInfo && localInfo.wiring_order) ? localInfo.wiring_order : "",
            outlets: localInfo && localInfo.outlets || 0,
            wiring_count: (localInfo && localInfo.wiring_count) ? localInfo.wiring_count : 0,
            roles: [role],
            isLocal: true
        });
    });
}

function setRefreshStatus(message, isError) {
    var el = document.getElementById('light-refresh-status');
    if (!el) return;
    if (!message) {
        el.textContent = '';
        el.classList.remove('error');
        return;
    }
    el.textContent = message;
    el.classList.toggle('error', !!isError);
    if (refreshStatusTimerId) clearTimeout(refreshStatusTimerId);
    refreshStatusTimerId = setTimeout(function() {
        el.textContent = '';
        el.classList.remove('error');
    }, 4000);
}

function refreshPeersInternal(opts) {
    opts = opts || {};
    if (opts.manual) {
        var now = Date.now();
        if (refreshInFlight || (now - lastManualRefreshTs) < refreshCooldownMs) {
            setRefreshStatus('Please wait...', true);
            return;
        }
        refreshInFlight = true;
        lastManualRefreshTs = now;
        setRefreshStatus('Refreshing...');
        if (opts.force) {
            lightRenderKey = '';
        }
    }
    var controller = new AbortController();
    var abortTimerId = setTimeout(function() { controller.abort(); }, 3000);
    var lookupHosts = [];

    fetch('/rpc/Peer.Lookup', { signal: controller.signal })
        .then(function(resp){ return resp.json(); })
        .then(function(list){
        if (peerLogEnabled) {
            console.log("Peer.Lookup response", list || []);
        }
            peerList = [];

            if (Array.isArray(list)) {
                list.forEach(function(p){
                    var h = normalizePeerHost(p);
                    if (h) lookupHosts.push(h);
                    var peer = {
                        host: h,
                        ip: p.ip || "",
                        device_name: p.device_name || p.host || h,
                        room: p.room || "Unknown",
                        fw: p.fw || "",
                        type: p.type || "",
                        model: p.model || "",
                        wiring_type: p.wiring_type || "",
                        wiring_order: p.wiring_order || "",
                        outlets: p.outlets || 0,
                        wiring_count: p.wiring_count || 0,
                        roles: (p.roles ? p.roles.split(',').filter(Boolean) : [])
                    };
                    peerList.push(peer);
                });
            }

            return fetch('/rpc/Peer.Discover', { signal: controller.signal })
                .then(function(resp){ return resp.json(); })
                .catch(function(){
                    return null;
                })
                .then(function(localInfo){
                    // Add local roles as pseudo-peers for per-device tabs/tiles.
                    addLocalPeers(localInfo);
                });

        })
        .then(function(){
            autoPeerHosts = lookupHosts;
            var mergedCache = mergePeerCache(peerList);
            if (mergedCache.length) {
                peerList = mergedCache.map(cacheEntryToPeer).filter(Boolean);
            }
            buildTargetsFromPeers();
            ensureActiveModule();
            updateTabVisibility();
            if (hasLocalRole('light') && !lightWiringLoaded) {
                loadLightWiring();
            }
            var nextLightRenderKey = lightTargets.map(getLightCacheKey).sort().join(';');
            if (nextLightRenderKey !== lightRenderKey) {
                lightRenderKey = nextLightRenderKey;
                renderLightRooms();
                pollLightStatus();
            }
            renderLightFilters();
            updateBedTargetLabel();
            if (peerLogEnabled) {
                console.log("Peer poll result", { manualPeers: peerHosts, autoPeers: autoPeerHosts, bedTargets: bedTargets, lightTargets: lightTargets });
                logUiEvent("Peers: beds=" + bedTargets.length + " lights=" + lightTargets.length);
            }
            if (opts.manual) {
                setRefreshStatus('Found ' + (bedTargets.length + lightTargets.length + wateringTargets.length) + ' peer(s)');
            }
        })
        .catch(function(err){
            if (err && err.name === 'AbortError') {
                if (opts.manual) {
                    setRefreshStatus('Refresh timed out', true);
                    showToast('Refresh timed out', 1800);
                }
                applyCachedPeers();
                if (opts.manual) {
                    setRefreshStatus('Using cached peers', true);
                }
                return;
            }
            console.error("Peer poll error", err);
            applyCachedPeers();
            if (opts.manual) {
                setRefreshStatus('Using cached peers', true);
            }
        })
        .finally(function() {
            clearTimeout(abortTimerId);
            if (opts.manual) {
                refreshInFlight = false;
            }
        });
}

// Expose helpers immediately so console can call them
window.refreshPeers = function() { refreshPeersInternal({ manual: true, force: true }); };
window.setPeerHosts = setPeerHosts;
window.logPeers = function() {
    fetch('/rpc/Peer.Lookup').then(function(r){ return r.json(); }).then(function(list){
        console.log("Peer.Lookup direct", list);
    }).catch(function(err){ console.error("Peer.Lookup error", err); });
};

var pressStartTime = 0;
var activeCommand = "";
var presetTimerId = null; 
var presetData = {}; 
var currentLiveHeadMs = 0; 
var currentLiveFootMs = 0; 
var modalCurrentSlot = 'zg'; 
var currentStyle = 'style-b';
// The bed and the other devices each keep their own choice on this phone.
var STYLES = { 'style-b': 'Olive Outline', 'style-c': 'Circular Minimal', 'style-a': 'Classic' };
var BED_LOOKS = { circular: 'Circular Minimal', bedroom: 'Bedroom', turntable: 'Turntable' };
var bedLook = localStorage.getItem('bedLook');
if (!BED_LOOKS[bedLook]) bedLook = 'circular';
var brandingData = null;
var currentBrandKey = 'homeyantric';
function hasLocalRole(r) { return roles.indexOf(r) !== -1; }
function isRoleAvailable(r) {
    if (r === 'bed') return bedTargets.length > 0;
    if (r === 'light') return lightTargets.length > 0;
    return hasLocalRole(r);
}
var currentModule = hasLocalRole('bed') ? 'bed:local' : (hasLocalRole('watering') ? 'watering' : (hasLocalRole('light') ? 'light' : 'bed:local'));
var lightPollTimer = null;
var lastStatusOkTs = Date.now();
var offlineThresholdMs = 5000;
var offlineShown = false;
var lastConnectedText = "";
var holdThresholdMs = 400;
var holdPressStartTs = 0;
var holdActive = false;
var stopBtnEl = null;
var activeMotionBtn = null;
var activeMotionCmd = null;
var lastPointerType = '';
var lastPointerTime = 0;
var duplicatePointerWindowMs = 600;
var lightLastSeenById = {};
var lightCacheKeyById = {};
var lightRenderKey = "";
var lightLastKnownStateById = {};
var lightLastKnownBrightnessById = {};
var lightOfflineThresholdMs = 20000;

function getLightOfflineThresholdMs() {
    return document.hidden ? Math.max(lightOfflineThresholdMs, 60000) : lightOfflineThresholdMs;
}
var lightStatusTimeoutMs = 3000;
var lightStateStreakById = {};
var lightRoomFilter = 'all';
var lightRoomCollapsed = {};
var lightBrightnessDebounceById = {};
var lightBrightnessLastSentById = {};
var lightRgbDebounceById = {};
var lightRgbLastSentById = {};
var lightCmdInFlightById = {};
var lightWiringByKey = {};
var lightRgbLevelsById = {};
var lightRgbLastColorById = {};
var lightRgbWheelActiveById = {};
var lightRgbHueById = {};
var lightRgbSatById = {};
var lightInitStateByKey = {};
var lightRgbLoadedById = {};
var lightSaveIndicatorTimersByKey = {};
var lightSaveStateByKey = {};
var lightPresetsById = {};
var lightPresetFetchInFlightById = {};
var lightPresetFetchTsById = {};
var lightPresetStaleMs = 5 * 60 * 1000;
var lightWiringFetchInFlightByKey = {};
var lightWiringFetchTsByKey = {};
var lightWiringStaleMs = 5 * 60 * 1000;
var lightControlsLocked = false;
var lightUiLockTimer = null;
var lightUiLockMs = 250;
var lightWiringLoaded = false;
var lightWiringConfigured = null;
var lightDigitalColorById = {};
var lightDigitalDefaultCount = 90;
var lightDigitalDefaultSteps = 90;
var lightDigitalDefaultDelayMs = 30;
var lightRainbowStepFactor = 0.8;
var lightDigitalSyncHoldoffMs = 2500;
var lightDigitalSyncHoldoffUntilById = {};
var lightEffectModeById = {};
var lightEffectDirectionById = {};
var lightLastEffectById = {};
var lightEffectRequestById = {};
var lightEffectRequestWindowMs = 500;
var lightDigitalOutputModeById = {};
var lightPaletteModeById = {};
var lightPatternStyleById = {};
var lightPaletteById = {};
var lightGradientById = {};
var lightEffectSpeedDebounceById = {};
var lightPaletteDefaults = [
    { key: 'sunset', name: 'Sunset', colors: [{ r: 249, g: 115, b: 22 }, { r: 251, g: 191, b: 36 }, { r: 236, g: 72, b: 153 }, { r: 124, g: 58, b: 237 }] },
    { key: 'ocean', name: 'Ocean', colors: [{ r: 34, g: 211, b: 238 }, { r: 59, g: 130, b: 246 }, { r: 30, g: 64, b: 175 }, { r: 15, g: 23, b: 42 }] },
    { key: 'forest', name: 'Forest', colors: [{ r: 6, g: 95, b: 70 }, { r: 22, g: 163, b: 74 }, { r: 132, g: 204, b: 22 }, { r: 250, g: 204, b: 21 }] },
    { key: 'ember', name: 'Ember', colors: [{ r: 220, g: 38, b: 38 }, { r: 249, g: 115, b: 22 }, { r: 251, g: 146, b: 60 }, { r: 254, g: 215, b: 170 }] },
    { key: 'rainbow', name: 'Rainbow', colors: [{ r: 239, g: 68, b: 68 }, { r: 249, g: 115, b: 22 }, { r: 250, g: 204, b: 21 }, { r: 34, g: 197, b: 94 }] },
    { key: 'dusk', name: 'Dusk', colors: [{ r: 15, g: 23, b: 42 }, { r: 30, g: 41, b: 59 }, { r: 99, g: 102, b: 241 }, { r: 244, g: 114, b: 182 }] },
    { key: 'fire', name: 'Fire', colors: [{ r: 239, g: 68, b: 68 }, { r: 249, g: 115, b: 22 }, { r: 250, g: 204, b: 21 }, { r: 254, g: 215, b: 170 }] },
    { key: 'ice', name: 'Ice', colors: [{ r: 56, g: 189, b: 248 }, { r: 125, g: 211, b: 252 }, { r: 224, g: 242, b: 254 }, { r: 186, g: 230, b: 253 }] }
];
var lightPaletteListById = {};
var lightPaletteFetchInFlightById = {};
var lightPaletteFetchTsById = {};
var lightPaletteStaleMs = 5 * 60 * 1000;
var lightDetailOpenByKey = {};

function markLightDigitalLocalChange(targetId, holdoffMs) {
    if (!targetId) return;
    var delay = (typeof holdoffMs === 'number') ? holdoffMs : lightDigitalSyncHoldoffMs;
    lightDigitalSyncHoldoffUntilById[targetId] = Date.now() + delay;
}

function shouldSkipLightDigitalSync(targetId) {
    if (!targetId) return false;
    var until = lightDigitalSyncHoldoffUntilById[targetId] || 0;
    return Date.now() < until;
}

function getLightDetailStorageKey(detailKey) {
    return 'lightDetailOpen:' + detailKey;
}

function loadLightDetailOpen(detailKey) {
    if (!detailKey) return false;
    if (typeof lightDetailOpenByKey[detailKey] === 'boolean') {
        return lightDetailOpenByKey[detailKey];
    }
    try {
        var value = localStorage.getItem(getLightDetailStorageKey(detailKey));
        lightDetailOpenByKey[detailKey] = value === '1';
    } catch (_) {
        lightDetailOpenByKey[detailKey] = false;
    }
    return lightDetailOpenByKey[detailKey];
}

function persistLightDetailOpen(detailKey, open) {
    if (!detailKey) return;
    lightDetailOpenByKey[detailKey] = !!open;
    try {
        localStorage.setItem(getLightDetailStorageKey(detailKey), open ? '1' : '0');
    } catch (_) {}
}

function setLightDetailOpen(card, open) {
    if (!card) return;
    var detailKey = card.dataset.detailKey || card.dataset.cacheKey || card.dataset.id || '';
    if (!detailKey) return;
    card.classList.toggle('is-detail-open', !!open);
    persistLightDetailOpen(detailKey, !!open);
}
var LIGHT_WIRING_OPTIONS = [
    { type: '2wire-dim', label: '2-wire Dimmable (single)', terminals: 'V+ / CH1', channels: 1, uiMode: 'single' },
    { type: '2wire-cct-tied', label: '2-wire CCT (tied warm/cool)', terminals: 'V+ / CH1 (CW+WW)', channels: 1, uiMode: 'single' },
    { type: '3wire-cct', label: '3-wire CCT (warm + cool)', terminals: 'V+ / CH1 (CW) / CH2 (WW)', channels: 2, uiMode: 'cct' },
    { type: '4wire-rgb', label: '4-wire RGB', terminals: 'V+ / CH1 (R) / CH2 (G) / CH3 (B)', channels: 3, uiMode: 'rgb' },
    { type: 'digital-strip', label: 'Digital Addressable Strip', terminals: '5V / DATA / GND', channels: 1, uiMode: 'digital' },
    { type: '5wire-rgbw', label: '5-wire RGBW', terminals: 'V+ / CH1 (R) / CH2 (G) / CH3 (B) / CH4 (W)', channels: 4, uiMode: 'rgbw' },
    { type: '6wire-rgbcw', label: '6-wire RGB + CW + WW', terminals: 'V+ / CH1 (R) / CH2 (G) / CH3 (B) / CH4 (CW) / CH5 (WW)', channels: 5, uiMode: 'rgbcw' },
    { type: 'generic-6ch', label: 'Generic multi-channel (5 outputs)', terminals: 'V+ / CH1 / CH2 / CH3 / CH4 / CH5', channels: 5, uiMode: 'multi-channel' }
];
var LIGHT_WIRING_ORDER_OPTIONS = [
    { value: 'RGB', label: 'RGB' },
    { value: 'GRB', label: 'GRB' }
];
function getDigitalColorForTarget(targetId) {
    var rgb = lightRgbLevelsById[targetId];
    if (rgb) {
        return {
            r: Math.round(Math.max(0, Math.min(100, rgb.r)) * 2.55),
            g: Math.round(Math.max(0, Math.min(100, rgb.g)) * 2.55),
            b: Math.round(Math.max(0, Math.min(100, rgb.b)) * 2.55)
        };
    }
    return lightDigitalColorById[targetId] || { r: 128, g: 0, b: 0 };
}
function getDigitalCountForTarget(targetId) {
    var wiring = getLightWiringForTarget(targetId);
    var count = wiring && wiring.uiMode === 'digital' ? normalizeWiringCount(wiring.count) : 0;
    return count || lightDigitalDefaultCount;
}

function lockLightUi(ms) {
    if (!document.body) return;
    var duration = (typeof ms === 'number' && ms > 0) ? ms : lightUiLockMs;
    document.body.classList.add('light-ui-locked');
    if (lightUiLockTimer) {
        clearTimeout(lightUiLockTimer);
    }
    lightUiLockTimer = setTimeout(function() {
        document.body.classList.remove('light-ui-locked');
        lightUiLockTimer = null;
    }, duration);
}
function getLightEffectMode(targetId) {
    return lightEffectModeById[targetId] || 'loop';
}
function getLightEffectDirection(targetId) {
    return lightEffectDirectionById[targetId] || 'pingpong';
}
function setLightEffectMode(card, targetId, mode, runEffect) {
    lightEffectModeById[targetId] = mode;
    if (!card) return;
    var buttons = card.querySelectorAll('.light-effect-mode');
    buttons.forEach(function(btn) {
        btn.classList.toggle('is-active', btn.dataset.mode === mode);
    });
    if (runEffect !== false) {
        lockLightUi();
        runLastLightEffect(card, targetId);
    }
}
function setLightEffectDirection(card, targetId, direction, runEffect) {
    lightEffectDirectionById[targetId] = direction;
    if (!card) return;
    var buttons = card.querySelectorAll('.light-effect-direction');
    buttons.forEach(function(btn) {
        btn.classList.toggle('is-active', btn.dataset.direction === direction);
    });
    if (runEffect !== false) {
        lockLightUi();
        runLastLightEffect(card, targetId);
    }
}
function applyLightEffectSelection(card, button) {
    if (!card) return;
    var buttons = card.querySelectorAll('.light-effect-btn');
    buttons.forEach(function(btn) {
        btn.classList.toggle('is-selected', btn === button);
    });
}

function getEffectButtonClass(type) {
    if (type === 'chase') return 'light-digital-chase';
    if (type === 'wipe') return 'light-digital-wipe';
    if (type === 'pulse') return 'light-digital-pulse';
    if (type === 'rainbow') return 'light-digital-rainbow';
    if (type === 'stop') return 'light-effect-stop';
    return '';
}
function applyLightPaletteSelection(card, button) {
    if (!card) return;
    var buttons = card.querySelectorAll('.light-digital-palette');
    buttons.forEach(function(btn) {
        btn.classList.toggle('is-selected', btn === button);
    });
}
function applyLightGradientSelection(card, button) {
    if (!card) return;
    var buttons = card.querySelectorAll('.light-digital-gradient');
    buttons.forEach(function(btn) {
        btn.classList.toggle('is-selected', btn === button);
    });
}
function applyLightSolidSelection(card, button) {
    if (!card) return;
    var buttons = card.querySelectorAll('.light-digital-fill');
    buttons.forEach(function(btn) {
        btn.classList.toggle('is-selected', btn === button);
    });
}
function applyLightPaletteModeSelection(card, mode) {
    if (!card) return;
    var buttons = card.querySelectorAll('.light-digital-mode-btn');
    buttons.forEach(function(btn) {
        btn.classList.toggle('is-active', btn.dataset.mode === mode);
    });
    var patternWrap = card.querySelector('.light-digital-pattern');
    if (patternWrap) {
        patternWrap.classList.toggle('hidden', mode !== 'pattern');
    }
}
function getLightPaletteMode(targetId) {
    var mode = lightPaletteModeById[targetId] || 'pattern';
    if (mode !== 'gradient' && mode !== 'scroll' && mode !== 'morph' && mode !== 'sweep' && mode !== 'pattern') mode = 'pattern';
    return mode;
}
function setLightPaletteMode(card, targetId, mode, applySelection) {
    if (!targetId) return;
    var next = (mode === 'gradient' || mode === 'scroll' || mode === 'morph' || mode === 'sweep' || mode === 'pattern') ? mode : 'pattern';
    lightPaletteModeById[targetId] = next;
    if (card) applyLightPaletteModeSelection(card, next);
    if (applySelection) {
        applySelectedPaletteMode(card, targetId);
    }
}
function applyLightPatternStyleSelection(card, style) {
    if (!card) return;
    var buttons = card.querySelectorAll('.light-digital-pattern-btn');
    buttons.forEach(function(btn) {
        btn.classList.toggle('is-active', btn.dataset.pattern === style);
    });
}
function getLightPatternStyle(targetId) {
    var style = lightPatternStyleById[targetId] || 'stripes';
    if (style !== 'blocks' && style !== 'mirror') style = 'stripes';
    return style;
}
function setLightPatternStyle(card, targetId, style, applySelection) {
    if (!targetId) return;
    var next = (style === 'blocks' || style === 'mirror') ? style : 'stripes';
    lightPatternStyleById[targetId] = next;
    if (card) applyLightPatternStyleSelection(card, next);
    if (applySelection) {
        applySelectedPaletteMode(card, targetId);
    }
}
function applySelectedPaletteMode(card, targetId) {
    if (!card || !targetId) return;
    var paletteKey = lightPaletteById[targetId] || '';
    if (!paletteKey) return;
    var list = getLightPaletteList(targetId);
    var palette = findPaletteByKey(list, paletteKey);
    if (!palette) return;
    var mode = getLightPaletteMode(targetId);
    if (mode === 'pattern') {
        var patternStyle = getLightPatternStyle(targetId);
        stopDigitalEffectThen(targetId, function() {
            sendLightDigitalPalette(targetId, {
                name: palette.name,
                colors: palette.colors,
                count: getDigitalCountForTarget(targetId),
                pattern_style: patternStyle
            });
        });
        return;
    }
    if (mode === 'gradient') {
        stopDigitalEffectThen(targetId, function() {
            sendLightDigitalGradient(targetId, {
                name: palette.name,
                colors: palette.colors,
                count: getDigitalCountForTarget(targetId)
            });
        });
        return;
    }
    if (mode === 'scroll') {
        var count = getDigitalCountForTarget(targetId);
        var steps = Math.min(lightDigitalDefaultSteps, count);
        var payload = withLightEffectOptions(targetId, {
            name: palette.name,
            colors: palette.colors,
            count: count,
            steps: steps,
            delay_ms: lightDigitalDefaultDelayMs
        });
        stopDigitalEffectThen(targetId, function() {
            sendLightDigitalScroll(targetId, payload);
        });
        return;
    }
    if (mode === 'morph') {
        var morphCount = getDigitalCountForTarget(targetId);
        var morphSteps = Math.min(lightDigitalDefaultSteps, morphCount);
        var morphPayload = withLightEffectOptions(targetId, {
            name: palette.name,
            colors: palette.colors,
            count: morphCount,
            steps: morphSteps,
            delay_ms: lightDigitalDefaultDelayMs
        });
        stopDigitalEffectThen(targetId, function() {
            sendLightDigitalMorph(targetId, morphPayload);
        });
        return;
    }
    if (mode === 'sweep') {
        var sweepCount = getDigitalCountForTarget(targetId);
        var sweepSteps = Math.min(lightDigitalDefaultSteps, sweepCount);
        var sweepPayload = withLightEffectOptions(targetId, {
            name: palette.name,
            colors: palette.colors,
            count: sweepCount,
            steps: sweepSteps,
            delay_ms: lightDigitalDefaultDelayMs
        });
        stopDigitalEffectThen(targetId, function() {
            sendLightDigitalSweep(targetId, sweepPayload);
        });
    }
}

function syncLightDigitalStatusFromResponse(targetId, res) {
    if (!targetId || !res) return;
    var card = document.querySelector('.light-card--device[data-id="' + targetId + '"]');
    if (!card) return;
    var snap = (res.digital_state && typeof res.digital_state === 'object') ? res.digital_state : null;
    var mode = (snap && snap.mode) ? snap.mode : (res.digital_mode || res.output_mode || '');
    var effectType = ((snap && snap.effect) ? snap.effect : res.effect || '').toLowerCase();
    var effectMode = (snap && snap.effect_mode) ? snap.effect_mode : (res.effect_mode || '');
    var effectDirection = (snap && snap.effect_direction) ? snap.effect_direction : (res.effect_direction || '');
    var paletteName = (snap && snap.palette) ? snap.palette : (res.palette || '');
    var patternStyle = (snap && snap.pattern_style) ? snap.pattern_style : (res.pattern_style || '');
    var solidR = (snap && typeof snap.r === 'number') ? snap.r : res.r;
    var solidG = (snap && typeof snap.g === 'number') ? snap.g : res.g;
    var solidB = (snap && typeof snap.b === 'number') ? snap.b : res.b;

    if (mode === 'palette') mode = 'pattern';
    if (mode) {
        lightDigitalOutputModeById[targetId] = mode;
    }

    if (effectMode) {
        setLightEffectMode(card, targetId, effectMode, false);
    }
    if (effectDirection) {
        setLightEffectDirection(card, targetId, effectDirection, false);
    }

    if (mode === 'effect' && effectType && effectType !== 'palette') {
        var buttonClass = getEffectButtonClass(effectType);
        if (buttonClass) {
            var btn = card.querySelector('.' + buttonClass);
            if (btn) applyLightEffectSelection(card, btn);
            lightLastEffectById[targetId] = { type: effectType, buttonClass: buttonClass };
        }
    }

    if (mode === 'pattern' && paletteName) {
        var list = getLightPaletteList(targetId);
        var paletteKey = normalizePaletteKey(paletteName);
        var palette = findPaletteByKey(list, paletteKey);
        if (!palette) {
            palette = list.find(function(p){ return p.name === paletteName; }) || null;
            if (palette) paletteKey = palette.key;
        }
        if (palette && paletteKey) {
            lightPaletteById[targetId] = paletteKey;
            lightGradientById[targetId] = '';
            lightPaletteModeById[targetId] = 'pattern';
            if (patternStyle) {
                lightPatternStyleById[targetId] = patternStyle;
            }
            var buttons = card.querySelectorAll('.light-digital-palette');
            buttons.forEach(function(btn) {
                if (btn.dataset.palette === paletteKey) {
                    applyLightPaletteSelection(card, btn);
                }
            });
            updateEffectButtonsFromPalette(card, paletteKey);
            applyLightPaletteModeSelection(card, 'pattern');
            if (patternStyle) applyLightPatternStyleSelection(card, getLightPatternStyle(targetId));
        }
    }
    if (mode === 'gradient' && paletteName) {
        var gradientList = getLightPaletteList(targetId);
        var gradientKey = normalizePaletteKey(paletteName);
        var gradient = findPaletteByKey(gradientList, gradientKey);
        if (!gradient) {
            gradient = gradientList.find(function(p){ return p.name === paletteName; }) || null;
            if (gradient) gradientKey = gradient.key;
        }
        if (gradient && gradientKey) {
            lightGradientById[targetId] = gradientKey;
            lightPaletteById[targetId] = gradientKey;
            lightPaletteModeById[targetId] = 'gradient';
            var gradientButtons = card.querySelectorAll('.light-digital-palette');
            gradientButtons.forEach(function(btn) {
                if (btn.dataset.palette === gradientKey) {
                    applyLightPaletteSelection(card, btn);
                }
            });
            updateEffectButtonsFromPalette(card, gradientKey);
            applyLightPaletteModeSelection(card, 'gradient');
        }
    }
    if ((mode === 'scroll' || mode === 'morph' || mode === 'sweep') && paletteName) {
        var scrollList = getLightPaletteList(targetId);
        var scrollKey = normalizePaletteKey(paletteName);
        var scrollPalette = findPaletteByKey(scrollList, scrollKey);
        if (!scrollPalette) {
            scrollPalette = scrollList.find(function(p){ return p.name === paletteName; }) || null;
            if (scrollPalette) scrollKey = scrollPalette.key;
        }
        if (scrollPalette && scrollKey) {
            lightPaletteById[targetId] = scrollKey;
            lightGradientById[targetId] = '';
            lightPaletteModeById[targetId] = mode;
            var scrollButtons = card.querySelectorAll('.light-digital-palette');
            scrollButtons.forEach(function(btn) {
                if (btn.dataset.palette === scrollKey) {
                    applyLightPaletteSelection(card, btn);
                }
            });
            updateEffectButtonsFromPalette(card, scrollKey);
            applyLightPaletteModeSelection(card, mode);
        }
    }

    if (typeof solidR === 'number' && typeof solidG === 'number' && typeof solidB === 'number') {
        if (mode !== 'solid' && solidR === 0 && solidG === 0 && solidB === 0 && lightRgbLastColorById[targetId]) {
            solidR = lightRgbLastColorById[targetId].r;
            solidG = lightRgbLastColorById[targetId].g;
            solidB = lightRgbLastColorById[targetId].b;
        }
        var rgb = {
            r: Math.round(Math.max(0, Math.min(100, solidR)) * 2.55),
            g: Math.round(Math.max(0, Math.min(100, solidG)) * 2.55),
            b: Math.round(Math.max(0, Math.min(100, solidB)) * 2.55)
        };
        lightRgbLevelsById[targetId] = {
            r: Math.max(0, Math.min(100, solidR)),
            g: Math.max(0, Math.min(100, solidG)),
            b: Math.max(0, Math.min(100, solidB))
        };
        lightRgbLastColorById[targetId] = {
            r: lightRgbLevelsById[targetId].r,
            g: lightRgbLevelsById[targetId].g,
            b: lightRgbLevelsById[targetId].b
        };
        lightDigitalColorById[targetId] = rgb;
        if (mode === 'solid') {
            lightPaletteById[targetId] = '';
            lightGradientById[targetId] = '';
            setEffectButtonsFromRgb(card, rgb);
        }
        updateLightRgbUI(card, lightRgbLevelsById[targetId]);
    }
    var wiring = getLightWiringForTarget(targetId);
    if (wiring) {
        updateLightToggleStatus(card, wiring, lightLastKnownBrightnessById[targetId]);
    }
}
function withLightEffectOptions(targetId, payload) {
    var next = payload || {};
    next.mode = getLightEffectMode(targetId);
    next.direction = getLightEffectDirection(targetId);
    return next;
}
function runLastLightEffect(card, targetId) {
    var last = lightLastEffectById[targetId];
    if (!last || !last.type || last.type === 'stop') return;
    if (last.type === 'palette') {
        applySelectedPaletteMode(card, targetId);
        return;
    }
    runLightEffect(card, targetId, last.type, last.buttonClass);
}
function runLightEffect(card, targetId, type, buttonClass, force) {
    if (!targetId || !type || type === 'stop') return;
    lockLightUi();
    var color = getDigitalColorForTarget(targetId);
    var count = getDigitalCountForTarget(targetId);
    var steps = Math.min(lightDigitalDefaultSteps, count);
    if (type === 'rainbow') {
        steps = Math.max(1, Math.floor(count * lightRainbowStepFactor));
    }
    var payload = withLightEffectOptions(targetId, {
        count: count,
        steps: steps,
        delay_ms: lightDigitalDefaultDelayMs
    });
    var requestKey = [
        type,
        payload.count,
        payload.steps,
        payload.delay_ms,
        payload.mode,
        payload.direction,
        payload.r || 0,
        payload.g || 0,
        payload.b || 0
    ].join('|');
    var lastReq = lightEffectRequestById[targetId];
    var now = Date.now();
    if (!force && lastReq && lastReq.key === requestKey && (now - lastReq.ts) < lightEffectRequestWindowMs) {
        return;
    }
    lightEffectRequestById[targetId] = { key: requestKey, ts: now };
    if (buttonClass && card) {
        var btn = card.querySelector('.' + buttonClass);
        if (btn) applyLightEffectSelection(card, btn);
    }
    if (type === 'chase') {
        payload.r = color.r;
        payload.g = color.g;
        payload.b = color.b;
        sendLightDigitalChase(targetId, payload);
        return;
    }
    if (type === 'wipe') {
        payload.r = color.r;
        payload.g = color.g;
        payload.b = color.b;
        sendLightDigitalWipe(targetId, payload);
        return;
    }
    if (type === 'pulse') {
        payload.r = color.r;
        payload.g = color.g;
        payload.b = color.b;
        sendLightDigitalPulse(targetId, payload);
        return;
    }
    if (type === 'rainbow') {
        sendLightDigitalRainbow(targetId, payload);
    }
}
function clampByte(value) {
    return Math.max(0, Math.min(255, value));
}
function adjustColorComponent(value, delta) {
    return clampByte(Math.round(value + delta));
}
function gradientFromRgb(r, g, b) {
    var r1 = adjustColorComponent(r, -40);
    var g1 = adjustColorComponent(g, -40);
    var b1 = adjustColorComponent(b, -40);
    var r2 = adjustColorComponent(r, 40);
    var g2 = adjustColorComponent(g, 40);
    var b2 = adjustColorComponent(b, 40);
    return 'linear-gradient(135deg, rgb(' + r1 + ',' + g1 + ',' + b1 + ') 0%, rgb(' + r2 + ',' + g2 + ',' + b2 + ') 100%)';
}
function normalizePaletteKey(name) {
    if (!name) return '';
    return String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}
function sanitizePaletteName(name, fallback) {
    if (!name) return fallback || '';
    var cleaned = String(name).replace(/[^ -~]+/g, '').trim();
    if (!cleaned) return fallback || '';
    if (cleaned.length > 24) cleaned = cleaned.slice(0, 24);
    return cleaned;
}
function getLightPaletteList(targetId) {
    return lightPaletteListById[targetId] || lightPaletteDefaults;
}
function paletteGradientFromColors(colors) {
    if (!colors || colors.length < 2) return '';
    var stops = colors.map(function(c) {
        return 'rgb(' + c.r + ',' + c.g + ',' + c.b + ')';
    });
    return 'linear-gradient(120deg, ' + stops.join(', ') + ')';
}
function findPaletteByKey(list, key) {
    if (!list || !list.length) return null;
    for (var i = 0; i < list.length; i++) {
        if (list[i].key === key) return list[i];
    }
    return null;
}
function gradientFromPalette(targetId, key) {
    var list = getLightPaletteList(targetId);
    var palette = findPaletteByKey(list, key);
    if (!palette) return '';
    return paletteGradientFromColors(palette.colors);
}
function getContrastTextColor(rgb) {
    if (!rgb) return '#e8f2d7';
    var luminance = (0.2126 * rgb.r + 0.7152 * rgb.g + 0.0722 * rgb.b) / 255;
    return luminance > 0.6 ? '#0b0f0a' : '#f8fafc';
}
function averagePaletteColor(colors) {
    if (!Array.isArray(colors) || !colors.length) return null;
    var total = colors.reduce(function(acc, c) {
        acc.r += c.r || 0;
        acc.g += c.g || 0;
        acc.b += c.b || 0;
        return acc;
    }, { r: 0, g: 0, b: 0 });
    return {
        r: Math.round(total.r / colors.length),
        g: Math.round(total.g / colors.length),
        b: Math.round(total.b / colors.length)
    };
}
function setEffectButtonsBackground(card, gradient, fg) {
    if (!card || !gradient) return;
    var buttons = card.querySelectorAll('.light-effect-btn.light-effect-dynamic');
    buttons.forEach(function(btn) {
        btn.style.setProperty('--effect-bg', gradient);
        if (fg) {
            btn.style.setProperty('--effect-fg', fg);
        } else {
            btn.style.removeProperty('--effect-fg');
        }
    });
}
function setEffectButtonsFromRgb(card, rgb) {
    if (!rgb || !card) return;
    var gradient = gradientFromRgb(rgb.r, rgb.g, rgb.b);
    var fg = getContrastTextColor(rgb);
    setEffectButtonsBackground(card, gradient, fg);
}
function updateEffectButtonsFromPalette(card, paletteName) {
    if (!card || !paletteName) return;
    var targetId = card.dataset.id || '';
    var list = getLightPaletteList(targetId);
    var palette = findPaletteByKey(list, paletteName);
    var gradient = palette ? paletteGradientFromColors(palette.colors) : gradientFromPalette(targetId, paletteName);
    if (gradient) {
        var fg = getContrastTextColor(averagePaletteColor(palette ? palette.colors : []));
        setEffectButtonsBackground(card, gradient, fg);
    }
}
function updateEffectButtonsForTarget(card, targetId) {
    if (!card || !targetId) return;
    var paletteKey = lightPaletteById[targetId];
    if (paletteKey) {
        updateEffectButtonsFromPalette(card, paletteKey);
        return;
    }
    setEffectButtonsFromRgb(card, getDigitalColorForTarget(targetId));
}
function hexToRgb(hex) {
    if (!hex) return null;
    var value = String(hex).replace('#', '');
    if (value.length === 3) {
        value = value[0] + value[0] + value[1] + value[1] + value[2] + value[2];
    }
    if (value.length !== 6) return null;
    var num = parseInt(value, 16);
    if (isNaN(num)) return null;
    return {
        r: (num >> 16) & 255,
        g: (num >> 8) & 255,
        b: num & 255
    };
}
applyCachedPeers();
var refreshInFlight = false;
var lastManualRefreshTs = 0;
var refreshCooldownMs = 5000;
var refreshStatusTimerId = null;
function isPeerStale(lastSeen) {
    if (!lastSeen) return true;
    return (Date.now() - lastSeen) > PEER_STALE_MS;
}
function getLightCacheKey(target) {
    var name = (target.device_name || target.host || "unknown").toLowerCase();
    var room = (target.room || "unknown").toLowerCase();
    var role = (target.role || "light").toLowerCase();
    return role + "|" + name + "|" + room;
}
function getLightDetailKey(target) {
    var name = (target.device_name || target.host || "unknown").toLowerCase();
    var role = (target.role || "light").toLowerCase();
    return role + "|" + name;
}
function getLightWiringOption(type) {
    return LIGHT_WIRING_OPTIONS.find(function(opt){ return opt.type === type; }) || null;
}

function ensureLightInitState(cacheKey) {
    if (!cacheKey) return null;
    if (!lightInitStateByKey[cacheKey]) {
        lightInitStateByKey[cacheKey] = { status: false, wiring: false, presets: false, rgb: false };
    }
    return lightInitStateByKey[cacheKey];
}

function markLightStatusLoaded(cacheKey) {
    var state = ensureLightInitState(cacheKey);
    if (state) state.status = true;
}

function markLightWiringLoaded(cacheKey, wiring) {
    var state = ensureLightInitState(cacheKey);
    if (!state) return;
    state.wiring = true;
    if (wiring && wiring.uiMode !== 'rgb' && wiring.uiMode !== 'digital') {
        state.presets = true;
        state.rgb = true;
    }
}

function markLightPresetsLoaded(cacheKey) {
    var state = ensureLightInitState(cacheKey);
    if (state) state.presets = true;
}

function markLightRgbLoaded(cacheKey) {
    var state = ensureLightInitState(cacheKey);
    if (state) state.rgb = true;
}

function isLightReady(cacheKey) {
    var state = ensureLightInitState(cacheKey);
    if (!state || !state.status || !state.wiring) return false;
    var wiring = lightWiringByKey[cacheKey];
    if (wiring && (wiring.uiMode === 'rgb' || wiring.uiMode === 'digital')) {
        return !!state.presets && !!state.rgb;
    }
    return true;
}

function updateLightLoading(card, cacheKey) {
    if (!card || !cacheKey) return;
    var ready = isLightReady(cacheKey);
    card.classList.toggle('is-loading', !ready);
}
function normalizeWiringOrder(order) {
    if (!order) return '';
    var upper = String(order).toUpperCase();
    return (upper === 'RGB' || upper === 'GRB') ? upper : '';
}
function normalizeWiringCount(count) {
    var num = parseInt(count || "0", 10);
    if (!num || num < 1) return 0;
    if (num > 600) return 600;
    return num;
}
function normalizeLightWiring(data) {
    if (!data || !data.type) {
        var fallback = getLightWiringOption('2wire-dim') || LIGHT_WIRING_OPTIONS[0];
        return Object.assign({}, fallback, { version: 1, configured: false });
    }
    var option = getLightWiringOption(data.type) || getLightWiringOption('2wire-dim') || LIGHT_WIRING_OPTIONS[0];
    var count = normalizeWiringCount(data.count || data.wiring_count);
    return {
        type: option.type,
        label: data.label || option.label,
        terminals: data.terminals || option.terminals,
        channels: typeof data.channels === 'number' ? data.channels : option.channels,
        uiMode: data.ui_mode || option.uiMode,
        order: normalizeWiringOrder(data.order) || normalizeWiringOrder(option.order) || '',
        count: count || 0,
        version: data.version || 1,
        configured: (data.configured !== undefined) ? !!data.configured : true
    };
}
function applyLightWiringToCard(card, wiring) {
    if (!card || !wiring) return;
    var wiringSummary = card.querySelector('.light-wiring-summary');
    var wiringTerminals = card.querySelector('.light-wiring-terminals');
    var wiringCount = card.querySelector('.light-wiring-count');
    var brightnessLabel = card.querySelector('.light-brightness-label');
    var rgbControls = card.querySelector('.light-rgb-controls');
    var rgbLevels = card.querySelector('.light-rgb-levels');
    var presetWrap = card.querySelector('.light-rgb-presets');
    var digitalControls = card.querySelector('.light-digital-controls');
    var wiringBadge = card.querySelector('.light-wiring-badge');
    var cacheKey = card.dataset.cacheKey || card.dataset.id || '';
    if (wiringSummary) wiringSummary.textContent = wiring.label || 'Unknown';
    if (wiringTerminals) wiringTerminals.textContent = wiring.terminals || '-';
    if (wiringCount) wiringCount.textContent = wiring.count ? (wiring.count + " px") : '-';
    if (brightnessLabel) {
        brightnessLabel.textContent = 'Brightness';
    }
    if (rgbControls) {
        rgbControls.classList.toggle('hidden', wiring.uiMode !== 'rgb' && wiring.uiMode !== 'digital');
    }
    if (presetWrap) {
        presetWrap.classList.toggle('hidden', wiring.uiMode !== 'rgb' && wiring.uiMode !== 'digital');
    }
    if (digitalControls) {
        digitalControls.classList.toggle('hidden', wiring.uiMode !== 'digital');
    }
    if (wiring.uiMode === 'rgb' || wiring.uiMode === 'digital') {
        var targetId = card.dataset.id;
        if (targetId && lightRgbLoadedById[targetId] && lightRgbLevelsById[targetId]) {
            updateLightRgbUI(card, lightRgbLevelsById[targetId]);
        } else if (rgbLevels) {
            rgbLevels.textContent = 'R0 G0 B0';
        }
        if (targetId) {
            ensureLightPresets(targetId);
            applyLightPresetUI(card, targetId);
            if (lightPresetsById[targetId]) {
                var presetKey = card.dataset.cacheKey || targetId;
                markLightPresetsLoaded(presetKey);
            }
        }
    }
    if (wiring.uiMode === 'digital') {
        var targetId = card.dataset.id;
        if (targetId) {
            renderLightPaletteButtons(card, targetId);
            ensureLightPalettes(targetId);
        }
    }
    if (wiringBadge) wiringBadge.textContent = wiring.label || wiring.type || 'Wiring';
    updateLightToggleInfo(card, wiring);
    if (cacheKey) {
        markLightWiringLoaded(cacheKey, wiring);
        updateLightLoading(card, cacheKey);
    }
}

function updateLightToggleInfo(card, wiring) {
    if (!card) return;
    var titleEl = card.querySelector('.light-toggle-title');
    var metaEl = card.querySelector('.light-toggle-meta');
    var nameEl = card.querySelector('.light-device-name');
    var roomEl = card.querySelector('.light-device-room');
    var name = nameEl ? nameEl.textContent : '';
    var room = roomEl ? roomEl.textContent : '';
    var wiringLabel = wiring && wiring.label ? wiring.label : '';
    if (titleEl) titleEl.textContent = name || 'Light';
    if (metaEl) {
        var parts = [];
        if (room) parts.push(room);
        if (wiringLabel) parts.push(wiringLabel);
        metaEl.textContent = parts.length ? parts.join(' · ') : 'Unknown';
    }
    updateLightToggleStatus(card, wiring);
}

function rgbToHex(r, g, b) {
    function toHex(val) {
        var v = clampRgbByte(val);
        return v.toString(16).padStart(2, '0');
    }
    return "#" + toHex(r) + toHex(g) + toHex(b);
}

function parseHexColor(hex) {
    if (!hex || hex[0] !== '#' || hex.length !== 7) return null;
    var r = parseInt(hex.slice(1, 3), 16);
    var g = parseInt(hex.slice(3, 5), 16);
    var b = parseInt(hex.slice(5, 7), 16);
    if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return null;
    return { r: r, g: g, b: b };
}

function rgbToComplementHex(rgb) {
    if (!rgb) return '#ffffff';
    return rgbToHex(255 - rgb.r, 255 - rgb.g, 255 - rgb.b);
}

function averagePaletteColor(colors) {
    if (!Array.isArray(colors) || colors.length < 2) return null;
    var sum = colors.reduce(function(acc, c) {
        acc.r += c.r || 0;
        acc.g += c.g || 0;
        acc.b += c.b || 0;
        return acc;
    }, { r: 0, g: 0, b: 0 });
    var count = colors.length || 1;
    return {
        r: Math.round(sum.r / count),
        g: Math.round(sum.g / count),
        b: Math.round(sum.b / count)
    };
}

function buildLightStatusDescriptor(targetId, wiring, brightness) {
    var mode = wiring && wiring.uiMode ? wiring.uiMode : '';
    var level = (typeof brightness === 'number') ? brightness : lightLastKnownBrightnessById[targetId];
    var levelText = (typeof level === 'number') ? (level + "%") : '';
    var label = '';
    var swab = { bg: '', fg: '', text: '' };
    if (mode === 'digital') {
        var outputMode = lightDigitalOutputModeById[targetId] || '';
        if (outputMode === 'palette') outputMode = 'pattern';
        if (outputMode === 'pattern') {
            var paletteKey = lightPaletteById[targetId];
            var paletteName = '';
            var patternStyle = getLightPatternStyle(targetId);
            if (paletteKey) {
                var list = getLightPaletteList(targetId);
                var palette = findPaletteByKey(list, paletteKey);
                paletteName = palette ? palette.name : paletteKey;
                if (palette && palette.colors) {
                    var avg = averagePaletteColor(palette.colors);
                    if (avg) swab.bg = rgbToHex(avg.r, avg.g, avg.b);
                }
            }
            label = (levelText ? (levelText + " ") : "") + (paletteName ? ("Pattern " + paletteName) : "Pattern");
            if (patternStyle) {
                label += " · " + patternStyle.charAt(0).toUpperCase() + patternStyle.slice(1);
            }
            if (palette && palette.colors && palette.colors.length >= 2) {
                swab.bg = paletteGradientFromColors(palette.colors);
            }
            return { label: label, swab: swab };
        }
        if (outputMode === 'gradient') {
            var gradientKey = lightGradientById[targetId];
            var gradientName = '';
            if (gradientKey) {
                var gradList = getLightPaletteList(targetId);
                var gradient = findPaletteByKey(gradList, gradientKey);
                gradientName = gradient ? gradient.name : gradientKey;
                if (gradient && gradient.colors) {
                    var gradAvg = averagePaletteColor(gradient.colors);
                    if (gradAvg) swab.bg = rgbToHex(gradAvg.r, gradAvg.g, gradAvg.b);
                }
            }
            label = (levelText ? (levelText + " ") : "") + (gradientName ? ("Gradient " + gradientName) : "Gradient");
            if (gradient && gradient.colors && gradient.colors.length >= 2) {
                swab.bg = paletteGradientFromColors(gradient.colors);
            }
            return { label: label, swab: swab };
        }
        if (outputMode === 'scroll' || outputMode === 'morph' || outputMode === 'sweep') {
            var scrollKey = lightPaletteById[targetId];
            var scrollName = '';
            if (scrollKey) {
                var scrollList = getLightPaletteList(targetId);
                var scrollPalette = findPaletteByKey(scrollList, scrollKey);
                scrollName = scrollPalette ? scrollPalette.name : scrollKey;
                if (scrollPalette && scrollPalette.colors) {
                    var scrollAvg = averagePaletteColor(scrollPalette.colors);
                    if (scrollAvg) swab.bg = rgbToHex(scrollAvg.r, scrollAvg.g, scrollAvg.b);
                }
                if (scrollPalette && scrollPalette.colors && scrollPalette.colors.length >= 2) {
                    swab.bg = paletteGradientFromColors(scrollPalette.colors);
                }
            }
            var modeLabel = (outputMode === 'scroll') ? 'Scroll' : (outputMode === 'morph' ? 'Morph' : 'Sweep');
            label = (levelText ? (levelText + " ") : "") + (scrollName ? (modeLabel + " " + scrollName) : modeLabel);
            return { label: label, swab: swab };
        }
        if (outputMode === 'effect') {
            var lastEffect = lightLastEffectById[targetId];
            var effectName = lastEffect && lastEffect.type ? lastEffect.type : '';
            if (effectName) effectName = effectName.charAt(0).toUpperCase() + effectName.slice(1);
            label = (levelText ? (levelText + " ") : "") + (effectName ? ("Effect " + effectName) : "Effect");
            swab.bg = 'linear-gradient(120deg, #ff5a5a, #ffd35a, #4fd1c5, #7f5cff)';
            return { label: label, swab: swab };
        }
        var rgb = lightDigitalColorById[targetId] || { r: 0, g: 0, b: 0 };
        var hex = rgbToHex(rgb.r, rgb.g, rgb.b);
        label = (levelText ? (levelText + " ") : "") + "Solid";
        swab.bg = hex;
        swab.text = hex.toUpperCase();
        swab.fg = rgbToComplementHex(rgb);
        return { label: label, swab: swab };
    }
    if (mode === 'rgb') {
        var rgbLevels = ensureLightRgbLevels(targetId);
        var rr = Math.round((rgbLevels.r || 0) * 2.55);
        var gg = Math.round((rgbLevels.g || 0) * 2.55);
        var bb = Math.round((rgbLevels.b || 0) * 2.55);
        var hexRgb = rgbToHex(rr, gg, bb);
        label = (levelText ? (levelText + " ") : "") + "RGB";
        swab.bg = hexRgb;
        swab.text = hexRgb.toUpperCase();
        swab.fg = rgbToComplementHex(parseHexColor(hexRgb));
        return { label: label, swab: swab };
    }
    label = levelText ? ("Brightness " + levelText) : "Not set";
    return { label: label, swab: swab };
}

function updateLightToggleStatus(card, wiring, brightness) {
    if (!card) return;
    var targetId = card.dataset.id || card.dataset.cacheKey || '';
    if (!targetId) return;
    var statusEl = card.querySelector('.light-toggle-status');
    if (!statusEl) return;
    var textEl = statusEl.querySelector('.light-toggle-status-text');
    var swatchEl = statusEl.querySelector('.light-toggle-status-swatch');
    var descriptor = buildLightStatusDescriptor(targetId, wiring, brightness) || { label: 'Not set', swab: {} };
    if (textEl) textEl.textContent = descriptor.label || 'Not set';
    if (swatchEl) {
        if (descriptor.swab && descriptor.swab.bg) {
            swatchEl.style.setProperty('--swatch-bg', descriptor.swab.bg);
            if (descriptor.swab.fg) {
                swatchEl.style.setProperty('--swatch-fg', descriptor.swab.fg);
            } else {
                swatchEl.style.removeProperty('--swatch-fg');
            }
            swatchEl.textContent = descriptor.swab.text || '';
        } else {
            swatchEl.style.removeProperty('--swatch-bg');
            swatchEl.style.removeProperty('--swatch-fg');
            swatchEl.textContent = '';
        }
    }
}

function updateLightToggleStatusImmediate(card, targetId) {
    if (!card || !targetId) return;
    var wiring = getLightWiringForTarget(targetId);
    if (!wiring) return;
    var brightness;
    var slider = card.querySelector('.light-brightness-slider');
    if (slider) {
        var value = parseInt(slider.value || "0", 10);
        if (!isNaN(value)) brightness = value;
    }
    updateLightToggleStatus(card, wiring, brightness);
}
function getLightCardForTarget(targetId) {
    if (!targetId) return null;
    var card = document.querySelector('.light-card--device[data-id="' + targetId + '"]');
    if (card) return card;
    var cacheKey = lightCacheKeyById[targetId] || targetId;
    if (!cacheKey) return null;
    return document.querySelector('.light-card--device[data-cache-key="' + cacheKey + '"]');
}
function setLightSaveIndicator(targetId, state) {
    var card = getLightCardForTarget(targetId);
    if (!card) return;
    var saveEl = card.querySelector('.light-toggle-status-save');
    if (!saveEl) return;
    card.classList.toggle('is-saving', state === 'saving');
    card.classList.toggle('is-saved', state === 'saved');
    if (state === 'saving') {
        saveEl.textContent = 'Saving...';
    } else if (state === 'saved') {
        saveEl.textContent = 'Saved';
    } else {
        saveEl.textContent = '';
    }
}
function scheduleLightSaveIndicator(targetId) {
    if (!targetId) return;
    var cacheKey = lightCacheKeyById[targetId] || targetId;
    var timers = lightSaveIndicatorTimersByKey[cacheKey];
    if (timers) {
        clearTimeout(timers.save);
        clearTimeout(timers.clear);
    }
    var saveState = lightSaveStateByKey[cacheKey] || { pending: false, lastSavedMs: 0 };
    saveState.pending = true;
    lightSaveStateByKey[cacheKey] = saveState;
    setLightSaveIndicator(targetId, 'idle');
    var fallbackClearMs = 8000;
    lightSaveIndicatorTimersByKey[cacheKey] = {
        clear: setTimeout(function() {
            var state = lightSaveStateByKey[cacheKey];
            if (state && state.pending) {
                state.pending = false;
                setLightSaveIndicator(targetId, 'idle');
            }
        }, fallbackClearMs)
    };
}
function getLightWiringForTarget(targetId) {
    var cacheKey = lightCacheKeyById[targetId] || targetId;
    return lightWiringByKey[cacheKey] || null;
}
function populateLightWiringOrderSelect(selectId, selectedOrder) {
    var select = document.getElementById(selectId);
    if (!select) return;
    select.innerHTML = '';
    LIGHT_WIRING_ORDER_OPTIONS.forEach(function(opt) {
        var optionEl = document.createElement('option');
        optionEl.value = opt.value;
        optionEl.textContent = opt.label;
        select.appendChild(optionEl);
    });
    var normalized = normalizeWiringOrder(selectedOrder) || 'RGB';
    select.value = normalized;
}
function updateLightWiringOrderUI(wiring) {
    var wrap = document.getElementById('light-wiring-order-wrap');
    var select = document.getElementById('light-wiring-order-select');
    if (!wrap || !select) return;
    var show = wiring && wiring.uiMode === 'digital';
    wrap.classList.toggle('hidden', !show);
    if (show) {
        populateLightWiringOrderSelect('light-wiring-order-select', wiring.order);
    }
}
function updateLightWiringCountUI(wiring) {
    var wrap = document.getElementById('light-wiring-count-wrap');
    var input = document.getElementById('light-wiring-count');
    if (!wrap || !input) return;
    var show = wiring && wiring.uiMode === 'digital';
    wrap.classList.toggle('hidden', !show);
    if (show) {
        input.value = wiring.count ? String(wiring.count) : '';
    }
}
function updateLightWiringGateOrderUI(wiring) {
    var wrap = document.getElementById('light-wiring-gate-order-wrap');
    var select = document.getElementById('light-wiring-gate-order-select');
    if (!wrap || !select) return;
    var show = wiring && wiring.uiMode === 'digital';
    wrap.classList.toggle('hidden', !show);
    if (show) {
        populateLightWiringOrderSelect('light-wiring-gate-order-select', wiring.order);
    }
}
function updateLightWiringGateCountUI(wiring) {
    var wrap = document.getElementById('light-wiring-gate-count-wrap');
    var input = document.getElementById('light-wiring-gate-count');
    if (!wrap || !input) return;
    var show = wiring && wiring.uiMode === 'digital';
    wrap.classList.toggle('hidden', !show);
    if (show) {
        input.value = wiring.count ? String(wiring.count) : '';
    }
}
function updateLightWiringDetails(wiring) {
    var terminalsEl = document.getElementById('light-wiring-terminals');
    var channelsEl = document.getElementById('light-wiring-channels');
    if (terminalsEl) terminalsEl.textContent = wiring.terminals || '-';
    if (channelsEl) channelsEl.textContent = (typeof wiring.channels === 'number') ? String(wiring.channels) : '-';
    updateLightWiringOrderUI(wiring);
    updateLightWiringCountUI(wiring);
}
function setLightWiringStatus(message, isError) {
    var el = document.getElementById('light-wiring-status');
    if (!el) return;
    el.textContent = message || '';
    el.classList.toggle('error', !!isError);
}
function populateLightWiringSelect(selectedType) {
    var select = document.getElementById('light-wiring-select');
    if (!select) return;
    select.innerHTML = '';
    LIGHT_WIRING_OPTIONS.forEach(function(opt) {
        var optionEl = document.createElement('option');
        optionEl.value = opt.type;
        optionEl.textContent = opt.label;
        select.appendChild(optionEl);
    });
    if (selectedType) select.value = selectedType;
    select.onchange = function() {
        var chosen = getLightWiringOption(select.value);
        if (chosen) {
            updateLightWiringDetails(chosen);
        }
    };
}
function populateLightWiringGateSelect(selectedType) {
    var select = document.getElementById('light-wiring-gate-select');
    if (!select) return;
    select.innerHTML = '';
    LIGHT_WIRING_OPTIONS.forEach(function(opt) {
        var optionEl = document.createElement('option');
        optionEl.value = opt.type;
        optionEl.textContent = opt.label;
        select.appendChild(optionEl);
    });
    if (selectedType) select.value = selectedType;
    select.onchange = function() {
        var chosen = getLightWiringOption(select.value);
        if (chosen) {
            updateLightWiringGateDetails(chosen);
        }
    };
}
function loadLightWiring() {
    populateLightWiringSelect();
    setLightWiringStatus('');
    fetch('/rpc/Light.Wiring')
        .then(function(resp){ return resp.json(); })
        .then(function(res){
            var wiring = normalizeLightWiring(res);
            lightWiringConfigured = wiring.configured;
            populateLightWiringSelect(wiring.type);
            updateLightWiringDetails(wiring);
            lightTargets.forEach(function(t) {
                if (t.isLocal) {
                    var key = lightCacheKeyById[t.id] || getLightCacheKey(t);
                    lightWiringByKey[key] = wiring;
                    var card = document.querySelector('.light-card--device[data-id="' + t.id + '"]');
                    if (card) applyLightWiringToCard(card, wiring);
                }
            });
            lightWiringLoaded = true;
            updateLightWiringGate(wiring);
        })
        .catch(function(){
            setLightWiringStatus('Failed to load wiring', true);
        });
}
function saveLightWiring() {
    var select = document.getElementById('light-wiring-select');
    if (!select) return;
    var type = select.value;
    var orderSelect = document.getElementById('light-wiring-order-select');
    var order = orderSelect ? orderSelect.value : '';
    var countInput = document.getElementById('light-wiring-count');
    var count = countInput ? normalizeWiringCount(countInput.value) : 0;
    setLightWiringStatus('Saving...');
    var payload = { type: type, source: 'ui' };
    if (order) payload.order = order;
    if (count) payload.count = count;
    fetch('/rpc/Light.Wiring', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    })
        .then(function(resp){ return resp.json(); })
        .then(function(res){
            var wiring = normalizeLightWiring(res);
            lightWiringConfigured = true;
            setLightWiringStatus('Saved');
            populateLightWiringSelect(wiring.type);
            updateLightWiringDetails(wiring);
            var cacheKey = getLightCacheKey({ device_name: 'local', room: 'local', role: 'light' });
            lightWiringByKey[cacheKey] = wiring;
            lightTargets.forEach(function(t) {
                if (t.isLocal) {
                    var key = lightCacheKeyById[t.id] || getLightCacheKey(t);
                    lightWiringByKey[key] = wiring;
                    var card = document.querySelector('.light-card--device[data-id="' + t.id + '"]');
                    if (card) applyLightWiringToCard(card, wiring);
                    lightPresetFetchTsById[t.id] = 0;
                    ensureLightPresets(t.id);
                    lightPaletteFetchTsById[t.id] = 0;
                    ensureLightPalettes(t.id);
                    setTimeout(function() { refreshLightStatusTarget(t); }, 150);
                }
            });
            updateLightWiringGate(wiring);
        })
        .catch(function(){
            setLightWiringStatus('Save failed', true);
        });
}
function updateLightWiringGateDetails(wiring) {
    var terminalsEl = document.getElementById('light-wiring-gate-terminals');
    var channelsEl = document.getElementById('light-wiring-gate-channels');
    if (terminalsEl) terminalsEl.textContent = wiring.terminals || '-';
    if (channelsEl) {
        var count = (typeof wiring.channels === 'number') ? (wiring.channels + 1) : '-';
        channelsEl.textContent = count === '-' ? '-' : (count + "-wire");
    }
    updateLightWiringGateOrderUI(wiring);
    updateLightWiringGateCountUI(wiring);
}
function setLightWiringGateStatus(message, isError) {
    var el = document.getElementById('light-wiring-gate-status');
    if (!el) return;
    el.textContent = message || '';
    el.classList.toggle('error', !!isError);
}
function updateLightWiringGate(wiring) {
    var gate = document.getElementById('light-wiring-gate');
    if (!gate) return;
    var localTarget = lightTargets.find(function(t){ return t.isLocal; });
    var configured = wiring ? wiring.configured : true;
    if (lightWiringConfigured !== null) {
        configured = lightWiringConfigured;
    }
    var shouldGate = !!localTarget && configured === false;
    lightControlsLocked = shouldGate;
    gate.classList.toggle('hidden', !shouldGate);
    if (shouldGate) {
        populateLightWiringGateSelect(wiring.type);
        updateLightWiringGateDetails(wiring);
    } else {
        setLightWiringGateStatus('');
    }
    renderLightRooms();
}
function saveLightWiringGate() {
    var select = document.getElementById('light-wiring-gate-select');
    if (!select) return;
    var type = select.value;
    var orderSelect = document.getElementById('light-wiring-gate-order-select');
    var order = orderSelect ? orderSelect.value : '';
    var countInput = document.getElementById('light-wiring-gate-count');
    var count = countInput ? normalizeWiringCount(countInput.value) : 0;
    setLightWiringGateStatus('Saving...');
    var payload = { type: type, source: 'ui' };
    if (order) payload.order = order;
    if (count) payload.count = count;
    fetch('/rpc/Light.Wiring', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    })
        .then(function(resp){ return resp.json(); })
        .then(function(res){
            var wiring = normalizeLightWiring(res);
            wiring.configured = true;
            lightWiringConfigured = true;
            setLightWiringGateStatus('Saved');
            updateLightWiringGate(wiring);
            populateLightWiringSelect(wiring.type);
            updateLightWiringDetails(wiring);
            var cacheKey = getLightCacheKey({ device_name: 'local', room: 'local', role: 'light' });
            lightWiringByKey[cacheKey] = wiring;
            lightTargets.forEach(function(t) {
                if (t.isLocal) {
                    var key = lightCacheKeyById[t.id] || getLightCacheKey(t);
                    lightWiringByKey[key] = wiring;
                    var card = document.querySelector('.light-card--device[data-id="' + t.id + '"]');
                    if (card) applyLightWiringToCard(card, wiring);
                    lightPresetFetchTsById[t.id] = 0;
                    ensureLightPresets(t.id);
                    lightPaletteFetchTsById[t.id] = 0;
                    ensureLightPalettes(t.id);
                    setTimeout(function() { refreshLightStatusTarget(t); }, 150);
                }
            });
        })
        .catch(function(){
            setLightWiringGateStatus('Save failed', true);
        });
}
function ensureLightWiring(target) {
    if (!target) return;
    var cacheKey = lightCacheKeyById[target.id] || getLightCacheKey(target);
    var lastFetch = lightWiringFetchTsByKey[cacheKey] || 0;
    if (lightWiringByKey[cacheKey] && (Date.now() - lastFetch) < lightWiringStaleMs) return;
    if (lightWiringFetchInFlightByKey[cacheKey]) return;
    lightWiringFetchInFlightByKey[cacheKey] = true;
    var base = getLightBaseUrl(target);
    fetch(base + '/rpc/Light.Wiring')
        .then(function(resp){ return resp.json(); })
        .then(function(res){
            var wiring = normalizeLightWiring(res);
            lightWiringByKey[cacheKey] = wiring;
            lightWiringFetchTsByKey[cacheKey] = Date.now();
            var card = document.querySelector('.light-card--device[data-id="' + target.id + '"]');
            if (!card && cacheKey) {
                card = document.querySelector('.light-card--device[data-cache-key="' + cacheKey + '"]');
            }
            if (card) applyLightWiringToCard(card, wiring);
        })
        .catch(function(){})
        .finally(function(){
            lightWiringFetchInFlightByKey[cacheKey] = false;
        });
}
function stepBrightness(value, direction) {
    var current = isNaN(value) ? 0 : value;
    if (direction > 0) {
        if (current >= 100) return 100;
        if (current % 5 === 0) return Math.min(100, current + 5);
        return Math.min(100, Math.ceil(current / 5) * 5);
    }
    if (current <= 0) return 0;
    if (current % 5 === 0) return Math.max(0, current - 5);
    return Math.max(0, Math.floor(current / 5) * 5);
}
function applyBrightnessStep(targetId, slider, values, direction) {
    if (!slider) return;
    var current = parseInt(slider.value || "0", 10);
    var next = stepBrightness(current, direction);
    slider.value = String(next);
    if (values && values.length) {
        values.forEach(function(el){ el.textContent = next + "%"; });
    }
    updateLightStepDisabled(slider.closest('.light-card--device'), next, false);
    sendLightBrightness(targetId, next);
}
function updateLightStepDisabled(card, brightness, isOffline) {
    if (!card) return;
    var down = card.querySelector('.light-brightness-step--down');
    var up = card.querySelector('.light-brightness-step--up');
    var value = typeof brightness === 'number' ? brightness : 0;
    if (down) down.disabled = !!isOffline || value <= 0;
    if (up) up.disabled = !!isOffline || value >= 100;
}
function getLightFillColor(targetId) {
    var levels = lightRgbLevelsById[targetId];
    if (!levels) return null;
    var r = Math.max(0, Math.min(255, levels.r || 0));
    var g = Math.max(0, Math.min(255, levels.g || 0));
    var b = Math.max(0, Math.min(255, levels.b || 0));
    if (r === 0 && g === 0 && b === 0) return null;
    var luma = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    if (luma < 0.28) {
        var target = 0.35;
        var t = (target - luma) / (1 - luma);
        t = Math.max(0, Math.min(1, t));
        r = Math.round(r + (255 - r) * t);
        g = Math.round(g + (255 - g) * t);
        b = Math.round(b + (255 - b) * t);
    }
    return { r: r, g: g, b: b };
}
function updateLightBrightnessFill(fillEl, value, targetId) {
    if (!fillEl) return;
    var clamped = Math.max(0, Math.min(100, value || 0));
    fillEl.style.width = clamped + "%";
    var color = targetId ? getLightFillColor(targetId) : null;
    if (color) {
        fillEl.style.background = "linear-gradient(90deg, rgba(" + color.r + "," + color.g + "," + color.b + ",1) 0%, rgba(" + color.r + "," + color.g + "," + color.b + ",1) 100%)";
    } else {
        fillEl.style.background = "";
    }
}
function queueLightBrightnessSend(targetId, value) {
    if (!isRoleAvailable('light')) return;
    var lastValue = lightBrightnessLastSentById[targetId];
    if (typeof lastValue === 'number' && Math.abs(value - lastValue) < 2) {
        return;
    }
    if (lightBrightnessDebounceById[targetId]) {
        clearTimeout(lightBrightnessDebounceById[targetId]);
    }
    lightBrightnessDebounceById[targetId] = setTimeout(function() {
        lightBrightnessDebounceById[targetId] = null;
        lightBrightnessLastSentById[targetId] = value;
        sendLightBrightness(targetId, value);
    }, 120);
}

function ensureLightRgbLevels(targetId) {
    if (!lightRgbLevelsById[targetId]) {
        lightRgbLevelsById[targetId] = { r: 0, g: 0, b: 0 };
    }
    return lightRgbLevelsById[targetId];
}

function updateLightRgbUI(card, levels) {
    if (!card || !levels) return;
    var targetId = card.dataset.id || '';
    var displayLevels = getLightRgbDisplayLevels(targetId, levels);
    var fillEl = card.querySelector('.light-brightness-fill');
    var brightnessSlider = card.querySelector('.light-brightness-slider');
    if (fillEl && brightnessSlider) {
        var currentBrightness = parseInt(brightnessSlider.value || "0", 10);
        updateLightBrightnessFill(fillEl, currentBrightness, targetId);
    }
    var levelText = card.querySelector('.light-rgb-levels');
    if (levelText) {
        levelText.textContent = "R" + levels.r + " G" + levels.g + " B" + levels.b;
    }
    updateLightColorWheel(card, targetId, displayLevels);
    var sliders = card.querySelectorAll('.light-rgb-slider');
    if (!sliders || !sliders.length) return;
    sliders.forEach(function(slider) {
        var channel = slider.dataset.channel || '';
        var value = levels[channel];
        if (typeof value === 'number') {
            slider.value = String(value);
            var row = slider.closest('.light-rgb-row');
            if (row) {
                var fill = row.querySelector('.light-rgb-fill');
                if (fill) fill.style.width = value + "%";
            }
        }
    });
    var targetId = card.dataset.id || '';
    var wiring = getLightWiringForTarget(targetId);
    if (wiring && wiring.uiMode === 'digital' && !lightPaletteById[targetId]) {
        setEffectButtonsFromRgb(card, {
            r: Math.round(levels.r * 2.55),
            g: Math.round(levels.g * 2.55),
            b: Math.round(levels.b * 2.55)
        });
    }
    if (wiring) {
        var currentBrightness = brightnessSlider ? parseInt(brightnessSlider.value || "0", 10) : undefined;
        updateLightToggleStatus(card, wiring, currentBrightness);
    }
}

function updateLightRgbLevel(targetId, channel, value) {
    var levels = ensureLightRgbLevels(targetId);
    if (channel !== 'r' && channel !== 'g' && channel !== 'b') return;
    levels[channel] = Math.max(0, Math.min(100, value));
    if (levels.r || levels.g || levels.b) {
        lightRgbLastColorById[targetId] = { r: levels.r, g: levels.g, b: levels.b };
    }
    var card = document.querySelector('.light-card--device[data-id="' + targetId + '"]');
    if (card) updateLightRgbUI(card, levels);
    var wiring = getLightWiringForTarget(targetId);
    if (wiring && wiring.uiMode === 'digital') {
        lightDigitalOutputModeById[targetId] = 'solid';
        lightDigitalColorById[targetId] = {
            r: Math.round(levels.r * 2.55),
            g: Math.round(levels.g * 2.55),
            b: Math.round(levels.b * 2.55)
        };
        markLightDigitalLocalChange(targetId);
        if (card) updateLightToggleStatusImmediate(card, targetId);
    }
}

function clampRgbPercent(value) {
    if (isNaN(value)) return 0;
    return Math.max(0, Math.min(100, value));
}

function clampRgb255(value) {
    if (isNaN(value)) return 0;
    return Math.max(0, Math.min(255, value));
}

function hsvToRgbPercent(h, s, v) {
    var c = v * s;
    var hh = (h % 360) / 60;
    var x = c * (1 - Math.abs((hh % 2) - 1));
    var r1 = 0, g1 = 0, b1 = 0;
    if (hh >= 0 && hh < 1) { r1 = c; g1 = x; b1 = 0; }
    else if (hh < 2) { r1 = x; g1 = c; b1 = 0; }
    else if (hh < 3) { r1 = 0; g1 = c; b1 = x; }
    else if (hh < 4) { r1 = 0; g1 = x; b1 = c; }
    else if (hh < 5) { r1 = x; g1 = 0; b1 = c; }
    else { r1 = c; g1 = 0; b1 = x; }
    var m = v - c;
    return {
        r: clampRgbPercent(Math.round((r1 + m) * 100)),
        g: clampRgbPercent(Math.round((g1 + m) * 100)),
        b: clampRgbPercent(Math.round((b1 + m) * 100))
    };
}

function rgbPercentToHsv(levels) {
    var r = clampRgbPercent(levels.r) / 100;
    var g = clampRgbPercent(levels.g) / 100;
    var b = clampRgbPercent(levels.b) / 100;
    var max = Math.max(r, g, b);
    var min = Math.min(r, g, b);
    var delta = max - min;
    var h = 0;
    if (delta > 0) {
        if (max === r) h = 60 * (((g - b) / delta) % 6);
        else if (max === g) h = 60 * (((b - r) / delta) + 2);
        else h = 60 * (((r - g) / delta) + 4);
    }
    if (h < 0) h += 360;
    var s = max === 0 ? 0 : delta / max;
    return { h: h, s: s, v: max };
}

function rgbPercentToHex(levels) {
    var r = Math.round(clampRgbPercent(levels.r) * 2.55);
    var g = Math.round(clampRgbPercent(levels.g) * 2.55);
    var b = Math.round(clampRgbPercent(levels.b) * 2.55);
    return '#' + [r, g, b].map(function(v) {
        var s = v.toString(16);
        return s.length === 1 ? ('0' + s) : s;
    }).join('');
}

function getLightRgbDisplayLevels(targetId, levels) {
    if (!targetId || !levels) return levels;
    if (levels.r || levels.g || levels.b) {
        lightRgbLastColorById[targetId] = { r: levels.r, g: levels.g, b: levels.b };
        var hsv = rgbPercentToHsv(levels);
        lightRgbHueById[targetId] = hsv.h;
        lightRgbSatById[targetId] = hsv.s;
        return levels;
    }
    return lightRgbLastColorById[targetId] || levels;
}

function rgbPercentToHexNormalized(levels) {
    var r = clampRgbPercent(levels.r);
    var g = clampRgbPercent(levels.g);
    var b = clampRgbPercent(levels.b);
    var max = Math.max(r, g, b);
    if (max <= 0) return '#000000';
    return rgbPercentToHex({
        r: Math.round((r / max) * 100),
        g: Math.round((g / max) * 100),
        b: Math.round((b / max) * 100)
    });
}

function initLightColorWheel(card, targetId) {
    if (!card || !targetId) return;
    var wheel = card.querySelector('.light-color-wheel');
    if (!wheel) return;
    if (wheel.dataset.wheelReady === '1') return;
    var canvas = wheel.querySelector('.light-color-canvas');
    var thumb = wheel.querySelector('.light-color-thumb');
    if (!canvas || !thumb) return;
    var size = Math.max(120, wheel.clientWidth || 0);
    canvas.width = size * (window.devicePixelRatio || 1);
    canvas.height = size * (window.devicePixelRatio || 1);
    drawLightColorWheel(canvas);
    wheel.dataset.wheelReady = '1';

    function setFromEvent(evt) {
        if (evt.cancelable) evt.preventDefault();
        var rect = canvas.getBoundingClientRect();
        var x = evt.clientX - rect.left;
        var y = evt.clientY - rect.top;
        var cx = rect.width / 2;
        var cy = rect.height / 2;
        var dx = x - cx;
        var dy = y - cy;
        var dist = Math.sqrt(dx * dx + dy * dy);
        var radius = rect.width / 2;
        if (dist > radius) {
            dx *= radius / dist;
            dy *= radius / dist;
            dist = radius;
        }
        var sat = Math.min(1, dist / radius);
        var hue = (Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360;
        lightRgbHueById[targetId] = hue;
        lightRgbSatById[targetId] = sat;
        var rgb = hsvToRgbPercent(hue, sat, 1);
        updateLightRgbLevel(targetId, 'r', rgb.r);
        updateLightRgbLevel(targetId, 'g', rgb.g);
        updateLightRgbLevel(targetId, 'b', rgb.b);
        queueLightRgbSend(targetId);
        updateLightColorWheel(card, targetId, rgb);
    }

    canvas.addEventListener('pointerdown', function(evt) {
        if (evt.cancelable) evt.preventDefault();
        lightRgbWheelActiveById[targetId] = true;
        canvas.setPointerCapture(evt.pointerId);
        setFromEvent(evt);
    }, { passive: false });
    canvas.addEventListener('pointermove', function(evt) {
        if (!lightRgbWheelActiveById[targetId]) return;
        setFromEvent(evt);
    }, { passive: false });
    function endWheel(evt) {
        if (!lightRgbWheelActiveById[targetId]) return;
        lightRgbWheelActiveById[targetId] = false;
        if (lightRgbDebounceById[targetId]) {
            clearTimeout(lightRgbDebounceById[targetId]);
            lightRgbDebounceById[targetId] = null;
        }
        sendLightRgb(targetId);
    }
    canvas.addEventListener('pointerup', endWheel, { passive: false });
    canvas.addEventListener('pointercancel', endWheel, { passive: false });
}

function drawLightColorWheel(canvas) {
    var ctx = canvas.getContext('2d');
    if (!ctx) return;
    var size = canvas.width;
    var radius = size / 2;
    var image = ctx.createImageData(size, size);
    for (var y = 0; y < size; y++) {
        for (var x = 0; x < size; x++) {
            var dx = x - radius;
            var dy = y - radius;
            var dist = Math.sqrt(dx * dx + dy * dy);
            var idx = (y * size + x) * 4;
            if (dist > radius) {
                image.data[idx + 3] = 0;
                continue;
            }
            var sat = dist / radius;
            var hue = (Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360;
            var rgb = hsvToRgbPercent(hue, sat, 1);
            image.data[idx] = Math.round(rgb.r * 2.55);
            image.data[idx + 1] = Math.round(rgb.g * 2.55);
            image.data[idx + 2] = Math.round(rgb.b * 2.55);
            image.data[idx + 3] = 255;
        }
    }
    ctx.putImageData(image, 0, 0);
}

function updateLightColorWheel(card, targetId, levels) {
    if (!card || !targetId || !levels) return;
    var wheel = card.querySelector('.light-color-wheel');
    var thumb = wheel ? wheel.querySelector('.light-color-thumb') : null;
    if (!wheel || !thumb) return;
    if (wheel.dataset.wheelReady !== '1') initLightColorWheel(card, targetId);
    var rect = wheel.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    var radius = rect.width / 2;
    var hsv = rgbPercentToHsv(levels);
    var hue = lightRgbHueById[targetId];
    var sat = lightRgbSatById[targetId];
    if (typeof hue !== 'number' || typeof sat !== 'number') {
        hue = hsv.h;
        sat = hsv.s;
    }
    var angle = hue * Math.PI / 180;
    var r = sat * radius;
    var x = radius + Math.cos(angle) * r;
    var y = radius + Math.sin(angle) * r;
    thumb.style.left = x + 'px';
    thumb.style.top = y + 'px';
    wheel.classList.add('is-ready');
}

var lightWheelModalTargetId = null;
var lightWheelPresetEdit = null;
var lightWheelPrevLevels = null;
function openLightWheelModal(targetId) {
    if (!targetId) return;
    var modal = document.getElementById('light-wheel-modal');
    if (!modal) return;
    lightWheelModalTargetId = targetId;
    lightWheelPresetEdit = null;
    lightWheelPrevLevels = null;
    modal.style.display = 'flex';
    document.body.style.overflow = 'hidden';
    var card = document.querySelector('.light-card--device[data-id="' + targetId + '"]');
    var modalWheel = modal.querySelector('.light-color-wheel');
    if (modalWheel) {
        modalWheel.dataset.wheelReady = '0';
    }
    if (card) updateLightColorWheel(card, targetId, getLightRgbDisplayLevels(targetId, ensureLightRgbLevels(targetId)));
    initLightColorWheelModal(targetId);
}

function closeLightWheelModal() {
    var modal = document.getElementById('light-wheel-modal');
    if (!modal) return;
    modal.style.display = 'none';
    document.body.style.overflow = '';
    lightWheelModalTargetId = null;
    lightWheelPresetEdit = null;
    lightWheelPrevLevels = null;
}

function openLightWheelPresetEditor(targetId, slot) {
    if (!targetId || !slot) return;
    lightWheelPresetEdit = { targetId: targetId, slot: slot };
    lightWheelPrevLevels = Object.assign({}, ensureLightRgbLevels(targetId));
    openLightWheelModal(targetId);
}

function cancelLightWheelPresetEdit() {
    if (!lightWheelPresetEdit || !lightWheelPrevLevels) {
        closeLightWheelModal();
        return;
    }
    var targetId = lightWheelPresetEdit.targetId;
    lightRgbLevelsById[targetId] = {
        r: lightWheelPrevLevels.r,
        g: lightWheelPrevLevels.g,
        b: lightWheelPrevLevels.b
    };
    var card = document.querySelector('.light-card--device[data-id="' + targetId + '"]');
    if (card) {
        updateLightRgbUI(card, lightRgbLevelsById[targetId]);
        updateLightColorWheel(card, targetId, getLightRgbDisplayLevels(targetId, lightRgbLevelsById[targetId]));
    }
    sendLightRgb(targetId);
    closeLightWheelModal();
}

function saveLightWheelPresetEdit() {
    if (!lightWheelPresetEdit) {
        closeLightWheelModal();
        return;
    }
    var targetId = lightWheelPresetEdit.targetId;
    var slot = lightWheelPresetEdit.slot;
    sendLightRgb(targetId);
    sendLightPreset(targetId, 'save', slot);
    closeLightWheelModal();
}

function initLightColorWheelModal(targetId) {
    var modal = document.getElementById('light-wheel-modal');
    if (!modal || !targetId) return;
    var wheel = modal.querySelector('.light-color-wheel');
    if (!wheel) return;
    if (wheel.dataset.wheelReady === '1') return;
    var canvas = wheel.querySelector('.light-color-canvas');
    var thumb = wheel.querySelector('.light-color-thumb');
    if (!canvas || !thumb) return;
    var size = Math.max(200, wheel.clientWidth || 0);
    canvas.width = size * (window.devicePixelRatio || 1);
    canvas.height = size * (window.devicePixelRatio || 1);
    drawLightColorWheel(canvas);
    wheel.dataset.wheelReady = '1';

    function setFromEvent(evt) {
        if (evt.cancelable) evt.preventDefault();
        var rect = canvas.getBoundingClientRect();
        var x = evt.clientX - rect.left;
        var y = evt.clientY - rect.top;
        var cx = rect.width / 2;
        var cy = rect.height / 2;
        var dx = x - cx;
        var dy = y - cy;
        var dist = Math.sqrt(dx * dx + dy * dy);
        var radius = rect.width / 2;
        if (dist > radius) {
            dx *= radius / dist;
            dy *= radius / dist;
            dist = radius;
        }
        var sat = Math.min(1, dist / radius);
        var hue = (Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360;
        lightRgbHueById[targetId] = hue;
        lightRgbSatById[targetId] = sat;
        var rgb = hsvToRgbPercent(hue, sat, 1);
        updateLightRgbLevel(targetId, 'r', rgb.r);
        updateLightRgbLevel(targetId, 'g', rgb.g);
        updateLightRgbLevel(targetId, 'b', rgb.b);
        queueLightRgbSend(targetId);
        updateLightColorWheel(modal, targetId, rgb);
    }

    canvas.addEventListener('pointerdown', function(evt) {
        if (evt.cancelable) evt.preventDefault();
        lightRgbWheelActiveById[targetId] = true;
        canvas.setPointerCapture(evt.pointerId);
        setFromEvent(evt);
    }, { passive: false });
    canvas.addEventListener('pointermove', function(evt) {
        if (!lightRgbWheelActiveById[targetId]) return;
        setFromEvent(evt);
    }, { passive: false });
    function endWheel(evt) {
        if (!lightRgbWheelActiveById[targetId]) return;
        lightRgbWheelActiveById[targetId] = false;
        if (lightRgbDebounceById[targetId]) {
            clearTimeout(lightRgbDebounceById[targetId]);
            lightRgbDebounceById[targetId] = null;
        }
        sendLightRgb(targetId);
    }
    canvas.addEventListener('pointerup', endWheel, { passive: false });
    canvas.addEventListener('pointercancel', endWheel, { passive: false });
}

var lightSceneEditor = null;
function getSceneEditorDefaultState(targetId) {
    var card = document.querySelector('.light-card--device[data-id="' + targetId + '"]');
    var brightnessSlider = card ? card.querySelector('.light-brightness-slider') : null;
    var brightness = brightnessSlider ? parseInt(brightnessSlider.value || "0", 10) : 100;
    var rgbBytes = getDigitalColorForTarget(targetId);
    var count = getDigitalCountForTarget(targetId);
    var paletteKey = lightPaletteById[targetId] || '';
    var gradientKey = lightGradientById[targetId] || '';
    var lastEffect = lightLastEffectById[targetId];
    return {
        targetId: targetId,
        slot: 1,
        mode: 'solid',
        r: clampRgbPercent(Math.round(rgbBytes.r / 2.55)),
        g: clampRgbPercent(Math.round(rgbBytes.g / 2.55)),
        b: clampRgbPercent(Math.round(rgbBytes.b / 2.55)),
        brightness: clampRgbPercent(brightness),
        palette: paletteKey,
        gradient: gradientKey,
        pattern_style: getLightPatternStyle(targetId),
        effect: (lastEffect && lastEffect.type) ? lastEffect.type : 'chase',
        effect_mode: getLightEffectMode(targetId),
        effect_direction: getLightEffectDirection(targetId),
        delay_ms: lightDigitalDefaultDelayMs,
        steps: Math.min(lightDigitalDefaultSteps, count || lightDigitalDefaultSteps),
        count: count
    };
}
function loadSceneEditorFromPreset(targetId, slot) {
    var state = getSceneEditorDefaultState(targetId);
    state.slot = slot;
    var preset = lightPresetsById[targetId] && lightPresetsById[targetId][slot];
    if (preset && preset.set) {
        var presetMode = (preset.mode || state.mode).toLowerCase();
        if (presetMode === 'palette') presetMode = 'pattern';
        state.mode = presetMode;
        state.r = typeof preset.r === 'number' ? preset.r : state.r;
        state.g = typeof preset.g === 'number' ? preset.g : state.g;
        state.b = typeof preset.b === 'number' ? preset.b : state.b;
        state.brightness = typeof preset.brightness === 'number' ? preset.brightness : state.brightness;
        state.pattern_style = preset.pattern_style || state.pattern_style;
        if (state.mode === 'pattern' || state.mode === 'scroll' || state.mode === 'morph' || state.mode === 'sweep') {
            state.palette = preset.palette || state.palette;
        } else if (state.mode === 'gradient') {
            state.gradient = preset.palette || state.gradient;
        }
        state.effect = preset.effect || state.effect;
        state.effect_mode = preset.effect_mode || state.effect_mode;
        state.effect_direction = preset.effect_direction || state.effect_direction;
        state.delay_ms = typeof preset.delay_ms === 'number' && preset.delay_ms > 0 ? preset.delay_ms : state.delay_ms;
        state.steps = typeof preset.steps === 'number' && preset.steps > 0 ? preset.steps : state.steps;
        state.count = typeof preset.count === 'number' && preset.count > 0 ? preset.count : state.count;
    }
    return state;
}
function openLightSceneEditor(targetId) {
    if (!targetId) return;
    var wiring = getLightWiringForTarget(targetId);
    if (!wiring || wiring.uiMode !== 'digital') return;
    var modal = document.getElementById('light-scene-modal');
    if (!modal) return;
    lightSceneEditor = loadSceneEditorFromPreset(targetId, 1);
    modal.style.display = 'flex';
    document.body.style.overflow = 'hidden';
    initLightSceneEditorModal();
    renderLightScenePaletteOptions(modal, targetId);
    renderLightSceneGradientOptions(modal, targetId);
    renderLightSceneScrollOptions(modal, targetId);
    renderLightSceneMorphOptions(modal, targetId);
    syncLightSceneEditorUI(modal);
}
function closeLightSceneEditor() {
    var modal = document.getElementById('light-scene-modal');
    if (!modal) return;
    modal.style.display = 'none';
    document.body.style.overflow = '';
    lightSceneEditor = null;
}
function setSceneEditorSlot(slot) {
    if (!lightSceneEditor || !lightSceneEditor.targetId) return;
    lightSceneEditor = loadSceneEditorFromPreset(lightSceneEditor.targetId, slot);
    var modal = document.getElementById('light-scene-modal');
    if (modal) syncLightSceneEditorUI(modal);
}
function renderLightScenePaletteOptions(modal, targetId) {
    renderLightScenePaletteList(modal, targetId, '.light-scene-palette-list', 'light-scene-palette', 'palette', function(key) {
        if (!lightSceneEditor) return;
        lightSceneEditor.palette = key;
    });
}
function renderLightSceneGradientOptions(modal, targetId) {
    renderLightScenePaletteList(modal, targetId, '.light-scene-gradient-list', 'light-scene-gradient', 'gradient', function(key) {
        if (!lightSceneEditor) return;
        lightSceneEditor.gradient = key;
    });
}
function renderLightSceneScrollOptions(modal, targetId) {
    renderLightScenePaletteList(modal, targetId, '.light-scene-scroll-list', 'light-scene-scroll', 'palette', function(key) {
        if (!lightSceneEditor) return;
        lightSceneEditor.palette = key;
    });
}
function renderLightSceneMorphOptions(modal, targetId) {
    renderLightScenePaletteList(modal, targetId, '.light-scene-morph-list', 'light-scene-morph', 'palette', function(key) {
        if (!lightSceneEditor) return;
        lightSceneEditor.palette = key;
    });
}
function renderLightScenePaletteList(modal, targetId, selector, buttonClass, datasetKey, onSelect) {
    var container = modal ? modal.querySelector(selector) : null;
    if (!container) return;
    var list = getLightPaletteList(targetId);
    container.innerHTML = '';
    list.forEach(function(palette) {
        var button = document.createElement('button');
        button.type = 'button';
        button.className = buttonClass;
        if (datasetKey === 'gradient') {
            button.dataset.gradient = palette.key;
        } else {
            button.dataset.palette = palette.key;
        }
        button.style.setProperty('--palette', paletteGradientFromColors(palette.colors));
        var span = document.createElement('span');
        span.textContent = palette.name;
        button.appendChild(span);
        button.addEventListener('click', function() {
            if (typeof onSelect === 'function') onSelect(palette.key);
            syncLightSceneEditorUI(modal);
        });
        container.appendChild(button);
    });
}
function buildScenePayloadFromEditor() {
    if (!lightSceneEditor) return null;
    var targetId = lightSceneEditor.targetId;
    var count = getDigitalCountForTarget(targetId);
    var payload = {
        mode: lightSceneEditor.mode,
        brightness: clampRgbPercent(lightSceneEditor.brightness),
        count: count || lightSceneEditor.count || lightDigitalDefaultCount
    };
    if (lightSceneEditor.mode === 'solid') {
        payload.r = clampRgbPercent(lightSceneEditor.r);
        payload.g = clampRgbPercent(lightSceneEditor.g);
        payload.b = clampRgbPercent(lightSceneEditor.b);
    } else if (lightSceneEditor.mode === 'pattern') {
        var list = getLightPaletteList(targetId);
        var palette = findPaletteByKey(list, lightSceneEditor.palette);
        if (palette) payload.palette = palette.name;
        payload.pattern_style = lightSceneEditor.pattern_style || 'stripes';
    } else if (lightSceneEditor.mode === 'gradient') {
        var gradientList = getLightPaletteList(targetId);
        var gradient = findPaletteByKey(gradientList, lightSceneEditor.gradient);
        if (gradient) payload.palette = gradient.name;
    } else if (lightSceneEditor.mode === 'scroll' || lightSceneEditor.mode === 'morph' || lightSceneEditor.mode === 'sweep') {
        var scrollList = getLightPaletteList(targetId);
        var scrollPalette = findPaletteByKey(scrollList, lightSceneEditor.palette);
        if (scrollPalette) payload.palette = scrollPalette.name;
        payload.effect_mode = lightSceneEditor.effect_mode;
        payload.effect_direction = lightSceneEditor.effect_direction;
        payload.delay_ms = Math.max(10, lightSceneEditor.delay_ms || lightDigitalDefaultDelayMs);
        payload.steps = Math.max(1, lightSceneEditor.steps || lightDigitalDefaultSteps);
    } else if (lightSceneEditor.mode === 'effect') {
        payload.effect = lightSceneEditor.effect;
        payload.effect_mode = lightSceneEditor.effect_mode;
        payload.effect_direction = lightSceneEditor.effect_direction;
        payload.delay_ms = Math.max(10, lightSceneEditor.delay_ms || lightDigitalDefaultDelayMs);
        payload.steps = Math.max(1, lightSceneEditor.steps || lightDigitalDefaultSteps);
        payload.r = clampRgbPercent(lightSceneEditor.r);
        payload.g = clampRgbPercent(lightSceneEditor.g);
        payload.b = clampRgbPercent(lightSceneEditor.b);
        if (payload.effect === 'rainbow') {
            payload.steps = Math.max(1, Math.floor((count || 1) * lightRainbowStepFactor));
        }
    }
    return payload;
}
function updateSceneEditorPreview(modal) {
    if (!modal || !lightSceneEditor) return;
    var swatch = modal.querySelector('.light-scene-preview-swatch');
    var text = modal.querySelector('.light-scene-preview-text');
    if (!swatch || !text) return;
    var brightness = clampRgbPercent(lightSceneEditor.brightness);
    var title = '';
    var background = '';
    if (lightSceneEditor.mode === 'pattern') {
        var list = getLightPaletteList(lightSceneEditor.targetId);
        var palette = findPaletteByKey(list, lightSceneEditor.palette);
        if (palette) {
            var scaled = scalePaletteColors(palette.colors, brightness);
            background = paletteGradientFromColors(scaled);
            var patternStyle = lightSceneEditor.pattern_style || 'stripes';
            title = "Pattern " + patternStyle + " " + palette.name + " @" + brightness + "%";
        }
    } else if (lightSceneEditor.mode === 'gradient') {
        var gradList = getLightPaletteList(lightSceneEditor.targetId);
        var gradient = findPaletteByKey(gradList, lightSceneEditor.gradient);
        if (gradient) {
            var scaledGradient = scalePaletteColors(gradient.colors, brightness);
            background = paletteGradientFromColors(scaledGradient);
            title = "Gradient " + gradient.name + " @" + brightness + "%";
        }
    } else if (lightSceneEditor.mode === 'scroll' || lightSceneEditor.mode === 'morph' || lightSceneEditor.mode === 'sweep') {
        var scrollList = getLightPaletteList(lightSceneEditor.targetId);
        var scrollPalette = findPaletteByKey(scrollList, lightSceneEditor.palette);
        if (scrollPalette) {
            var scaledScroll = scalePaletteColors(scrollPalette.colors, brightness);
            background = paletteGradientFromColors(scaledScroll);
            var label = lightSceneEditor.mode === 'scroll' ? 'Scroll' : (lightSceneEditor.mode === 'morph' ? 'Morph' : 'Sweep');
            title = label + " " + scrollPalette.name + " @" + brightness + "%";
        }
    } else if (lightSceneEditor.mode === 'effect') {
        if (lightSceneEditor.effect === 'rainbow') {
            background = 'linear-gradient(120deg, #ff5a5a, #ffd35a, #4fd1c5, #7f5cff)';
            title = "Effect Rainbow @" + brightness + "%";
        } else {
            var er = scaleRgbPercentToByte(lightSceneEditor.r, brightness);
            var eg = scaleRgbPercentToByte(lightSceneEditor.g, brightness);
            var eb = scaleRgbPercentToByte(lightSceneEditor.b, brightness);
            background = gradientFromRgb(er, eg, eb);
            title = "Effect " + lightSceneEditor.effect + " @" + brightness + "%";
        }
    } else {
        var sr = scaleRgbPercentToByte(lightSceneEditor.r, brightness);
        var sg = scaleRgbPercentToByte(lightSceneEditor.g, brightness);
        var sb = scaleRgbPercentToByte(lightSceneEditor.b, brightness);
        background = "rgb(" + sr + "," + sg + "," + sb + ")";
        title = "Solid @" + brightness + "%";
    }
    swatch.style.background = background || '#1c2320';
    text.textContent = title || 'Preview';
}
function syncLightSceneEditorUI(modal) {
    if (!modal || !lightSceneEditor) return;
    if (lightSceneEditor.mode === 'pattern' && !lightSceneEditor.palette) {
        var list = getLightPaletteList(lightSceneEditor.targetId);
        if (list && list.length) {
            lightSceneEditor.palette = list[0].key;
        }
    }
    if (lightSceneEditor.mode === 'gradient' && !lightSceneEditor.gradient) {
        var gradientList = getLightPaletteList(lightSceneEditor.targetId);
        if (gradientList && gradientList.length) {
            lightSceneEditor.gradient = gradientList[0].key;
        }
    }
    if ((lightSceneEditor.mode === 'scroll' || lightSceneEditor.mode === 'morph' || lightSceneEditor.mode === 'sweep') && !lightSceneEditor.palette) {
        var scrollList = getLightPaletteList(lightSceneEditor.targetId);
        if (scrollList && scrollList.length) {
            lightSceneEditor.palette = scrollList[0].key;
        }
    }
    if (lightSceneEditor.mode === 'effect' && !lightSceneEditor.effect) {
        lightSceneEditor.effect = 'chase';
    }
    if (!lightSceneEditor.pattern_style) lightSceneEditor.pattern_style = 'stripes';
    if (!lightSceneEditor.effect_mode) lightSceneEditor.effect_mode = 'loop';
    if (!lightSceneEditor.effect_direction) lightSceneEditor.effect_direction = 'pingpong';
    var slotButtons = modal.querySelectorAll('.light-scene-slot');
    slotButtons.forEach(function(btn) {
        btn.classList.toggle('is-active', parseInt(btn.dataset.slot || "0", 10) === lightSceneEditor.slot);
    });
    var modeButtons = modal.querySelectorAll('.light-scene-mode');
    modeButtons.forEach(function(btn) {
        btn.classList.toggle('is-active', btn.dataset.mode === lightSceneEditor.mode);
    });
    var panels = modal.querySelectorAll('.light-scene-panel');
    panels.forEach(function(panel) {
        panel.classList.toggle('is-active', panel.classList.contains('light-scene-panel--' + lightSceneEditor.mode));
    });
    var rgbSliders = modal.querySelectorAll('.light-scene-rgb-slider');
    rgbSliders.forEach(function(slider) {
        var channel = slider.dataset.channel || '';
        if (channel === 'r') slider.value = lightSceneEditor.r;
        if (channel === 'g') slider.value = lightSceneEditor.g;
        if (channel === 'b') slider.value = lightSceneEditor.b;
    });
    var paletteButtons = modal.querySelectorAll('.light-scene-palette');
    paletteButtons.forEach(function(btn) {
        btn.classList.toggle('is-active', btn.dataset.palette === lightSceneEditor.palette);
    });
    var gradientButtons = modal.querySelectorAll('.light-scene-gradient');
    gradientButtons.forEach(function(btn) {
        btn.classList.toggle('is-active', btn.dataset.gradient === lightSceneEditor.gradient);
    });
    var scrollButtons = modal.querySelectorAll('.light-scene-scroll');
    scrollButtons.forEach(function(btn) {
        btn.classList.toggle('is-active', btn.dataset.palette === lightSceneEditor.palette);
    });
    var morphButtons = modal.querySelectorAll('.light-scene-morph');
    morphButtons.forEach(function(btn) {
        btn.classList.toggle('is-active', btn.dataset.palette === lightSceneEditor.palette);
    });
    var patternButtons = modal.querySelectorAll('.light-scene-pattern');
    patternButtons.forEach(function(btn) {
        btn.classList.toggle('is-active', btn.dataset.pattern === lightSceneEditor.pattern_style);
    });
    var effectButtons = modal.querySelectorAll('.light-scene-effect');
    effectButtons.forEach(function(btn) {
        btn.classList.toggle('is-active', btn.dataset.effect === lightSceneEditor.effect);
    });
    var effectModeButtons = modal.querySelectorAll('.light-scene-effect-mode');
    effectModeButtons.forEach(function(btn) {
        btn.classList.toggle('is-active', btn.dataset.mode === lightSceneEditor.effect_mode);
    });
    var effectDirectionButtons = modal.querySelectorAll('.light-scene-effect-direction');
    effectDirectionButtons.forEach(function(btn) {
        btn.classList.toggle('is-active', btn.dataset.direction === lightSceneEditor.effect_direction);
    });
    var delaySliders = modal.querySelectorAll('.light-scene-delay-slider');
    var delayValues = modal.querySelectorAll('.light-scene-delay-value');
    delaySliders.forEach(function(slider) { slider.value = lightSceneEditor.delay_ms; });
    delayValues.forEach(function(el) { el.textContent = lightSceneEditor.delay_ms + "ms"; });
    var stepsSliders = modal.querySelectorAll('.light-scene-steps-slider');
    var stepsValues = modal.querySelectorAll('.light-scene-steps-value');
    var disableSteps = lightSceneEditor.mode === 'effect' && lightSceneEditor.effect === 'rainbow';
    stepsSliders.forEach(function(slider) {
        slider.value = lightSceneEditor.steps;
        slider.disabled = disableSteps;
    });
    stepsValues.forEach(function(el) { el.textContent = lightSceneEditor.steps; });
    var brightnessSlider = modal.querySelector('.light-scene-brightness-slider');
    var brightnessValue = modal.querySelector('.light-scene-brightness-value');
    if (brightnessSlider) brightnessSlider.value = lightSceneEditor.brightness;
    if (brightnessValue) brightnessValue.textContent = lightSceneEditor.brightness + "%";
    updateSceneEditorPreview(modal);
}
function updateLightSceneEditorFromInput(modal, key, value) {
    if (!lightSceneEditor) return;
    lightSceneEditor[key] = value;
    syncLightSceneEditorUI(modal);
}
function applySceneEditor(targetId, scene) {
    var card = document.querySelector('.light-card--device[data-id="' + targetId + '"]');
    if (typeof scene.brightness === 'number') {
        var brightness = clampRgbPercent(scene.brightness);
        if (card) {
            var slider = card.querySelector('.light-brightness-slider');
            var values = card.querySelectorAll('.light-brightness-value');
            var fill = card.querySelector('.light-brightness-fill');
            if (slider) slider.value = String(brightness);
            if (values && values.length) {
                values.forEach(function(el){ el.textContent = brightness + "%"; });
            }
            if (fill) updateLightBrightnessFill(fill, brightness, targetId);
        }
        sendLightBrightness(targetId, brightness);
    }
    if (scene.mode === 'solid') {
        var payload = {
            count: getDigitalCountForTarget(targetId),
            r: Math.round(clampRgbPercent(scene.r) * 2.55),
            g: Math.round(clampRgbPercent(scene.g) * 2.55),
            b: Math.round(clampRgbPercent(scene.b) * 2.55)
        };
        lightDigitalColorById[targetId] = { r: payload.r, g: payload.g, b: payload.b };
        lightDigitalOutputModeById[targetId] = 'solid';
        lightPaletteById[targetId] = '';
        if (card) setEffectButtonsFromRgb(card, lightDigitalColorById[targetId]);
        stopDigitalEffectThen(targetId, function() {
            sendLightDigitalTest(targetId, payload);
        });
        return;
    }
    if (scene.mode === 'pattern') {
        var list = getLightPaletteList(targetId);
        var paletteKey = normalizePaletteKey(scene.palette || '');
        var palette = findPaletteByKey(list, paletteKey);
        if (!palette) {
            palette = list.find(function(p){ return p.name === scene.palette; }) || null;
        }
        if (!palette) return;
        lightDigitalOutputModeById[targetId] = 'pattern';
        lightPaletteById[targetId] = palette.key;
        lightGradientById[targetId] = '';
        if (card) {
            setLightPaletteMode(card, targetId, 'pattern', false);
            setLightPatternStyle(card, targetId, scene.pattern_style || 'stripes', false);
            updateEffectButtonsFromPalette(card, palette.key);
            var buttons = card.querySelectorAll('.light-digital-palette');
            buttons.forEach(function(btn) {
                btn.classList.toggle('is-selected', btn.dataset.palette === palette.key);
            });
        }
        stopDigitalEffectThen(targetId, function() {
            sendLightDigitalPalette(targetId, {
                name: palette.name,
                colors: palette.colors,
                count: getDigitalCountForTarget(targetId),
                pattern_style: scene.pattern_style || 'stripes'
            });
        });
        return;
    }
    if (scene.mode === 'gradient') {
        var gradientList = getLightPaletteList(targetId);
        var gradientKey = normalizePaletteKey(scene.palette || '');
        var gradient = findPaletteByKey(gradientList, gradientKey);
        if (!gradient) {
            gradient = gradientList.find(function(p){ return p.name === scene.palette; }) || null;
        }
        if (!gradient) return;
        lightDigitalOutputModeById[targetId] = 'gradient';
        lightGradientById[targetId] = gradient.key;
        lightPaletteById[targetId] = '';
        if (card) {
            setLightPaletteMode(card, targetId, 'gradient', false);
            updateEffectButtonsFromPalette(card, gradient.key);
            var gradientButtons = card.querySelectorAll('.light-digital-gradient');
            gradientButtons.forEach(function(btn) {
                btn.classList.toggle('is-selected', btn.dataset.gradient === gradient.key);
            });
        }
        stopDigitalEffectThen(targetId, function() {
            sendLightDigitalGradient(targetId, { name: gradient.name, colors: gradient.colors, count: getDigitalCountForTarget(targetId) });
        });
        return;
    }
    if (scene.mode === 'scroll' || scene.mode === 'morph' || scene.mode === 'sweep') {
        var scrollList = getLightPaletteList(targetId);
        var scrollKey = normalizePaletteKey(scene.palette || '');
        var scrollPalette = findPaletteByKey(scrollList, scrollKey);
        if (!scrollPalette) {
            scrollPalette = scrollList.find(function(p){ return p.name === scene.palette; }) || null;
        }
        if (!scrollPalette) return;
        lightDigitalOutputModeById[targetId] = scene.mode;
        lightPaletteById[targetId] = scrollPalette.key;
        lightGradientById[targetId] = '';
        lightEffectModeById[targetId] = scene.effect_mode || getLightEffectMode(targetId);
        lightEffectDirectionById[targetId] = scene.effect_direction || getLightEffectDirection(targetId);
        if (card) {
            setLightPaletteMode(card, targetId, scene.mode, false);
            updateEffectButtonsFromPalette(card, scrollPalette.key);
            setLightEffectMode(card, targetId, lightEffectModeById[targetId], false);
            setLightEffectDirection(card, targetId, lightEffectDirectionById[targetId], false);
            var speedSlider = card.querySelector('.light-effect-speed-slider');
            var speedValue = card.querySelector('.light-effect-speed-value');
            if (speedSlider) speedSlider.value = String(scene.delay_ms || lightDigitalDefaultDelayMs);
            if (speedValue) speedValue.textContent = (scene.delay_ms || lightDigitalDefaultDelayMs) + "ms";
        }
        var payload = {
            name: scrollPalette.name,
            colors: scrollPalette.colors,
            count: getDigitalCountForTarget(targetId),
            steps: scene.steps || lightDigitalDefaultSteps,
            delay_ms: scene.delay_ms || lightDigitalDefaultDelayMs,
            mode: lightEffectModeById[targetId],
            direction: lightEffectDirectionById[targetId]
        };
        stopDigitalEffectThen(targetId, function() {
            if (scene.mode === 'scroll') {
                sendLightDigitalScroll(targetId, payload);
            } else if (scene.mode === 'morph') {
                sendLightDigitalMorph(targetId, payload);
            } else {
                sendLightDigitalSweep(targetId, payload);
            }
        });
        return;
    }
    if (scene.mode === 'effect') {
        var effectType = scene.effect || 'chase';
        var count = getDigitalCountForTarget(targetId);
        var payload = {
            count: count,
            steps: scene.steps || lightDigitalDefaultSteps,
            delay_ms: scene.delay_ms || lightDigitalDefaultDelayMs,
            mode: scene.effect_mode || getLightEffectMode(targetId),
            direction: scene.effect_direction || getLightEffectDirection(targetId)
        };
        lightDigitalOutputModeById[targetId] = 'effect';
        lightEffectModeById[targetId] = payload.mode;
        lightEffectDirectionById[targetId] = payload.direction;
        if (card) {
            setLightEffectMode(card, targetId, payload.mode, false);
            setLightEffectDirection(card, targetId, payload.direction, false);
            var speedSlider = card.querySelector('.light-effect-speed-slider');
            var speedValue = card.querySelector('.light-effect-speed-value');
            if (speedSlider) speedSlider.value = String(payload.delay_ms);
            if (speedValue) speedValue.textContent = payload.delay_ms + "ms";
        }
        if (effectType === 'rainbow') {
            payload.steps = Math.max(1, Math.floor((count || 1) * lightRainbowStepFactor));
            sendLightDigitalRainbow(targetId, payload);
            return;
        }
        payload.r = clampRgbPercent(scene.r);
        payload.g = clampRgbPercent(scene.g);
        payload.b = clampRgbPercent(scene.b);
        payload.r = Math.round(payload.r * 2.55);
        payload.g = Math.round(payload.g * 2.55);
        payload.b = Math.round(payload.b * 2.55);
        if (effectType === 'chase') return sendLightDigitalChase(targetId, payload);
        if (effectType === 'wipe') return sendLightDigitalWipe(targetId, payload);
        if (effectType === 'pulse') return sendLightDigitalPulse(targetId, payload);
    }
}
function initLightSceneEditorModal() {
    var modal = document.getElementById('light-scene-modal');
    if (!modal || modal.dataset.ready === '1') return;
    modal.dataset.ready = '1';
    var closeBtn = modal.querySelector('.light-scene-modal-close');
    if (closeBtn) closeBtn.addEventListener('click', closeLightSceneEditor);
    modal.addEventListener('click', function(evt) {
        if (evt.target === modal) closeLightSceneEditor();
    });
    var slotButtons = modal.querySelectorAll('.light-scene-slot');
    slotButtons.forEach(function(btn) {
        btn.addEventListener('click', function() {
            var slot = parseInt(btn.dataset.slot || "0", 10);
            if (slot) setSceneEditorSlot(slot);
        });
    });
    var modeButtons = modal.querySelectorAll('.light-scene-mode');
    modeButtons.forEach(function(btn) {
        btn.addEventListener('click', function() {
            updateLightSceneEditorFromInput(modal, 'mode', btn.dataset.mode || 'solid');
        });
    });
    var rgbSliders = modal.querySelectorAll('.light-scene-rgb-slider');
    rgbSliders.forEach(function(slider) {
        slider.addEventListener('input', function() {
            var channel = slider.dataset.channel || '';
            var value = clampRgbPercent(parseInt(slider.value || "0", 10));
            if (!lightSceneEditor) return;
            if (channel === 'r') lightSceneEditor.r = value;
            if (channel === 'g') lightSceneEditor.g = value;
            if (channel === 'b') lightSceneEditor.b = value;
            syncLightSceneEditorUI(modal);
        });
    });
    var effectButtons = modal.querySelectorAll('.light-scene-effect');
    effectButtons.forEach(function(btn) {
        btn.addEventListener('click', function() {
            updateLightSceneEditorFromInput(modal, 'effect', btn.dataset.effect || 'chase');
        });
    });
    var patternButtons = modal.querySelectorAll('.light-scene-pattern');
    patternButtons.forEach(function(btn) {
        btn.addEventListener('click', function() {
            updateLightSceneEditorFromInput(modal, 'pattern_style', btn.dataset.pattern || 'stripes');
        });
    });
    var effectModeButtons = modal.querySelectorAll('.light-scene-effect-mode');
    effectModeButtons.forEach(function(btn) {
        btn.addEventListener('click', function() {
            updateLightSceneEditorFromInput(modal, 'effect_mode', btn.dataset.mode || 'loop');
        });
    });
    var effectDirectionButtons = modal.querySelectorAll('.light-scene-effect-direction');
    effectDirectionButtons.forEach(function(btn) {
        btn.addEventListener('click', function() {
            updateLightSceneEditorFromInput(modal, 'effect_direction', btn.dataset.direction || 'pingpong');
        });
    });
    var delaySliders = modal.querySelectorAll('.light-scene-delay-slider');
    delaySliders.forEach(function(slider) {
        slider.addEventListener('input', function() {
            var value = Math.max(10, parseInt(slider.value || "0", 10));
            updateLightSceneEditorFromInput(modal, 'delay_ms', value);
        });
    });
    var stepsSliders = modal.querySelectorAll('.light-scene-steps-slider');
    stepsSliders.forEach(function(slider) {
        slider.addEventListener('input', function() {
            var value = Math.max(1, parseInt(slider.value || "0", 10));
            updateLightSceneEditorFromInput(modal, 'steps', value);
        });
    });
    var brightnessSlider = modal.querySelector('.light-scene-brightness-slider');
    if (brightnessSlider) {
        brightnessSlider.addEventListener('input', function() {
            var value = clampRgbPercent(parseInt(brightnessSlider.value || "0", 10));
            updateLightSceneEditorFromInput(modal, 'brightness', value);
        });
    }
    var applyBtn = modal.querySelector('.light-scene-apply');
    if (applyBtn) {
        applyBtn.addEventListener('click', function() {
            if (!lightSceneEditor) return;
            var scene = buildScenePayloadFromEditor();
            if (!scene) return;
            applySceneEditor(lightSceneEditor.targetId, scene);
        });
    }
    var saveBtn = modal.querySelector('.light-scene-save');
    if (saveBtn) {
        saveBtn.addEventListener('click', function() {
            if (!lightSceneEditor) return;
            var scene = buildScenePayloadFromEditor();
            if (!scene) return;
            var payload = { action: 'save', slot: lightSceneEditor.slot };
            Object.keys(scene).forEach(function(key) { payload[key] = scene[key]; });
            sendLightDigitalPreset(lightSceneEditor.targetId, payload);
        });
    }
}

function hexToRgbPercent(hex) {
    if (!hex || hex[0] !== '#' || (hex.length !== 7)) {
        return { r: 0, g: 0, b: 0 };
    }
    var r = parseInt(hex.slice(1, 3), 16);
    var g = parseInt(hex.slice(3, 5), 16);
    var b = parseInt(hex.slice(5, 7), 16);
    return {
        r: clampRgbPercent(Math.round(r / 2.55)),
        g: clampRgbPercent(Math.round(g / 2.55)),
        b: clampRgbPercent(Math.round(b / 2.55))
    };
}

function queueLightRgbSend(targetId) {
    if (!isRoleAvailable('light')) return;
    var levels = ensureLightRgbLevels(targetId);
    var last = lightRgbLastSentById[targetId];
    if (last) {
        var delta = Math.max(
            Math.abs(levels.r - last.r),
            Math.abs(levels.g - last.g),
            Math.abs(levels.b - last.b)
        );
        if (delta < 2) {
            return;
        }
    }
    if (lightRgbDebounceById[targetId]) {
        clearTimeout(lightRgbDebounceById[targetId]);
    }
    lightRgbDebounceById[targetId] = setTimeout(function() {
        lightRgbDebounceById[targetId] = null;
        lightRgbLastSentById[targetId] = { r: levels.r, g: levels.g, b: levels.b };
        sendLightRgb(targetId);
    }, 120);
}

function syncLightRgbFromResponse(targetId, res) {
    if (!res) return;
    if (typeof res.r !== 'number' || typeof res.g !== 'number' || typeof res.b !== 'number') return;
    lightRgbLevelsById[targetId] = { r: res.r, g: res.g, b: res.b };
    lightRgbLastSentById[targetId] = { r: res.r, g: res.g, b: res.b };
    lightRgbLoadedById[targetId] = true;
    var card = document.querySelector('.light-card--device[data-id="' + targetId + '"]');
    if (card) {
        updateLightRgbUI(card, lightRgbLevelsById[targetId]);
        var cacheKey = card.dataset.cacheKey || targetId;
        markLightRgbLoaded(cacheKey);
        updateLightLoading(card, cacheKey);
    }
}

function clampRgbByte(value) {
    return Math.max(0, Math.min(255, value));
}
function scaleRgbPercentToByte(value, brightness) {
    var percent = (typeof value === 'number') ? value : 0;
    var scale = (typeof brightness === 'number') ? brightness / 100 : 1;
    return clampRgbByte(Math.round((percent * scale) * 2.55));
}
function scalePaletteColors(colors, brightness) {
    if (!Array.isArray(colors) || !colors.length) return [];
    var scale = (typeof brightness === 'number') ? brightness / 100 : 1;
    return colors.map(function(c) {
        return {
            r: clampRgbByte(Math.round((c.r || 0) * scale)),
            g: clampRgbByte(Math.round((c.g || 0) * scale)),
            b: clampRgbByte(Math.round((c.b || 0) * scale))
        };
    });
}
function presetPreviewForMode(targetId, preset) {
    if (!preset || !preset.set) return null;
    var brightness = (typeof preset.brightness === 'number') ? preset.brightness : 100;
    var mode = (preset.mode || 'solid').toLowerCase();
    if (mode === 'palette' && preset.palette) {
        var list = getLightPaletteList(targetId);
        var paletteKey = normalizePaletteKey(preset.palette);
        var palette = findPaletteByKey(list, paletteKey);
        if (!palette) {
            palette = list.find(function(p){ return p.name === preset.palette; }) || null;
        }
        if (palette && palette.colors && palette.colors.length >= 2) {
            var scaled = scalePaletteColors(palette.colors, brightness);
            return {
                background: paletteGradientFromColors(scaled),
                title: "Saved: Palette " + palette.name + " @ " + brightness + "%"
            };
        }
    }
    if (mode === 'gradient' && preset.palette) {
        var gradList = getLightPaletteList(targetId);
        var gradientKey = normalizePaletteKey(preset.palette);
        var gradient = findPaletteByKey(gradList, gradientKey);
        if (!gradient) {
            gradient = gradList.find(function(p){ return p.name === preset.palette; }) || null;
        }
        if (gradient && gradient.colors && gradient.colors.length >= 2) {
            var scaledGradient = scalePaletteColors(gradient.colors, brightness);
            return {
                background: paletteGradientFromColors(scaledGradient),
                title: "Saved: Gradient " + gradient.name + " @ " + brightness + "%"
            };
        }
    }
    if (mode === 'effect' && preset.effect) {
        var effect = String(preset.effect).toLowerCase();
        if (effect === 'palette' && preset.palette) {
            var effList = getLightPaletteList(targetId);
            var effectKey = normalizePaletteKey(preset.palette);
            var effectPalette = findPaletteByKey(effList, effectKey);
            if (!effectPalette) {
                effectPalette = effList.find(function(p){ return p.name === preset.palette; }) || null;
            }
            if (effectPalette && effectPalette.colors && effectPalette.colors.length >= 2) {
                var scaledEffect = scalePaletteColors(effectPalette.colors, brightness);
                return {
                    background: paletteGradientFromColors(scaledEffect),
                    title: "Saved: Effect " + effectPalette.name + " @ " + brightness + "%"
                };
            }
        }
        if (effect === 'rainbow') {
            return {
                background: 'linear-gradient(120deg, #ff5a5a, #ffd35a, #4fd1c5, #7f5cff)',
                title: "Saved: Effect Rainbow @ " + brightness + "%"
            };
        }
        var er = scaleRgbPercentToByte(preset.r, brightness);
        var eg = scaleRgbPercentToByte(preset.g, brightness);
        var eb = scaleRgbPercentToByte(preset.b, brightness);
        return {
            background: gradientFromRgb(er, eg, eb),
            title: "Saved: Effect " + preset.effect + " @ " + brightness + "%"
        };
    }
    var sr = scaleRgbPercentToByte(preset.r, brightness);
    var sg = scaleRgbPercentToByte(preset.g, brightness);
    var sb = scaleRgbPercentToByte(preset.b, brightness);
    return {
        background: "rgb(" + sr + "," + sg + "," + sb + ")",
        title: "Saved: R" + (preset.r || 0) + " G" + (preset.g || 0) + " B" + (preset.b || 0) + " @ " + brightness + "%"
    };
}

function applyLightPresetUI(card, targetId) {
    if (!card || !targetId) return;
    var presets = lightPresetsById[targetId] || {};
    var buttons = card.querySelectorAll('.light-preset-btn');
    if (!buttons || !buttons.length) return;
    buttons.forEach(function(btn) {
        var slot = parseInt(btn.dataset.slot || "0", 10);
        var data = presets[slot];
        var isSet = data && data.set;
        btn.classList.toggle('is-set', !!isSet);
        if (isSet) {
            var preview = presetPreviewForMode(targetId, data);
            btn.title = preview ? preview.title : "Saved preset";
            btn.style.background = "";
            if (preview && preview.background) {
                btn.style.setProperty('--preset-color', preview.background);
            } else {
                btn.style.removeProperty('--preset-color');
            }
        } else {
            btn.title = "Empty preset";
            btn.style.background = "";
            btn.style.removeProperty('--preset-color');
        }
    });
}

function updateLightPresetFromResponse(targetId, preset) {
    if (!preset || !targetId) return;
    var slot = parseInt(preset.slot || "0", 10);
    if (!slot) return;
    if (!lightPresetsById[targetId]) lightPresetsById[targetId] = {};
    lightPresetsById[targetId][slot] = {
        set: !!preset.set,
        r: typeof preset.r === 'number' ? preset.r : 0,
        g: typeof preset.g === 'number' ? preset.g : 0,
        b: typeof preset.b === 'number' ? preset.b : 0,
        brightness: typeof preset.brightness === 'number' ? preset.brightness : 0,
        mode: preset.mode || '',
        palette: preset.palette || '',
        effect: preset.effect || '',
        effect_mode: preset.effect_mode || '',
        effect_direction: preset.effect_direction || '',
        delay_ms: typeof preset.delay_ms === 'number' ? preset.delay_ms : 0,
        steps: typeof preset.steps === 'number' ? preset.steps : 0,
        count: typeof preset.count === 'number' ? preset.count : 0
    };
    var card = document.querySelector('.light-card--device[data-id="' + targetId + '"]');
    if (card) applyLightPresetUI(card, targetId);
}

function ensureLightPresets(targetId) {
    if (!targetId) return;
    var wiring = getLightWiringForTarget(targetId);
    if (!wiring || (wiring.uiMode !== 'rgb' && wiring.uiMode !== 'digital')) return;
    var lastFetch = lightPresetFetchTsById[targetId] || 0;
    if (lightPresetsById[targetId] && (Date.now() - lastFetch) < lightPresetStaleMs) {
        var cacheKey = lightCacheKeyById[targetId] || targetId;
        var card = document.querySelector('.light-card--device[data-id="' + targetId + '"]');
        markLightPresetsLoaded(cacheKey);
        if (card) updateLightLoading(card, cacheKey);
        return;
    }
    if (lightPresetFetchInFlightById[targetId]) return;
    var target = lightTargetsById[targetId];
    if (!target) return;
    var presetEndpoint = (wiring.uiMode === 'digital') ? '/rpc/Light.DigitalPreset' : '/rpc/Light.Preset';
    var base = getLightBaseUrl(target);
    lightPresetFetchInFlightById[targetId] = true;
    fetch(base + presetEndpoint)
        .then(function(resp){ return resp.json(); })
        .then(function(res){
            if (!res || !Array.isArray(res.presets) || res.presets.length === 0) {
                console.warn('Light presets empty', {
                    targetId: targetId,
                    wiring: wiring,
                    response: res
                });
                logUiEvent('Light presets empty for ' + targetId);
                lightPresetFetchTsById[targetId] = 0;
                setTimeout(function(){ ensureLightPresets(targetId); }, 500);
                return;
            }
            var next = {};
            res.presets.forEach(function(p) {
                var slot = parseInt(p.slot || "0", 10);
                if (!slot) return;
                next[slot] = {
                    set: !!p.set,
                    r: typeof p.r === 'number' ? p.r : 0,
                    g: typeof p.g === 'number' ? p.g : 0,
                    b: typeof p.b === 'number' ? p.b : 0,
                    brightness: typeof p.brightness === 'number' ? p.brightness : 0,
                    mode: p.mode || '',
                    palette: p.palette || '',
                    effect: p.effect || '',
                    effect_mode: p.effect_mode || '',
                    effect_direction: p.effect_direction || '',
                    delay_ms: typeof p.delay_ms === 'number' ? p.delay_ms : 0,
                    steps: typeof p.steps === 'number' ? p.steps : 0,
                    count: typeof p.count === 'number' ? p.count : 0
                };
            });
            lightPresetsById[targetId] = next;
            lightPresetFetchTsById[targetId] = Date.now();
            var card = document.querySelector('.light-card--device[data-id="' + targetId + '"]');
            if (card) {
                applyLightPresetUI(card, targetId);
                var cacheKey = card.dataset.cacheKey || targetId;
                markLightPresetsLoaded(cacheKey);
                updateLightLoading(card, cacheKey);
            }
        })
        .catch(function(){})
        .finally(function(){
            lightPresetFetchInFlightById[targetId] = false;
            var cacheKey = lightCacheKeyById[targetId] || targetId;
            var card = document.querySelector('.light-card--device[data-id="' + targetId + '"]');
            markLightPresetsLoaded(cacheKey);
            if (card) updateLightLoading(card, cacheKey);
        });
}

function renderLightPaletteButtons(card, targetId) {
    if (!card || !targetId) return;
    var container = card.querySelector('.light-digital-palettes');
    if (!container) return;
    var palettes = getLightPaletteList(targetId);
    container.innerHTML = '';
    palettes.forEach(function(palette) {
        var button = document.createElement('button');
        button.type = 'button';
        button.className = 'light-digital-palette';
        button.dataset.palette = palette.key;
        button.style.setProperty('--palette', paletteGradientFromColors(palette.colors));
        var span = document.createElement('span');
        span.textContent = palette.name;
        button.appendChild(span);
        button.addEventListener('click', function() {
            lightPaletteById[targetId] = palette.key;
            lightGradientById[targetId] = '';
            lightDigitalOutputModeById[targetId] = getLightPaletteMode(targetId);
            markLightDigitalLocalChange(targetId);
            applyLightPaletteSelection(card, button);
            updateEffectButtonsFromPalette(card, palette.key);
            updateLightToggleStatusImmediate(card, targetId);
            if (palette.colors && palette.colors.length) {
                applySelectedPaletteMode(card, targetId);
            }
        });
        if (lightPaletteById[targetId] === palette.key) {
            button.classList.add('is-selected');
        }
        container.appendChild(button);
    });
    if (lightPaletteById[targetId]) {
        updateEffectButtonsFromPalette(card, lightPaletteById[targetId]);
    }
}

function renderLightGradientButtons(card, targetId) {
    if (!card || !targetId) return;
    var container = card.querySelector('.light-digital-gradients');
    if (!container) return;
    var palettes = getLightPaletteList(targetId);
    container.innerHTML = '';
    palettes.forEach(function(palette) {
        var button = document.createElement('button');
        button.type = 'button';
        button.className = 'light-digital-gradient';
        button.dataset.gradient = palette.key;
        button.style.setProperty('--palette', paletteGradientFromColors(palette.colors));
        var span = document.createElement('span');
        span.textContent = palette.name;
        button.appendChild(span);
        button.addEventListener('click', function() {
            lightGradientById[targetId] = palette.key;
            lightPaletteById[targetId] = '';
            lightDigitalOutputModeById[targetId] = 'gradient';
            markLightDigitalLocalChange(targetId);
            applyLightGradientSelection(card, button);
            updateEffectButtonsFromPalette(card, palette.key);
            updateLightToggleStatusImmediate(card, targetId);
            if (palette.colors && palette.colors.length) {
                stopDigitalEffectThen(targetId, function() {
                    sendLightDigitalGradient(targetId, {
                        name: palette.name,
                        colors: palette.colors,
                        count: getDigitalCountForTarget(targetId)
                    });
                });
            }
        });
        if (lightGradientById[targetId] === palette.key) {
            button.classList.add('is-selected');
        }
        container.appendChild(button);
    });
    if (lightGradientById[targetId]) {
        updateEffectButtonsFromPalette(card, lightGradientById[targetId]);
    }
}

function normalizePaletteList(list) {
    if (!Array.isArray(list)) return [];
    return list.map(function(item, idx) {
        var rawName = item && (item.name || item.key || '');
        var fallback = 'Palette ' + (idx + 1);
        var name = sanitizePaletteName(rawName, fallback);
        var key = normalizePaletteKey(name || rawName);
        return {
            key: key || normalizePaletteKey(rawName) || '',
            name: name || fallback,
            colors: Array.isArray(item.colors) ? item.colors : []
        };
    }).filter(function(item) {
        return item.key && item.colors.length >= 2;
    });
}

function mergePaletteDefaults(list) {
    if (!Array.isArray(list)) return lightPaletteDefaults.slice();
    var merged = list.slice();
    lightPaletteDefaults.forEach(function(def) {
        var exists = merged.some(function(item) { return item.key === def.key; });
        if (!exists) merged.push(def);
    });
    return merged;
}

function ensureLightPalettes(targetId) {
    if (!targetId) return;
    var lastFetch = lightPaletteFetchTsById[targetId] || 0;
    if (lightPaletteListById[targetId] && (Date.now() - lastFetch) < lightPaletteStaleMs) return;
    if (lightPaletteFetchInFlightById[targetId]) return;
    var target = lightTargetsById[targetId];
    if (!target) return;
    lightPaletteFetchInFlightById[targetId] = true;
    var base = getLightBaseUrl(target);
    fetch(base + '/rpc/Light.DigitalPalette')
        .then(function(resp){ return resp.json(); })
        .then(function(res){
            if (!res || !Array.isArray(res.palettes)) return;
            var list = normalizePaletteList(res.palettes);
            if (list.length < lightPaletteDefaults.length) {
                list = mergePaletteDefaults(list);
            }
            if (list.length) {
                lightPaletteListById[targetId] = list;
                lightPaletteFetchTsById[targetId] = Date.now();
                var card = document.querySelector('.light-card--device[data-id="' + targetId + '"]');
                if (card) {
                    renderLightPaletteButtons(card, targetId);
                }
            } else {
                console.warn('Light palettes empty', {
                    targetId: targetId,
                    response: res
                });
                logUiEvent('Light palettes empty for ' + targetId);
                lightPaletteListById[targetId] = [];
                lightPaletteFetchTsById[targetId] = Date.now();
            }
        })
        .catch(function(){})
        .finally(function(){
            lightPaletteFetchInFlightById[targetId] = false;
        });
}
function updateLightStatusPill() {
    var pill = document.getElementById('light-status-pill');
    if (!pill) return;
    if (currentModule !== 'light' || !lightTargets.length) {
        pill.classList.add('hidden');
        return;
    }
    var countEl = document.getElementById('light-pill-count');
    var roomsEl = document.getElementById('light-pill-rooms');
    var dotEl = document.getElementById('light-pill-dot');
    var now = Date.now();
    var online = 0;
    var rooms = {};
    var offlineThreshold = getLightOfflineThresholdMs();
    lightTargets.forEach(function(t) {
        var cacheKey = lightCacheKeyById[t.id] || getLightCacheKey(t);
        var lastSeen = lightLastSeenById[cacheKey] || t.last_seen || 0;
        var isOnline = lastSeen && (now - lastSeen) <= offlineThreshold;
        if (isOnline) online += 1;
        rooms[(t.room || "Unknown").toLowerCase()] = true;
    });
    var total = lightTargets.length;
    var roomCount = Object.keys(rooms).length;
    if (countEl) countEl.textContent = "Lights " + online + "/" + total;
    if (roomsEl) roomsEl.textContent = "Rooms " + roomCount;
    if (dotEl) dotEl.classList.toggle('is-warning', online < total);
    pill.classList.remove('hidden');
}
function getLightRoomSummary(room) {
    var roomTargets = lightTargets.filter(function(t){ return (t.room || "Unknown") === room; });
    var states = roomTargets.map(function(t) {
        var cacheKey = lightCacheKeyById[t.id] || getLightCacheKey(t);
        return (lightLastKnownStateById[cacheKey] || "").toLowerCase();
    });
    var allOn = states.length > 0 && states.every(function(s){ return s === 'on'; });
    var allOff = states.length > 0 && states.every(function(s){ return s === 'off'; });
    return { allOn: allOn, allOff: allOff };
}
function updateLightRoomActionStates() {
    var groups = document.querySelectorAll('.light-room-group');
    groups.forEach(function(group) {
        var room = group.dataset.room;
        if (!room) return;
        var summary = getLightRoomSummary(room);
        var allOnBtn = group.querySelector('.light-room-action[data-action="all-on"]');
        var allOffBtn = group.querySelector('.light-room-action[data-action="all-off"]');
        if (allOnBtn) allOnBtn.disabled = lightControlsLocked || summary.allOn;
        if (allOffBtn) allOffBtn.disabled = lightControlsLocked || summary.allOff;
    });
}
var runningPreset = null; // {slot, headTargetMs, footTargetMs}
var prevHeadSec = 0;
var prevFootSec = 0;
var lastHeadMoveTs = 0;
var lastFootMoveTs = 0;
var motionTimerId = null; // auto-stop for manual motions
var lastHeadActive = false;
var lastFootActive = false;
var motionCmds = ["HEAD_UP","HEAD_DOWN","FOOT_UP","FOOT_DOWN","ALL_UP","ALL_DOWN"];
var lastHeadDir = "STOPPED";
var lastFootDir = "STOPPED";
var prevRelayHeadDir = "STOPPED";
var prevRelayFootDir = "STOPPED";
var optoPins = [35, 36, 37, 38];
var lastOptoStates = [1, 1, 1, 1];
var remoteActiveCmds = {};
var lastRemoteEventMs = 0;
var remotePulseUntil = {};
var remotePulseMs = 350;

function setRemoteButtonActive(cmd, active) {
    var idMap = {
        "HEAD_UP": "btn-head-up",
        "HEAD_DOWN": "btn-head-down",
        "FOOT_UP": "btn-foot-up",
        "FOOT_DOWN": "btn-foot-down",
        "ALL_UP": "btn-all-up",
        "ALL_DOWN": "btn-all-down"
    };
    var btnId = idMap[cmd];
    if (!btnId) return;
    var btn = document.getElementById(btnId);
    if (!btn) return;
    if (active) btn.classList.add('btn-remote-press');
    else btn.classList.remove('btn-remote-press');
}

function updateRemoteButtonsFromOptos(optoValues) {
    var nowTs = Date.now();
    var newRemoteHeadDir = "STOPPED";
    var newRemoteFootDir = "STOPPED";
    if (optoValues[0] === 0 && optoValues[1] === 1) newRemoteHeadDir = "UP";
    else if (optoValues[1] === 0 && optoValues[0] === 1) newRemoteHeadDir = "DOWN";
    if (optoValues[2] === 0 && optoValues[3] === 1) newRemoteFootDir = "UP";
    else if (optoValues[3] === 0 && optoValues[2] === 1) newRemoteFootDir = "DOWN";

    var newRemoteAllDir = (newRemoteHeadDir === newRemoteFootDir) ? newRemoteHeadDir : "STOPPED";
    var nextActive = {};
    if (newRemoteAllDir !== "STOPPED") {
        nextActive["ALL_" + newRemoteAllDir] = true;
    } else {
        if (newRemoteHeadDir !== "STOPPED") nextActive["HEAD_" + newRemoteHeadDir] = true;
        if (newRemoteFootDir !== "STOPPED") nextActive["FOOT_" + newRemoteFootDir] = true;
    }

    var cmds = ["HEAD_UP","HEAD_DOWN","FOOT_UP","FOOT_DOWN","ALL_UP","ALL_DOWN"];
    cmds.forEach(function(cmd) {
        var pulseActive = remotePulseUntil[cmd] && remotePulseUntil[cmd] > nowTs;
        var active = !!nextActive[cmd] || pulseActive;
        if (remoteActiveCmds[cmd] !== active) {
            setRemoteButtonActive(cmd, active);
            remoteActiveCmds[cmd] = active;
        }
    });
}

function applyRemotePulse(cmd) {
    if (!cmd) return;
    remotePulseUntil[cmd] = Date.now() + remotePulseMs;
    setRemoteButtonActive(cmd, true);
    remoteActiveCmds[cmd] = true;
}

function attachLightPresetHandlers(button, targetId) {
    if (!button || !targetId) return;
    var holdTimer = null;
    var didHold = false;
    var holdMs = 650;
    function clearHold() {
        if (holdTimer) {
            clearTimeout(holdTimer);
            holdTimer = null;
        }
    }
    function startHold() {
        didHold = false;
        clearHold();
        holdTimer = setTimeout(function() {
            didHold = true;
            var slot = parseInt(button.dataset.slot || "0", 10);
            sendLightPreset(targetId, 'save', slot);
        }, holdMs);
    }
    function endHold() {
        clearHold();
    }
    button.addEventListener('pointerdown', function() {
        startHold();
    });
    button.addEventListener('pointerup', function() {
        if (!didHold) {
            var slot = parseInt(button.dataset.slot || "0", 10);
            var preset = lightPresetsById[targetId] && lightPresetsById[targetId][slot];
            var wiring = getLightWiringForTarget(targetId);
            if (wiring && wiring.uiMode === 'digital') {
                if (!preset || !preset.set) {
                    showToast('Preset empty');
                    endHold();
                    return;
                }
                sendLightPreset(targetId, 'apply', slot);
                endHold();
                return;
            }
            if (preset && preset.set) {
                var current = ensureLightRgbLevels(targetId);
                var cardEl = button.closest('.light-card--device');
                var brightnessSlider = cardEl ? cardEl.querySelector('.light-brightness-slider') : null;
                var currentBrightness = brightnessSlider ? parseInt(brightnessSlider.value || "0", 10) : 0;
                var matches =
                    current.r === preset.r &&
                    current.g === preset.g &&
                    current.b === preset.b &&
                    currentBrightness === preset.brightness;
                if (matches) {
                    openLightWheelPresetEditor(targetId, slot);
                } else {
                    sendLightPreset(targetId, 'apply', slot);
                }
            } else {
                sendLightPreset(targetId, 'apply', slot);
            }
        }
        endHold();
    });
    button.addEventListener('pointerleave', endHold);
    button.addEventListener('pointercancel', endHold);
}
function getBedBaseUrl() {
    if (!currentBedTargetId || !bedTargetsById[currentBedTargetId]) return '';
    var target = bedTargetsById[currentBedTargetId];
    if (target.isLocal || !target.host) return '';
    if (target.host.startsWith('http://') || target.host.startsWith('https://')) return target.host;
    return 'http://' + target.host;
}

function getLightBaseUrl(target) {
    if (!target || !target.host || target.isLocal) return '';
    if (target.host.startsWith('http://') || target.host.startsWith('https://')) return target.host;
    return 'http://' + target.host;
}
function isMotionCommand(cmd) {
    return motionCmds.indexOf(cmd) !== -1;
}

function computeRemainingMs(cmd) {
    var headMaxMs = headMaxSec * 1000;
    var footMaxMs = footMaxSec * 1000;
    var remMs = 0;
    if (cmd === "HEAD_UP") remMs = Math.max(0, headMaxMs - currentLiveHeadMs);
    else if (cmd === "HEAD_DOWN") remMs = Math.max(0, currentLiveHeadMs);
    else if (cmd === "FOOT_UP") remMs = Math.max(0, footMaxMs - currentLiveFootMs);
    else if (cmd === "FOOT_DOWN") remMs = Math.max(0, currentLiveFootMs);
    else if (cmd === "ALL_UP") remMs = Math.max(Math.max(0, headMaxMs - currentLiveHeadMs), Math.max(0, footMaxMs - currentLiveFootMs));
    else if (cmd === "ALL_DOWN") remMs = Math.max(Math.max(0, currentLiveHeadMs), Math.max(0, currentLiveFootMs));
    return remMs;
}

var headMaxSec = 28;
var footMaxSec = 43;
const SVG_VIEWBOX_TRAVEL_HEIGHT = 108; 
const FRAME_Y_POSITION = 140; 
const MATTRESS_Y_BASE = 116; 
const HEAD_X_START = 0;
const HEAD_X_END = 120;
const GAP_X_START = 120;
const GAP_X_END = 170;
const FOOT_TRIANGLE_X_START = 170;
const FOOT_TRIANGLE_X_END = 260; 
const FOOT_BAR_X_START = 260;
const FOOT_BAR_X_END = 350; 

const PRESET_DEFAULTS = {
    'zg': { head: 10000, foot: 40000, label: "Zero G" },
    'snore': { head: 10000, foot: 0, label: "Anti-Snore" },
    'legs': { head: 0, foot: 43000, label: "Legs Up" },
    'p1': { head: 22000, foot: 14000, label: "Work" },
    'p2': { head: 16000, foot: 25000, label: "TV" }
};
const PRESET_CMD_MAP = {
    "ZERO_G": "zg",
    "ANTI_SNORE": "snore",
    "LEGS_UP": "legs",
    "P1": "p1",
    "P2": "p2",
    "P3": "p3",
    "FLAT": "flat",
    "MAX": "max"
};

function formatBootTime(timestamp) {
    try {
        var date = new Date(timestamp * 1000);
        var options = {
            month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true
        };
        return date.toLocaleString(undefined, options);
    } catch (e) {
        console.error("Error formatting date:", e);
        return "Unknown";
    }
}

function formatDuration(totalSeconds) {
    try {
        var days = Math.floor(totalSeconds / 86400);
        totalSeconds %= 86400;
        var hours = Math.floor(totalSeconds / 3600);
        totalSeconds %= 3600;
        var minutes = Math.floor(totalSeconds / 60);
        var seconds = Math.floor(totalSeconds % 60);
        var parts = [];
        if (days > 0) parts.push(days + "d");
        if (hours > 0 || parts.length) parts.push(hours + "h");
        if (minutes > 0 || parts.length) parts.push(minutes + "m");
        parts.push(seconds + "s");
        return parts.join("");
    } catch (e) {
        return "0s";
    }
}

function showOfflineOverlay() {
    if (!currentModule.startsWith('bed:')) return;
    var overlay = document.getElementById('offline-overlay');
    if (overlay) {
        overlay.classList.remove('hidden');
        offlineShown = true;
        var lastEl = document.getElementById('offline-last-seen');
        if (lastEl) lastEl.textContent = window.BedLooks ? BedLooks.lastSeen() : "";
    }
    setBedLocked(true);
    updateBedSummaryStatus(false);
}
// While the bed doesn't answer, only the tabs of the other devices can be used.
function setBedLocked(locked) {
    if (locked && !document.body.classList.contains('bed-lost')) {
        closeSettingsMenu();
        closeSetModal();
        closeSaveSlot();
    }
    document.body.classList.toggle('bed-lost', locked);
    ['bed-look', 'bed-tab', 'status-stack'].forEach(function(id) {
        var el = document.getElementById(id);
        if (el) el.inert = locked;
    });
    if (window.BedLooks) BedLooks.lost(locked);
}
function hideOfflineOverlay() {
    var overlay = document.getElementById('offline-overlay');
    if (overlay) {
        overlay.classList.add('hidden');
        offlineShown = false;
    }
    setBedLocked(false);
    updateBedSummaryStatus(true);
}
function syncOfflineOverlay() {
    if (!currentModule.startsWith('bed:')) {
        hideOfflineOverlay();
        return;
    }
    if (offlineShown) {
        showOfflineOverlay();
    }
}
function checkOffline() {
    if (offlineShown) return;
    if (!currentModule.startsWith('bed:')) return;
    var delta = Date.now() - lastStatusOkTs;
    if (delta > offlineThresholdMs) {
        showOfflineOverlay();
    }
}

function calculateIconPoints(headPos, footPos) {
    var base_y = 14; 
    var travel_y = 10; 
    var h_end = 10;
    var g_start = 10;
    var g_end = 14;
    var f_tri_start = 14;
    var f_tri_end = 20;
    var f_bar_start = 20;
    var f_bar_end = 24;
    var headPercent = (headPos / (headMaxSec * 1000)) * 100;
    var footPercent = (footPos / (footMaxSec * 1000)) * 100;
    headPercent = Math.max(0, Math.min(100, headPercent));
    footPercent = Math.max(0, Math.min(100, footPercent));
    var headY = base_y - (travel_y * (headPercent / 100));
    var footY = base_y - (travel_y * (footPercent / 100) * 0.5);
    var points = '0,' + headY + ' ' + h_end + ',' + base_y + ' ' + g_start + ',' + base_y + ' ' + g_end + ',' + base_y + ' ' + f_tri_start + ',' + base_y + ' ' + f_tri_end + ',' + footY + ' ' + f_bar_start + ',' + footY + ' ' + f_bar_end + ',' + footY;
    return points;
}

function updatePresetButton(slot, headPos, footPos, label) {
    var btnLabelEl, iconLineEl;
    var defaultLabel = slot.toUpperCase(); 
    if (slot === 'p1') { btnLabelEl = document.getElementById('p1-label-text'); iconLineEl = document.getElementById('p1-icon-line'); }
    else if (slot === 'p2') { btnLabelEl = document.getElementById('p2-label-text'); iconLineEl = document.getElementById('p2-icon-line'); }
    else if (slot === 'zg') { btnLabelEl = document.getElementById('zg-label-text'); iconLineEl = document.getElementById('zg-icon-line'); }
    else if (slot === 'snore') { btnLabelEl = document.getElementById('snore-label-text'); iconLineEl = document.getElementById('snore-icon-line'); }
    else if (slot === 'legs') { btnLabelEl = document.getElementById('legs-label-text'); iconLineEl = document.getElementById('legs-icon-line'); }
    else if (slot === 'p3') { btnLabelEl = document.getElementById('p3-label-text'); iconLineEl = document.getElementById('p3-icon-line'); }
    else { return; }
    if (!btnLabelEl || !iconLineEl) return;
    label = (label || defaultLabel); 
    btnLabelEl.textContent = label;
    var points = calculateIconPoints(headPos || 0, footPos || 0);
    iconLineEl.setAttribute('points', points);
    if (!presetData[slot]) presetData[slot] = {};
    presetData[slot].label = label;
    presetData[slot].head = headPos || 0;
    presetData[slot].foot = footPos || 0;
}

// The user's own button: a position once filled, a "+ Save" button while empty,
// and not there at all on a bed whose firmware doesn't have it.
function updateOwnButton(data) {
    var btn = document.getElementById('btn-p3');
    if (!btn) return;
    var known = data && typeof data.p3_label === 'string';
    if (!known) delete presetData.p3;
    else {
        if (data.p3_label) updatePresetButton('p3', data.p3_head, data.p3_foot, data.p3_label);
        presetData.p3 = { head: data.p3_head || 0, foot: data.p3_foot || 0, label: data.p3_label, sym: data.p3_sym || 'star' };
    }
    var empty = known && !data.p3_label;
    btn.classList.toggle('hidden', !known);
    btn.classList.toggle('is-empty', empty);
    if (empty) document.getElementById('p3-label-text').textContent = 'Save';
    var option = document.querySelector('#preset-select option[value="p3"]');
    if (option) option.hidden = option.disabled = !known || empty;
}
function onOwnButton(btnEl) {
    if (presetData.p3 && presetData.p3.label) sendCmd('P3', btnEl);
    else openSaveSlot();
}

// Bed.Status carries every preset, so a change made on another phone shows here too.
function syncPresets(data) {
    var changed = false;
    ['zg', 'snore', 'legs', 'p1', 'p2', 'p3'].forEach(function(slot) {
        var now = presetData[slot] || {};
        if (now.head === data[slot + '_head'] && now.foot === data[slot + '_foot'] && now.label === data[slot + '_label'] &&
            (slot !== 'p3' || now.sym === data.p3_sym)) return;
        changed = true;
        if (slot === 'p3') updateOwnButton(data);
        else updatePresetButton(slot, data[slot + '_head'], data[slot + '_foot'], data[slot + '_label']);
    });
    if (changed) updateModalDropdown();
}

function updateStatusDisplay(data) { 
    var statusEl1 = document.getElementById("status-line-1");
    var statusEl2 = document.getElementById("status-line-2"); 

    lastStatusOkTs = Date.now();
    lastConnectedText = new Date(lastStatusOkTs).toLocaleString();
    hideOfflineOverlay();
    updateBedSummaryStatus(true);

    if (typeof data.headMax === 'number') headMaxSec = data.headMax;
    if (typeof data.footMax === 'number') footMaxSec = data.footMax;
    updateLimitInputs(false);
    if (typeof window.setTravelLimits === 'function') {
        window.setTravelLimits(headMaxSec, footMaxSec);
    }

    var formattedTime = formatBootTime(data.bootTime);
    var formattedDuration = formatDuration(data.uptime); 
    if (statusEl1) statusEl1.textContent = "";
    var durText = document.getElementById("status-duration-text");
    if (durText) durText.textContent = formattedDuration;
    
    var headPosNum = parseFloat(data.headPos) || 0;
    var footPosNum = parseFloat(data.footPos) || 0;
    if (typeof data.headDir === 'string') lastHeadDir = data.headDir;
    if (typeof data.footDir === 'string') lastFootDir = data.footDir;
    currentLiveHeadMs = headPosNum * 1000;
    currentLiveFootMs = footPosNum * 1000;
    var nowTs = Date.now();
    var headDelta = Math.abs(headPosNum - prevHeadSec);
    var footDelta = Math.abs(footPosNum - prevFootSec);
    var headMoving = headDelta > 0.01; // ~10ms movement delta
    var footMoving = footDelta > 0.01;
    if (headMoving) lastHeadMoveTs = nowTs;
    if (footMoving) lastFootMoveTs = nowTs;
    prevHeadSec = headPosNum;
    prevFootSec = footPosNum;

    var headActive = headMoving || (nowTs - lastHeadMoveTs < 700);
    var footActive = footMoving || (nowTs - lastFootMoveTs < 700);
    lastHeadActive = headActive;
    lastFootActive = footActive;

    if (typeof window.updateBedVisualizer === 'function') {
        window.updateBedVisualizer(headPosNum, footPosNum, headActive, footActive);
    }
    updateBedSummaryFromStatus(data);
    var optoValues = [data.opto1, data.opto2, data.opto3, data.opto4];
    for (var i = 0; i < optoValues.length; i++) {
        if (typeof optoValues[i] !== 'number') continue;
        lastOptoStates[i] = optoValues[i];
    }
    updateRemoteButtonsFromOptos(optoValues);
    if (typeof data.remoteEventMs === 'number' && data.remoteEventMs > 0) {
        if (data.remoteEventMs !== lastRemoteEventMs) {
            lastRemoteEventMs = data.remoteEventMs;
        }
    }
    var newRemoteHeadDir = "STOPPED";
    var newRemoteFootDir = "STOPPED";
    if (optoValues[0] === 0 && optoValues[1] === 1) newRemoteHeadDir = "UP";
    else if (optoValues[1] === 0 && optoValues[0] === 1) newRemoteHeadDir = "DOWN";
    if (optoValues[2] === 0 && optoValues[3] === 1) newRemoteFootDir = "UP";
    else if (optoValues[3] === 0 && optoValues[2] === 1) newRemoteFootDir = "DOWN";

    var newRemoteAllDir = (newRemoteHeadDir === newRemoteFootDir) ? newRemoteHeadDir : "STOPPED";
    var nextActive = {};
    if (newRemoteAllDir !== "STOPPED") {
        nextActive["ALL_" + newRemoteAllDir] = true;
    } else {
        if (newRemoteHeadDir !== "STOPPED") nextActive["HEAD_" + newRemoteHeadDir] = true;
        if (newRemoteFootDir !== "STOPPED") nextActive["FOOT_" + newRemoteFootDir] = true;
    }

    var cmds = ["HEAD_UP","HEAD_DOWN","FOOT_UP","FOOT_DOWN","ALL_UP","ALL_DOWN"];
    cmds.forEach(function(cmd) {
        var active = !!nextActive[cmd];
        if (remoteActiveCmds[cmd] !== active) {
            setRemoteButtonActive(cmd, active);
            remoteActiveCmds[cmd] = active;
        }
    });

    if (runningPreset) {
        var toleranceMs = 200; // allow small drift
        var headMs = currentLiveHeadMs;
        var footMs = currentLiveFootMs;
        var headDone = Math.abs(headMs - runningPreset.headTargetMs) <= toleranceMs;
        var footDone = Math.abs(footMs - runningPreset.footTargetMs) <= toleranceMs;
        if (headDone && footDone) {
            clearRunningPresets();
            setStopHighlight(false);
            clearMotionHighlight();
            runningPreset = null;
        }
    }
    if (window.BedLooks) {
        BedLooks.status(headPosNum, footPosNum, lastHeadDir, lastFootDir, typeof data.activePreset === 'string' ? data.activePreset : '');
    }
}

function clearRunningPresets() {
    var allPresets = document.querySelectorAll('.preset-btn.btn-running');
    for (var i = 0; i < allPresets.length; i++) {
        allPresets[i].classList.remove('btn-running');
    }
    runningPreset = null;
}

function setStopHighlight(on) {
    if (!stopBtnEl) return;
    if (on) stopBtnEl.classList.add('btn-running');
    else stopBtnEl.classList.remove('btn-running');
}

function setMotionHighlight(btn, cmd) {
    if (activeMotionBtn && activeMotionBtn !== btn) {
        activeMotionBtn.classList.remove('btn-active-motion');
    }
    activeMotionBtn = btn;
    activeMotionCmd = cmd || null;
    if (activeMotionBtn) activeMotionBtn.classList.add('btn-active-motion');
}

function clearMotionHighlight() {
    if (activeMotionBtn) {
        activeMotionBtn.classList.remove('btn-active-motion');
        activeMotionBtn = null;
        activeMotionCmd = null;
    }
}

function handlePressStart(cmd, btnEl, source) {
    var now = Date.now();
    if (source === 'mouse' && lastPointerType === 'touch' && (now - lastPointerTime) < duplicatePointerWindowMs) {
        return; // ignore synthetic mouse after touch
    }
    lastPointerType = source || '';
    lastPointerTime = now;
    // Toggle: if same button pressed while active, issue STOP and return
    if (activeMotionBtn && btnEl && activeMotionBtn === btnEl) {
        stopCmd(true);
        holdActive = false;
        return;
    }
    holdPressStartTs = Date.now();
    holdActive = true;
    var isMotion = isMotionCommand(cmd);
    if (!isMotion) setStopHighlight(true);
    if (btnEl) setMotionHighlight(btnEl, cmd);
    if (uiPressLogEnabled) {
        logUiEvent("UI pressStart ts=" + new Date().toISOString() + " cmd=" + cmd + " source=" + (source||""));
    }
    sendCmd(cmd, btnEl);
}

function handlePressEnd(source) {
    var now = Date.now();
    if (source === 'mouse' && lastPointerType === 'touch' && (now - lastPointerTime) < duplicatePointerWindowMs) {
        return; // ignore synthetic mouse after touch
    }
    if (!holdActive) return;
    var dur = now - holdPressStartTs;
    holdActive = false;
    if (dur >= holdThresholdMs) {
        stopCmd(true);
    } else {
        // Single tap on motion: ensure stop pulsing
        if (activeMotionBtn) setStopHighlight(true);
        if (activeMotionCmd && isMotionCommand(activeMotionCmd)) {
            if (motionTimerId) { clearTimeout(motionTimerId); motionTimerId = null; }
            var rem = computeRemainingMs(activeMotionCmd);
            var bufferMs = 1500;
            if (rem > 0) {
                motionTimerId = setTimeout(function() { stopCmd(false); }, rem + bufferMs);
            } else {
                motionTimerId = setTimeout(function() { stopCmd(false); }, 200);
            }
        }
    }
    if (uiPressLogEnabled) {
        logUiEvent("UI pressEnd ts=" + new Date().toISOString() + " duration=" + dur + "ms");
    }
}

function sendCmd(cmd, btnElement, label, extraData) {
    console.log("Sent: " + cmd);
    var presetCmds = ["ZERO_G", "FLAT", "ANTI_SNORE", "LEGS_UP", "P1", "P2", "P3", "MAX"];
    var isPreset = presetCmds.indexOf(cmd) > -1;

    // Toggle behavior: if a preset is already running and pressed again, stop
    if (isPreset && btnElement && btnElement.classList.contains('btn-running')) {
        stopCmd(true);
        return;
    }

    clearRunningPresets(); 
    if (motionTimerId) { clearTimeout(motionTimerId); motionTimerId = null; }
    var motionCmd = isMotionCommand(cmd);
    if (cmd !== "STOP" && cmd !== "SAVE_P3") {
        if (!motionCmd || !holdActive) setStopHighlight(true);
        if (btnElement) setMotionHighlight(btnElement, cmd);
    }

    if (cmd !== "STOP" && !cmd.startsWith('FLAT') && !cmd.startsWith('SET_') && !cmd.startsWith('RESET_') &&    
        !cmd.startsWith('ZERO_G') && !cmd.startsWith('ANTI_SNORE') && !cmd.startsWith('LEGS_UP') && !cmd.startsWith('P1') && !cmd.startsWith('P2') && !cmd.startsWith('P3') &&
        !cmd.startsWith('MAX') && cmd !== 'MOVE_TO' && cmd !== 'SAVE_P3') {
        pressStartTime = Date.now();
        activeCommand = cmd;
    }

    if (btnElement) {
        btnElement.classList.add('btn-running'); 
        if (isPreset) {
            var slot = PRESET_CMD_MAP[cmd] || cmd.toLowerCase();
            var headT = 0, footT = 0;
            if (presetData[slot]) {
                headT = presetData[slot].head || 0;
                footT = presetData[slot].foot || 0;
            } else if (slot === 'flat') {
                headT = 0; footT = 0;
            } else if (slot === 'max') {
                headT = headMaxSec * 1000;
                footT = footMaxSec * 1000;
            }
            runningPreset = { slot: slot, headTargetMs: headT, footTargetMs: footT };
        }
    }
    
    var body = { cmd: cmd };
    if (label !== undefined) body.label = label;
    if (extraData) { Object.assign(body, extraData); }
    
    var base = getBedBaseUrl();
    fetch(base + '/rpc/Bed.Command', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
    })
    .then(function(response) { return response.json(); })
    .then(function(status) {
        var result = status.result || status;
        updateStatusDisplay(result);

        var slotToUpdate = null;
        if (result.saved_pos) slotToUpdate = result.saved_pos;
        if (result.saved_label) slotToUpdate = result.saved_label;
        if (result.reset) slotToUpdate = result.reset;

        if (slotToUpdate === 'p3') {
            updateOwnButton(result);
            updateModalDropdown();
        } else if (slotToUpdate) {
            updatePresetButton(slotToUpdate, result[slotToUpdate+'_head'], result[slotToUpdate+'_foot'], result[slotToUpdate+'_label']);
            updateModalDropdown();
        }

        if (isPreset) {
            var maxWait = parseInt(result.maxWait) || 0;
            if (maxWait > 0) {
                var waitMs = maxWait + 1500;
                if (presetTimerId) clearTimeout(presetTimerId);
                presetTimerId = setTimeout(function() { stopCmd(false); }, waitMs);
            } else {
                clearRunningPresets();
            }
        }
    })
    .catch(function(error) {
        console.error("Fetch error for " + cmd + ":", error);
        clearRunningPresets(); 
        runningPreset = null;
        setStopHighlight(false);
    });
}

function stopCmd(isManualPress) {
    if (presetTimerId) { clearTimeout(presetTimerId); presetTimerId = null; }
    if (motionTimerId) { clearTimeout(motionTimerId); motionTimerId = null; }
    clearRunningPresets();
    setStopHighlight(false);
    clearMotionHighlight();
    if (relayLogEnabled) logUiEvent("UI STOP reason=" + (isManualPress ? "manual" : "auto"));

    if (pressStartTime !== 0 && activeCommand !== "") {
        pressStartTime = 0;
        activeCommand = "";
    }
    var base = getBedBaseUrl();
    fetch(base + '/rpc/Bed.Command', {
        method: 'POST',
        headers: { 'ContentType': 'application/json' },
        body: JSON.stringify({ cmd: 'STOP' }) 
    })
    .then(function(response) { return response.json(); })
    .then(function(status) {
        var result = status.result || status; 
        updateStatusDisplay(result);
    });
}

function logUiAndMotion() {
    if (!relayLogEnabled) return;
    var headState = lastHeadActive ? "moving" : "stopped";
    var footState = lastFootActive ? "moving" : "stopped";
    // Only log when relays are active
    if (lastHeadDir !== "STOPPED" || lastFootDir !== "STOPPED") {
        var motionState = activeMotionBtn ? (activeMotionBtn.id || "motion") : "idle";
        var stopState = (stopBtnEl && stopBtnEl.classList.contains('btn-running')) ? "on" : "off";
        var msg = "UI H=" + headState + " F=" + footState + " motion=" + motionState + " stop=" + stopState +
                  " | RELAY head=" + lastHeadDir + " foot=" + lastFootDir;
        logUiEvent(msg);
    } else {
        // If relays just transitioned to stopped, log once
        if (prevRelayHeadDir !== "STOPPED" || prevRelayFootDir !== "STOPPED") {
            logUiEvent("UI stop; RELAY head=STOPPED foot=STOPPED");
        }
    }
    prevRelayHeadDir = lastHeadDir;
    prevRelayFootDir = lastFootDir;
}

function pollStatus() {
    if (!isRoleAvailable('bed')) return;
    if (!currentBedTargetId || !bedTargetsById[currentBedTargetId]) return;
    checkOffline();
    var base = getBedBaseUrl();
    fetch(base + '/rpc/Bed.Status', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}) })
    .then(function(response) { return response.json(); })
    .then(function(status) {
        var result = status.result || status; 
        if (result) {
            syncPresets(result);
            updateStatusDisplay(result);
        }
    })
    .catch(function(err) {
        console.error("Status poll failed", err);
        checkOffline();
    });
}

function updateModalDropdown() {
    var select = document.getElementById('preset-select');
    if (!select) return;
    select.options[0].text = presetData.zg.label || 'Zero G';
    select.options[1].text = presetData.snore.label || 'Anti-Snore';
    select.options[2].text = presetData.legs.label || 'Legs Up';
    select.options[3].text = presetData.p1.label || 'P1';
    select.options[4].text = presetData.p2.label || 'P2';
    if (presetData.p3 && presetData.p3.label) select.options[5].text = presetData.p3.label;
    else if (select.value === 'p3' || !select.value) select.value = 'zg';
    onModalDropdownChange();
}

function setModalSections(sections) {
    var cards = document.querySelectorAll('.settings-card');
    var allowAll = !Array.isArray(sections) || sections.length === 0;
    cards.forEach(function(card){
        var section = card.dataset.section;
        if (allowAll || !section) {
            card.classList.remove('is-hidden');
            return;
        }
        var show = sections.indexOf(section) !== -1;
        card.classList.toggle('is-hidden', !show);
    });
}

function toggleSettingsMenu() {
    var menu = document.getElementById('bed-settings-dropdown');
    if (!menu) return;
    menu.classList.toggle('open');
}

function closeSettingsMenu() {
    var menu = document.getElementById('bed-settings-dropdown');
    if (!menu) return;
    menu.classList.remove('open');
}

function toggleLightSettingsMenu() {
    var menu = document.getElementById('light-settings-dropdown');
    if (!menu) return;
    menu.classList.toggle('open');
}

function closeLightSettingsMenu() {
    var menu = document.getElementById('light-settings-dropdown');
    if (!menu) return;
    menu.classList.remove('open');
}

function openSetModal(sections, title) {
    var modal = document.getElementById('set-modal');
    if (!modal) return;
    closeSettingsMenu();
    closeLightSettingsMenu();
    var titleEl = modal.querySelector('.settings-title');
    if (titleEl) titleEl.textContent = title || 'Settings';
    setModalSections(sections);
    if (!sections || sections.indexOf('presets') !== -1) {
        updateModalDropdown();
        onModalDropdownChange();
    }
    if (!sections || sections.indexOf('limits') !== -1) {
        updateLimitInputs(true);
    }
    if (!sections || sections.indexOf('labels') !== -1) {
        loadDeviceLabels();
    }
    if (!sections || sections.indexOf('wiring') !== -1) {
        loadLightWiring();
    }
    if (!sections || sections.indexOf('household') !== -1) {
        loadHousehold();
    }
    modal.style.display = 'flex';
}
function closeSetModal() {
    var modal = document.getElementById('set-modal');
    if (modal) modal.style.display = 'none';
}

function setLabelStatus(message, isError) {
    var el = document.getElementById('label-status');
    if (!el) return;
    el.textContent = message || '';
    el.classList.toggle('error', !!isError);
}

function setBrandTitle(name) {
    var titleEl = document.getElementById('brand-title');
    if (!titleEl) return;
    if (name && name.toLowerCase() === 'homeyantric') {
        titleEl.innerHTML = '<span class="brand-line brand-home">Home</span><span class="brand-line brand-yantric">Yantric</span>';
    } else if (name) {
        titleEl.textContent = name;
    }
}

function loadDeviceLabels() {
    fetch('/rpc/System.Labels')
        .then(function(resp){ return resp.json(); })
        .then(function(res){
            var deviceInput = document.getElementById('label-device-input');
            var roomInput = document.getElementById('label-room-input');
            if (deviceInput) deviceInput.value = res.device_name || '';
            if (roomInput) roomInput.value = res.room || '';
            setLabelStatus('');
        })
        .catch(function(){
            setLabelStatus('Failed to load labels', true);
        });
}

function saveDeviceLabels() {
    var deviceInput = document.getElementById('label-device-input');
    var roomInput = document.getElementById('label-room-input');
    var payload = {
        device_name: deviceInput ? deviceInput.value.trim() : "",
        room: roomInput ? roomInput.value.trim() : ""
    };
    fetch('/rpc/System.Labels', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    })
        .then(function(resp){ return resp.json(); })
        .then(function(){
            setLabelStatus('Saved');
            refreshPeersInternal({ force: true });
        })
        .catch(function(){
            setLabelStatus('Save failed', true);
        });
}

function resetDeviceLabels() {
    fetch('/rpc/System.Labels', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ device_name: "", room: "" })
    })
        .then(function(resp){ return resp.json(); })
        .then(function(){
            setLabelStatus('Reset');
            loadDeviceLabels();
            refreshPeersInternal({ force: true });
        })
        .catch(function(){
            setLabelStatus('Reset failed', true);
        });
}

window.saveDeviceLabels = saveDeviceLabels;
window.resetDeviceLabels = resetDeviceLabels;
window.saveLightWiring = saveLightWiring;
window.saveLightWiringGate = saveLightWiringGate;
function onModalDropdownChange() {
    var select = document.getElementById('preset-select');
    modalCurrentSlot = select.value; 
    var data = presetData[modalCurrentSlot];
    if (data) updateModalButtonStates();
}
function onModalInputChange() { updateModalButtonStates(); }

function updateModalButtonStates() {
    var slot = modalCurrentSlot;
    var data = presetData[slot];
    var defaults = PRESET_DEFAULTS[slot];
    var labelInput = document.getElementById('preset-label-input');
    var modalPosText = document.getElementById('modal-pos-text');
    var saveLabelBtn = document.getElementById('modal-save-label-btn');
    var resetLabelBtn = document.getElementById('modal-reset-label-btn');
    var savePosBtn = document.getElementById('modal-save-pos-btn');
    var resetPosBtn = document.getElementById('modal-reset-pos-btn');

    if (!data || !labelInput) return;
    // The user's own button has no defaults to go back to; it can be emptied instead.
    var own = slot === 'p3';
    resetLabelBtn.classList.toggle('hidden', own);
    if (own) defaults = { head: -1, foot: -1, label: '' };

    var currentInputText = labelInput.value;
    var savedLabel = data.label;
    var defaultLabel = defaults.label;
    var savedHeadSec = (data.head / 1000).toFixed(0);
    var savedFootSec = (data.foot / 1000).toFixed(0);
    var liveHeadSec = (currentLiveHeadMs / 1000).toFixed(0);
    var liveFootSec = (currentLiveFootMs / 1000).toFixed(0);

    modalPosText.innerHTML = 'Head: ' + savedHeadSec + 's &rarr; ' + liveHeadSec + 's, ' + 'Foot: ' + savedFootSec + 's &rarr; ' + liveFootSec + 's';
    saveLabelBtn.disabled = (currentInputText === savedLabel || currentInputText.length === 0);
    resetLabelBtn.disabled = (savedLabel === defaultLabel);
    var isSamePos = (data.head === currentLiveHeadMs && data.foot === currentLiveFootMs);
    savePosBtn.disabled = isSamePos;
    var isDefaultPos = (data.head === defaults.head && data.foot === defaults.foot);
    resetPosBtn.disabled = isDefaultPos;
    resetLabelBtn.innerHTML = 'Reset to "' + defaultLabel + '"';
    if (own) resetPosBtn.textContent = 'Empty this button';
    else resetPosBtn.innerHTML = 'Reset to H:' + (defaults.head / 1000) + 's, F:' + (defaults.foot / 1000) + 's';
}

function savePresetPos() {
    var slot = document.getElementById('preset-select').value;
    sendCmd('SET_' + slot.toUpperCase() + '_POS', null);
    closeSetModal();
}
function savePresetLabel() {
    var slot = document.getElementById('preset-select').value;
    var labelInput = document.getElementById('preset-label-input');
    var label = labelInput.value; 
    if (!label) { showCustomAlert("Please type a new label first."); return; }
    sendCmd('SET_' + slot.toUpperCase() + '_LABEL', null, label);
    onModalDropdownChange();
}
function resetPresetPos() {
    var slot = document.getElementById('preset-select').value;
    if (slot === 'p3') {
        showCustomConfirm('Empty the "' + presetData.p3.label + '" button?', function(isConfirmed) {
            if (isConfirmed) { sendCmd('RESET_P3'); closeSetModal(); }
        });
        return;
    }
    showCustomConfirm("Reset POSITION for this preset?", function(isConfirmed) {
        if (isConfirmed) { sendCmd('RESET_' + slot.toUpperCase() + '_POS'); closeSetModal(); }
    });
}
function resetPresetLabel() {
    var slot = document.getElementById('preset-select').value;
    showCustomConfirm("Reset LABEL for this preset?", function(isConfirmed) {
        if (isConfirmed) { sendCmd('RESET_' + slot.toUpperCase() + '_LABEL'); closeSetModal(); }
    });
}

// --- "+ Save": the user's own button ---
var saveSlotSymbol = 'star';
function openSaveSlot() {
    var modal = document.getElementById('save-slot-modal');
    if (!modal || offlineShown) return;
    if (lastHeadDir !== 'STOPPED' || lastFootDir !== 'STOPPED') {
        showToast('Wait until the bed has stopped');
        return;
    }
    document.getElementById('save-slot-where').textContent =
        'Head ' + Math.round(currentLiveHeadMs / 1000) + ' s, foot ' + Math.round(currentLiveFootMs / 1000) + ' s';
    var input = document.getElementById('save-slot-name');
    input.value = '';
    var grid = document.getElementById('save-slot-symbols');
    grid.classList.toggle('hidden', bedLook !== 'bedroom'); // only Bedroom draws the symbol
    grid.innerHTML = '';
    Object.keys(BedLooks.symbols).forEach(function(name) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.dataset.symbol = name;
        btn.setAttribute('aria-label', BedLooks.symbols[name]);
        btn.innerHTML = BedLooks.symbolIcon(name);
        btn.addEventListener('click', function() { pickSaveSymbol(name); });
        grid.appendChild(btn);
    });
    pickSaveSymbol('star');
    modal.style.display = 'flex';
    input.focus();
}
function pickSaveSymbol(name) {
    saveSlotSymbol = name;
    document.querySelectorAll('#save-slot-symbols button').forEach(function(btn) {
        btn.setAttribute('aria-pressed', String(btn.dataset.symbol === name));
    });
}
function closeSaveSlot() {
    var modal = document.getElementById('save-slot-modal');
    if (modal) modal.style.display = 'none';
}
function saveSlot() {
    var name = document.getElementById('save-slot-name').value.trim();
    if (!name) return;
    sendCmd('SAVE_P3', null, name, { symbol: saveSlotSymbol });
    closeSaveSlot();
}

function updateLimitInputs(force) {
    var headInput = document.getElementById('limit-head-input');
    var footInput = document.getElementById('limit-foot-input');
    if (headInput && (force || document.activeElement !== headInput)) headInput.value = Math.round(headMaxSec);
    if (footInput && (force || document.activeElement !== footInput)) footInput.value = Math.round(footMaxSec);
}

function saveLimits() {
    var headInput = document.getElementById('limit-head-input');
    var footInput = document.getElementById('limit-foot-input');
    if (!headInput || !footInput) return;
    var hVal = parseFloat(headInput.value);
    var fVal = parseFloat(footInput.value);
    if (isNaN(hVal) || isNaN(fVal)) { showCustomAlert("Please enter numeric values for limits."); return; }
    hVal = Math.max(5, Math.min(60, hVal));
    fVal = Math.max(5, Math.min(60, fVal));
    headInput.value = hVal;
    footInput.value = fVal;
    sendCmd('SET_LIMITS', null, null, { headMax: hVal, footMax: fVal });
    closeSetModal();
}

function setOtaStatus(msg) {
    var status = document.getElementById('ota-status');
    if (status) status.textContent = msg;
}

function setOtaProgress(pct) {
    var bar = document.getElementById('ota-progress-bar');
    if (bar) bar.style.width = Math.max(0, Math.min(100, pct)) + '%';
}

function onOtaFileChange() {
    var input = document.getElementById('ota-file-input');
    if (!input) return;
    setOtaProgress(0);
    if (input.files && input.files.length > 0) {
        var f = input.files[0];
        var kb = Math.round(f.size / 1024);
        setOtaStatus('Selected: ' + f.name + ' (' + kb + ' KB)');
    } else {
        setOtaStatus('Choose a .bin firmware file.');
    }
}

async function uploadFirmware() {
    var input = document.getElementById('ota-file-input');
    var btn = document.getElementById('ota-upload-btn');
    if (!input || !btn) return;
    if (!input.files || input.files.length === 0) {
        setOtaStatus('Please choose a .bin file first.');
        return;
    }
    var file = input.files[0];
    setOtaProgress(0);
    btn.disabled = true;
    let auth;
    try { auth = await homeAuth(); } catch (err) {  // ask before sending a megabyte
        setOtaStatus(err.message || 'Not started.');
        btn.disabled = false;
        return;
    }
    setOtaStatus('Uploading...');
    var xhr = new XMLHttpRequest();
    xhr.open('POST', '/rpc/Bed.OTA', true);
    xhr.setRequestHeader('Content-Type', 'application/octet-stream');
    Object.keys(auth).forEach(name => xhr.setRequestHeader(name, auth[name]));
    xhr.upload.onprogress = function (e) {
        if (e.lengthComputable) {
            var pct = Math.round((e.loaded / e.total) * 100);
            setOtaProgress(pct);
            setOtaStatus('Uploading... ' + pct + '%');
        }
    };
    xhr.onload = function () {
        if (xhr.status === 200) {
            setOtaProgress(100);
            setOtaStatus('Upload complete, rebooting...');
            setTimeout(function() { closeSetModal(); }, 500);
        } else {
            setOtaStatus('Error: ' + xhr.status);
            btn.disabled = false;
        }
    };
    xhr.onerror = function () {
        setOtaStatus('Upload failed (device may be rebooting)');
        btn.disabled = false;
    };
    xhr.send(file);
}

// Opens the setup network. The current Wi-Fi is kept until a new one works.
function resetNetwork() {
    showCustomConfirm("Open Wi-Fi setup? The device restarts. It keeps the current Wi-Fi until a new one works.", async function(isConfirmed) {
        if (!isConfirmed) return;
        try {
            const res = await homePost('/reset_wifi', {});
            closeSetModal();
            showCustomAlert("Restarting. Join the Wi-Fi network " + res.setup_ssid + ". Its password is on the setup label. After 10 minutes without a change, the device goes back to the current Wi-Fi.");
        } catch (err) { homeProblem(err); }
    });
}

// --- STYLE SWITCHING ---
function onBedPage() {
    return currentModule.startsWith('bed:') && (bedTargets.length > 0 || hasLocalRole('bed'));
}
function applyStyle(style) {
    currentStyle = style;
    localStorage.setItem('uiStyle', style);
    showStyle();
}
function applyBedLook(name) {
    bedLook = name;
    localStorage.setItem('bedLook', name);
    showStyle();
}
// Bedroom and Turntable are drawn by bed-looks.js over the style-c page.
function showStyle() {
    var bed = onBedPage();
    var body = document.body;
    body.classList.remove('style-a', 'style-b', 'style-c');
    body.classList.add(bed ? 'style-c' : currentStyle);
    if (window.BedLooks) BedLooks.show(bed ? bedLook : '');
    var select = document.getElementById('style-select');
    if (select) {
        var list = bed ? BED_LOOKS : STYLES;
        if (!select.options.length || !list[select.options[0].value]) {
            select.innerHTML = '';
            Object.keys(list).forEach(function(key) { select.add(new Option(list[key], key)); });
        }
        select.value = bed ? bedLook : currentStyle;
    }
    // Force immediate repaint/resize adjustments if needed
    resizeDynamicButtons();
}

function onStyleChange() {
    var styleSel = document.getElementById('style-select');
    if (!styleSel) return;
    if (onBedPage()) applyBedLook(styleSel.value);
    else applyStyle(styleSel.value);
}

function populateBrandSelect(brands, currentKey) {
    var sel = document.getElementById('brand-select');
    if (!sel || !brands) return;
    sel.innerHTML = '';
    Object.keys(brands).forEach(function(key) {
        var opt = document.createElement('option');
        opt.value = key;
        opt.textContent = brands[key].name || key;
        if (key === currentKey) opt.selected = true;
        sel.appendChild(opt);
    });
}

function applyBrand(key) {
    currentBrandKey = key;
    localStorage.setItem('brandKey', key);
    var brand = (brandingData && brandingData.brands && brandingData.brands[key]) || null;
    if (brand) {
        document.title = brand.name || document.title;
        setBrandTitle(brand.name);
    }
    var sel = document.getElementById('brand-select');
    if (sel) sel.value = key;
}

function onBrandChange() {
    var sel = document.getElementById('brand-select');
    if (!sel) return;
    applyBrand(sel.value);
}
document.addEventListener('DOMContentLoaded', function() {
    stopBtnEl = document.getElementById('stop-btn-main');
    var wheelCancelBtn = document.querySelector('.light-wheel-modal-cancel');
    if (wheelCancelBtn) wheelCancelBtn.addEventListener('click', cancelLightWheelPresetEdit);
    var wheelSaveBtn = document.querySelector('.light-wheel-modal-save');
    if (wheelSaveBtn) wheelSaveBtn.addEventListener('click', saveLightWheelPresetEdit);
    var wheelModal = document.getElementById('light-wheel-modal');
    if (wheelModal) {
        wheelModal.addEventListener('click', function(evt) {
            if (evt.target === wheelModal) closeLightWheelModal();
        });
    }

    fetch('/branding.json')
        .then(function(resp) { return resp.json(); })
        .then(function(data) {
            brandingData = data;
            var defaultKey = localStorage.getItem('brandKey') || data.defaultBrand || 'homeyantric';
            populateBrandSelect(data.brands, defaultKey);
            applyBrand(defaultKey);
        })
        .catch(function() {
            applyBrand(currentBrandKey);
        });

    var saved = localStorage.getItem('uiStyle') || 'style-b';
    applyStyle(saved);
    var main = document.getElementById('main-container');
    if (main) main.classList.remove('hidden');
    var overlay = document.getElementById('loading-overlay');
    if (overlay) overlay.classList.add('hidden');
    if (typeof window.updateBedVisualizer === 'function') {
        window.updateBedVisualizer(0, 0);
    }

    // Register service worker for PWA install/offline
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('/sw.js').catch(function(err) {
            console.error('SW registration failed', err);
        });
    }
});

function showCustomAlert(message) {
    document.getElementById('alert-message').textContent = message;
    document.getElementById('alert-modal').style.display = 'flex';
}
function closeCustomAlert() { document.getElementById('alert-modal').style.display = 'none'; }
var toastTimerId = null;
function showToast(message, timeoutMs) {
    var toast = document.getElementById('toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('toast-visible');
    if (toastTimerId) clearTimeout(toastTimerId);
    toastTimerId = setTimeout(function() {
        toast.classList.remove('toast-visible');
    }, timeoutMs || 1400);
}
var confirmCallback = null;
function showCustomConfirm(message, callback) {
    document.getElementById('confirm-message').textContent = message;
    confirmCallback = callback;
    document.getElementById('confirm-modal').style.display = 'flex';
}
function closeCustomConfirm(isConfirmed) {
    document.getElementById('confirm-modal').style.display = 'none';
    if (confirmCallback) confirmCallback(isConfirmed);
    confirmCallback = null;
}

function resizeDynamicButtons() { 
    try {
        // For Style C keep fixed sizing
        if (document.body.classList.contains('style-c')) return;
        let H = window.innerHeight;
        let rockerRow = document.getElementById('rocker-row'); 
        if (!rockerRow) return; 
        let Z_pixels = rockerRow.getBoundingClientRect().bottom;
        let remainingSpace = H - Z_pixels - 10; 
        let targetHeight = remainingSpace * 0.25;
        let clampedHeight = Math.max(70, Math.min(targetHeight, 220)); 
        let presetButtons = document.querySelectorAll('.row-3-btn button');
        presetButtons.forEach(function(button) { button.style.minHeight = clampedHeight + 'px'; });
    } catch (e) {}
}

window.addEventListener('load', resizeDynamicButtons);
window.addEventListener('resize', resizeDynamicButtons);
window.addEventListener('load', function() {
    loadBedSummaryState();
    updateBedTargetLabel();
    applyCachedPeers();
    if (peerList.length) {
        if (peerLogEnabled) {
            logUiEvent("Peers (cached): beds=" + bedTargets.length + " lights=" + lightTargets.length);
        }
    }
    document.addEventListener('click', function(evt) {
        var menu = document.getElementById('bed-settings-dropdown');
        var wrapper = document.querySelector('.bed-settings-menu');
        if (menu && wrapper && !wrapper.contains(evt.target)) {
            menu.classList.remove('open');
        }
        var lightMenu = document.getElementById('light-settings-dropdown');
        var lightWrapper = document.querySelector('.light-settings-menu');
        if (lightMenu && lightWrapper && !lightWrapper.contains(evt.target)) {
            lightMenu.classList.remove('open');
        }
    });
});
setInterval(pollStatus, 1000); 
pollStatus();
setInterval(refreshPeersInternal, 15000);

// --- MODULE SWITCHING (Bed) ---
function switchModule(mod) {
    setActiveModule(mod);
}

function paintPump(card) {
    const state = card.status;
    const running = state && state.running;
    card.node.dataset.state = state ? (running ? 'running' : 'off') : 'unknown';
    card.state.textContent = card.command === 'on' ? 'Starting…' : card.command === 'off' ? 'Stopping…' :
        state ? (running ? 'Running' : 'Off') : 'State unknown';
    card.time.textContent = state ? (running ? state.elapsed_s + ' s elapsed · ' : '') +
        state.max_run_s + ' s automatic cutoff' : 'Waiting for controller';
    card.button.textContent = state && !running ? 'Start pump' : 'Stop pump';
    card.button.disabled = !!card.command;
}

async function requestPump(card, cmd) {
    if (card.command || (!cmd && card.request)) return;
    if (card.request) card.request.abort();
    const request = new AbortController();
    card.request = request;
    card.command = cmd;
    paintPump(card);
    const timeout = setTimeout(() => request.abort(), 3500);
    try {
        const base = card.peer.isLocal ? '' : 'http://' + (card.peer.ip || card.peer.host);
        const response = await fetch(base + '/rpc/Watering.' + (cmd ? 'Command' : 'Status'), {
            method: cmd ? 'POST' : 'GET',
            headers: cmd ? {'Content-Type': 'application/json'} : {},
            body: cmd ? JSON.stringify({cmd: cmd}) : undefined,
            cache: 'no-store',
            signal: request.signal
        });
        if (!response.ok) throw new Error('Pump unavailable');
        const state = await response.json();
        if (typeof state.running !== 'boolean' || state.simulated !== true) throw new Error('Unsupported controller');
        if (card.request === request) card.status = state;
    } catch (err) {
        if (card.request === request) card.status = null;
    } finally {
        clearTimeout(timeout);
        if (card.request === request) {
            card.command = null;
            card.request = null;
            paintPump(card);
        }
    }
}

function renderPumpCards() {
    const list = document.getElementById('watering-controllers');
    const template = document.getElementById('pump-template');
    if (!list || !template) return;
    const seen = new Set();
    wateringTargets.forEach(peer => {
        const key = peer.isLocal ? 'local' : peer.host;
        seen.add(key);
        let card = pumpCards.get(key);
        if (!card) {
            const node = template.content.firstElementChild.cloneNode(true);
            card = {node, peer, status: null, state: node.querySelector('.pump-state'),
                time: node.querySelector('.pump-time'), button: node.querySelector('button')};
            card.button.onclick = () => requestPump(card, card.status && !card.status.running ? 'on' : 'off');
            pumpCards.set(key, card);
            list.appendChild(node);
        }
        card.peer = peer;
        card.node.querySelector('h3').textContent = peer.device_name || peer.host || 'Local pump';
        card.node.querySelector('small').textContent = [
            peer.room && peer.room !== 'unknown' ? peer.room : '',
            peer.outlets ? peer.outlets + (peer.outlets === 1 ? ' outlet' : ' outlets') : ''
        ].filter(Boolean).join(' · ');
        requestPump(card);
    });
    for (const [key, card] of pumpCards) {
        if (!seen.has(key)) {
            if (card.request) card.request.abort();
            card.node.remove();
            pumpCards.delete(key);
        }
    }
}

setInterval(() => {
    if (!document.hidden && currentModule === 'watering') pumpCards.forEach(card => requestPump(card));
}, 1000);

function updateTabVisibility() {
    var wateringPanel = document.getElementById('watering-tab');
    var showWatering = currentModule === 'watering' && wateringTargets.length > 0;
    if (wateringPanel) {
        wateringPanel.classList.toggle('hidden', !showWatering);
        wateringPanel.classList.toggle('active', showWatering);
    }
    if (showWatering && wateringPanel) renderPumpCards();
    var bedPanel = document.getElementById('bed-tab');
    var lightPanel = document.getElementById('light-tab');
    var bedPill = document.getElementById('bed-status-pill');
    var lightPill = document.getElementById('light-status-pill');
    var bedSettingsMenu = document.getElementById('bed-settings-menu');
    var lightSettingsMenu = document.getElementById('light-settings-menu-top');
    var showBed = currentModule.startsWith('bed:') && bedTargets.length > 0;
    var showLight = currentModule === 'light' && lightTargets.length > 0;
    if (bedPanel) {
        bedPanel.classList.toggle('hidden', !showBed);
        bedPanel.classList.toggle('active', showBed);
    }
    if (lightPanel) {
        lightPanel.classList.toggle('hidden', !showLight);
        lightPanel.classList.toggle('active', showLight);
    }
    if (bedPill) bedPill.classList.toggle('hidden', !showBed);
    if (lightPill) lightPill.classList.toggle('hidden', !showLight);
    if (bedSettingsMenu) bedSettingsMenu.classList.toggle('hidden', !showBed);
    if (lightSettingsMenu) lightSettingsMenu.classList.toggle('hidden', !showLight);
    if (!showBed) closeSettingsMenu();
    if (!showLight) closeLightSettingsMenu();
    syncOfflineOverlay();
    showStyle();
    renderTabs();
}

function updateLightCardState(targetId, state, detail, brightness, opts) {
    opts = opts || {};
    var cacheKey = lightCacheKeyById[targetId] || targetId;
    var card = document.querySelector('.light-card--device[data-id="' + targetId + '"]');
    if (!card && cacheKey) {
        card = document.querySelector('.light-card--device[data-cache-key="' + cacheKey + '"]');
        if (card) {
            card.dataset.id = targetId;
        }
    }
    if (!card) return;
    if (card.dataset.cacheKey) {
        cacheKey = card.dataset.cacheKey;
    }
    ensureLightInitState(cacheKey);
    if (opts.statusLoaded) {
        markLightStatusLoaded(cacheKey);
    }
    var statusLine = card.querySelector('.light-status-line');
    var statusDetail = card.querySelector('.light-status-detail');
    var toggleBtn = card.querySelector('.light-toggle-btn');
    var brightnessSlider = card.querySelector('.light-brightness-slider');
    var brightnessSteps = card.querySelectorAll('.light-brightness-step');
    var brightnessValues = card.querySelectorAll('.light-brightness-value');
    var lastSeenEl = card.querySelector('.light-last-seen');
    var presetButtons = card.querySelectorAll('.light-preset-btn');
    var isInFlight = !!lightCmdInFlightById[cacheKey] || !!lightCmdInFlightById[targetId];
    if (state) {
        lightLastKnownStateById[cacheKey] = state;
    }
    if (state) {
        lightLastKnownStateById[cacheKey] = state;
    }
    if (!opts.skipLastSeen && detail !== 'Error') {
        lightLastSeenById[cacheKey] = Date.now();
    }
    var effectiveState = state || lightLastKnownStateById[cacheKey] || "";
    var isOn = effectiveState.toLowerCase() === 'on';
    var lastSeen = lightLastSeenById[cacheKey];
    var ageMs = lastSeen ? (Date.now() - lastSeen) : null;
    var offlineThreshold = getLightOfflineThresholdMs();
    var isOffline = ageMs !== null && ageMs > offlineThreshold;
    var isStale = ageMs !== null && ageMs > PEER_STALE_MS;
    var isReady = isLightReady(cacheKey);
    var isLoading = !isReady;
    var wiring = lightWiringByKey[cacheKey] || null;
    var allowBrightnessDuringLoad = wiring && wiring.uiMode === 'digital';
    if (statusLine) {
        statusLine.classList.toggle('on', !isOffline && isOn);
        statusLine.classList.toggle('off', !isOffline && !isOn);
        statusLine.classList.toggle('offline', isOffline);
        if (isLoading) {
            statusLine.textContent = 'Loading…';
        } else if (isOffline) {
            statusLine.textContent = 'Offline';
        } else if (isStale) {
            statusLine.textContent = 'Stale';
        } else {
            statusLine.textContent = 'Online';
        }
    }
    if (statusDetail) {
        if (isLoading) {
            statusDetail.textContent = 'Syncing device state…';
        } else if (isOffline) {
            var lastState = lightLastKnownStateById[cacheKey];
            statusDetail.textContent = lastState ? ('Last state: ' + lastState) : 'Reconnecting...';
        } else if (isStale) {
            statusDetail.textContent = detail || 'Awaiting refresh...';
        } else {
            statusDetail.textContent = detail || (effectiveState || 'Unknown');
        }
    }
    if (toggleBtn) {
        toggleBtn.classList.toggle('is-on', !isOffline && isOn);
        toggleBtn.disabled = isOffline || isInFlight || lightControlsLocked || isLoading;
    }
    if (typeof brightness === 'number') {
        lightLastKnownBrightnessById[cacheKey] = brightness;
        if (brightnessSlider) brightnessSlider.value = String(brightness);
        if (brightnessValues && brightnessValues.length) {
            brightnessValues.forEach(function(el){ el.textContent = brightness + "%"; });
        }
        var fillEl = card.querySelector('.light-brightness-fill');
        if (fillEl) updateLightBrightnessFill(fillEl, brightness, targetId);
    }
    if (brightnessSlider) brightnessSlider.disabled = isOffline || lightControlsLocked || (isLoading && !allowBrightnessDuringLoad);
    if (brightnessSteps && brightnessSteps.length) {
        brightnessSteps.forEach(function(btn){ btn.disabled = isOffline || lightControlsLocked || (isLoading && !allowBrightnessDuringLoad); });
    }
    var rgbSliders = card.querySelectorAll('.light-rgb-slider');
    if (rgbSliders && rgbSliders.length) {
        rgbSliders.forEach(function(slider){ slider.disabled = isOffline || lightControlsLocked || isLoading; });
    }
    if (presetButtons && presetButtons.length) {
        presetButtons.forEach(function(btn){ btn.disabled = isOffline || lightControlsLocked || isLoading; });
    }
    var digitalButtons = card.querySelectorAll('.light-digital-fill, .light-digital-chase, .light-digital-wipe, .light-digital-pulse, .light-digital-rainbow');
    if (digitalButtons && digitalButtons.length) {
        digitalButtons.forEach(function(btn){ btn.disabled = isOffline || lightControlsLocked || isLoading; });
    }
    if (typeof brightness === 'number') {
        updateLightStepDisabled(card, brightness, isOffline || lightControlsLocked || (isLoading && !allowBrightnessDuringLoad));
    }
    if (card) card.classList.toggle('is-offline', isOffline);
    if (card) updateLightLoading(card, cacheKey);
    updateLightToggleStatus(card, wiring, brightness);
    if (lastSeenEl) {
        if (!lastSeen) {
            lastSeenEl.textContent = 'Never';
            lastSeenEl.classList.remove('is-stale');
        } else {
            var ageSec = Math.floor(ageMs / 1000);
            var label = (ageSec < 5) ? 'Just now' : (ageSec < 60 ? (ageSec + "s ago") : (Math.floor(ageSec / 60) + "m ago"));
            lastSeenEl.textContent = label;
            lastSeenEl.classList.toggle('is-stale', ageMs > offlineThreshold);
        }
    }
    updateLightStatusPill();
    updateLightRoomActionStates();
}

function sendLightCmd(cmd, targetId) {
    if (!isRoleAvailable('light')) return;
    lockLightUi();
    var target = lightTargetsById[targetId];
    if (!target) return;
    var base = getLightBaseUrl(target);
    fetch(base + '/rpc/Light.Command', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cmd: cmd, source: 'ui' })
    })
    .then(function(resp) { return resp.json(); })
    .then(function(res) {
        lightCmdInFlightById[targetId] = false;
        syncLightRgbFromResponse(targetId, res);
        syncLightDigitalStatusFromResponse(targetId, res);
        updateLightCardState(targetId, res.state || '', res.state || 'OK', res.brightness, { statusLoaded: true });
    })
    .catch(function(err) {
        lightCmdInFlightById[targetId] = false;
        updateLightCardState(targetId, '', 'Error');
        console.error('Light cmd error', err);
    });
}

function sendLightBrightness(targetId, value) {
    if (!isRoleAvailable('light')) return;
    lockLightUi();
    var target = lightTargetsById[targetId];
    if (!target) return;
    var wiring = getLightWiringForTarget(targetId);
    if (wiring && wiring.uiMode === 'digital') {
        scheduleLightSaveIndicator(targetId);
    }
    var base = getLightBaseUrl(target);
    lightBrightnessLastSentById[targetId] = value;
    fetch(base + '/rpc/Light.Brightness', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ brightness: value, source: 'ui' })
    })
    .then(function(resp) { return resp.json(); })
    .then(function(res) {
        syncLightRgbFromResponse(targetId, res);
        syncLightDigitalStatusFromResponse(targetId, res);
        updateLightCardState(targetId, res.state || '', res.state || 'OK', res.brightness, { statusLoaded: true });
        reapplyDigitalOutputForBrightness(targetId);
    })
    .catch(function(err) {
        updateLightCardState(targetId, '', 'Error');
        console.error('Light brightness error', err);
    });
}

function reapplyDigitalOutputForBrightness(targetId) {
    var wiring = getLightWiringForTarget(targetId);
    if (!wiring || wiring.uiMode !== 'digital') return;
    var mode = lightDigitalOutputModeById[targetId] || '';
    if (mode === 'pattern' || mode === 'gradient' || mode === 'scroll' || mode === 'morph' || mode === 'sweep') {
        var card = document.querySelector('.light-card--device[data-id="' + targetId + '"]');
        if (card) {
            applySelectedPaletteMode(card, targetId);
        }
        return;
    }
    if (mode === 'solid') {
        sendLightRgb(targetId);
        return;
    }
    if (mode === 'palette') {
        var key = lightPaletteById[targetId];
        if (!key) return;
        var palette = findPaletteByKey(getLightPaletteList(targetId), key);
        if (!palette || !palette.colors || !palette.colors.length) return;
        sendLightDigitalPalette(targetId, {
            name: palette.name,
            colors: palette.colors,
            count: getDigitalCountForTarget(targetId)
        });
        return;
    }
    if (mode === 'gradient') {
        var gradientKey = lightGradientById[targetId];
        if (!gradientKey) return;
        var gradient = findPaletteByKey(getLightPaletteList(targetId), gradientKey);
        if (!gradient || !gradient.colors || !gradient.colors.length) return;
        sendLightDigitalGradient(targetId, {
            name: gradient.name,
            colors: gradient.colors,
            count: getDigitalCountForTarget(targetId)
        });
        return;
    }
    if (mode === 'effect') {
        var last = lightLastEffectById[targetId];
        if (!last || last.type === 'stop') return;
        var card = document.querySelector('.light-card--device[data-id="' + targetId + '"]');
        runLightEffect(card, targetId, last.type, last.buttonClass, true);
    }
}

function sendLightRgb(targetId) {
    if (!isRoleAvailable('light')) return;
    lockLightUi();
    var target = lightTargetsById[targetId];
    if (!target) return;
    var base = getLightBaseUrl(target);
    var levels = ensureLightRgbLevels(targetId);
    var wiring = getLightWiringForTarget(targetId);
    if (wiring && wiring.uiMode === 'digital') {
        scheduleLightSaveIndicator(targetId);
    }
    lightRgbLastSentById[targetId] = { r: levels.r, g: levels.g, b: levels.b };
    var payload = { r: levels.r, g: levels.g, b: levels.b, source: 'ui' };
    if (wiring && wiring.uiMode === 'digital') {
        payload.count = getDigitalCountForTarget(targetId);
    }
    fetch(base + '/rpc/Light.Rgb', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    })
    .then(function(resp) {
        if (!resp.ok) {
            return resp.text().then(function(text) {
                throw new Error(text || ('HTTP ' + resp.status));
            });
        }
        return resp.json();
    })
    .then(function(res) {
        syncLightRgbFromResponse(targetId, res);
        syncLightDigitalStatusFromResponse(targetId, res);
        updateLightCardState(targetId, res.state || '', res.state || 'OK', res.brightness, { statusLoaded: true });
    })
    .catch(function(err) {
        console.error('Light RGB error', err);
    });
}

function sendLightPreset(targetId, mode, slot) {
    if (!isRoleAvailable('light')) return;
    lockLightUi();
    if (mode !== 'apply' && mode !== 'save' && mode !== 'clear') return;
    if (!slot || slot < 1) return;
    var wiring = getLightWiringForTarget(targetId);
    if (wiring && wiring.uiMode === 'digital') {
        var payload = { action: mode, slot: slot };
        if (mode === 'save') {
            var scene = buildDigitalPresetScene(targetId);
            if (!scene) return;
            Object.keys(scene).forEach(function(key) {
                payload[key] = scene[key];
            });
        }
        sendLightDigitalPreset(targetId, payload);
        return;
    }
    var target = lightTargetsById[targetId];
    if (!target) return;
    var base = getLightBaseUrl(target);
    fetch(base + '/rpc/Light.Preset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: mode, slot: slot, source: 'ui' })
    })
    .then(function(resp) { return resp.json(); })
    .then(function(res) {
        if (res && res.preset) {
            updateLightPresetFromResponse(targetId, res.preset);
            if (mode === 'save') {
                showToast('Preset saved');
            }
        }
        syncLightRgbFromResponse(targetId, res);
        syncLightDigitalStatusFromResponse(targetId, res);
        if (typeof res.brightness === 'number') {
            updateLightCardState(targetId, res.state || '', res.state || 'OK', res.brightness, { statusLoaded: true });
        }
    })
    .catch(function(err) {
        console.error('Light preset error', err);
    });
}

function getDigitalPresetPercentLevels(targetId) {
    var levels = lightRgbLevelsById[targetId];
    if (levels && typeof levels.r === 'number' && typeof levels.g === 'number' && typeof levels.b === 'number') {
        return {
            r: clampRgbPercent(levels.r),
            g: clampRgbPercent(levels.g),
            b: clampRgbPercent(levels.b)
        };
    }
    var rgb = lightDigitalColorById[targetId] || { r: 0, g: 0, b: 0 };
    return {
        r: clampRgbPercent(Math.round(rgb.r / 2.55)),
        g: clampRgbPercent(Math.round(rgb.g / 2.55)),
        b: clampRgbPercent(Math.round(rgb.b / 2.55))
    };
}

function buildDigitalPresetScene(targetId) {
    var mode = lightDigitalOutputModeById[targetId] || 'solid';
    var levels = getDigitalPresetPercentLevels(targetId);
    var brightness = getLightBrightnessForTarget(targetId);
    var payload = {
        mode: mode,
        r: levels.r,
        g: levels.g,
        b: levels.b,
        brightness: brightness,
        count: getDigitalCountForTarget(targetId)
    };
    if (mode === 'pattern') {
        var palette = lightPaletteById[targetId] || '';
        if (!palette) {
            if (typeof showToast === 'function') showToast('Pick a palette first');
            return null;
        }
        payload.palette = palette;
        payload.pattern_style = getLightPatternStyle(targetId);
        return payload;
    }
    if (mode === 'gradient') {
        var gradient = lightPaletteById[targetId] || '';
        if (!gradient) {
            if (typeof showToast === 'function') showToast('Pick a gradient first');
            return null;
        }
        payload.palette = gradient;
        return payload;
    }
    if (mode === 'scroll' || mode === 'morph' || mode === 'sweep') {
        var scrollPalette = lightPaletteById[targetId] || '';
        if (!scrollPalette) {
            if (typeof showToast === 'function') showToast('Pick a palette first');
            return null;
        }
        payload.palette = scrollPalette;
        payload.delay_ms = lightDigitalDefaultDelayMs;
        var scrollCount = payload.count || 0;
        payload.steps = Math.min(lightDigitalDefaultSteps, scrollCount || lightDigitalDefaultSteps);
        return payload;
    }
    if (mode === 'effect') {
        var last = lightLastEffectById[targetId];
        var effectType = last && last.type ? last.type : '';
        if (!effectType || effectType === 'stop') {
            if (typeof showToast === 'function') showToast('Pick an effect first');
            return null;
        }
        if (effectType === 'palette') {
            var effectPalette = lightPaletteById[targetId] || '';
            if (!effectPalette) {
                if (typeof showToast === 'function') showToast('Pick a palette first');
                return null;
            }
            payload.palette = effectPalette;
        }
        payload.effect = effectType;
        payload.effect_mode = getLightEffectMode(targetId);
        payload.effect_direction = getLightEffectDirection(targetId);
        payload.delay_ms = lightDigitalDefaultDelayMs;
        var count = payload.count || 0;
        var steps = Math.min(lightDigitalDefaultSteps, count || lightDigitalDefaultSteps);
        if (effectType === 'rainbow') {
            steps = Math.max(1, Math.floor((count || 1) * lightRainbowStepFactor));
        }
        payload.steps = steps;
        return payload;
    }
    return payload;
}

function sendLightDigitalTest(targetId, payload) {
    if (!isRoleAvailable('light')) return;
    lockLightUi();
    var target = lightTargetsById[targetId];
    if (!target) return;
    markLightDigitalLocalChange(targetId);
    scheduleLightSaveIndicator(targetId);
    var base = getLightBaseUrl(target);
    payload = payload || {};
    payload.source = 'ui';
    fetch(base + '/rpc/Light.DigitalTest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    })
    .then(function(resp) { return readLightDigitalResponse('DigitalTest', resp); })
    .catch(function(err) {
        console.error('Light digital test error', err);
    });
}

function readLightDigitalResponse(label, resp) {
    return resp.text().then(function(text) {
        var parsed = null;
        if (text) {
            try { parsed = JSON.parse(text); } catch (e) { parsed = null; }
        }
        if (!resp.ok) {
            console.error('[light-digital]', label, 'HTTP', resp.status, text);
            throw new Error(text || ('HTTP ' + resp.status));
        }
        if (parsed) {
            return parsed;
        }
        return {};
    });
}

function sendLightDigitalChase(targetId, payload) {
    if (!isRoleAvailable('light')) return;
    var target = lightTargetsById[targetId];
    if (!target) return;
    markLightDigitalLocalChange(targetId);
    scheduleLightSaveIndicator(targetId);
    var base = getLightBaseUrl(target);
    payload = payload || {};
    payload.source = 'ui';
    fetch(base + '/rpc/Light.DigitalChase', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    })
    .then(function(resp) { return readLightDigitalResponse('DigitalChase', resp); })
    .catch(function(err) {
        console.error('Light digital chase error', err);
    });
}

function sendLightDigitalWipe(targetId, payload) {
    if (!isRoleAvailable('light')) return;
    var target = lightTargetsById[targetId];
    if (!target) return;
    markLightDigitalLocalChange(targetId);
    scheduleLightSaveIndicator(targetId);
    var base = getLightBaseUrl(target);
    payload = payload || {};
    payload.source = 'ui';
    fetch(base + '/rpc/Light.DigitalWipe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    })
    .then(function(resp) { return readLightDigitalResponse('DigitalWipe', resp); })
    .catch(function(err) {
        console.error('Light digital wipe error', err);
    });
}

function sendLightDigitalPulse(targetId, payload) {
    if (!isRoleAvailable('light')) return;
    var target = lightTargetsById[targetId];
    if (!target) return;
    markLightDigitalLocalChange(targetId);
    scheduleLightSaveIndicator(targetId);
    var base = getLightBaseUrl(target);
    payload = payload || {};
    payload.source = 'ui';
    fetch(base + '/rpc/Light.DigitalPulse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    })
    .then(function(resp) { return readLightDigitalResponse('DigitalPulse', resp); })
    .catch(function(err) {
        console.error('Light digital pulse error', err);
    });
}

function sendLightDigitalRainbow(targetId, payload) {
    if (!isRoleAvailable('light')) return;
    var target = lightTargetsById[targetId];
    if (!target) return;
    markLightDigitalLocalChange(targetId);
    scheduleLightSaveIndicator(targetId);
    var base = getLightBaseUrl(target);
    payload = payload || {};
    payload.source = 'ui';
    fetch(base + '/rpc/Light.DigitalRainbow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    })
    .then(function(resp) { return readLightDigitalResponse('DigitalRainbow', resp); })
    .catch(function(err) {
        console.error('Light digital rainbow error', err);
    });
}

function sendLightDigitalPalette(targetId, payload) {
    if (!isRoleAvailable('light')) return;
    lockLightUi();
    var target = lightTargetsById[targetId];
    if (!target) return;
    markLightDigitalLocalChange(targetId);
    scheduleLightSaveIndicator(targetId);
    var base = getLightBaseUrl(target);
    payload = payload || {};
    payload.source = 'ui';
    fetch(base + '/rpc/Light.DigitalPalette', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    })
    .then(function(resp) { return readLightDigitalResponse('DigitalPalette', resp); })
    .catch(function(err) {
        console.error('Light digital palette error', err);
    });
}

function sendLightDigitalGradient(targetId, payload) {
    if (!isRoleAvailable('light')) return;
    lockLightUi();
    var target = lightTargetsById[targetId];
    if (!target) return;
    markLightDigitalLocalChange(targetId);
    scheduleLightSaveIndicator(targetId);
    var base = getLightBaseUrl(target);
    payload = payload || {};
    payload.source = 'ui';
    fetch(base + '/rpc/Light.DigitalGradient', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    })
    .then(function(resp) { return readLightDigitalResponse('DigitalGradient', resp); })
    .catch(function(err) {
        console.error('Light digital gradient error', err);
    });
}

function sendLightDigitalScroll(targetId, payload) {
    if (!isRoleAvailable('light')) return;
    lockLightUi();
    var target = lightTargetsById[targetId];
    if (!target) return;
    markLightDigitalLocalChange(targetId);
    scheduleLightSaveIndicator(targetId);
    var base = getLightBaseUrl(target);
    payload = payload || {};
    payload.source = 'ui';
    fetch(base + '/rpc/Light.DigitalScroll', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    })
    .then(function(resp) { return readLightDigitalResponse('DigitalScroll', resp); })
    .catch(function(err) {
        console.error('Light digital scroll error', err);
    });
}

function sendLightDigitalMorph(targetId, payload) {
    if (!isRoleAvailable('light')) return;
    lockLightUi();
    var target = lightTargetsById[targetId];
    if (!target) return;
    markLightDigitalLocalChange(targetId);
    scheduleLightSaveIndicator(targetId);
    var base = getLightBaseUrl(target);
    payload = payload || {};
    payload.source = 'ui';
    fetch(base + '/rpc/Light.DigitalMorph', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    })
    .then(function(resp) { return readLightDigitalResponse('DigitalMorph', resp); })
    .catch(function(err) {
        console.error('Light digital morph error', err);
    });
}

function sendLightDigitalSweep(targetId, payload) {
    if (!isRoleAvailable('light')) return;
    lockLightUi();
    var target = lightTargetsById[targetId];
    if (!target) return;
    markLightDigitalLocalChange(targetId);
    scheduleLightSaveIndicator(targetId);
    var base = getLightBaseUrl(target);
    payload = payload || {};
    payload.source = 'ui';
    console.info('[light-sweep] send', { target: targetId, payload: payload });
    fetch(base + '/rpc/Light.DigitalSweep', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    })
    .then(function(resp) { return readLightDigitalResponse('DigitalSweep', resp); })
    .then(function(res) {
        console.info('[light-sweep] ok', res);
        return res;
    })
    .catch(function(err) {
        console.error('Light digital sweep error', err);
    });
}

function sendLightDigitalPaletteEffect(targetId, payload) {
    if (!isRoleAvailable('light')) return;
    lockLightUi();
    var target = lightTargetsById[targetId];
    if (!target) return;
    markLightDigitalLocalChange(targetId);
    scheduleLightSaveIndicator(targetId);
    var base = getLightBaseUrl(target);
    payload = payload || {};
    payload.source = 'ui';
    fetch(base + '/rpc/Light.DigitalPaletteEffect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    })
    .then(function(resp) { return readLightDigitalResponse('DigitalPaletteEffect', resp); })
    .catch(function(err) {
        console.error('Light digital palette effect error', err);
    });
}

function sendLightDigitalPreset(targetId, payload) {
    if (!isRoleAvailable('light')) return;
    lockLightUi();
    var target = lightTargetsById[targetId];
    if (!target) return;
    if (payload && payload.action === 'apply') {
        markLightDigitalLocalChange(targetId);
    }
    scheduleLightSaveIndicator(targetId);
    var base = getLightBaseUrl(target);
    payload = payload || {};
    payload.source = 'ui';
    fetch(base + '/rpc/Light.DigitalPreset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    })
    .then(function(resp) { return readLightDigitalResponse('DigitalPreset', resp); })
    .then(function(res) {
        if (res && res.preset) {
            updateLightPresetFromResponse(targetId, res.preset);
            if (payload && payload.action === 'save') {
                showToast('Preset saved');
            }
        }
        syncLightRgbFromResponse(targetId, res);
        syncLightDigitalStatusFromResponse(targetId, res);
        if (typeof res.brightness === 'number') {
            updateLightCardState(targetId, res.state || '', res.state || 'OK', res.brightness, { statusLoaded: true });
        }
    })
    .catch(function(err) {
        console.error('Light digital preset error', err);
    });
}

function sendLightDigitalStop(targetId) {
    if (!isRoleAvailable('light')) return;
    lockLightUi();
    var target = lightTargetsById[targetId];
    if (!target) return;
    markLightDigitalLocalChange(targetId);
    scheduleLightSaveIndicator(targetId);
    var base = getLightBaseUrl(target);
    return fetch(base + '/rpc/Light.DigitalStop', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ source: 'ui' })
    })
    .then(function(resp) { return readLightDigitalResponse('DigitalStop', resp); })
    .catch(function(err) {
        console.error('Light digital stop error', err);
    });
}

function stopDigitalEffectThen(targetId, next) {
    var wiring = getLightWiringForTarget(targetId);
    if (!wiring || wiring.uiMode !== 'digital') {
        if (next) next();
        return;
    }
    var stopPromise = sendLightDigitalStop(targetId);
    if (stopPromise && typeof stopPromise.finally === 'function') {
        stopPromise.finally(function() {
            if (next) next();
        });
        return;
    }
    if (next) setTimeout(next, 60);
}

function applyLightStatusResponse(targetId, target, res) {
    if (!res) return;
    var cacheKey = lightCacheKeyById[targetId] || getLightCacheKey(target);
    var incomingState = (res.state || '').toLowerCase();
    var lastState = (lightLastKnownStateById[cacheKey] || '').toLowerCase();
    var wiring = getLightWiringForTarget(targetId);
    var skipDigitalSync = wiring && wiring.uiMode === 'digital' && shouldSkipLightDigitalSync(targetId);
    if (!skipDigitalSync) {
        syncLightRgbFromResponse(targetId, res);
        syncLightDigitalStatusFromResponse(targetId, res);
    }
    applyLightSaveStatus(targetId, target, res);
    if (incomingState) {
        if (incomingState === lastState) {
            lightStateStreakById[cacheKey] = (lightStateStreakById[cacheKey] || 0) + 1;
        } else {
            lightStateStreakById[cacheKey] = 1;
        }
        if (incomingState === 'off' && lastState === 'on' && lightStateStreakById[cacheKey] === 1) {
            updateLightCardState(targetId, lastState, 'Confirming...', res.brightness, { skipLastSeen: true, statusLoaded: true });
            return;
        }
    }
    updateLightCardState(targetId, res.state || '', res.state || 'Ready', res.brightness, { statusLoaded: true });
}

function applyLightSaveStatus(targetId, target, res) {
    if (!res) return;
    if (typeof res.digital_state_saved_ms !== 'number') return;
    var cacheKey = lightCacheKeyById[targetId] || getLightCacheKey(target);
    var state = lightSaveStateByKey[cacheKey] || { pending: false, lastSavedMs: 0 };
    if (res.digital_state_saved_ms && res.digital_state_saved_ms !== state.lastSavedMs) {
        state.lastSavedMs = res.digital_state_saved_ms;
        if (state.pending) {
            state.pending = false;
            setLightSaveIndicator(targetId, 'saved');
            var timers = lightSaveIndicatorTimersByKey[cacheKey] || {};
            if (timers.clear) clearTimeout(timers.clear);
            timers.clear = setTimeout(function() {
                setLightSaveIndicator(targetId, 'idle');
            }, 1200);
            lightSaveIndicatorTimersByKey[cacheKey] = timers;
        }
    }
    lightSaveStateByKey[cacheKey] = state;
}

function pollLightStatus() {
    if (!isRoleAvailable('light')) return;
    lightTargets.forEach(function(target) {
        refreshLightStatusTarget(target);
    });
}

function refreshLightStatusTarget(target) {
    if (!target) return;
    var base = getLightBaseUrl(target);
    var controller = new AbortController();
    var timeoutId = setTimeout(function(){ controller.abort(); }, lightStatusTimeoutMs);
    fetch(base + '/rpc/Light.Status', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ source: 'ui' }), signal: controller.signal })
        .then(function(resp) { return resp.json(); })
        .then(function(res) {
            clearTimeout(timeoutId);
            applyLightStatusResponse(target.id, target, res);
        })
        .catch(function(err) {
            clearTimeout(timeoutId);
            var cacheKey = lightCacheKeyById[target.id] || target.id;
            var lastState = lightLastKnownStateById[cacheKey] || '';
            updateLightCardState(target.id, lastState, 'Reconnecting...', undefined, { skipLastSeen: true });
            if (err && err.name === 'AbortError') {
                return;
            }
            console.error('Light status error', err);
        });
}

lightPollTimer = setInterval(pollLightStatus, 2000);

// Periodic log of motor/UI state
setInterval(logUiAndMotion, 1000);

// Initial tab visibility based on enabled roles (after DOM ready)
document.addEventListener('DOMContentLoaded', function() {
    refreshPeersInternal();
    updateTabVisibility();
    refreshLogStorage();
    if (hasLocalRole('light') && !lightWiringLoaded) {
        loadLightWiring();
    }
    setupEventStream();
    setLightSseStatus(!!bedEventSource && bedSseConnected);
    if (hasLocalRole('light') && !lightWiringLoaded) {
        loadLightWiring();
    }
});

document.addEventListener('visibilitychange', function() {
    if (!document.hidden) {
        refreshPeersInternal({ force: true });
        pollLightStatus();
    }
});

// --- HOUSEHOLD PIN, SETUP LABEL, CLOCK AND ERASE ---
// Everyday controls need no PIN. Updates, Wi-Fi changes and erasing do, on every HomeYantric device.
const PASS_KEY = 'homePass';

async function homeFetch(path, options) {
    let res;
    try { res = await fetch(path, { cache: 'no-store', ...options }); } catch (err) { throw new Error('The device did not answer. Try again.'); }
    const data = await res.json().catch(() => ({}));
    if (res.ok) return data;
    const text = {
        pin: 'That PIN is not right.',
        locked: 'Too many wrong tries. Wait ' + Math.ceil((data.wait_s || 60) / 60) + ' min, then try again.',
        digits: 'A PIN has 4 to 8 digits.',
        full: 'The list of phones and apps is full. Cancel one first.'
    }[data.error] || 'That did not work. Try again.';
    throw Object.assign(new Error(text), { code: data.error });
}

function homeJson(body, headers) {
    return { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) };
}

function homeProblem(err) {
    if (err.code !== 'cancelled') showCustomAlert(err.message);
}

function thisPhone() {
    const m = navigator.userAgent.match(/iPhone|iPad|Android|Macintosh|Windows|Linux/);
    return !m ? 'Browser' : m[0] === 'Macintosh' ? (navigator.maxTouchPoints > 1 ? 'iPad' : 'Mac') : m[0] === 'Android' ? 'Android phone' : m[0];
}

let pinAnswer = null;
function askPin(problem) {
    const input = document.getElementById('pin-input');
    document.getElementById('pin-problem').textContent = problem || '';
    input.value = '';
    document.getElementById('pin-modal').style.display = 'flex';
    input.focus();
    return new Promise(resolve => { pinAnswer = resolve; });
}

function closePin(ok) {
    document.getElementById('pin-modal').style.display = 'none';
    if (pinAnswer) pinAnswer(ok ? document.getElementById('pin-input').value.trim() : null);
    pinAnswer = null;
}

// Returns the headers that prove this person may do it, after asking for the PIN if needed.
async function homeAuth() {
    if (!(await homeFetch('/rpc/System.Pin')).set) return {};
    const saved = localStorage.getItem(PASS_KEY);
    if (saved) {
        const headers = { 'X-HomeYantric-Pass': saved };
        try {
            await homeFetch('/rpc/Home.Pass', { headers });
            return headers;
        } catch (err) {
            if (err.code !== 'pin') throw err;
            localStorage.removeItem(PASS_KEY);  // cancelled, or the PIN changed
        }
    }
    let problem = '';
    while (true) {
        const pin = await askPin(problem);
        if (pin === null) throw Object.assign(new Error('Cancelled.'), { code: 'cancelled' });
        if (!pin) { problem = 'Type the household PIN.'; continue; }
        try { await homeFetch('/rpc/System.Pin', homeJson({ pin })); } catch (err) {
            if (!err.code) throw err;
            problem = err.message;
            continue;
        }
        const headers = { 'X-HomeYantric-Pin': pin };
        if (!document.getElementById('pin-keep').checked) return headers;
        try {
            const res = await homeFetch('/rpc/Home.Pass', homeJson({ add: thisPhone() }, headers));
            localStorage.setItem(PASS_KEY, res.pass);
        } catch (err) { showToast(err.message, 3000); }  // the PIN still works this time
        return headers;
    }
}

async function homePost(path, body) {
    return homeFetch(path, homeJson(body, await homeAuth()));
}

async function loadHousehold() {
    const el = id => document.getElementById(id);
    ['setup-label', 'pass-list'].forEach(id => el(id).replaceChildren());
    ['pin-current', 'pin-new'].forEach(id => { el(id).value = ''; });
    try {
        const set = (await homeFetch('/rpc/System.Pin')).set;
        el('pin-state').textContent = set
            ? 'All your HomeYantric devices share one PIN. Changing it here changes it on the others and signs out every phone and app.'
            : 'No PIN yet, so anyone on your Wi-Fi can update or erase this device. Choose 4 to 8 digits.';
        el('pin-current-wrap').classList.toggle('hidden', !set);
        el('pass-part').classList.toggle('hidden', !set);
        const time = await homeFetch('/rpc/System.Time');
        el('clock-state').textContent = (time.name || time.tz || 'Not set, so times are in UTC') + (time.local ? ', now ' + time.local.slice(11, 16) : '');
    } catch (err) { el('pin-state').textContent = err.message; }
}

async function savePin() {
    const next = document.getElementById('pin-new').value.trim();
    if (!/^\d{4,8}$/.test(next)) return showCustomAlert('A PIN has 4 to 8 digits.');
    try {
        await homeFetch('/rpc/System.Pin', homeJson({ pin: document.getElementById('pin-current').value.trim(), new: next }));
        localStorage.removeItem(PASS_KEY);
        await loadHousehold();
        showToast('PIN saved');
    } catch (err) { homeProblem(err); }
}

async function showPasses() {
    const list = document.getElementById('pass-list');
    try {
        const passes = await homeFetch('/rpc/Home.Pass', { headers: await homeAuth() });
        list.replaceChildren();
        if (!passes.length) list.textContent = 'No phone or app is signed in.';
        passes.forEach(pass => {
            const row = document.createElement('div'), name = document.createElement('span'), button = document.createElement('button');
            row.className = 'settings-meta-row';
            name.textContent = pass.name;
            button.className = 'control-btn ghost';
            button.textContent = 'Sign out';
            button.setAttribute('aria-label', 'Sign out ' + pass.name);
            button.onclick = async () => {
                try { await homePost('/rpc/Home.Pass', { cancel: pass.id }); showPasses(); } catch (err) { homeProblem(err); }
            };
            row.append(name, button);
            list.append(row);
        });
    } catch (err) { homeProblem(err); }
}

function phoneZone() {
    return {
        tz: posixTz(ms => new Date(ms).getTimezoneOffset(), new Date().getFullYear()),
        name: Intl.DateTimeFormat().resolvedOptions().timeZone || ''
    };
}

async function usePhoneZone() {
    try {
        await homeFetch('/rpc/System.Time', homeJson(phoneZone()));
        await loadHousehold();
        showToast('Time zone saved');
    } catch (err) { homeProblem(err); }
}

async function showSetupLabel() {
    const holder = document.getElementById('setup-label');
    try {
        const setup = await homeFetch('/rpc/System.Setup', { headers: await homeAuth() });
        const label = document.createElement('div'), text = document.createElement('div');
        label.className = 'setup-label';
        const lines = [['strong', setup.ssid], ['span', 'Password'], ['b', setup.password], ['span', setup.address.replace('http://', '')]];
        lines.forEach(([tag, value]) => { const e = document.createElement(tag); e.textContent = value; text.append(e); });
        label.innerHTML = qrSvg('WIFI:T:WPA;S:' + setup.ssid + ';P:' + setup.password + ';;');
        label.append(text);
        const button = document.createElement('button');
        button.className = 'control-btn';
        button.textContent = 'Print';
        button.onclick = () => {
            document.body.classList.add('printing-label');
            window.print();
            document.body.classList.remove('printing-label');
        };
        holder.replaceChildren(label, button);
    } catch (err) { homeProblem(err); }
}

function eraseEverything() {
    const kept = hasLocalRole('bed') ? " The bed's position and travel limits stay." : '';
    showCustomConfirm('Erase all settings on this device? Wi-Fi, PIN, names, presets and logs go. It then needs setting up again.' + kept, async isConfirmed => {
        if (!isConfirmed) return;
        try {
            await homePost('/rpc/System.Erase', { confirm: 'erase' });
            localStorage.removeItem(PASS_KEY);
            closeSetModal();
            showCustomAlert('Erased. To set it up again, join the Wi-Fi network named on its setup label.');
        } catch (err) { homeProblem(err); }
    });
}

// Give the device this phone's time zone if it has none, as after an update from older firmware.
window.addEventListener('load', () => {
    homeFetch('/rpc/System.Time', homeJson({ ...phoneZone(), only_if_unset: true })).catch(() => {});
});

// The phone's time zone as the rule the device needs, such as CST6CDT,M3.2.0/2,M11.1.0/2.
// `offsetAt(ms)` returns minutes west of Greenwich, like Date.getTimezoneOffset.
function posixTz(offsetAt, year) {
    const HOUR = 3600000, WEEK = 604800000;
    const offset = m => (m < 0 ? '-' : '') + Math.floor(Math.abs(m) / 60) + (m % 60 ? ':' + String(Math.abs(m) % 60).padStart(2, '0') : '');
    const changes = y => {
        const found = [], end = Date.UTC(y + 1, 0, 1);
        for (let t = Date.UTC(y, 0, 1); t < end; t += WEEK) {
            let lo = t, hi = Math.min(t + WEEK, end);
            if (offsetAt(lo) === offsetAt(hi)) continue;
            while (hi - lo > 60000) {
                const mid = lo + Math.floor((hi - lo) / 120000) * 60000;
                if (offsetAt(mid) === offsetAt(lo)) lo = mid; else hi = mid;
            }
            const before = offsetAt(lo), local = new Date(hi - before * 60000);  // the clock just before it moves
            found.push({ before, after: offsetAt(hi), local, minutes: local.getUTCHours() * 60 + local.getUTCMinutes() });
        }
        return found;
    };
    const now = offsetAt(Date.UTC(year, 0, 1));
    const years = [0, 1, 2, 3, 4].map(n => changes(year + n));
    if (years.some(c => c.length !== 2)) return 'LST' + offset(now);  // no summer time
    const rule = i => {
        // "Second Sunday" or "last Sunday". Some countries count from the day before, so try that too: hour 24 and up.
        for (const back of [0, 1, -1]) {  // -1: neither fits, so take the plain reading
            const days = years.map(c => new Date(c[i].local - (back > 0 ? 86400000 : 0))), d = days[0];
            const nth = days.map(x => Math.ceil(x.getUTCDate() / 7));
            const last = days.every(x => new Date(x.getTime() + 7 * 86400000).getUTCMonth() !== x.getUTCMonth());
            if (!last && !nth.every(n => n === nth[0]) && back >= 0) continue;
            const at = years[0][i].minutes + (back > 0 ? 1440 : 0);
            return 'M' + (d.getUTCMonth() + 1) + '.' + (last ? 5 : Math.max(...nth)) + '.' + d.getUTCDay() + '/' + Math.floor(at / 60) + (at % 60 ? ':' + String(at % 60).padStart(2, '0') : '');
        }
    };
    const start = years[0][0].after < years[0][0].before ? 0 : 1;
    const c = years[0][start];
    return 'LST' + offset(c.before) + 'LDT' + offset(c.after) + ',' + rule(start) + ',' + rule(1 - start);
}

// A QR code of up to 62 bytes: version 4, level M, 33 by 33 squares.
function qrSvg(text) {
    const SIZE = 33, bytes = new TextEncoder().encode(text);
    if (bytes.length > 62) return '';
    const bits = [];
    const put = (value, count) => { for (let i = count - 1; i >= 0; i--) bits.push(value >> i & 1); };
    put(4, 4);
    put(bytes.length, 8);
    bytes.forEach(b => put(b, 8));
    put(0, Math.min(4, 512 - bits.length));
    while (bits.length % 8) bits.push(0);
    const data = [];
    for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));
    for (let pad = 0xEC; data.length < 64; pad ^= 0xEC ^ 0x11) data.push(pad);

    // Error correction: 18 bytes for each half of the data.
    const times = (a, b) => { let r = 0; for (; b; b >>= 1) { if (b & 1) r ^= a; a = a << 1 ^ (a & 128 ? 0x11D : 0); } return r; };
    let generator = [1], root = 1;
    for (let i = 0; i < 18; i++) {
        const next = [...generator, 0];
        generator.forEach((g, k) => { next[k + 1] ^= times(g, root); });
        generator = next;
        root = times(root, 2);
    }
    const blocks = [data.slice(0, 32), data.slice(32)];
    const checks = blocks.map(block => {
        const rest = [...block, ...new Array(18).fill(0)];
        for (let i = 0; i < 32; i++) { const lead = rest[i]; generator.forEach((g, k) => { rest[i + k] ^= times(g, lead); }); }
        return rest.slice(32);
    });
    const stream = [];
    for (let i = 0; i < 32; i++) blocks.forEach(b => stream.push(b[i]));
    for (let i = 0; i < 18; i++) checks.forEach(c => stream.push(c[i]));

    const grid = Array.from({ length: SIZE }, () => new Array(SIZE).fill(null));
    const square = (row, col, reach, dark) => {
        for (let r = -reach; r <= reach; r++) for (let c = -reach; c <= reach; c++) {
            if (row + r >= 0 && row + r < SIZE && col + c >= 0 && col + c < SIZE) grid[row + r][col + c] = dark(Math.max(Math.abs(r), Math.abs(c)));
        }
    };
    [[3, 3], [3, SIZE - 4], [SIZE - 4, 3]].forEach(([r, c]) => square(r, c, 4, d => d !== 2 && d !== 4));
    square(26, 26, 2, d => d !== 1);
    for (let i = 8; i < SIZE - 8; i++) grid[6][i] = grid[i][6] = i % 2 === 0;
    const format = [1, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0].map(Boolean);  // level M, mask 0
    const near = [[8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8], [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]];
    near.forEach(([r, c], i) => { grid[r][c] = format[i]; });
    format.forEach((bit, i) => { if (i < 7) grid[SIZE - 1 - i][8] = bit; else grid[8][SIZE - 15 + i] = bit; });
    grid[SIZE - 8][8] = true;

    let n = 0, up = true;
    for (let right = SIZE - 1; right > 0; right -= 2) {
        if (right === 6) right--;
        for (let step = 0; step < SIZE; step++) {
            const row = up ? SIZE - 1 - step : step;
            for (const col of [right, right - 1]) {
                if (grid[row][col] !== null) continue;
                const bit = n < 800 ? stream[n >> 3] >> (7 - n % 8) & 1 : 0;
                n++;
                grid[row][col] = !!bit !== ((row + col) % 2 === 0);
            }
        }
        up = !up;
    }
    let path = '';
    grid.forEach((row, r) => row.forEach((dark, c) => { if (dark) path += 'M' + c + ' ' + r + 'h1v1h-1z'; }));
    return '<svg viewBox="-4 -4 41 41" role="img" aria-label="QR code that joins the setup network" shape-rendering="crispEdges"><path fill="#fff" d="M-4-4h41v41h-41z"/><path d="' + path + '"/></svg>';
}
