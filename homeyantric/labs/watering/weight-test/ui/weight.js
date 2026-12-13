'use strict';
// WT1 weighing bench. Firmware reports counts only; tare and calibration live
// here (localStorage + explicit JSON files) and change only on operator action.
const el = id => document.getElementById(id);
const CAL_KEY = 'wt1.calibration', PREV_KEY = 'wt1.calibration.previous', SESSION_KEY = 'wt1.session';
const BUFFER_MS = 15 * 60 * 1000, GRAPH_MS = 60000, STALE_MS = 1500;

let port, reader, writer, listening, closing = false;
let info = null, health = null, last = null, lastSeen = 0, connectedAt = 0;
let samples = [];             // {host, t, raw, filtered, filled, flags}
let recording = null;         // array of CSV rows while recording
let lastRecording = null;     // rows of the most recent stopped recording
let lin = null;               // linearity of the stored calibration points
let capture = null;           // active timed capture
let stab = null;              // active stability run
let graphMode = 'raw', view = 'a';
let cal = loadJson(CAL_KEY) || emptyCal();
let session = loadJson(SESSION_KEY) || newSession();

function emptyCal() { return { schema: WT.SCHEMA, platform: '', tare: null, zero: null, factor: null, points: [], updated: null }; }
function newSession() { return { schema: 'WT1-session-1', started: new Date().toISOString(), electrical: [], press: [], calibration: [], corners: [], stability: [], notes: [] }; }
function loadJson(key) { try { return JSON.parse(localStorage.getItem(key)); } catch (_) { return null; } }
function storeCal() { cal.updated = new Date().toISOString(); localStorage.setItem(CAL_KEY, JSON.stringify(cal)); }
function storeSession() { try { localStorage.setItem(SESSION_KEY, JSON.stringify(session)); } catch (_) { notify('Session too large for browser storage; export it.'); } }
// Keep the replaced record recoverable before any change that discards a factor.
function keepPrevious() { if (cal.factor !== null || cal.tare !== null) localStorage.setItem(PREV_KEY, JSON.stringify(cal)); }
const iso = () => new Date().toISOString();
const fmt = (v, d) => Number.isFinite(v) ? v.toFixed(d === undefined ? 0 : d) : '—';
const signed = (v, d) => Number.isFinite(v) ? (v > 0 ? '+' : '') + v.toFixed(d === undefined ? 0 : d) : '—';
function notify(text) { el('message').textContent = text; }
function note(text) {
  session.notes.push({ at: iso(), text }); storeSession();
  if (recording) recording.push({ host_time: iso(), note: text });
}

// ---------------- serial ----------------
async function connect() {
  if (!('serial' in navigator)) return notify('Web Serial unavailable. Use desktop Chrome or Edge on http://127.0.0.1.');
  try {
    port = await navigator.serial.requestPort();
    await port.open({ baudRate: 115200 });
    reader = port.readable.getReader(); writer = port.writable.getWriter();
    closing = false; connectedAt = performance.now(); info = health = last = null;
    listening = listen();
    send('WT1 INFO');
    notify('Connected. Waiting for WT1 telemetry.');
  } catch (e) { notify('Connection failed: ' + e.message); await disconnect(); }
  render();
}
async function listen() {
  let buffer = ''; const decoder = new TextDecoder();
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      const lines = (buffer + decoder.decode(value, { stream: true })).split('\n');
      buffer = lines.pop().slice(-512);
      lines.forEach(ingest);
    }
  } catch (_) { /* reported below */ }
  if (!closing) { notify('USB disconnected. Calibration unchanged.'); await disconnect(); }
}
async function disconnect() {
  closing = true;
  abortCapture('disconnected');
  if (reader) { await reader.cancel().catch(() => {}); try { reader.releaseLock(); } catch (_) {} }
  if (writer) { try { writer.releaseLock(); } catch (_) {} }
  if (port) await port.close().catch(() => {});
  port = reader = writer = null; info = health = null;
  render();
}
function send(text) {
  if (!writer) return false;
  writer.write(new TextEncoder().encode(text + '\n')).catch(() => notify('Write failed.'));
  return true;
}

function ingest(line) {
  const m = WT.parseLine(line);
  if (!m) return;
  lastSeen = performance.now();
  if (m.type === 'INFO') { info = m; el('avg').value = String(m.avg); }
  else if (m.type === 'H') health = m;
  else if (m.type === 'ACK') { if (m.result === 'INVALID' || m.result === 'UNKNOWN') notify('Controller rejected the command (' + m.result + ').'); }
  else if (m.type === 'EVENT' && m.name === 'TIMEOUT') { abortCapture('HX711 data-ready timeout'); }
  else if (m.type === 'S') {
    const s = Object.assign({ host: performance.now() }, m);
    last = s; samples.push(s);
    while (samples.length && s.host - samples[0].host > BUFFER_MS) samples.shift();
    if (recording) {
      const g = WT.grams(s.filtered, cal);
      recording.push({ host_time: iso(), device_ms: s.t, seq: s.seq, raw: s.raw, filtered: s.filled ? s.filtered : null,
        avg_window: s.filled, flags: s.flags, tare_counts: cal.tare, counts_per_gram: cal.factor,
        grams: s.filled && g !== null ? +g.toFixed(3) : null, note: '' });
    }
    if (WT.usable(s)) {
      if (capture && capture.phase) capture.phase.values.push(s.raw);
      if (stab) stab.points.push({ t: s.t, v: s.raw });
    }
  }
}

// ---------------- state helpers ----------------
const online = () => !!writer && !!info && performance.now() - lastSeen < STALE_MS;
const healthy = () => online() && health && health.state === 'OK';
const fresh = () => !!last && performance.now() - last.host < STALE_MS;
// A weight is shown only for a healthy, fresh, settled and unsaturated latest conversion.
function weightValid() { return healthy() && fresh() && last.flags === 0 && last.filled > 0 && WT.calibrated(cal); }

// ---------------- timed captures ----------------
// phases: [{label, seconds}] — resolves to arrays of usable raw values per phase.
function runCapture(title, phases) {
  if (capture) return Promise.reject(Error('Another capture is running.'));
  if (!healthy()) return Promise.reject(Error('HX711 not reporting OK.'));
  return new Promise((resolve, reject) => {
    capture = { title, phases: phases.map(p => Object.assign({ values: [] }, p)), index: -1, resolve, reject,
      timeouts: health.timeouts, invalid: health.invalid };
    nextPhase(); render();
  });
}
function nextPhase() {
  const c = capture; c.index++;
  if (c.index >= c.phases.length) { capture = null; c.resolve(c.phases.map(p => p.values)); render(); return; }
  c.phase = c.phases[c.index]; c.phase.start = performance.now();
  note(c.title + ' · ' + c.phase.label);
}
function abortCapture(reason) {
  if (!capture) return;
  const c = capture; capture = null; c.reject(Error(reason)); render();
}
function tickCapture() {
  const c = capture; if (!c) return;
  if (!healthy()) return abortCapture('telemetry lost or HX711 not OK');
  if (health.timeouts !== c.timeouts || health.invalid !== c.invalid) return abortCapture('timeouts or invalid samples during capture');
  if (performance.now() - c.phase.start >= c.phase.seconds * 1000) nextPhase();
}
function captureFailed(e) { notify('Capture stopped: ' + e.message + '. Nothing was changed.'); }
// Every capture that sets or measures a level must be complete and steady.
function minSamples(values, seconds) {
  const rate = health && health.rateHz ? health.rateHz : 10;
  if (values.length < Math.max(3, 0.6 * rate * seconds)) throw Error('too few settled samples (' + values.length + ')');
  const st = WT.steady(values);
  if (!st.steady) throw Error('reading moved ' + st.shift.toFixed(1) + ' counts between the halves of the capture (limit ' +
    st.tolerance.toFixed(1) + '); wait until the platform is still');
}

// ---------------- actions ----------------
async function doTare() {
  try {
    const [v] = await runCapture('Tare', [{ label: 'hands off, platform empty', seconds: 5 }]);
    minSamples(v, 5);
    const s = WT.stats(v);
    cal.tare = s.mean; if (cal.zero === null) cal.zero = s.mean;
    cal.platform = el('platform').value.trim() || cal.platform; storeCal();
    session.calibration.push({ at: iso(), kind: 'tare', mean: s.mean, sd: s.sd, n: s.n }); storeSession();
    notify('Tare set to ' + fmt(s.mean, 1) + ' counts (σ ' + fmt(s.sd, 1) + ', n ' + s.n + '). Saved in this browser.');
  } catch (e) { captureFailed(e); }
  render();
}
async function doPoint() {
  const g = el('known').valueAsNumber;
  if (!(g > 0)) return notify('Enter the known weight in grams first.');
  if (!Number.isFinite(cal.tare)) return notify('Tare the empty platform first.');
  try {
    const [v] = await runCapture('Calibration point ' + g + ' g', [{ label: 'weight placed and still', seconds: 5 }]);
    minSamples(v, 5);
    const s = WT.stats(v), delta = s.mean - cal.tare;
    if (cal.factor === null) {
      const f = WT.factorFrom(cal.tare, s.mean, g);
      if (f === null) return notify('Change of ' + fmt(delta, 1) + ' counts is too small to calibrate. Nothing saved.');
      keepPrevious();
      cal.factor = f; cal.zero = cal.tare; cal.points = [];
      notify('Calibration factor ' + fmt(f, 4) + ' counts/g from ' + g + ' g. Saved in this browser.');
    } else notify('Linearity point recorded at ' + g + ' g. Active factor unchanged.');
    cal.points.push({ at: iso(), grams: g, delta, sd: s.sd, n: s.n });
    cal.platform = el('platform').value.trim() || cal.platform; storeCal();
    session.calibration.push({ at: iso(), kind: 'point', grams: g, delta, sd: s.sd, n: s.n, factor: cal.factor }); storeSession();
    if (!el('cornerKnown').value) el('cornerKnown').value = g;
  } catch (e) { captureFailed(e); }
  render();
}
async function doZeroCheck() {
  try {
    const [v] = await runCapture('Return to zero', [{ label: 'weight removed', seconds: 5 }]);
    minSamples(v, 5);
    const s = WT.stats(v);
    const g = WT.grams(s.mean, cal);
    session.calibration.push({ at: iso(), kind: 'zero', delta: s.mean - cal.tare, grams: g, sd: s.sd, n: s.n }); storeSession();
    notify('Return to zero: ' + signed(s.mean - cal.tare, 1) + ' counts' + (g !== null ? ' (' + signed(g, 2) + ' g)' : '') + '.');
  } catch (e) { captureFailed(e); }
  render();
}
async function doSnapshot() {
  try {
    const [v] = await runCapture('Electrical snapshot', [{ label: 'platform empty and still', seconds: 10 }]);
    const s = WT.stats(v);
    session.electrical.push({ at: iso(), vcc: el('vcc').valueAsNumber || null, excitation: el('exc').valueAsNumber || null,
      rateHz: health.rateHz, mean: s.mean, sd: s.sd, p2p: s.p2p, n: s.n, timeouts: health.timeouts, invalid: health.invalid,
      saturated: health.saturated, avg: health.avg, dt: info.dt, sck: info.sck });
    storeSession(); notify('Snapshot recorded.');
  } catch (e) { captureFailed(e); }
  render();
}
async function doPress(n) {
  try {
    const [b, p, r] = await runCapture('Sensor ' + n, [
      { label: 'baseline: hands off', seconds: 3 }, { label: 'PRESS gently over sensor ' + n, seconds: 5 },
      { label: 'RELEASE sensor ' + n + ', hands off', seconds: 5 }]);
    const res = WT.pressResponse(b, p, r);
    if (!res) throw Error('missing samples');
    session.press.push(Object.assign({ at: iso(), sensor: n }, res)); storeSession();
    notify('Sensor ' + n + ': ' + signed(res.peak) + ' counts peak, residual ' + signed(res.residual, 1) + '.');
  } catch (e) { captureFailed(e); }
  render();
}
async function doCorner(location) {
  if (!WT.calibrated(cal)) return notify('Calibrate first (Stage C).');
  const known = el('cornerKnown').valueAsNumber;
  try {
    const [v] = await runCapture('Corner ' + location, [{ label: 'weight placed and still', seconds: 5 }]);
    minSamples(v, 5);
    const s = WT.stats(v);
    session.corners.push({ at: iso(), location, known: known > 0 ? known : null, grams: WT.grams(s.mean, cal), sd: s.sd / Math.abs(cal.factor), n: s.n, factor: cal.factor, tare: cal.tare });
    storeSession();
  } catch (e) { captureFailed(e); }
  render();
}
function stabStart() {
  if (!healthy() || stab) return;
  const dur = Number(el('stabDur').value);
  stab = { at: iso(), mode: el('stabMode').value, load: el('stabLoad').valueAsNumber || null, points: [],
    until: dur ? performance.now() + dur * 1000 : null, timeouts: health.timeouts, factor: cal.factor, tare: cal.tare };
  note('Stability start: ' + stab.mode + (stab.load ? ' ' + stab.load + ' g' : ''));
  render();
}
function stabStop() {
  if (!stab) return;
  const run = stab; stab = null;
  const d = WT.drift(run.points, 10000);
  const result = { at: run.at, mode: run.mode, load: run.load, timeouts: health ? health.timeouts - run.timeouts : null,
    factor: run.factor, tare: run.tare, counts: d };
  if (d && WT.calibrated({ factor: run.factor, tare: run.tare })) {
    const k = 1 / run.factor;
    result.grams = { change: d.change * k, slopePerMin: d.slopePerMin * k, sd: d.sd * Math.abs(k), p2p: d.p2p * Math.abs(k),
      start: WT.grams(d.start, run), end: WT.grams(d.end, run) };
  }
  session.stability.push(result); storeSession();
  note('Stability stop'); notify(d ? 'Stability run recorded (' + fmt(d.durationS) + ' s).' : 'Too few samples; nothing recorded.');
  render();
}

function download(name, type, text) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a'); a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const stamp = () => new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const platformId = () => el('platform').value.trim() || cal.platform || 'platform';

// ---------------- rendering ----------------
function periodValues() {
  const since = performance.now() - Number(el('period').value) * 1000;
  return samples.filter(s => s.host >= since && WT.usable(s)).map(s => s.raw);
}
function renderStats() {
  const raw = periodValues(), row = el('statsRow');
  if (!raw.length) { row.innerHTML = '<td colspan="9">No settled samples in this period.</td>'; return; }
  const weight = graphMode === 'weight' && WT.calibrated(cal);
  const s = WT.stats(weight ? raw.map(v => WT.grams(v, cal)) : raw), d = weight ? 2 : 1;
  const cells = [weight ? 'Weight g' : 'Raw counts', fmt(s.min, d), fmt(s.max, d), fmt(s.mean, d), fmt(s.sd, d), fmt(s.p2p, d), s.n,
    health ? health.timeouts : '—', health ? health.invalid + ' / ' + health.saturated : '—'];
  row.replaceChildren(...cells.map(c => { const td = document.createElement('td'); td.textContent = c; return td; }));
}
function drawGraph() {
  const cv = el('graph'), g = cv.getContext('2d'), W = cv.width, H = cv.height, now = performance.now();
  g.clearRect(0, 0, W, H);
  const weight = graphMode === 'weight';
  const pts = samples.filter(s => now - s.host <= GRAPH_MS && !(s.flags & (WT.FLAG.STUCK)));
  g.font = '20px Menlo, monospace'; g.fillStyle = '#4a5f5b';
  if (weight && !WT.calibrated(cal)) { g.fillText('Uncalibrated: no weight graph. Tare and calibrate in Stage C.', 24, H / 2); return; }
  if (pts.length < 2) { g.fillText('Waiting for samples', 24, H / 2); return; }
  const val = v => weight ? WT.grams(v, cal) : v;
  const series = [pts.map(s => [s.host, val(s.raw)]), pts.filter(s => s.filled).map(s => [s.host, val(s.filtered)])];
  let lo = Infinity, hi = -Infinity;
  for (const ser of series) for (const p of ser) { lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]); }
  const pad = Math.max((hi - lo) * 0.1, weight ? 0.5 : 10); lo -= pad; hi += pad;
  const x = t => 70 + (W - 80) * (1 - (now - t) / GRAPH_MS), y = v => 10 + (H - 30) * (hi - v) / (hi - lo);
  g.strokeStyle = '#d7dfd4'; g.lineWidth = 1;
  for (let i = 0; i <= 4; i++) { const yy = 10 + (H - 30) * i / 4; g.beginPath(); g.moveTo(70, yy); g.lineTo(W - 10, yy); g.stroke();
    g.fillText(fmt(hi - (hi - lo) * i / 4, weight ? 1 : 0), 2, yy + 6); }
  [['#8fa79c', 1.5, series[0]], ['#b44829', 3, series[1]]].forEach(([c, w, ser]) => {
    g.strokeStyle = c; g.lineWidth = w; g.beginPath();
    ser.forEach((p, i) => i ? g.lineTo(x(p[0]), y(p[1])) : g.moveTo(x(p[0]), y(p[1]))); g.stroke();
  });
  g.fillStyle = '#b44829';
  pts.filter(s => s.flags & WT.FLAG.SATURATED).forEach(s => g.fillRect(x(s.host) - 2, 10, 4, H - 30));
  g.fillStyle = '#4a5f5b'; g.fillText('−60 s', 70, H - 2); g.fillText('now', W - 50, H - 2); g.fillText(weight ? 'g' : 'counts', 2, H - 2);
}
function rows(id, list, cells) {
  el(id).replaceChildren(...list.map(item => {
    const tr = document.createElement('tr');
    cells(item).forEach(c => { const td = document.createElement('td'); td.textContent = c; tr.append(td); });
    return tr;
  }));
}
const time = s => s ? new Date(s).toLocaleTimeString() : '—';

function render() {
  const on = online(), ok = healthy(), valid = weightValid(), isCal = WT.calibrated(cal), busy = !!capture;
  el('usb').textContent = writer ? 'Disconnect' : 'Connect USB';
  // Instrument
  const badge = el('calBadge');
  const sat = on && fresh() && (last.flags & WT.FLAG.SATURATED);
  badge.className = 'badge ' + (!on ? '' : !ok || !fresh() || sat ? 'fault' : valid ? 'valid' : 'uncal');
  badge.textContent = !writer ? 'Not connected' : !on ? 'No WT1 telemetry' : !ok ? 'Sensor ' + (health ? health.state : 'unknown') :
    !fresh() ? 'Stale' : sat ? 'SATURATED · not a weight' : valid ? 'Calibrated weight' : isCal ? 'Settling' : 'UNCALIBRATED · counts only';
  if (valid) {
    const g = WT.grams(last.filtered, cal);
    el('weight').textContent = fmt(g, 1) + ' g'; el('weightSub').textContent = fmt(g / 1000, 3) + ' kg · net of tare';
  } else if (on && ok && fresh() && last.filled && !sat) {
    el('weight').textContent = fmt(last.filtered); el('weightSub').textContent = isCal ? 'counts' : 'counts · not a weight';
  } else { el('weight').textContent = '—'; el('weightSub').textContent = ' '; }
  el('health').textContent = !writer ? 'Use native USB and WT1 firmware.' : !info ? 'Waiting for WT1 INFO…' :
    'HX711 ' + (health ? health.state : '…') + ' · DT GPIO' + info.dt + ' · SCK GPIO' + info.sck;
  el('raw').textContent = last && on ? fmt(last.raw) + (last.flags & 1 ? ' SATURATED' : last.flags & 2 ? ' (settling)' : last.flags & 4 ? ' STUCK' : '') : '—';
  el('filtered').textContent = last && on && last.filled ? fmt(last.filtered) + ' (' + last.filled + '/' + (health ? health.avg : '?') + ')' : '—';
  el('tare').textContent = Number.isFinite(cal.tare) ? fmt(cal.tare, 1) + ' counts' : 'none';
  el('factor').textContent = isCal ? fmt(cal.factor, 4) + ' counts/g' : Number.isFinite(cal.factor) ? fmt(cal.factor, 4) + ' counts/g (no tare)' : 'none';
  el('rate').textContent = health && on ? (health.rateHz ? fmt(health.rateHz, 2) + ' Hz' : 'measuring…') : '—';
  el('age').textContent = health && on ? (health.age < 0 ? 'no valid sample yet' : (health.age / 1000).toFixed(1) + ' s') : '—';
  el('counters').textContent = health && on ? health.valid + ' valid · ' + health.timeouts + ' timeouts · ' + health.invalid + ' invalid · ' + health.saturated + ' saturated' : '—';
  el('firmware').textContent = info ? 'WT1 protocol ' + info.protocol + ' · timeout ' + info.timeoutMs + ' ms' : '—';
  // Controls
  for (const id of ['avg', 'restartAdc', 'clearCounters']) el(id).disabled = !on || busy;
  el('record').disabled = !on && !recording; el('record').textContent = recording ? 'Stop recording (' + recording.length + ')' : 'Start recording';
  el('csv').disabled = !(recording || lastRecording || []).length;
  for (const b of document.querySelectorAll('[data-cmd],[data-press],[data-corner]')) b.disabled = !ok || busy || !!stab;
  for (const b of document.querySelectorAll('[data-cmd=zero],[data-corner]')) if (!isCal) b.disabled = true;
  el('useFit').disabled = !isCal || cal.points.length < 2 || busy;
  el('resetTare').disabled = el('clearCal').disabled = busy;
  el('restorePrev').disabled = !localStorage.getItem(PREV_KEY) || busy;
  el('calNote').textContent = 'Stored in this browser (localStorage "' + CAL_KEY + '", origin ' + location.host + ')' +
    (cal.platform ? ' for ' + cal.platform : '') + (cal.updated ? ', last changed ' + new Date(cal.updated).toLocaleString() : '') +
    '. Reconnecting or restarting the ESP32 never changes it.';
  if (!el('platform').value && cal.platform) el('platform').value = cal.platform;
  el('capture').hidden = !capture;
  if (capture) {
    const p = capture.phase, t = (performance.now() - p.start) / 1000;
    el('captureText').textContent = capture.title + ' · ' + p.label + ' · ' + fmt(Math.max(0, p.seconds - t), 1) + ' s';
    el('captureBar').value = Math.min(1, t / p.seconds);
  }
  // Views
  for (const panel of document.querySelectorAll('[data-panel]')) panel.hidden = panel.id !== view;
  for (const tab of document.querySelectorAll('nav [data-view]')) tab.setAttribute('aria-current', tab.dataset.view === view ? 'step' : 'false');
  // Stage A
  const checks = [
    [!on ? '' : 'ok', on ? 'WT1 firmware responding' : 'No WT1 telemetry'],
    [!health ? '' : health.state === 'OK' ? 'ok' : 'bad', 'HX711 state: ' + (health ? health.state : 'unknown')],
    [!health || !health.rateHz ? '' : Math.abs(health.rateHz - 10) < 1.5 || Math.abs(health.rateHz - 80) < 8 ? 'ok' : 'warn', 'Sample rate: ' + (health && health.rateHz ? fmt(health.rateHz, 2) + ' Hz' : 'unknown')],
    [!health ? '' : health.saturated ? 'bad' : 'ok', 'Saturated conversions: ' + (health ? health.saturated : '—')],
    [!health ? '' : health.timeouts || health.invalid ? 'warn' : 'ok', 'Timeouts / invalid: ' + (health ? health.timeouts + ' / ' + health.invalid : '—')],
  ];
  const noise = WT.stats(periodValues());
  checks.push(['', 'Unloaded raw over ' + el('period').value + ' s: mean ' + fmt(noise.mean, 1) + ', σ ' + fmt(noise.sd, 1) + ', p-p ' + fmt(noise.p2p) + ' counts']);
  el('electrical').replaceChildren(...checks.map(([c, t]) => { const li = document.createElement('li'); li.className = c; li.textContent = t; return li; }));
  rows('snapshots', session.electrical, s => [time(s.at), (s.vcc || '—') + ' / ' + (s.excitation || '—'), fmt(s.rateHz, 2), fmt(s.mean, 1), fmt(s.sd, 1), fmt(s.p2p), s.n, s.timeouts + ' / ' + s.invalid + ' / ' + s.saturated]);
  // Stage B
  rows('press', session.press, r => ['Sensor ' + r.sensor, time(r.at), fmt(r.baseline, 1), signed(r.peak), r.direction > 0 ? 'increase' : r.direction < 0 ? 'decrease' : 'none',
    signed(r.residual, 1) + (r.residualPercent !== null ? ' (' + fmt(r.residualPercent, 1) + ' %)' : ''), r.distinct ? 'yes' : 'NO']);
  const latest = {}; session.press.forEach(r => { latest[r.sensor] = r; });
  const ag = WT.agreement(latest);
  el('agreement').textContent = ag.agree === null ? 'Distinct responses from ' + ag.tested + ' sensor(s); need at least two to compare direction.' :
    ag.agree ? 'Latest ' + ag.tested + ' distinct responses all ' + (ag.direction > 0 ? 'increase' : 'decrease') + ' counts.' + (ag.tested < 4 ? ' Test the remaining sensors.' : '') :
    'DIRECTION MISMATCH: a sensor responds opposite to the others. Check its red/white/black termination before calibrating.';
  // Stage C
  rows('calRows', session.calibration, r => [time(r.at), r.kind, r.grams && r.kind === 'point' ? r.grams : '—', signed(r.delta, 1),
    r.kind === 'zero' ? signed(r.grams, 2) : r.kind === 'point' && r.factor ? fmt(r.delta / r.factor, 2) : '—',
    r.kind === 'point' && r.factor ? signed(r.delta / r.factor - r.grams, 2) : '—',
    r.kind === 'point' && lin ? signed(r.delta / lin.fit - r.grams, 2) : '—', fmt(r.sd, 1)]);
  // Stage D
  const cornerRows = session.corners.filter(r => r.factor === cal.factor);
  const known = el('cornerKnown').valueAsNumber;
  const cr = WT.corners(cornerRows, known);
  const order = ['center', 's1', 's2', 's3', 's4'], names = { center: 'Centre', s1: 'Sensor 1', s2: 'Sensor 2', s3: 'Sensor 3', s4: 'Sensor 4' };
  rows('cornerRows', cr.rows.sort((a, b) => order.indexOf(a.location) - order.indexOf(b.location)), r =>
    [names[r.location], r.n, fmt(r.mean, 2), fmt(r.range, 2), signed(r.vsCenter, 2), signed(r.vsCenterPercent, 2), signed(r.vsNominal, 2)]);
  el('cornerSummary').textContent = cr.spread !== null ? 'Spread between position means: ' + fmt(cr.spread, 2) + ' g' + (known > 0 ? ' (' + fmt(100 * cr.spread / known, 2) + ' % of ' + known + ' g)' : '') + '. Captures under the current calibration factor only.' : '';
  // Stage E
  el('stabStart').disabled = !ok || !!stab || busy; el('stabStop').disabled = !stab;
  const live = stab && WT.drift(stab.points, 10000);
  el('stabLive').textContent = stab ? 'Recording ' + stab.mode + ' · ' + (live ? fmt(live.durationS) + ' s · change ' + signed(live.change, 1) + ' counts · σ ' + fmt(live.sd, 1) : 'collecting…') : '';
  rows('stabRows', session.stability, r => {
    const d = r.counts, gm = r.grams;
    return [time(r.at), r.mode + (r.load ? ' ' + r.load + ' g' : ''), d ? fmt(d.durationS) + ' s' : '—',
      gm ? signed(gm.change, 2) + ' g' : d ? signed(d.change, 1) + ' counts' : '—', gm ? signed(gm.slopePerMin, 3) + ' g' : d ? signed(d.slopePerMin, 2) : '—',
      gm ? fmt(gm.sd, 2) + ' g' : d ? fmt(d.sd, 1) : '—', gm ? fmt(gm.p2p, 2) + ' g' : d ? fmt(d.p2p) : '—', r.timeouts === null ? '—' : r.timeouts];
  });
  renderStats();
}
function updateLinearity() {
  const points = cal.points.map(p => ({ grams: p.grams, delta: p.delta }));
  lin = WT.calibrated(cal) ? WT.linearity(points, cal.factor) : null;
  el('linearity').textContent = !WT.calibrated(cal) ? 'Uncalibrated: readings are counts, not weight.' :
    cal.points.length < 2 ? 'One calibration point. Add more known weights to evaluate linearity.' :
    'Least-squares factor ' + fmt(lin.fit, 4) + ' counts/g (active ' + fmt(cal.factor, 4) + '). Worst point error against the fit ' +
    fmt(lin.worstFitError, 2) + ' g (' + fmt(lin.worstPercentOfMax, 3) + ' % of the largest weight).';
}

// ---------------- events ----------------
el('usb').onclick = () => {
  if (!writer) return connect();
  closing = true; disconnect().then(() => notify('Disconnected. Calibration unchanged.'));
};
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.disabled) return;
  if (b.dataset.view) { view = b.dataset.view; sessionStorage.setItem('wt1.view', view); }
  else if (b.dataset.cmd === 'tare') doTare();
  else if (b.dataset.cmd === 'point') doPoint();
  else if (b.dataset.cmd === 'zero') doZeroCheck();
  else if (b.dataset.cmd === 'snapshot') doSnapshot();
  else if (b.dataset.press) doPress(Number(b.dataset.press));
  else if (b.dataset.corner) doCorner(b.dataset.corner);
  render();
});
el('cancelCapture').onclick = () => abortCapture('cancelled by operator');
el('record').onclick = () => {
  if (recording) {
    note('Recording stopped'); lastRecording = recording; recording = null;
    notify('Recording stopped: ' + lastRecording.length + ' rows. Export CSV to keep them; they are not stored.');
  } else { recording = []; lastRecording = null; note('Recording started'); notify('Recording.'); }
  render();
};
el('csv').onclick = () => {
  const r = recording || lastRecording; if (!r || !r.length) return;
  download('wt1-' + platformId() + '-' + stamp() + '.csv', 'text/csv', WT.csv(r));
};
el('session').onclick = () => download('wt1-session-' + platformId() + '-' + stamp() + '.json', 'application/json',
  JSON.stringify(Object.assign({}, session, { exported: iso(), platform: platformId(), firmware: info, health, calibration_record: cal }), null, 2));
el('newSession').onclick = () => { session = newSession(); storeSession(); notify('New session started. Calibration unchanged.'); render(); };
el('avg').onchange = () => { if (send('WT1 AVG ' + el('avg').value)) note('Averaging set to ' + el('avg').value); };
el('restartAdc').onclick = () => { if (send('WT1 RESTART')) note('ADC power-cycled; settling'); };
el('clearCounters').onclick = () => { if (send('WT1 CLEAR')) note('Device counters cleared'); };
el('resetTare').onclick = () => {
  cal.tare = Number.isFinite(cal.zero) ? cal.zero : null; storeCal();
  notify(cal.tare === null ? 'Tare cleared.' : 'Tare reset to the calibration reference zero (' + fmt(cal.tare, 1) + ').'); render();
};
el('clearCal').onclick = () => {
  keepPrevious(); const platform = cal.platform; cal = emptyCal(); cal.platform = platform; storeCal(); updateLinearity();
  notify('Calibration cleared. The previous record can be restored.'); render();
};
el('restorePrev').onclick = () => {
  const prev = loadJson(PREV_KEY); if (!prev) return;
  localStorage.setItem(PREV_KEY, JSON.stringify(cal)); cal = prev; storeCal(); updateLinearity();
  notify('Previous calibration restored (the replaced one is now "previous").'); render();
};
el('useFit').onclick = () => {
  if (!lin) return; keepPrevious(); cal.factor = lin.fit; storeCal(); updateLinearity();
  session.calibration.push({ at: iso(), kind: 'fit', factor: lin.fit }); storeSession();
  notify('Least-squares factor adopted: ' + fmt(lin.fit, 4) + ' counts/g.'); render();
};
el('saveCal').onclick = () => {
  cal.platform = platformId(); storeCal();
  download('wt1-calibration-' + platformId() + '-' + stamp() + '.json', 'application/json', JSON.stringify(cal, null, 2));
};
el('loadCal').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  let c; try { c = JSON.parse(await f.text()); } catch (_) { return notify('Not a JSON file. Calibration unchanged.'); }
  if (!WT.validCalibration(c)) return notify('Not a valid ' + WT.SCHEMA + ' record. Calibration unchanged.');
  keepPrevious(); cal = c; storeCal(); updateLinearity(); el('platform').value = c.platform || '';
  notify('Calibration loaded from ' + f.name + '. Previous record kept for restore.'); render();
};
for (const r of document.querySelectorAll('[name=mode]')) r.onchange = () => { graphMode = r.value; render(); };
el('resetGraph').onclick = () => { samples = []; render(); };
el('period').onchange = render;
el('stabStart').onclick = stabStart; el('stabStop').onclick = stabStop;
el('cornerKnown').oninput = render;
addEventListener('storage', e => { if (e.key === CAL_KEY) { cal = loadJson(CAL_KEY) || emptyCal(); updateLinearity(); render(); } });

view = ['a', 'b', 'c', 'd', 'e'].indexOf(sessionStorage.getItem('wt1.view')) >= 0 ? sessionStorage.getItem('wt1.view') : 'a';
setInterval(() => {
  tickCapture();
  if (stab && stab.until && performance.now() >= stab.until) stabStop();
  if (writer && !info && performance.now() - connectedAt > 3000) notify('No WT1 telemetry. Check the port (native USB) and that WT1 firmware is flashed.');
  updateLinearity(); render(); drawGraph();
}, 200);
updateLinearity(); render(); drawGraph();
