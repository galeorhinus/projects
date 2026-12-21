/* ==========================================================================
   HomeYantric Calibration Bench — WEIGHING (WT1 firmware, own USB link)
   --------------------------------------------------------------------------
   The weighing platform is read by a separate ESP32-S3 running WT1, so this
   view opens its own Web Serial port. It can be connected at the same time
   as the valve board in the other tabs. Protocol and calculations come from
   wt-model.js, a byte-for-byte copy of labs/watering/weight-test/ui/model.js
   (the smoke test checks they stay identical).

   WT1 reports counts only. Tare and counts-per-gram live in this browser and
   belong to one platform ID: grams are shown only while the platform ID set
   here matches the calibration's, so a rebuilt platform never shows a stale
   weight. The four load cells form ONE bridge on one HX711 channel; the
   press and corner tests are labelled by position on the platform, not by
   sensor number, because the board cannot tell the sensors apart.
   ========================================================================== */
(function (global) {
  'use strict';
  const WT = global.WT;
  const $ = id => document.getElementById(id);
  const KEY = { cal: 'hy.weight.calibration', prev: 'hy.weight.calibration.previous', session: 'hy.weight.session',
    platform: 'hy.weight.platform', stage: 'hy.weight.stage', win: 'hy.weight.window' };
  const FILTERS = [{ usbVendorId: 0x303a, usbProductId: 0x1001 }];
  const BUFFER_MS = 15 * 60 * 1000, STALE_MS = 1500, IDENTIFY_MS = 3000;
  const POS = { center: 'Centre', fl: 'Front left', fr: 'Front right', bl: 'Back left', br: 'Back right' };
  const CORNERS = ['fl', 'fr', 'bl', 'br'];

  /* ---------------- link ---------------- */
  class WeightLink {
    constructor(api) { this.api = api || null; this.port = this.reader = this.writer = null; this.closing = false; this.fn = null; this.sawVc1 = false; this.sawWt1 = false; }
    get open() { return !!this.writer; }
    async connect() {
      const api = this.api || (global.navigator && global.navigator.serial);
      if (!api) throw Error('Web Serial is not available. Use desktop Chrome or Edge.');
      const port = await api.requestPort({ filters: FILTERS });
      try { await port.open({ baudRate: 115200 }); }
      catch (e) { throw Error(e.name === 'InvalidStateError' ? 'That port is already open, probably as the valve board. Choose the weighing board.' : e.message); }
      this.port = port; this.reader = port.readable.getReader(); this.writer = port.writable.getWriter();
      this.closing = false; this.sawVc1 = this.sawWt1 = false;
      this.listening = this._listen();
      this.send('WT1 INFO');
      const t0 = performance.now();
      while (performance.now() - t0 < IDENTIFY_MS && !this.sawWt1 && this.open) await new Promise(r => setTimeout(r, 25));
      if (!this.sawWt1) {
        const err = this.sawVc1 ? 'This is the valve board (VC1/VC2 firmware). Choose the weighing board.'
          : 'No WT1 readings. Check that this is the native USB port and that WT1 firmware is flashed.';
        await this.disconnect(); throw Error(err);
      }
    }
    async _listen() {
      const dec = new TextDecoder(); let buf = '';
      try {
        for (;;) {
          const { value, done } = await this.reader.read();
          if (done) break;
          const lines = (buf + dec.decode(value, { stream: true })).split('\n');
          buf = lines.pop().slice(-512);
          for (const l of lines) {
            if (l.startsWith('VC1 ')) this.sawVc1 = true;
            const m = WT.parseLine(l);
            if (m) { this.sawWt1 = true; if (this.fn) this.fn(m); }
          }
        }
      } catch (e) { /* reported below */ }
      if (!this.closing && this.open) { await this.disconnect(); if (this.onLost) this.onLost(); }
    }
    async disconnect() {
      if (!this.open) return;
      this.closing = true;
      try { await this.reader.cancel(); } catch (e) { /* ignore */ }
      try { this.reader.releaseLock(); } catch (e) { /* ignore */ }
      try { this.writer.releaseLock(); } catch (e) { /* ignore */ }
      try { await this.port.close(); } catch (e) { /* ignore */ }
      this.port = this.reader = this.writer = null;
    }
    send(text) {
      if (!this.writer) return false;
      this.writer.write(new TextEncoder().encode(text + '\n')).catch(() => msg('USB write failed.', 'bad'));
      return true;
    }
  }

  /* ---------------- state ---------------- */
  const link = new WeightLink();
  // VC3: the valve link (usb.js) owns the port and forwards WT1 lines here.
  let usb = null, shared = false;
  const linked = () => link.open || shared;
  const tx = text => shared && !link.open ? usb.sendRaw(text) : link.send(text);
  let info = null, health = null, last = null, lastSeen = 0;
  let samples = [], recording = null, lastRecording = null, lin = null, capture = null, stab = null;
  let graphMode = 'raw';
  let win = [60, 300, 900].includes(+load(KEY.win)) ? +load(KEY.win) : 60;
  let stage = ['a', 'b', 'c', 'd', 'e'].includes(load(KEY.stage)) ? load(KEY.stage) : 'a';
  let platform = typeof load(KEY.platform) === 'string' ? load(KEY.platform) : '';
  let cal = load(KEY.cal) || emptyCal();
  let session = load(KEY.session) || newSession();

  function load(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function emptyCal() { return { schema: WT.SCHEMA, platform: '', tare: null, zero: null, factor: null, points: [], updated: null }; }
  function newSession() { return { schema: 'WT1-session-2', started: iso(), electrical: [], press: [], calibration: [], corners: [], stability: [], notes: [] }; }
  function storeCal() { cal.updated = iso(); save(KEY.cal, cal); }
  function storeSession() { if (!save(KEY.session, session)) msg('Session too large for browser storage; export it.', 'warn'); }
  function keepPrevious() { if (cal.factor !== null || cal.tare !== null) save(KEY.prev, cal); }
  function iso() { return new Date().toISOString(); }
  const fmt = (v, d) => Number.isFinite(v) ? v.toFixed(d === undefined ? 0 : d) : '—';
  const signed = (v, d) => Number.isFinite(v) ? (v > 0 ? '+' : '') + v.toFixed(d === undefined ? 0 : d) : '—';
  const time = s => s ? new Date(s).toLocaleTimeString() : '—';
  function msg(text, kind) { const m = $('wMsg'); m.textContent = text; m.className = 'inline-msg' + (kind ? ' ' + kind : ''); }
  function note(text) { session.notes.push({ at: iso(), text }); storeSession(); if (recording) recording.push({ host_time: iso(), note: text }); }

  /* ---------------- telemetry ---------------- */
  link.fn = m => {
    lastSeen = performance.now();
    if (m.type === 'INFO') { info = m; $('wAvg').value = String(m.avg); }
    else if (m.type === 'H') health = m;
    else if (m.type === 'ACK') { if (m.result === 'INVALID' || m.result === 'UNKNOWN') msg('Weighing board rejected the command (' + m.result + ').', 'bad'); }
    else if (m.type === 'EVENT' && m.name === 'TIMEOUT') abortCapture('HX711 data-ready timeout');
    else if (m.type === 'S') {
      const s = Object.assign({ host: performance.now() }, m);
      last = s; samples.push(s);
      while (samples.length && s.host - samples[0].host > BUFFER_MS) samples.shift();
      if (recording) {
        const g = calOk() ? WT.grams(s.filtered, cal) : null;
        recording.push({ host_time: iso(), device_ms: s.t, seq: s.seq, raw: s.raw, filtered: s.filled ? s.filtered : null,
          avg_window: s.filled, flags: s.flags, tare_counts: cal.tare, counts_per_gram: cal.factor,
          grams: s.filled && g !== null ? +g.toFixed(3) : null, note: '' });
      }
      if (WT.usable(s)) {
        if (capture && capture.phase) capture.phase.values.push(s.raw);
        if (stab) stab.points.push({ t: s.t, v: s.raw });
      }
    }
  };
  link.onLost = () => { abortCapture('disconnected'); info = health = null; msg('Weighing board disconnected. Calibration unchanged.', 'warn'); render(); };

  const online = () => linked() && !!info && performance.now() - lastSeen < STALE_MS;
  const healthy = () => online() && health && health.state === 'OK';
  const fresh = () => !!last && performance.now() - last.host < STALE_MS;
  // The calibration counts only for the platform it was made on.
  const calOk = () => WT.calibrated(cal) && !!platform && cal.platform === platform;
  const weightValid = () => healthy() && fresh() && last.flags === 0 && last.filled > 0 && calOk();

  /* ---------------- timed captures ---------------- */
  function runCapture(title, phases) {
    if (capture) return Promise.reject(Error('another capture is running'));
    if (!healthy()) return Promise.reject(Error('HX711 not reporting OK'));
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
  function abortCapture(reason) { if (!capture) return; const c = capture; capture = null; c.reject(Error(reason)); render(); }
  function tickCapture() {
    const c = capture; if (!c) return;
    if (!healthy()) return abortCapture('telemetry lost or HX711 not OK');
    if (health.timeouts !== c.timeouts || health.invalid !== c.invalid) return abortCapture('timeouts or invalid samples during capture');
    if (performance.now() - c.phase.start >= c.phase.seconds * 1000) nextPhase();
  }
  const failed = e => msg('Capture stopped: ' + e.message + '. Nothing was changed.', 'bad');
  function steadyEnough(values, seconds) {
    const rate = health && health.rateHz ? health.rateHz : 10;
    if (values.length < Math.max(3, 0.6 * rate * seconds)) throw Error('too few settled samples (' + values.length + ')');
    const st = WT.steady(values);
    if (!st.steady) throw Error('reading moved ' + st.shift.toFixed(1) + ' counts between the halves of the capture (limit ' + st.tolerance.toFixed(1) + '); wait until the platform is still');
  }

  /* ---------------- actions ---------------- */
  async function doTare() {
    if (!platform) return msg('Enter the platform ID first. The calibration belongs to that platform.', 'warn');
    try {
      const [v] = await runCapture('Zero', [{ label: 'hands off, platform empty', seconds: 5 }]);
      steadyEnough(v, 5);
      const s = WT.stats(v);
      if (cal.platform !== platform) {      // a different platform: start its own calibration
        keepPrevious(); cal = emptyCal(); cal.platform = platform;
      }
      cal.tare = s.mean; if (cal.zero === null) cal.zero = s.mean;
      storeCal();
      session.calibration.push({ at: iso(), platform, kind: 'tare', mean: s.mean, sd: s.sd, n: s.n }); storeSession();
      msg('Zero set to ' + fmt(s.mean, 1) + ' counts (σ ' + fmt(s.sd, 1) + ', n ' + s.n + ') for ' + platform + '.' +
        (WT.calibrated(cal) ? '' : ' Next: place a known weight and capture a calibration point.'), 'ok');
    } catch (e) { failed(e); }
    render();
  }
  async function doPoint() {
    const g = $('wKnown').valueAsNumber;
    if (!(g > 0)) return msg('Enter the known weight in grams first.', 'warn');
    if (!platform || cal.platform !== platform || !Number.isFinite(cal.tare)) return msg('Zero the empty platform first.', 'warn');
    try {
      const [v] = await runCapture('Calibration point ' + g + ' g', [{ label: 'weight placed at the centre and still', seconds: 5 }]);
      steadyEnough(v, 5);
      const s = WT.stats(v), delta = s.mean - cal.tare;
      if (cal.factor === null) {
        const f = WT.factorFrom(cal.tare, s.mean, g);
        if (f === null) return msg('Change of ' + fmt(delta, 1) + ' counts is too small to calibrate. Nothing saved.', 'bad');
        keepPrevious();
        cal.factor = f; cal.zero = cal.tare; cal.points = [];
        msg('Calibration factor ' + fmt(f, 4) + ' counts/g from ' + g + ' g, for ' + platform + '. Remove the weight and check the return to zero.', 'ok');
      } else msg('Linearity point recorded at ' + g + ' g. Active factor unchanged.', 'ok');
      cal.points.push({ at: iso(), grams: g, delta, sd: s.sd, n: s.n }); storeCal();
      session.calibration.push({ at: iso(), platform, kind: 'point', grams: g, delta, sd: s.sd, n: s.n, factor: cal.factor }); storeSession();
      if (!$('wCornerKnown').value) $('wCornerKnown').value = g;
    } catch (e) { failed(e); }
    render();
  }
  async function doZeroCheck() {
    try {
      const [v] = await runCapture('Return to zero', [{ label: 'weight removed', seconds: 5 }]);
      steadyEnough(v, 5);
      const s = WT.stats(v), g = WT.grams(s.mean, cal);
      session.calibration.push({ at: iso(), platform, kind: 'zero', delta: s.mean - cal.tare, grams: g, sd: s.sd, n: s.n }); storeSession();
      msg('Return to zero: ' + signed(s.mean - cal.tare, 1) + ' counts (' + signed(g, 2) + ' g).', 'ok');
    } catch (e) { failed(e); }
    render();
  }
  async function doSnapshot() {
    try {
      const [v] = await runCapture('Electrical snapshot', [{ label: 'platform empty and still', seconds: 10 }]);
      const s = WT.stats(v);
      session.electrical.push({ at: iso(), platform, vcc: $('wVcc').valueAsNumber || null, excitation: $('wExc').valueAsNumber || null,
        rateHz: health.rateHz, mean: s.mean, sd: s.sd, p2p: s.p2p, n: s.n, timeouts: health.timeouts, invalid: health.invalid,
        saturated: health.saturated, avg: health.avg, dt: info.dt, sck: info.sck });
      storeSession(); msg('Snapshot recorded.', 'ok');
    } catch (e) { failed(e); }
    render();
  }
  async function doPress(pos) {
    try {
      const [b, p, r] = await runCapture(POS[pos] + ' press', [
        { label: 'baseline: hands off', seconds: 3 }, { label: 'PRESS gently on the ' + POS[pos].toLowerCase() + ' corner', seconds: 5 },
        { label: 'RELEASE, hands off', seconds: 5 }]);
      const res = WT.pressResponse(b, p, r);
      if (!res) throw Error('missing samples');
      session.press.push(Object.assign({ at: iso(), platform, location: pos }, res)); storeSession();
      msg(POS[pos] + ': ' + signed(res.peak) + ' counts peak, residual ' + signed(res.residual, 1) + '.', res.distinct ? 'ok' : 'warn');
    } catch (e) { failed(e); }
    render();
  }
  async function doCorner(pos) {
    if (!calOk()) return msg('Calibrate this platform first (C · Calibrate).', 'warn');
    const known = $('wCornerKnown').valueAsNumber;
    try {
      const [v] = await runCapture(POS[pos] + ' load', [{ label: 'weight placed ' + (pos === 'center' ? 'at the centre' : 'over the ' + POS[pos].toLowerCase() + ' corner') + ' and still', seconds: 5 }]);
      steadyEnough(v, 5);
      const s = WT.stats(v);
      session.corners.push({ at: iso(), platform, location: pos, known: known > 0 ? known : null, grams: WT.grams(s.mean, cal), sd: s.sd / Math.abs(cal.factor), n: s.n, factor: cal.factor, tare: cal.tare });
      storeSession(); msg(POS[pos] + ': ' + fmt(WT.grams(s.mean, cal), 2) + ' g.', 'ok');
    } catch (e) { failed(e); }
    render();
  }
  function stabStart() {
    if (!healthy() || stab) return;
    const dur = +$('wStabDur').value;
    stab = { at: iso(), mode: $('wStabMode').value, load: $('wStabLoad').valueAsNumber || null, points: [],
      until: dur ? performance.now() + dur * 1000 : null, timeouts: health.timeouts,
      factor: calOk() ? cal.factor : null, tare: calOk() ? cal.tare : null };
    note('Stability start: ' + stab.mode + (stab.load ? ' ' + stab.load + ' g' : ''));
    render();
  }
  function stabStop() {
    if (!stab) return;
    const run = stab; stab = null;
    const d = WT.drift(run.points, 10000);
    const result = { at: run.at, platform, mode: run.mode, load: run.load, timeouts: health ? health.timeouts - run.timeouts : null, factor: run.factor, tare: run.tare, counts: d };
    if (d && WT.calibrated({ factor: run.factor, tare: run.tare })) {
      const k = 1 / run.factor;
      result.grams = { change: d.change * k, slopePerMin: d.slopePerMin * k, sd: d.sd * Math.abs(k), p2p: d.p2p * Math.abs(k), start: WT.grams(d.start, run), end: WT.grams(d.end, run) };
    }
    session.stability.push(result); storeSession();
    note('Stability stop'); msg(d ? 'Stability run recorded (' + fmt(d.durationS) + ' s).' : 'Too few samples; nothing recorded.', d ? 'ok' : 'warn');
    render();
  }
  function download(name, type, text) {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const a = document.createElement('a'); a.href = url; a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const stamp = () => new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const pid = () => platform || 'platform';

  /* ---------------- rendering ---------------- */
  const visible = () => location.hash === '#weight';
  // Table rows; a cell is text or [text, class]. Numeric columns follow their heading's "n" class.
  function rows(id, list, cells) {
    const body = $(id), heads = body.closest('table').querySelectorAll('thead th');
    body.replaceChildren(...list.map(item => {
      const tr = document.createElement('tr');
      cells(item).forEach((c, i) => {
        const td = document.createElement('td'), num = heads[i] && heads[i].classList.contains('n') ? 'n' : '';
        if (Array.isArray(c)) { td.textContent = c[0]; td.className = (c[1] + ' ' + num).trim(); } else { td.textContent = c; td.className = num; }
        tr.append(td);
      });
      return tr;
    }));
  }
  function periodValues(sec) {
    const since = performance.now() - sec * 1000;
    return samples.filter(s => s.host >= since && WT.usable(s)).map(s => s.raw);
  }
  function header() {
    const h = $('hWt'), w = $('hWtWrap');
    if (!linked()) { h.textContent = '—'; w.dataset.s = 'off'; return; }
    w.dataset.s = 'on';
    h.textContent = weightValid() ? fmt(WT.grams(last.filtered, cal), 1) + ' g' : online() && fresh() ? fmt(last.raw) + ' cts' : 'no data';
  }
  function badge() {
    const sat = online() && fresh() && (last.flags & WT.FLAG.SATURATED);
    if (!linked()) return ['Not connected', ''];
    if (!online()) return ['No WT1 telemetry', 'bad'];
    if (!healthy()) return ['Sensor ' + (health ? health.state : 'unknown'), 'bad'];
    if (!fresh()) return ['Stale', 'bad'];
    if (sat) return ['SATURATED · not a weight', 'bad'];
    if (weightValid()) return ['Calibrated weight · ' + platform, 'ok'];
    if (!platform) return ['Enter the platform ID', 'warn'];
    if (WT.calibrated(cal) && cal.platform !== platform) return ['Calibration is for ' + (cal.platform || 'an unnamed platform') + ' · counts only', 'warn'];
    if (calOk()) return ['Settling', 'warn'];
    return ['UNCALIBRATED · counts only', 'warn'];
  }
  function render() {
    header();
    document.body.dataset.view = visible() ? 'weight' : '';
    if (!visible()) return;
    const on = online(), ok = healthy(), isCal = calOk(), busy = !!capture;
    const pill = $('wPill');
    const via = link.open ? (link.sawVc1 ? 'VC3 board, weighing only' : 'WT1') : 'VC3 via valve link';
    pill.dataset.s = !linked() ? 'disconnected' : ok ? 'connected' : 'fault';
    pill.textContent = !linked() ? 'Weighing board not connected' : (ok ? 'Connected · ' : 'Waiting · ') + via + (ok ? '' : ' · ' + (health ? health.state : 'no data'));
    $('wLink').textContent = link.open ? 'Disconnect weighing board' : shared ? 'Shared with the valve link' : 'Connect weighing board';
    $('wLink').disabled = shared && !link.open;
    $('wLink').classList.toggle('primary', !linked());
    const [bt, bk] = badge(); $('wBadge').textContent = bt; $('wBadge').className = 'tag ' + bk;
    if (weightValid()) {
      const g = WT.grams(last.filtered, cal);
      $('wValue').textContent = fmt(g, 1) + ' g'; $('wSub').textContent = fmt(g / 1000, 3) + ' kg · net of zero';
    } else if (on && ok && fresh() && last.filled && !(last.flags & WT.FLAG.SATURATED)) {
      $('wValue').textContent = fmt(last.filtered); $('wSub').textContent = 'counts · not a weight';
    } else { $('wValue').textContent = '—'; $('wSub').textContent = ' '; }
    $('wValue').classList.toggle('k-meas', weightValid());
    if (document.activeElement !== $('wPlatform')) $('wPlatform').value = platform;
    const kv = [
      ['Raw ADC', last && on ? fmt(last.raw) + (last.flags & 1 ? ' SATURATED' : last.flags & 2 ? ' (settling)' : last.flags & 4 ? ' STUCK' : '') : '—'],
      ['Filtered', last && on && last.filled ? fmt(last.filtered) + ' (' + last.filled + '/' + (health ? health.avg : '?') + ')' : '—'],
      ['Zero (tare)', Number.isFinite(cal.tare) ? fmt(cal.tare, 1) + ' counts' : 'none'],
      ['Scale', Number.isFinite(cal.factor) ? fmt(cal.factor, 4) + ' counts/g' : 'none'],
      ['Calibrated platform', (cal.platform || '—') + (WT.calibrated(cal) && cal.platform !== platform ? '  (not this platform)' : '') + (cal.updated ? ' · ' + new Date(cal.updated).toLocaleString() : '')],
      ['Sample rate', health && on ? (health.rateHz ? fmt(health.rateHz, 2) + ' Hz' : 'measuring…') : '—'],
      ['Since last valid', health && on ? (health.age < 0 ? 'no valid sample yet' : (health.age / 1000).toFixed(1) + ' s') : '—'],
      ['Device counters', health && on ? health.valid + ' valid · ' + health.timeouts + ' timeouts · ' + health.invalid + ' invalid · ' + health.saturated + ' saturated' : '—'],
      ['Firmware', info ? 'WT1 protocol ' + info.protocol + ' · DT GPIO' + info.dt + ' · SCK GPIO' + info.sck + ' · timeout ' + info.timeoutMs + ' ms' : '—'],
    ];
    $('wReadouts').replaceChildren(...kv.flatMap(([k, v]) => { const dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = k; dd.textContent = v; return [dt, dd]; }));
    // controls
    for (const id of ['wAvg', 'wRestart', 'wClearCounters']) $(id).disabled = !on || busy;
    $('wRecord').disabled = !on && !recording; $('wRecord').textContent = recording ? 'Stop recording (' + recording.length + ')' : 'Start recording';
    $('wCsv').disabled = !(recording || lastRecording || []).length;
    for (const b of document.querySelectorAll('#view-weight [data-wcmd], #view-weight [data-press], #view-weight [data-corner]')) b.disabled = !ok || busy || !!stab;
    for (const b of document.querySelectorAll('#view-weight [data-wcmd=zero], #view-weight [data-wcmd=point], #view-weight [data-corner]')) if (b.dataset.wcmd === 'point' ? !(cal.platform === platform && Number.isFinite(cal.tare)) : !isCal) b.disabled = true;
    $('wUseFit').disabled = !isCal || cal.points.length < 2 || busy;
    $('wClearCal').disabled = busy;
    $('wRestorePrev').disabled = !localStorage.getItem(KEY.prev) || busy;
    $('wCap').hidden = !capture;
    if (capture) {
      const p = capture.phase, t = (performance.now() - p.start) / 1000;
      $('wCapText').textContent = capture.title + ' · ' + p.label + ' · ' + fmt(Math.max(0, p.seconds - t), 1) + ' s';
      $('wCapBar').style.width = (100 * Math.min(1, t / p.seconds)).toFixed(1) + '%';
    }
    document.querySelectorAll('#wStages button').forEach(b => b.classList.toggle('on', b.dataset.ws === stage));
    document.querySelectorAll('#view-weight [data-wstage]').forEach(p => { p.hidden = p.dataset.wstage !== stage; });
    document.querySelectorAll('#wMode button').forEach(b => b.classList.toggle('on', b.dataset.m === graphMode));
    document.querySelectorAll('#wWin button').forEach(b => b.classList.toggle('on', +b.dataset.w === win));
    renderStats();
    renderStages(on, isCal);
  }
  function renderStats() {
    const raw = periodValues(win), row = $('wStatsRow');
    if (!raw.length) { row.innerHTML = '<td colspan="8">No settled samples in this window.</td>'; return; }
    const weight = graphMode === 'weight' && calOk();
    const s = WT.stats(weight ? raw.map(v => WT.grams(v, cal)) : raw), d = weight ? 2 : 1;
    rows('wStatsBody', [0], () => [weight ? 'Weight, g' : 'Raw, counts', fmt(s.min, d), fmt(s.max, d), fmt(s.mean, d), fmt(s.sd, d), fmt(s.p2p, d), s.n,
      health ? health.timeouts + ' / ' + health.invalid + ' / ' + health.saturated : '—']);
  }
  function renderStages(on, isCal) {
    // A · electrical
    const noise = WT.stats(periodValues(30));
    const checks = [
      [on ? 'ok' : '', on ? 'WT1 firmware responding' : 'No WT1 telemetry'],
      [!health ? '' : health.state === 'OK' ? 'ok' : 'bad', 'HX711 state: ' + (health ? health.state : 'unknown')],
      [!health || !health.rateHz ? '' : Math.abs(health.rateHz - 10) < 1.5 || Math.abs(health.rateHz - 80) < 8 ? 'ok' : 'warn', 'Sample rate: ' + (health && health.rateHz ? fmt(health.rateHz, 2) + ' Hz' : 'unknown')],
      [!health ? '' : health.saturated ? 'bad' : 'ok', 'Saturated conversions: ' + (health ? health.saturated : '—')],
      [!health ? '' : health.timeouts || health.invalid ? 'warn' : 'ok', 'Timeouts / invalid: ' + (health ? health.timeouts + ' / ' + health.invalid : '—')],
      ['', 'Last 30 s, settled raw: mean ' + fmt(noise.mean, 1) + ', σ ' + fmt(noise.sd, 1) + ', p-p ' + fmt(noise.p2p) + ' counts'],
    ];
    $('wChecks').replaceChildren(...checks.map(([c, t]) => { const li = document.createElement('li'); li.className = c; li.textContent = t; return li; }));
    rows('wSnapRows', session.electrical, s => [time(s.at), s.platform || '—', (s.vcc || '—') + ' / ' + (s.excitation || '—'), fmt(s.rateHz, 2), fmt(s.mean, 1), fmt(s.sd, 1), fmt(s.p2p), s.n, s.timeouts + ' / ' + s.invalid + ' / ' + s.saturated]);
    // B · corner press test (latest result per position for this platform)
    const presses = session.press.filter(r => r.location && r.platform === platform);
    const latest = {}; presses.forEach(r => { latest[r.location] = r; });
    const ag = WT.agreement(latest), maj = majority(latest);
    for (const pos of CORNERS) {
      const r = latest[pos], b = document.querySelector('#view-weight [data-press="' + pos + '"] span');
      b.textContent = !r ? 'not tested' : !r.distinct ? 'no clear response' : signed(r.peak) + ' counts';
      b.parentElement.dataset.r = !r ? '' : !r.distinct ? 'warn' : ag.agree === false && (maj === 0 || r.direction !== maj) ? (maj === 0 ? 'warn' : 'bad') : 'ok';
    }
    $('wAgreement').textContent = ag.agree === null ? 'Clear responses from ' + ag.tested + ' corner(s); test at least two to compare directions.' :
      ag.agree ? 'All ' + ag.tested + ' corners tested move the reading the same way (' + (ag.direction > 0 ? 'up' : 'down') + ').' + (ag.tested < 4 ? ' Test the remaining corners.' : ' Wiring directions agree.') :
      maj === 0 ? 'DIRECTION MISMATCH: the corners tested split evenly, so it is not yet clear which one is reversed. Test the remaining corners.' :
      'DIRECTION MISMATCH: the corner marked red moves the reading the opposite way to the others. Its load cell is wired in reverse at the HX711; fix that before calibrating.';
    $('wAgreement').className = 'banner ' + (ag.agree === false ? 'bad' : ag.agree && ag.tested === 4 ? 'ok' : 'info');
    rows('wPressRows', presses.slice().reverse(), r => [POS[r.location], time(r.at), fmt(r.baseline, 1), signed(r.peak), r.direction > 0 ? 'up' : r.direction < 0 ? 'down' : 'none',
      signed(r.residual, 1) + (r.residualPercent !== null ? ' (' + fmt(r.residualPercent, 1) + ' %)' : ''), r.distinct ? ['yes', 'ok'] : ['NO', 'bad']]);
    // C · calibration
    updateLinearity();
    $('wLinearity').textContent = !platform ? 'Enter the platform ID first.' : !isCal ? (WT.calibrated(cal) ? 'The stored calibration is for ' + (cal.platform || 'an unnamed platform') + '. Zero this platform to start its own calibration (the old one stays restorable).' : 'Uncalibrated: readings are counts, not weight.') :
      cal.points.length < 2 ? 'One calibration point. Add more known weights to check linearity.' :
      'Least-squares factor ' + fmt(lin.fit, 4) + ' counts/g (active ' + fmt(cal.factor, 4) + '). Worst point error against the fit ' + fmt(lin.worstFitError, 2) + ' g (' + fmt(lin.worstPercentOfMax, 3) + ' % of the largest weight).';
    const calRows = session.calibration.filter(r => !r.platform || r.platform === platform);
    rows('wCalRows', calRows.slice().reverse(), r => [time(r.at), r.kind, r.kind === 'point' ? r.grams : '—', signed(r.delta, 1),
      r.kind === 'zero' ? signed(r.grams, 2) : r.kind === 'point' && r.factor ? fmt(r.delta / r.factor, 2) : '—',
      r.kind === 'point' && r.factor ? signed(r.delta / r.factor - r.grams, 2) : '—',
      r.kind === 'point' && lin ? signed(r.delta / lin.fit - r.grams, 2) : '—', fmt(r.sd, 1)]);
    // D · corner loading (captures under the current calibration only)
    const known = $('wCornerKnown').valueAsNumber;
    const cr = WT.corners(session.corners.filter(r => r.location && r.platform === platform && r.factor === cal.factor && r.tare === cal.tare), known);
    const order = ['center'].concat(CORNERS);
    for (const pos of order) {
      const r = cr.rows.find(x => x.location === pos), b = document.querySelector('#view-weight [data-corner="' + pos + '"] span');
      b.textContent = r ? fmt(r.mean, 1) + ' g' + (r.vsCenter !== null && pos !== 'center' ? ' (' + signed(r.vsCenter, 1) + ')' : '') : 'not measured';
      b.parentElement.dataset.r = r ? 'ok' : '';
    }
    rows('wCornerRows', cr.rows.sort((a, b) => order.indexOf(a.location) - order.indexOf(b.location)), r =>
      [POS[r.location], r.n, fmt(r.mean, 2), fmt(r.range, 2), signed(r.vsCenter, 2), signed(r.vsCenterPercent, 2), signed(r.vsNominal, 2)]);
    $('wCornerSummary').textContent = cr.spread !== null ? 'Spread between position means: ' + fmt(cr.spread, 2) + ' g' + (known > 0 ? ' (' + fmt(100 * cr.spread / known, 2) + ' % of ' + known + ' g)' : '') + '.' : '';
    // E · stability
    $('wStabStart').disabled = !healthy() || !!stab || !!capture; $('wStabStop').disabled = !stab;
    const live = stab && WT.drift(stab.points, 10000);
    $('wStabLive').textContent = stab ? 'Recording ' + stab.mode + ' · ' + (live ? fmt(live.durationS) + ' s · change ' + signed(live.change, 1) + ' counts · σ ' + fmt(live.sd, 1) : 'collecting…') : '';
    rows('wStabRows', session.stability.slice().reverse(), r => {
      const d = r.counts, gm = r.grams;
      return [time(r.at), r.mode + (r.load ? ' ' + r.load + ' g' : ''), d ? fmt(d.durationS) + ' s' : '—',
        gm ? signed(gm.change, 2) + ' g' : d ? signed(d.change, 1) + ' counts' : '—', gm ? signed(gm.slopePerMin, 3) + ' g' : d ? signed(d.slopePerMin, 2) : '—',
        gm ? fmt(gm.sd, 2) + ' g' : d ? fmt(d.sd, 1) : '—', gm ? fmt(gm.p2p, 2) + ' g' : d ? fmt(d.p2p) : '—', r.timeouts === null ? '—' : r.timeouts];
    });
  }
  // Direction most tested corners share: 1, -1, or 0 for an even split.
  function majority(latest) {
    let s = 0; Object.keys(latest).forEach(k => { const r = latest[k]; if (r && r.distinct) s += r.direction; });
    return Math.sign(s);
  }
  function updateLinearity() { lin = calOk() ? WT.linearity(cal.points.map(p => ({ grams: p.grams, delta: p.delta })), cal.factor) : null; }

  let chart = null;
  function drawGraph() {
    if (!visible()) return;
    if (!chart) chart = HYChart.mount($('wGraph'));
    const now = performance.now(), weight = graphMode === 'weight';
    if (weight && !calOk()) { chart.update({ series: [], empty: 'No weight graph: this platform is not calibrated (C · Calibrate).' }); return; }
    const pts = samples.filter(s => now - s.host <= win * 1000 && !(s.flags & WT.FLAG.STUCK));
    const step = Math.max(1, Math.ceil(pts.length / 900));
    const val = v => weight ? WT.grams(v, cal) : v;
    const raw = [], filt = [];
    pts.forEach((s, i) => {
      const x = (s.host - now) / 1000;
      if (i % step === 0) raw.push([x, val(s.raw)]);
      if (s.filled && i % step === 0) filt.push([x, val(s.filtered)]);
    });
    const vbands = pts.filter(s => s.flags & WT.FLAG.SATURATED).map(s => { const x = (s.host - now) / 1000; return { x0: x - 0.1, x1: x + 0.1, color: 'var(--bad)' }; });
    chart.update({
      series: [{ name: 'each conversion', color: 'var(--line2)', type: 'line', pts: raw, width: 1 },
        { name: 'device moving average', color: 'var(--meas)', type: 'line', pts: filt, width: 2 }],
      x: { label: 'seconds', min: -win, max: 0, fmt: v => v.toFixed(0) },
      y: { label: weight ? 'grams' : 'counts', fmt: v => weight ? v.toFixed(1) : v.toFixed(0) },
      vbands, empty: linked() ? 'Waiting for samples' : 'Connect the weighing board',
    });
  }

  /* ---------------- events ---------------- */
  function bind() {
    $('wLink').onclick = async () => {
      $('wErr').textContent = '';
      if (link.open) { abortCapture('disconnected'); await link.disconnect(); info = health = null; msg('Disconnected. Calibration unchanged.'); render(); return; }
      $('wLink').disabled = true;
      try { info = health = last = null; await link.connect(); msg('Connected to the weighing board.', 'ok'); }
      catch (e) { $('wErr').textContent = e.name === 'NotFoundError' ? 'No port selected.' : e.message; }
      finally { $('wLink').disabled = false; render(); }
    };
    $('wPlatform').onchange = () => {
      const v = $('wPlatform').value.trim();
      if (v === platform) return;
      platform = v; save(KEY.platform, platform); note('Platform ID set to ' + (platform || '(none)'));
      msg(!platform ? 'No platform ID: weights are hidden.' : calOk() ? 'Using the stored calibration for ' + platform + '.' :
        'No calibration for ' + platform + ' yet. Readings stay in counts until you zero and calibrate it.', calOk() ? 'ok' : 'warn');
      render(); drawGraph();
    };
    document.getElementById('view-weight').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b || b.disabled) return;
      if (b.dataset.ws) { stage = b.dataset.ws; save(KEY.stage, stage); }
      else if (b.dataset.wcmd === 'tare') doTare();
      else if (b.dataset.wcmd === 'point') doPoint();
      else if (b.dataset.wcmd === 'zero') doZeroCheck();
      else if (b.dataset.wcmd === 'snapshot') doSnapshot();
      else if (b.dataset.press) doPress(b.dataset.press);
      else if (b.dataset.corner) doCorner(b.dataset.corner);
      else if (b.dataset.m) graphMode = b.dataset.m;
      else if (b.dataset.w) { win = +b.dataset.w; save(KEY.win, win); }
      else return;
      render(); drawGraph();
    });
    $('wCapCancel').onclick = () => abortCapture('cancelled by operator');
    $('wRecord').onclick = () => {
      if (recording) { note('Recording stopped'); lastRecording = recording; recording = null; msg('Recording stopped: ' + lastRecording.length + ' rows. Export CSV to keep them; they are not stored.'); }
      else { recording = []; lastRecording = null; note('Recording started'); msg('Recording.'); }
      render();
    };
    $('wCsv').onclick = () => { const r = recording || lastRecording; if (r && r.length) download('wt1-' + pid() + '-' + stamp() + '.csv', 'text/csv', WT.csv(r)); };
    $('wSession').onclick = () => download('wt1-session-' + pid() + '-' + stamp() + '.json', 'application/json',
      JSON.stringify(Object.assign({}, session, { exported: iso(), platform: pid(), firmware: info, health, calibration_record: cal }), null, 2));
    $('wNewSession').onclick = () => { session = newSession(); storeSession(); msg('New session started. Calibration unchanged.'); render(); };
    $('wAvg').onchange = () => { if (tx('WT1 AVG ' + $('wAvg').value)) note('Averaging set to ' + $('wAvg').value); };
    $('wRestart').onclick = () => { if (tx('WT1 RESTART')) note('ADC power-cycled; settling'); };
    $('wClearCounters').onclick = () => { if (tx('WT1 CLEAR')) note('Device counters cleared'); };
    $('wUseFit').onclick = () => {
      if (!lin) return; keepPrevious(); cal.factor = lin.fit; storeCal();
      session.calibration.push({ at: iso(), platform, kind: 'fit', factor: lin.fit }); storeSession();
      msg('Least-squares factor adopted: ' + fmt(lin.fit, 4) + ' counts/g.', 'ok'); render();
    };
    $('wClearCal').onclick = () => { keepPrevious(); cal = emptyCal(); storeCal(); msg('Calibration cleared. The previous record can be restored.'); render(); };
    $('wRestorePrev').onclick = () => {
      const prev = load(KEY.prev); if (!prev) return;
      save(KEY.prev, cal); cal = prev; storeCal();
      msg('Previous calibration restored (for ' + (cal.platform || 'an unnamed platform') + '). The replaced one is now "previous".'); render();
    };
    $('wSaveCal').onclick = () => download('wt1-calibration-' + (cal.platform || pid()) + '-' + stamp() + '.json', 'application/json', JSON.stringify(cal, null, 2));
    $('wLoadCal').onchange = async e => {
      const f = e.target.files[0]; e.target.value = ''; if (!f) return;
      let c; try { c = JSON.parse(await f.text()); } catch (err) { return msg('Not a JSON file. Calibration unchanged.', 'bad'); }
      if (!WT.validCalibration(c)) return msg('Not a valid ' + WT.SCHEMA + ' record. Calibration unchanged.', 'bad');
      keepPrevious(); cal = c; storeCal();
      msg('Calibration loaded from ' + f.name + ' (platform ' + (c.platform || 'unnamed') + ').' + (c.platform !== platform ? ' It is not for the platform set here, so readings stay in counts.' : ''), c.platform === platform ? 'ok' : 'warn');
      render();
    };
    $('wStabStart').onclick = stabStart; $('wStabStop').onclick = stabStop;
    $('wCornerKnown').oninput = render;
    addEventListener('storage', e => { if (e.key === KEY.cal) { cal = load(KEY.cal) || emptyCal(); render(); } });
    addEventListener('hashchange', () => { render(); drawGraph(); });
  }

  // Share the valve link's port when it runs VC3 (one ESP32 for valve, pump and scale).
  function attachUsb() {
    usb = global.__bench && global.__bench.USBHW;
    if (!usb) return;
    usb.wt1 = line => { if (shared && !link.open) { const m = WT.parseLine(line); if (m) link.fn(m); } };
    usb.on((type, on) => {
      if (type !== 'link') return;
      if (on && usb.version === 'VC3') {
        if (link.open) { msg('The valve board runs VC3, but the Weighing tab already has its own weighing board connected; it keeps using that one.', 'warn'); return; }
        shared = true; info = health = last = null;
        usb.sendRaw('WT1 INFO');
        msg('Valve board runs VC3: weighing shares its USB connection.', 'ok');
      } else if (!on && shared) {
        shared = false; abortCapture('valve link closed'); info = health = null;
        msg('Valve link closed, so the shared weighing stopped. Calibration unchanged.', 'warn');
      }
      render();
    });
  }

  function start() {
    bind();
    attachUsb();
    setInterval(() => {
      tickCapture();
      if (stab && stab.until && performance.now() >= stab.until) stabStop();
      render();
    }, 200);
    setInterval(drawGraph, 500);
    render(); drawGraph();
    global.__weight = { link, WeightLink, get cal() { return cal; }, get platform() { return platform; }, get session() { return session; }, get samples() { return samples; }, get health() { return health; }, render };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})(window);
