/* ==========================================================================
   HomeYantric Calibration Bench — USER INTERFACE
   Depends on: sim.js (HYSim), usb.js (HYUsb), core.js (HYCore), charts.js (HYChart)
   Sections: shared state & helpers · header/status · routing ·
             1 commissioning · 2 design lab (A–E) · 3 diagnostics · boot
   ========================================================================== */
{
  'use strict';
  const { HardwareSim, SIM_VARIANTS } = HYSim;
  const C = HYCore;
  const { mount, esc } = HYChart;
  const $ = id => document.getElementById(id);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  /* ---------------- formatting (one place, consistent units) ---------------- */
  const num = (v, d = 2) => v == null || !isFinite(v) ? '—' : (v < 0 && +Math.abs(v).toFixed(d) !== 0 ? '−' : '') + Math.abs(v).toFixed(d);
  const sgn = (v, d = 2) => v == null || !isFinite(v) ? '—' : (v > 0 && +v.toFixed(d) !== 0 ? '+' : '') + num(v, d);
  const deg = (v, d = 2) => v == null || !isFinite(v) ? '—' : num(v, d) + '°';
  const us = v => v == null || !isFinite(v) ? '—' : Math.round(v) + ' µs';
  const ms = v => v == null || !isFinite(v) ? '—' : Math.round(v) + ' ms';
  const pct = v => v == null || !isFinite(v) ? '—' : (v * 100).toFixed(0) + '%';
  const time = iso => { if (!iso) return '—'; const d = new Date(iso); return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) + ' ' + d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }); };
  const msg = (id, text, kind) => { const el = $(id); if (!el) return; el.textContent = text || ''; el.className = 'inline-msg' + (kind ? ' ' + kind : ''); };

  /* ---------------- shared state ---------------- */
  const SERIAL = 'HYW-24-0117';
  /* Hardware: the simulator or the real valve over USB (VC1). Both implement
     the same interface, so core.js is unchanged. Each mode keeps its own
     calibration, learned data, experiments and history: a simulated
     calibration must never drive the real servo. Design profiles are shared. */
  const SIMHW = new HardwareSim();
  const USBHW = new HYUsb.UsbLink();
  const MODE_KEY = 'hy.bench.mode';
  const PER_MODE = ['assembly', 'learned', 'experiments', 'history', 'faults', 'observations', 'doses'];
  const BASE_KEYS = Object.fromEntries(PER_MODE.map(k => [k, C.STORE[k]]));
  let mode = C.store.get(MODE_KEY, 'sim') === 'usb' ? 'usb' : 'sim';
  let sim = mode === 'usb' ? USBHW : SIMHW;
  const ctl = new C.Controller(sim);
  const isOpen = () => sim.hw ? sim.open : sim.connected;
  function useKeys() { PER_MODE.forEach(k => { C.STORE[k] = mode === 'usb' ? BASE_KEYS[k].replace('hy.bench.v1.', 'hy.bench.hw1.') : BASE_KEYS[k]; }); }
  useKeys();
  const S = {
    profiles: C.loadProfiles(),
    activeId: C.store.get(C.STORE.activeProfile, C.CURRENT_PROFILE.id),
    busy: null,
    lastMove: null,
    view: 'commission'
  };
  function loadModeState() {
    S.cal = C.normalizeCal(C.store.get(C.STORE.assembly, null));
    S.learned = C.store.get(C.STORE.learned, null) || C.emptyLearned(SERIAL);
    S.learned.simulated = mode !== 'usb';
    S.experiments = C.store.get(C.STORE.experiments, []);
    S.history = C.store.get(C.STORE.history, []);
    S.faults = C.store.get(C.STORE.faults, []);
    S.observations = C.store.get(C.STORE.observations, []);
    S.doses = C.store.get(C.STORE.doses, []);
  }
  loadModeState();
  /* ---- Assembly calibration <-> controller memory (VC1 NVS record) ---- */
  const APPR = { direct: 0, lower: 1, higher: 2 }, APPR_N = ['direct', 'lower', 'higher'];
  const CSTAT = { draft: 0, commissioned: 1, exception: 2, bench: 3 }, CSTAT_N = ['draft', 'commissioned', 'exception', 'bench'];
  /* Version 2 record: 2 status outlets ep1(us raw appr) epN(us raw appr) span
     travel_min travel_max verified1..N saved. Version 1 firmware takes only
     five outlets and has no outlet field (17 integers). */
  function calToRecord(c) {
    const n = c.derivedTargets.length, e1 = c.endpoints.outlet1, eN = c.endpoints.last;
    const ver = Array.from({ length: n }, (_, i) => { const v = c.verification && c.verification.outlets && c.verification.outlets[i]; return v && v.result === 'ok' ? v.finalPwmUs : 0; });
    return [2, CSTAT[c.status] ?? 0, n, e1.pwmUs, e1.rawCount, APPR[e1.approach] ?? 0, eN.pwmUs, eN.rawCount, APPR[eN.approach] ?? 0,
      c.encoder.direction * Math.round(c.spanDeg * 4096 / 360), c.travel.minPwmUs, c.travel.maxPwmUs, ...ver,
      Math.floor(Date.parse(c.savedAt || c.createdAt || new Date().toISOString()) / 1000)];
  }
  const toV1 = r => r[2] === 5 ? [1, r[1], ...r.slice(3)] : null;
  const fromV1 = f => [2, f[1], 5, ...f.slice(2)];
  /* The profile for an outlet count: the active one if it matches, else the
     newest approved one, else the newest experimental one. A count with no
     profile at all gets one generated (even spacing over 240°, experimental). */
  function profileForCount(n) {
    const m = S.profiles.filter(p => p.mechanics.outletCount === n && !C.profileProblem(p));
    return m.filter(p => p.status === 'approved').pop() || m.pop() || null;
  }
  function profileFor(n) {
    const a = profile();
    if (a.mechanics.outletCount === n && !C.profileProblem(a)) return a;
    let p = profileForCount(n);
    if (!p && Number.isInteger(n) && n >= 2 && n <= C.MAX_OUTLETS) { p = C.deriveProfile(n); S.profiles.push(p); saveAll(); }
    return p;
  }
  function recordToCal(f) {
    if (f[0] === 1) f = fromV1(f);
    const [, st, n, u1, r1, a1, uN, rN, aN, span, tmin, tmax] = f, ver = f.slice(12, 12 + n), saved = f[12 + n];
    const prof = profileFor(n);
    if (!prof) throw new Error(`The controller holds a ${n}-outlet calibration, and this browser has no ${n}-outlet design profile.`);
    if (prof.id !== S.activeId) { S.activeId = prof.id; saveAll(); }
    const ep1 = { pwm: u1, raw: r1, rawDeg: r1 * 360 / 4096, unwrapped: r1 * 360 / 4096, approach: APPR_N[a1] };
    const epN = { pwm: uN, raw: rN, rawDeg: rN * 360 / 4096, unwrapped: (r1 + span) * 360 / 4096, approach: APPR_N[aN] };
    const c = C.buildCalibration(ep1, epN, prof, SERIAL);
    const at = new Date(saved * 1000).toISOString();
    c.simulated = false; c.source = 'controller'; c.status = CSTAT_N[st]; c.savedAt = at;
    c.travel = { minPwmUs: tmin, maxPwmUs: tmax, verified: c.status === 'commissioned' };
    c.verification = ver.some(Boolean) ? { at, result: c.status === 'commissioned' ? 'pass' : 'fail', restoredFromController: true, visualCheck: null,
      outlets: ver.map((us, i) => ({ outlet: i + 1, result: us ? 'ok' : 'unknown', finalPwmUs: us || null })) } : null;
    return c;
  }
  // Same calibration, ignoring the save time (last field) and the record version.
  const sameRecord = (a, b) => { const x = a[0] === 1 ? fromV1(a) : a, y = b[0] === 1 ? fromV1(b) : b; return x.slice(0, -1).join(' ') === y.slice(0, -1).join(' '); };
  let calNote = '';
  async function syncFromController() {
    const r = await USBHW.calGet();
    if (r.state === 'OK') {
      let mine = null; try { mine = S.cal ? calToRecord(S.cal) : null; } catch (e) { mine = null; }
      if (mine && sameRecord(mine, r.fields)) calNote = 'Controller memory and this browser hold the same calibration.';
      else {
        if (S.cal) C.store.set(C.STORE.assembly + '.browserBackup', S.cal);
        let loaded;
        try { loaded = recordToCal(r.fields); } catch (e) { calNote = e.message; renderAll(); return r; }
        S.cal = loaded; CS.fresh = false; C.store.set(C.STORE.assembly, S.cal); S.learned = C.emptyLearned(SERIAL, S.cal.outletCount); S.learned.simulated = false; saveAll();
        calNote = mine ? 'Loaded the calibration from controller memory. It differed from this browser\'s copy, which is kept as a backup.' : 'Loaded the calibration from controller memory.';
      }
    } else if (r.state === 'NONE') calNote = S.cal ? 'The controller has no stored calibration. Use Write to controller to store this browser\'s copy.' : 'No calibration on the controller. Run Product commissioning.';
    else if (r.state === 'UNSUPPORTED') calNote = 'This VC1 cannot store a calibration. Flash the updated VC1 firmware.';
    else calNote = `Could not read the controller calibration (${r.state}).`;
    renderAll();
    return r;
  }
  async function writeToController(c) {
    sim.disablePwm('saving calibration');      // the firmware refuses flash writes while driving
    const rec = calToRecord(c);
    let res = await USBHW.calSave(rec);
    // Firmware from before outlet count was stored accepts only the 17-integer five-outlet form.
    if (!res.ok && res.ack === 'INVALID_CAL' && toV1(rec)) res = await USBHW.calSave(toV1(rec));
    else if (!res.ok && res.ack === 'INVALID_CAL') { calNote = `This controller's firmware stores only five-outlet calibrations. Flash the VC3 build that stores the outlet count, then save again.`; return res; }
    calNote = res.ok ? `Stored in controller memory and confirmed by read-back (CRC ${res.back.crc}).` : `Controller did not store the calibration (${res.ack}${res.back.state !== 'OK' ? ', read-back ' + res.back.state : ', read-back differs'}).`;
    return res;
  }
  const fwName = () => sim.hw ? (sim.version && !['TIMEOUT', 'UNKNOWN', 'LINK_LOST'].includes(sim.version) ? sim.version : sim.pump.supported ? 'VC2' : 'VC1') + ' (USB)' : '0.9.3-sim';
  /* Valve moves need the encoder; with the link open but no encoder, say why. */
  const valveBlocked = () => !isOpen() ? 'Connect the controller first.'
    : sim.connected ? null : sim.hw && !sim.valveCapable ? 'This controller has no valve (WT1 weighing board).'
    : (sim.encoderProblem || 'The encoder is not answering.');
  const assemblyLabel = () => sim.hw ? 'Real valve over USB' : SIM_VARIANTS[sim.variantKey].label;
  const profile = () => S.profiles.find(p => p.id === S.activeId) || S.profiles.find(p => p.status === 'approved') || S.profiles[0];
  const saveAll = () => {
    C.store.set(C.STORE.profiles, S.profiles); C.store.set(C.STORE.activeProfile, S.activeId);
    C.store.set(C.STORE.learned, S.learned); C.store.set(C.STORE.history, S.history.slice(-200));
    C.store.set(C.STORE.faults, S.faults.slice(-100)); C.store.set(C.STORE.observations, S.observations.slice(-200)); C.store.set(C.STORE.doses, S.doses.slice(-200));
    if (!C.store.set(C.STORE.experiments, S.experiments)) { S.experiments.forEach(e => delete e.telemetry); C.store.set(C.STORE.experiments, S.experiments); }
  };
  // The calibration used for live angles: the saved one, or the commissioning draft while commissioning.
  const liveCal = () => (S.view === 'commission' && CS.draft) || S.cal;

  /* PWM estimate for an outlet: learned → verified at commissioning → linear from endpoints. */
  /* Outlets of the valve in use: the calibration's if there is one, else the active profile's. */
  const nOut = (cal = S.cal) => cal ? cal.derivedTargets.length : profile().mechanics.outletCount;
  const outlets = (cal = S.cal) => Array.from({ length: nOut(cal) }, (_, i) => i + 1);
  function pwmFor(k, cal = S.cal, useLearned = true) {
    if (!cal) { const a = profile().mechanics.nominalOutletAnglesDeg; return Math.round(650 + 1750 * (a[k - 1] - a[0]) / (a[a.length - 1] - a[0])); }
    const l = S.learned.outlets[k - 1];
    if (useLearned && l && l.learnedPwmUs != null) return l.learnedPwmUs;
    const v = cal.verification && cal.verification.outlets && cal.verification.outlets[k - 1];
    if (v && v.result === 'ok') return v.finalPwmUs;
    return cal.derivedTargets[k - 1].pwmEstimateUs;
  }

  function recordHistory(source, r) {
    S.history.push({ at: new Date().toISOString(), source, outlet: r.outlet, result: r.result, code: r.code, attempts: r.attempts,
      startPwmUs: r.iters[0].pwm, finalPwmUs: r.finalPwm, finalErrorDeg: +r.finalErrDeg.toFixed(3), durationMs: r.durationMs });
    if (r.result !== 'ok') recordFault(r.code, `Outlet ${r.outlet}: ${r.code}`, source, r.outlet);
  }
  function recordFault(code, text, source, outlet) {
    S.faults.push({ at: new Date().toISOString(), code, outlet: outlet ?? null, source, message: text, simVariant: sim.hw ? null : sim.variantKey, simulated: !sim.hw });
    saveAll();
  }

  /* ---------------- task runner (one hardware task at a time) ---------------- */
  async function runTask(name, msgId, fn) {
    if (valveBlocked()) { msg(msgId, valveBlocked(), 'bad'); return; }
    if (S.busy) { msg(msgId, `Busy: ${S.busy} is running.`, 'warn'); return; }
    S.busy = name; const tok = ctl.newToken(); updateBusy();
    try { return await fn(tok); }
    catch (e) {
      if (e.cancelled && sim.hw && sim.fault) { msg(msgId, `Stopped: ${sim.fault.code} (${sim.fault.text}).`, 'bad'); recordFault(sim.fault.code, sim.fault.text, name); ctl.setState('fault', { code: sim.fault.code }); }
      else if (e.cancelled) { msg(msgId, e.message === 'PWM disabled' ? 'Stopped: PWM disabled.' : 'Cancelled.', 'warn'); ctl.setState(sim.pwmEnabled ? 'idle' : 'disabled'); }
      else if (e.code) { msg(msgId, `Fault ${e.code}: ${e.message}`, 'bad'); recordFault(e.code, e.message, name); ctl.setState('fault', { code: e.code }); }
      else { console.error(e); msg(msgId, 'Error: ' + e.message, 'bad'); }
    } finally { S.busy = null; updateBusy(); }
  }
  function updateBusy() {
    const b = !!S.busy;
    ['c3Cancel', 'bCancel', 'dCancel', 'dsCancel'].forEach(id => { $(id).disabled = !b; });
    ['c3Run', 'bStart', 'dRun', 'dAll', 'dRand', 'gCycles', 'c2Save', 'dsRun', 'dsCycle', 'pRun'].forEach(id => { $(id).disabled = b; });
  }
  const moveOpts = (p = profile()) => ({ driveMs: p.approach.driveMs, windowMs: p.settling.windowMs, bandDeg: p.settling.bandDeg, timeoutMs: p.settling.timeoutMs });
  const absTravel = () => { const m = profile().mechanics; return { minPwmUs: m.servoPwmAbsMinUs, maxPwmUs: m.servoPwmAbsMaxUs }; };

  /* ============================ HEADER / STATUS ============================ */
  const STATE_TXT = { disconnected: 'No link', idle: 'Idle', disabled: 'PWM off', moving: 'Moving', settling: 'Settling', verified: 'Verified', fault: 'Fault' };
  ctl.onState = s => { const p = $('statePill'); p.dataset.s = s; p.textContent = STATE_TXT[s] || s; };
  Object.entries(SIM_VARIANTS).forEach(([k, v]) => $('simVariant').insertAdjacentHTML('beforeend', `<option value="${k}">${esc(v.label)}</option>`));
  $('simVariant').onchange = e => {
    const was = sim.connected; if (was) sim.disconnect();
    sim.setVariant(e.target.value);
    if (was) sim.connect();
  };
  $('simSpeed').onchange = e => { SIMHW.clock.speed = +e.target.value; };
  SIMHW.clock.speed = 4;
  function linkLabels(on) {
    $('linkPill').dataset.s = on ? 'connected' : 'disconnected';
    $('linkPill').textContent = on ? (sim.hw ? 'Connected · ' + fwName().replace(' (USB)', '') : 'Connected · SIM ttyACM0') : 'Disconnected';
    $('linkBtn').textContent = on ? (sim.hw ? 'Disconnect controller' : 'Disconnect simulator') : (sim.hw ? 'Connect controller' : 'Connect simulator');
    $('linkBtn').classList.toggle('primary', !on);
    $('hwMode').disabled = on;
  }
  function applyMode() {
    document.body.dataset.hw = mode;
    $('hwMode').value = mode;
    $('simbar').innerHTML = mode === 'usb'
      ? '<b>Live hardware.</b> Commands move the real servo. Keep the servo power cutoff within reach, and connect the real pump only for a pump or dose test. Calibration, learned data and experiments here are kept separate from the simulator. One connection for the whole controller: the valve needs the encoder answering, the pump needs VC2 or VC3, weighing needs VC3 (or a WT1 board).'
      : 'Simulated hardware. No serial port is opened. Every encoder reading, movement and timing on this page comes from a model of the servo, valve and encoder. <a href="../index.html">Open real USB valve bench</a>';
    linkLabels(false);
  }
  $('hwMode').onchange = e => {
    if (isOpen()) { e.target.value = mode; return; }
    mode = e.target.value === 'usb' ? 'usb' : 'sim';
    C.store.set(MODE_KEY, mode);
    sim = mode === 'usb' ? USBHW : SIMHW; ctl.sim = sim;
    useKeys(); loadModeState(); CS.draft = null; CS.ep = { 1: null, 5: null }; CS.verify = []; CS.result = null; CS.done = { 1: false, 2: false, 3: false }; CS.step = 1;
    window.__bench.sim = sim;
    applyMode(); ctl.setState('disconnected'); renderAll();
  };
  $('linkBtn').onclick = async () => {
    if (isOpen()) { ctl.cancel(); await sim.disconnect(); return; }
    $('linkBtn').disabled = true; $('linkErr').textContent = '';
    try { await sim.connect(); }
    catch (e) { $('linkErr').textContent = e.name === 'NotFoundError' ? 'No port selected.' : e.message; }
    finally { $('linkBtn').disabled = false; }
  };
  $('disableBtn').onclick = () => { ctl.cancel(); sim.disablePwm('operator'); ctl.setState(isOpen() ? 'disabled' : 'disconnected'); };
  const onLink = src => (type, data) => {
    if (src !== sim) return;
    if (type === 'link') {
      linkLabels(data);
      if (!data) { ctl.cancel(); ctl.setState('disconnected'); } else ctl.setState('disabled');
      if (data && src.hw && src.valveCapable) syncFromController();
      $('linkErr').textContent = data && src.hw ? (src.encoderProblem || '') : $('linkErr').textContent;
      pumpHeader(); renderAll();
    } else if (type === 'fault') { ctl.cancel(); ctl.setState('fault', { code: data.code }); $('linkErr').textContent = `${data.code}: ${data.text}`; }
    else if (type === 'encoder') { $('linkErr').textContent = data ? '' : (src.encoderProblem || ''); if (data) ctl.setState('disabled'); renderAll(); }
    else if (type === 'serial' && S.view === 'diagnostics') queueLog();
    else if (type === 'pump') { pumpHeader(); if (S.view === 'diagnostics') renderPump(); }
  };
  SIMHW.on(onLink(SIMHW)); USBHW.on(onLink(USBHW));

  /* ============================ ROUTING ============================ */
  const VIEWS = ['commission', 'lab', 'diagnostics', 'weight'];   // weight: js/weight.js, on the same controller link
  function route() {
    const h = location.hash.slice(1);
    S.view = VIEWS.includes(h) ? h : 'commission';
    VIEWS.forEach(v => { $('view-' + v).hidden = v !== S.view; });
    $$('.tabs a').forEach(a => a.classList.toggle('on', a.dataset.view === S.view));
    renderAll();
  }
  window.addEventListener('hashchange', route);

  /* ============================ LIVE LOOP ============================ */
  let lastFast = 0, lastSlow = 0;
  function frame(ts) {
    if (ts - lastFast > 90) { lastFast = ts; fastUpdate(); }
    if (ts - lastSlow > 400) { lastSlow = ts; slowUpdate(); }
    requestAnimationFrame(frame);
  }
  function fastUpdate() {
    const e = sim.connected ? sim.encoderState() : null;
    $('hPwm').textContent = sim.connected ? (sim.pwmEnabled ? us(sim.pwm) : 'Off') : '—';
    const cal = liveCal();
    $('hEnc').textContent = e ? (cal ? deg(C.logicalAngle(e.rawDeg, cal), 1) + ' logical' : deg(e.rawDeg, 2) + ' raw')
      : sim.hw && isOpen() ? (sim.valveCapable ? 'not answering' : 'none') : '—';
    pumpHeader();
    if (S.view === 'commission') commissionLive(e);
    if (S.view === 'lab' && LAB.tab === 'manual') manualLive(e);
  }
  function slowUpdate() {
    if (S.view === 'lab') {
      if (LAB.tab === 'manual') telemetryCharts(chM, 12000);
      if (LAB.tab === 'approach') telemetryCharts(chB, 15000);
    }
    if (S.view === 'diagnostics') { renderEncHealth(); renderPump(); }
  }
  function telemetryCharts(pair, spanMs) {
    const tel = sim.telemetry; const now = sim.clock.t;
    const pts = []; for (let i = tel.length - 1; i >= 0 && tel[i].t >= now - spanMs; i--) pts.push(tel[i]);
    pts.reverse();
    const ds = pts.filter((_, i) => i % 2 === 0);
    const cal = S.cal;
    const encPts = ds.map(p => [(p.t - now) / 1000, cal ? C.calAngle(HYSim.mod(p.enc, 360), cal) : p.enc]);
    pair.enc.update({ series: [{ name: cal ? 'Encoder, calibrated angle (meas)' : 'Encoder, unwrapped angle (meas)', color: 'var(--meas)', type: 'line', pts: encPts }],
      x: { min: -spanMs / 1000, max: 0, hideAxis: true }, y: { label: '°', fmt: v => num(v, 1) }, empty: sim.connected ? 'Waiting for telemetry' : 'Not connected' });
    pair.pwm.update({ series: [{ name: 'PWM command (cmd)', color: 'var(--cmd)', type: 'step', pts: ds.map(p => [(p.t - now) / 1000, p.pwm]) }],
      x: { min: -spanMs / 1000, max: 0, label: 's', fmt: v => num(v, 0) }, y: { label: 'µs', fmt: v => num(v, 0) }, empty: '' });
  }

  /* ============================ 1. PRODUCT COMMISSIONING ============================ */
  const CS = { step: 1, cur: 1, ep: {}, draft: null, verify: [], spot: null, done: { 1: false, 2: false, 3: false }, result: null, t0: null, lastKind: 'direct', saved: false };
  function setStep(n) {
    const entering = CS.step !== n;
    CS.step = n;
    $$('#view-commission .step').forEach(p => { p.hidden = +p.dataset.step !== n; });
    $$('#stepper li').forEach(li => {
      const s = +li.dataset.step;
      li.classList.toggle('on', s === n);
      li.classList.toggle('done', !!CS.done[s] && s !== n);
      li.classList.toggle('fail', s === 3 && CS.result === 'fail' && n !== 3);
      li.style.cursor = CS.done[s] || s < n ? 'pointer' : 'default';
    });
    renderValveChoice();
    renderSavedCal();
    if (n === 2) selectEndpoint(CS.cur, entering && !S.busy);
    if (n === 3) renderVerify();
    if (n === 4) renderSummary();
    drawSelector();
  }
  $$('#stepper li').forEach(li => li.onclick = () => { const s = +li.dataset.step; if ((CS.done[s] || s < CS.step) && !S.busy) setStep(s); });

  // Step 1: which valve (outlet count), then horn indexing
  const lastOutlet = () => profile().mechanics.outletCount;
  function renderValveChoice() {
    const cur = profile();
    const counts = Array.from({ length: C.MAX_OUTLETS - 1 }, (_, i) => i + 2);
    $('c1Outlets').innerHTML = counts.map(n => {
      const p = profileForCount(n), approved = p && p.status === 'approved';
      const tip = p ? p.id + (approved ? '' : ' (experimental)') : 'No profile yet: one is generated with even spacing over 240° (experimental)';
      return `<button class="btn ${cur.mechanics.outletCount === n ? 'primary' : ''}" data-n="${n}" title="${tip}">${n}${approved ? '' : '*'}</button>`;
    }).join('');
    $$('#c1Outlets button').forEach(b => b.onclick = () => chooseOutlets(+b.dataset.n));
    $('c1Prof').textContent = `outlets. Design profile ${cur.id}${cur.status === 'approved' ? '' : ' (experimental: no stator with this count verified)'}, outlets at ${cur.mechanics.nominalOutletAnglesDeg.join(', ')}°. * no approved profile.`;
    // 1500 µs sits near the middle of the 240° travel.
    const a = cur.mechanics.nominalOutletAnglesDeg, lo = a.filter(x => x <= 150).length, hi = lo + 1;
    $('c1Point').textContent = hi <= a.length ? `between outlets ${lo} and ${hi}` : `near outlet ${lo}`;
    const N = lastOutlet(), tab = $('c2TabL');
    if (+tab.dataset.ep !== N) { tab.dataset.ep = N; tab.querySelector('b').textContent = 'Outlet ' + N; if (CS.cur !== 1) CS.cur = N; }
  }
  function chooseOutlets(n) {
    if (S.busy) return;
    if (profile().mechanics.outletCount === n) return;
    const p = profileFor(n);
    if (!p) return;
    const started = Object.keys(CS.ep).some(k => CS.ep[k]) || CS.draft;
    S.activeId = p.id; saveAll();
    if (started) resetCommissioning();
    renderValveChoice(); drawSelector(); syncOutletLists();
    const exp = p.status === 'approved' ? '' : ' Experimental profile: equal spacing over 240°, tolerance copied from the five-outlet valve.';
    msg('c1Msg', `${n}-outlet valve selected (${p.id}).${exp}${started ? ' Saved endpoints were cleared.' : ''}`, exp ? 'warn' : 'ok');
  }
  $('c1Mid').onclick = () => runTask('initialize', 'c1Msg', async tok => {
    if (!CS.t0) CS.t0 = Date.now();
    msg('c1Msg', 'Moving to 1500 µs…');
    const r = await ctl.move(1500, moveOpts(), tok);
    ctl.setState('idle');
    msg('c1Msg', `Holding 1500 µs. Encoder ${deg(r.end.rawDeg)} raw. Fit the horn adapter, then continue.`, 'ok');
    CS.done[1] = true;
    $('c1Skip').textContent = 'Horn fitted, continue';
  });
  $('c1Skip').onclick = () => { if (!CS.t0) CS.t0 = Date.now(); CS.done[1] = true; setStep(2); };

  // Step 2
  function selectEndpoint(k, move = true) {
    CS.cur = k;
    $$('#c2Tabs button').forEach(b => b.classList.toggle('on', +b.dataset.ep === k));
    $('c2Which').textContent = 'Outlet ' + k;
    $('c2Hint').innerHTML = `Adjust until the rotor port lines up with <b>outlet ${k}</b> when you look at the valve, then save the position.`;
    $('c2Save').textContent = `Save outlet ${k} position`;
    const p = profile();
    $('c2StdTxt').textContent = `${p.approach.distanceUs} µs from ${p.approach.perOutletDirection[k - 1] || 'auto'} PWM`;
    drawSelector();
    if (move && sim.connected) {
      const target = CS.ep[k] ? CS.ep[k].pwm : (k === 1 ? 650 : 2400);
      endpointMove(target, true);
    }
  }
  $$('#c2Tabs button').forEach(b => b.onclick = () => { if (!S.busy) selectEndpoint(+b.dataset.ep); });
  function endpointMove(target, std) {
    const p = profile(); const t = absTravel();
    target = Math.max(t.minPwmUs, Math.min(t.maxPwmUs, Math.round(target)));
    return runTask('endpoint adjust', 'c2Msg', async tok => {
      msg('c2Msg', '');
      if (std) {
        const r = await ctl.approach(target, p.approach.perOutletDirection[CS.cur - 1], p.approach.distanceUs, t, moveOpts(), tok);
        CS.lastKind = r.plan.dir; if (r.plan.warn) msg('c2Msg', r.plan.warn, 'warn');
      } else { await ctl.move(target, moveOpts(), tok); CS.lastKind = 'direct'; }
      ctl.setState('idle');
    });
  }
  $$('#view-commission .adj [data-d]').forEach(b => b.onclick = () => {
    const base = sim.pwmEnabled ? sim.pwm : 1500;
    endpointMove(base + +b.dataset.d, b.hasAttribute('data-fine') && $('c2Std').checked);
  });
  $('c2Form').onsubmit = e => { e.preventDefault(); const v = +$('c2Input').value; if (v) endpointMove(v, $('c2Std').checked); };
  $('c2Save').onclick = () => {
    if (!sim.connected || !sim.pwmEnabled) { msg('c2Msg', 'Move the servo to the outlet first.', 'bad'); return; }
    if (S.busy) { msg('c2Msg', 'Wait for the movement to settle.', 'warn'); return; }
    const e = sim.readEncoder(true);
    CS.ep[CS.cur] = { pwm: sim.pwm, raw: e.raw, rawDeg: e.rawDeg, unwrapped: e.unwrapped, approach: CS.lastKind };
    $(CS.cur === 1 ? 'c2s1' : 'c2sL').textContent = `${us(sim.pwm)} · ${deg(e.rawDeg)} raw`;
    const N = lastOutlet();
    $$('#c2Tabs button')[CS.cur === 1 ? 0 : 1].classList.add('saved');
    msg('c2Msg', `Outlet ${CS.cur} saved at ${us(sim.pwm)}.`, 'ok');
    if (CS.ep[1] && CS.ep[N]) buildDraft();
    else selectEndpoint(CS.cur === 1 ? N : 1);
  };
  function buildDraft() {
    const p = profile();
    CS.draft = C.buildCalibration(CS.ep[1], CS.ep[lastOutlet()], p, SERIAL); CS.draft.simulated = !sim.hw;
    CS.verify = []; CS.result = null; CS.done[3] = false;
    const d = CS.draft;
    const spanErr = d.spanDeg - p.commissioning.expectedSpanDeg;
    const spanOk = Math.abs(spanErr) <= p.commissioning.spanToleranceDeg;
    $('c2Derived').hidden = false;
    $('c2Table').innerHTML = `<thead><tr><th>Outlet</th><th class="n">Logical</th><th class="n">Target encoder</th><th class="n">Raw count</th><th class="n">PWM estimate</th></tr></thead><tbody>` +
      d.derivedTargets.map(t => `<tr><td>${t.outlet}${t.outlet === 1 || t.outlet === d.derivedTargets.length ? ' <span class="muted">saved</span>' : ''}</td><td class="n">${deg(t.logicalDeg, 0)}</td><td class="n k-calc">${deg(t.targetCalDeg)}</td><td class="n k-calc">${t.targetRawCount}</td><td class="n k-calc">${us(t.pwmEstimateUs)}</td></tr>`).join('') +
      `</tbody><tfoot><tr><td colspan="5" class="${spanOk ? '' : 'bad'}">Measured span ${deg(d.spanDeg)} (design ${deg(p.commissioning.expectedSpanDeg, 0)}, ${sgn(spanErr)}°). Encoder turns ${d.encoder.direction < 0 ? 'opposite to' : 'with'} the horn. Verified travel ${d.travel.minPwmUs}–${d.travel.maxPwmUs} µs.${spanOk ? '' : ' Span is outside tolerance: check the endpoints.'}</td></tr></tfoot>`;
    CS.done[2] = true;
    $('c2Derived').insertAdjacentHTML('beforeend', $('c2Next') ? '' : '<div class="row"><button class="btn primary" id="c2Next">Continue to verification</button></div>');
    $('c2Next').onclick = () => setStep(3);
    drawSelector();
  }

  // Step 3
  function renderVerify() {
    const d = CS.draft; if (!d) return;
    const rows = d.derivedTargets.map(t => {
      const v = CS.verify[t.outlet - 1];
      const cls = v ? (v.result === 'ok' ? 'ok' : v.result === 'run' ? '' : 'bad') : '';
      const res = !v ? '<span class="muted">Pending</span>' : v.result === 'run' ? 'Positioning…' : v.result === 'ok' ? 'Verified' : 'Fault ' + v.code;
      return `<tr class="${v && v.result === 'run' ? 'cur' : ''}"><td>${t.outlet}</td><td class="n k-calc">${deg(t.targetCalDeg)}</td><td class="n k-meas">${v ? deg(v.measCalDeg) : '—'}</td><td class="n k-calc">${v ? sgn(v.finalErrDeg) + '°' : '—'}</td><td class="n">${v ? v.attempts : '—'}</td><td class="n k-cmd">${v ? us(v.finalPwm) : '—'}</td><td class="${cls}">${res}</td></tr>`;
    }).join('');
    $('c3Table').innerHTML = `<thead><tr><th>Outlet</th><th class="n">Target encoder</th><th class="n">Measured</th><th class="n">Error</th><th class="n">Attempts</th><th class="n">Final PWM</th><th>Encoder result</th></tr></thead><tbody>${rows}</tbody>`;
    drawSelector();
  }
  $('c3Run').onclick = () => runTask('verification', 'c3Msg', async tok => {
    const p = profile(); const d = CS.draft;
    const P = C.paramsFromProfile(p); P.toleranceDeg = p.commissioning.verifyToleranceDeg;
    CS.verify = []; CS.spot = null; $('c3Spot').hidden = true; CS.result = null;
    msg('c3Msg', 'Verifying with pump disabled…');
    for (let k = 1; k <= d.derivedTargets.length; k++) {
      CS.verify[k - 1] = { result: 'run', attempts: 0 }; CS.activeOutlet = k; renderVerify();
      const r = await ctl.positionOutlet(k, d, P, { onIter: it => { CS.verify[k - 1] = { result: 'run', attempts: it.i, measCalDeg: it.measCalDeg, finalErrDeg: it.errDeg, finalPwm: it.pwm }; renderVerify(); } }, tok);
      CS.verify[k - 1] = r; recordHistory('commissioning', r); renderVerify();
    }
    CS.activeOutlet = null;
    const okAll = CS.verify.every(v => v.result === 'ok');
    d.travel.verified = okAll;
    d.verification = { at: new Date().toISOString(), result: okAll ? 'pass' : 'fail', toleranceDeg: P.toleranceDeg,
      outlets: CS.verify.map(v => ({ outlet: v.outlet, result: v.result, code: v.code, finalPwmUs: v.finalPwm, measuredCalDeg: +v.measCalDeg.toFixed(3), errorDeg: +v.finalErrDeg.toFixed(3), attempts: v.attempts })), visualCheck: null };
    const n = CS.verify.filter(v => v.result === 'ok').length;
    const tot = CS.verify.length;
    msg('c3Msg', okAll ? `All ${tot} outlets verified by encoder.` : `${n} of ${tot} outlets verified. The assembly will be flagged as an exception.`, okAll ? 'ok' : 'bad');
    // Visual spot check (distinct from encoder verification)
    const so = p.commissioning.spotCheckOutlet;
    if (CS.verify[so - 1] && CS.verify[so - 1].result === 'ok') {
      const P2 = { ...P }; await ctl.positionOutlet(so, d, P2, { learnedPwm: () => CS.verify[so - 1].finalPwm }, tok);
      $('c3SpotTxt').innerHTML = `Outlet ${so} is selected. Look at the valve: is the rotor port aligned with outlet ${so}?`;
      $('c3Spot').hidden = false; msg('c3SpotMsg', '');
    } else finishVerify();
  });
  $('c3Cancel').onclick = () => ctl.cancel();
  function spotAnswer(ok) {
    CS.spot = ok ? 'aligned' : 'not aligned';
    CS.draft.verification.visualCheck = { outlet: profile().commissioning.spotCheckOutlet, result: CS.spot, at: new Date().toISOString(), source: 'operator' };
    msg('c3SpotMsg', ok ? 'Visual alignment accepted.' : 'Visual misalignment recorded.', ok ? 'ok' : 'bad');
    finishVerify();
  }
  $('c3Yes').onclick = () => spotAnswer(true);
  $('c3No').onclick = () => spotAnswer(false);
  function finishVerify() {
    const okEnc = CS.verify.every(v => v.result === 'ok');
    CS.result = okEnc && CS.spot === 'aligned' ? 'pass' : 'fail';
    CS.draft.status = CS.result === 'pass' ? 'commissioned' : 'exception';
    CS.done[3] = true;
    if (!$('c3Next')) $('c3Spot').insertAdjacentHTML('afterend', '<div class="row"><button class="btn primary" id="c3Next">Continue to summary</button></div>');
    $('c3Next').onclick = () => setStep(4);
  }

  // Step 4
  function renderSummary() {
    const d = CS.draft; if (!d) { $('c4Body').innerHTML = '<p>No calibration yet.</p>'; return; }
    const pass = CS.result === 'pass';
    const v = CS.verify.filter(Boolean);
    const maxErr = Math.max(...v.map(x => Math.abs(x.finalErrDeg ?? NaN)));
    const att = v.reduce((s, x) => s + (x.attempts || 0), 0);
    const mins = CS.t0 ? (Date.now() - CS.t0) / 60000 : null;
    $('c4Title').textContent = pass ? 'Commissioning passed' : 'Assembly exception';
    $('c4Body').innerHTML = `<div class="banner ${pass ? 'ok' : 'bad'}">${pass ? 'All outlets verified by encoder and the visual spot check was accepted.' :
      'This assembly did not pass. Save it as an exception record and investigate in the Design laboratory.'}</div>
      <div class="summary">
        <div><small>Controller</small><b>${SERIAL}</b></div>
        <div><small>Design profile</small><b>${esc(d.profileId)}</b></div>
        <div><small>Outlets</small><b>${d.derivedTargets.length}</b></div>
        <div><small>Outlet 1 endpoint</small><b class="k-cmd">${us(d.endpoints.outlet1.pwmUs)}</b></div>
        <div><small>Outlet ${d.endpoints.last.outlet} endpoint</small><b class="k-cmd">${us(d.endpoints.last.pwmUs)}</b></div>
        <div><small>Encoder span</small><b class="k-meas">${deg(d.spanDeg)}</b></div>
        <div><small>Verified travel</small><b>${d.travel.minPwmUs}–${d.travel.maxPwmUs} µs</b></div>
        <div><small>Outlets verified</small><b class="${v.every(x => x.result === 'ok') ? '' : 'k-cmd'}">${v.filter(x => x.result === 'ok').length} of ${d.derivedTargets.length}</b></div>
        <div><small>Worst encoder error</small><b class="k-calc">${deg(maxErr)}</b></div>
        <div><small>Correction attempts</small><b>${att}</b></div>
        <div><small>Visual spot check</small><b>${esc(CS.spot || 'not done')}</b></div>
        <div><small>Operator time</small><b>${mins == null ? '—' : num(mins, 1) + ' min'}</b></div>
      </div>
      ${v.filter(x => x.result !== 'ok').map(x => `<p class="bad">Outlet ${x.outlet}: ${esc(x.code)} after ${x.attempts} attempts, error ${deg(x.finalErrDeg)}.</p>`).join('')}`;
    $('c4Save').textContent = pass ? 'Save calibration to controller' : 'Save exception record';
    $('c4Lab').hidden = pass;
    $('c4Save').disabled = CS.saved;
  }
  $('c4Save').onclick = async () => {
    if (!sim.connected) { msg('c4Msg', 'Connect the controller to write calibration.', 'bad'); return; }
    const d = CS.draft; d.savedAt = new Date().toISOString();
    if (sim.hw) {
      if (S.busy) { msg('c4Msg', 'Wait for the running task to finish.', 'warn'); return; }
      $('c4Save').disabled = true; msg('c4Msg', 'Writing to controller memory…');
      const res = await writeToController(d);
      S.cal = d; C.store.set(C.STORE.assembly, d); S.learned = C.emptyLearned(SERIAL, d.outletCount); S.learned.simulated = false; saveAll();
      CS.saved = res.ok; $('c4Save').disabled = res.ok;
      msg('c4Msg', res.ok ? (d.status === 'commissioned' ? 'Saved to controller memory (confirmed by read-back) and to this browser.' : 'Exception record saved to controller memory and this browser. The controller is not released for operation.') : calNote + ' Kept in this browser; try again.', res.ok ? (d.status === 'commissioned' ? 'ok' : 'warn') : 'bad');
      return;
    }
    if (!sim.hw) {
      sim.log('tx', `CAL SAVE ${JSON.stringify({ outlets: d.outletCount, ep1: d.endpoints.outlet1.pwmUs, epN: d.endpoints.last.pwmUs, ref: d.encoder.refRawCount, dir: d.encoder.direction, status: d.status })}`);
      sim.log('rx', 'OK NVS WRITE cal.v1 CRC=' + (Math.random() * 0xffff | 0).toString(16).toUpperCase().padStart(4, '0'));
    }
    S.cal = d; C.store.set(C.STORE.assembly, d);
    S.learned = C.emptyLearned(SERIAL, d.outletCount); saveAll();
    CS.saved = true; $('c4Save').disabled = true;
    msg('c4Msg', d.status === 'commissioned' ? (sim.hw ? 'Saved to this browser. VC1 keeps no calibration on the controller; export the JSON from Diagnostics to keep a record.' : 'Saved to controller memory (simulated NVS) and browser storage.') : 'Exception record saved. The controller is not released for operation.', d.status === 'commissioned' ? 'ok' : 'warn');
  };
  $('c4Lab').onclick = () => {
    const bad = CS.verify.find(v => v && v.result !== 'ok');
    if (!S.cal || S.cal !== CS.draft) S.cal = CS.draft;
    location.hash = 'lab'; setLab('algo');
    if (bad) $('dOutlet').value = bad.outlet;
  };
  /* A calibration already saved (controller memory or this browser): offer to
     verify it as it stands, without teaching the endpoints again. */
  const started = () => !!CS.draft || Object.values(CS.ep).some(Boolean);
  function renderSavedCal() {
    const c = S.cal, box = $('cSaved');
    box.hidden = !c || started() || CS.fresh;   // fresh: the operator chose to commission again
    if (box.hidden) return;
    const when = c.savedAt ? new Date(c.savedAt).toLocaleString() : 'date unknown';
    const st = { commissioned: 'commissioned', exception: 'saved as an exception', calibrated: 'calibrated, not verified' }[c.status] || c.status;
    $('cSavedTitle').textContent = `This ${sim.hw ? 'controller' : 'simulated controller'} is ${st}: ${c.outletCount || c.derivedTargets.length} outlets`;
    $('cSavedTxt').textContent = `${c.profileId} · outlet 1 at ${us(c.endpoints.outlet1.pwmUs)}, outlet ${c.endpoints.last.outlet} at ${us(c.endpoints.last.pwmUs)} · span ${deg(c.spanDeg)} · saved ${when}${c.source === 'controller' ? ' · read from controller memory' : ''}. Verify it as it stands, or commission again to teach new endpoints.`;
  }
  function useSavedCal() {
    if (S.busy || !S.cal) return;
    const c = JSON.parse(JSON.stringify(S.cal));
    const prof = S.profiles.find(p => p.id === c.profileId) || profileFor(c.outletCount || c.derivedTargets.length);
    if (!prof) { msg('c1Msg', `No design profile for ${c.outletCount} outlets.`, 'bad'); return; }
    if (prof.id !== S.activeId) { S.activeId = prof.id; saveAll(); }
    c.verification = null; c.status = 'calibrated'; c.travel.verified = false;
    const e1 = c.endpoints.outlet1, eN = c.endpoints.last;
    CS.ep = { 1: { pwm: e1.pwmUs, raw: e1.rawCount, rawDeg: e1.rawDeg, approach: e1.approach }, [eN.outlet]: { pwm: eN.pwmUs, raw: eN.rawCount, rawDeg: eN.rawDeg, approach: eN.approach } };
    CS.draft = c; CS.verify = []; CS.spot = null; CS.result = null; CS.saved = false; CS.t0 = Date.now();
    CS.done = { 1: true, 2: true, 3: false };
    $('c2s1').textContent = `${us(e1.pwmUs)} · ${deg(e1.rawDeg)} raw`; $('c2sL').textContent = `${us(eN.pwmUs)} · ${deg(eN.rawDeg)} raw`;
    $$('#c2Tabs button').forEach(b => b.classList.add('saved'));
    msg('c3Msg', 'Using the saved calibration. Start verification to check every outlet with the encoder.');
    setStep(3);
  }
  $('cSavedVerify').onclick = useSavedCal;
  $('cSavedNew').onclick = () => { if (S.busy) return; CS.fresh = true; resetCommissioning(); };
  function resetCommissioning() {
    Object.assign(CS, { step: 1, cur: 1, ep: {}, draft: null, verify: [], spot: null, done: {}, result: null, t0: null, saved: false });
    $$('#c2Tabs button').forEach(b => b.classList.remove('saved')); $('c2s1').textContent = $('c2sL').textContent = 'Not saved';
    $('c2Derived').hidden = true; $('c3Table').innerHTML = ''; $('c3Spot').hidden = true; $('c3Next')?.parentElement.remove(); $('c2Next')?.parentElement.remove();
    ['c1Msg', 'c2Msg', 'c3Msg', 'c4Msg'].forEach(i => msg(i, '')); $('c1Skip').textContent = 'Already indexed, skip';
    setStep(1);
  }
  $('c4Restart').onclick = () => { resetCommissioning(); CS.fresh = true; renderSavedCal(); };

  // Selector drawing (shared by commissioning side panel)
  const polar = (a, r) => { const t = (a - 120) * Math.PI / 180; return [r * Math.sin(t), -r * Math.cos(t)]; };
  const selAngles = () => (CS.draft ? CS.draft.derivedTargets.map(t => t.logicalDeg) : profile().mechanics.nominalOutletAnglesDeg);
  function drawSelector() {
    const svg = $('selector'); if (!svg) return;
    const A = selAngles();
    svg.setAttribute('aria-label', `Rotary selector with ${A.length} outlets`);
    let g = '<circle r="92" class="s-body"/>';
    for (let k = 1; k <= A.length; k++) {
      const [x, y] = polar(A[k - 1], 72), [lx, ly] = polar(A[k - 1], 103);
      let cls = 'pending';
      if (CS.step === 2 && CS.cur === k) cls = 'target';
      if (CS.step >= 3 && CS.verify[k - 1]) cls = CS.verify[k - 1].result === 'ok' ? 'ok' : CS.verify[k - 1].result === 'run' ? 'active' : 'fail';
      g += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="11" class="s-port ${cls}"/><text x="${lx.toFixed(1)}" y="${(ly + 4).toFixed(1)}" text-anchor="middle" class="s-lbl">${k}</text>`;
    }
    g += '<line id="sEnc" class="s-enc" x1="0" y1="0" x2="0" y2="0"/><line id="sRotor" class="s-rotor" x1="0" y1="0" x2="0" y2="-60"/><circle r="9" class="s-hub"/>';
    svg.innerHTML = g;
  }
  function commissionLive(e) {
    const tr = sim.truth(); const cal = liveCal();
    const r = $('sRotor');
    if (r && tr) { const [rx, ry] = polar(tr.rotor, 62); r.setAttribute('x2', rx.toFixed(1)); r.setAttribute('y2', ry.toFixed(1)); r.style.opacity = sim.connected ? 1 : 0.3; }
    else if (r) r.style.opacity = 0;
    const la = e && cal ? C.logicalAngle(e.rawDeg, cal) : null;
    const s = $('sEnc'); if (s) { const [ex, ey] = la == null ? [0, 0] : polar(la, 86); s.setAttribute('x2', ex.toFixed(1)); s.setAttribute('y2', ey.toFixed(1)); }
    const A = selAngles();
    const near = tr ? A.reduce((b, a, i) => Math.abs(tr.rotor - a) < Math.abs(tr.rotor - A[b - 1]) ? i + 1 : b, 1) : null;
    const off = tr ? tr.rotor - A[near - 1] : null;
    $('cLive').innerHTML = `<dt>PWM command</dt><dd class="k-cmd">${sim.connected && sim.pwmEnabled ? us(sim.pwm) : 'Off'}</dd>
      <dt>Encoder raw</dt><dd class="k-meas">${e ? e.raw + ' · ' + deg(e.rawDeg) : '—'}</dd>
      <dt>Logical angle</dt><dd class="k-calc">${la == null ? 'needs endpoints' : deg(la)}</dd>
      <dt>Magnet</dt><dd>${e ? (e.magnet === 'ok' ? 'OK' : 'Weak') : '—'}</dd>
      ${tr ? `<dt>Visual, sim view</dt><dd class="k-sim">${sim.connected ? `${sgn(off, 1)}° from outlet ${near}` : '—'}</dd>` : '<dt>Visual</dt><dd>Look at the valve</dd>'}`;
    if (CS.step === 2) {
      $('c2Pwm').textContent = sim.connected && sim.pwmEnabled ? us(sim.pwm) : 'Off';
      $('c2Enc').textContent = e ? deg(e.rawDeg) : '—';
      $('c2Mot').textContent = STATE_TXT[ctl.state] || '—';
      if (document.activeElement !== $('c2Input') && sim.pwmEnabled) $('c2Input').value = sim.pwm;
    }
  }

  /* ============================ 2. DESIGN LABORATORY ============================ */
  const LAB = { tab: 'manual', mode: 'direct', step: 10 };
  function setLab(t) {
    LAB.tab = t;
    $$('#labTabs button').forEach(b => b.classList.toggle('on', b.dataset.lab === t));
    $$('.lab').forEach(p => { p.hidden = p.dataset.lab !== t; });
    renderLab();
  }
  $$('#labTabs button').forEach(b => b.onclick = () => setLab(b.dataset.lab));
  function renderLab() {
    const p = profile();
    $('labWorking').innerHTML = `Active design profile <b>${esc(p.id)}</b> (${p.status}) · Assembly calibration <b>${S.cal ? esc(S.cal.status) + ', span ' + deg(S.cal.spanDeg) : 'none'}</b> · ${sim.hw ? 'Hardware' : 'Simulated assembly'} <b>${esc(assemblyLabel())}</b>`;
    if (LAB.tab === 'manual') renderManual();
    if (LAB.tab === 'approach') { fillTargets(); renderPlan(); renderTrials(); }
    if (LAB.tab === 'results') renderResults();
    if (LAB.tab === 'algo') renderAlgo();
    if (LAB.tab === 'profiles') renderProfiles();
  }

  /* ---- A. Manual control ---- */
  const chM = { enc: mount($('chMEnc')), pwm: mount($('chMPwm')) };
  $$('#mMode button').forEach(b => b.onclick = () => { LAB.mode = b.dataset.m; $$('#mMode button').forEach(x => x.classList.toggle('on', x === b)); $('mApproachOpts').hidden = LAB.mode !== 'approach'; });
  $('mApproachOpts').hidden = true;
  $$('#mStep button').forEach(b => b.onclick = () => { LAB.step = +b.dataset.s; $$('#mStep button').forEach(x => x.classList.toggle('on', x === b)); });
  function manualMove(target) {
    const t = S.cal ? S.cal.travel : absTravel();
    target = Math.round(target);
    if (target < t.minPwmUs || target > t.maxPwmUs) { msg('mObsMsg', `Target ${target} µs is outside travel ${t.minPwmUs}–${t.maxPwmUs} µs.`, 'bad'); return; }
    $('mPwm').value = target;
    return runTask('manual move', 'mObsMsg', async tok => {
      msg('mObsMsg', '');
      const o = moveOpts();
      let r;
      if (LAB.mode === 'approach') { const a = await ctl.approach(target, $('mDir').value, +$('mDist').value, t, o, tok); r = a.final; if (a.plan.warn) msg('mObsMsg', a.plan.warn, 'warn'); }
      else r = await ctl.move(target, o, tok);
      S.lastMove = { pwm: target, settled: r.settled, settleMs: r.settleMs, movedDeg: r.movedDeg, mode: LAB.mode };
      ctl.setState('idle');
    });
  }
  $('mForm').onsubmit = e => { e.preventDefault(); manualMove(+$('mPwm').value); };
  $('mDec').onclick = () => manualMove((sim.pwmEnabled ? sim.pwm : +$('mPwm').value) - LAB.step);
  $('mInc').onclick = () => manualMove((sim.pwmEnabled ? sim.pwm : +$('mPwm').value) + LAB.step);
  $$('#view-lab [data-obs]').forEach(b => b.onclick = () => {
    if (!sim.connected) { msg('mObsMsg', 'Connect the controller first.', 'bad'); return; }
    const e = sim.encoderState();
    S.observations.push({ at: new Date().toISOString(), observed: b.dataset.obs, pwmUs: sim.pwmEnabled ? sim.pwm : null, rawDeg: +e.rawDeg.toFixed(3), logicalDeg: S.cal ? +C.logicalAngle(e.rawDeg, S.cal).toFixed(3) : null, source: 'manual' });
    saveAll(); msg('mObsMsg', `Observation "${b.dataset.obs}" recorded at ${us(sim.pwm)}.`, 'ok');
  });
  function renderManual() {
    $('mOutlets').innerHTML = outlets().map(k => `<button class="btn sm" data-o="${k}" title="${S.cal ? 'Calibrated estimate' : 'Nominal table value'}">${k} · ${pwmFor(k)}</button>`).join('');
    $$('#mOutlets button').forEach(b => b.onclick = () => manualMove(pwmFor(+b.dataset.o)));
  }
  function manualLive(e) {
    const cal = S.cal; const lm = S.lastMove;
    const cells = [
      ['Raw encoder count', e ? e.raw : '—', 'k-meas'], ['Raw encoder angle', e ? deg(e.rawDeg) : '—', 'k-meas'],
      ['Unwrapped angle', e ? deg(e.unwrapped) : '—', 'k-meas'], ['Logical valve angle', e && cal ? deg(C.logicalAngle(e.rawDeg, cal)) : 'no calibration', 'k-calc'],
      ['Magnetic field', e ? (e.magnet === 'ok' ? `OK · AGC ${e.agc}` : `Weak · AGC ${e.agc}`) : '—', e && e.magnet !== 'ok' ? 'bad' : ''],
      ['Last commanded PWM', sim.connected ? (sim.pwmEnabled ? us(sim.pwm) : 'Off (' + us(sim.pwm) + ' last)') : '—', 'k-cmd'],
      ['Settling', ctl.state === 'moving' || ctl.state === 'settling' ? STATE_TXT[ctl.state] : lm ? (lm.settled ? `Settled in ${ms(lm.settleMs)}` : 'Timeout') : '—', ''],
      ['Last move', lm ? `${lm.mode === 'approach' ? 'Std approach' : 'Direct'} · ${deg(lm.movedDeg)}` : '—', 'k-meas'],
      sim.hw ? ['Encoder stream', sim.connected ? `${sim.telemetry.length} readings` : '—', ''] : ['Rotor, sim truth', sim.connected ? deg(sim.truth().rotor) : '—', 'k-sim']
    ];
    $('mRead').innerHTML = cells.map(c => `<div><small>${c[0]}</small><b class="${c[2]}">${esc(c[1])}</b></div>`).join('');
  }

  /* ---- B. Approach characterization ---- */
  const chB = { enc: mount($('chBEnc')), pwm: mount($('chBPwm')) };
  let RUN = null; // experiment in progress / last run
  function fillTargets() {
    const sel = $('bTarget'); const cur = sel.value;
    sel.innerHTML = '<option value="pwm">Arbitrary PWM</option>' + outlets().map(k => `<option value="${k}">Outlet ${k} (${pwmFor(k)} µs)</option>`).join('');
    sel.value = cur || 'pwm';
    if (S.cal && !fillTargets.done) { $('bMin').value = S.cal.travel.minPwmUs; $('bMax').value = S.cal.travel.maxPwmUs; fillTargets.done = true; }
  }
  $('bTarget').onchange = () => { const v = $('bTarget').value; if (v !== 'pwm') $('bPwm').value = pwmFor(+v); renderPlan(); };
  function bCfg() {
    const type = $('bType').value;
    const dirs = [$('bLow').checked && 'lower', $('bHigh').checked && 'higher'].filter(Boolean);
    const dists = type === 'sweep' ? $('bDists').value.split(/[,\s]+/).map(Number).filter(x => x > 0) : [+$('bDist').value];
    return { type, dirs, dists, target: +$('bPwm').value, targetOutlet: $('bTarget').value === 'pwm' ? null : +$('bTarget').value,
      reps: Math.max(1, Math.min(50, +$('bReps').value || 1)), pre: +$('bPre').value || 0,
      driveMs: +$('bDrive').value, windowMs: +$('bSettle').value, bandDeg: +$('bBand').value, timeoutMs: +$('bTimeout').value,
      travel: { minPwmUs: +$('bMin').value, maxPwmUs: +$('bMax').value }, stallDeg: +$('bStall').value,
      curve: { from: +$('bCFrom').value, to: +$('bCTo').value, step: Math.max(5, +$('bCStep').value) } };
  }
  function renderPlan() {
    const c = bCfg();
    const link = $('usbTrial');
    link.hidden = c.type === 'curve' || !c.targetOutlet || !Number.isInteger(c.target) || c.target < 500 || c.target > 2500;
    if (link.hidden) link.removeAttribute('href');
    else link.href = '../index.html?outlet=' + c.targetOutlet + '&candidate=' + c.target;
    $$('#bForm [data-show]').forEach(el => { el.hidden = !el.dataset.show.split(' ').includes(c.type); });
    let h = '';
    const perMove = c.driveMs + c.windowMs + 120;
    if (c.type === 'curve') {
      const pts = []; for (let p = c.curve.from; p <= c.curve.to; p += c.curve.step) pts.push(p);
      h += `<p>For each direction, start beyond the range, then step through ${pts.length} points. Each point is approached from the same side, so the two passes reveal hysteresis and backlash.</p><ol>`;
      if (c.dirs.includes('lower')) h += `<li>Move to <span class="k-cmd">${us(Math.max(c.travel.minPwmUs, c.curve.from - 100))}</span>, then ascend: ${pts.slice(0, 4).map(us).join(', ')}${pts.length > 4 ? ' … ' + us(pts[pts.length - 1]) : ''}</li>`;
      if (c.dirs.includes('higher')) h += `<li>Move to <span class="k-cmd">${us(Math.min(c.travel.maxPwmUs, c.curve.to + 100))}</span>, then descend: ${pts.slice().reverse().slice(0, 4).map(us).join(', ')}${pts.length > 4 ? ' … ' + us(pts[0]) : ''}</li>`;
      h += '</ol>';
      const moves = c.dirs.length * (pts.length + 1);
      h += `<p class="muted">${moves} moves · about ${num(moves * perMove / 1000, 0)} s of controller time, ${sim.hw ? 'in real time' : `${num(moves * perMove / 1000 / sim.clock.speed, 0)} s at ${sim.clock.speed}× sim speed`}</p>`;
      $('bPlan').innerHTML = h; return;
    }
    if (!c.dirs.length) { $('bPlan').innerHTML = '<p class="err">Select at least one approach direction.</p>'; return; }
    const ex = c.dists[0];
    h += `<p>Example: target <span class="k-cmd">${us(c.target)}</span>, approach distance ${us(ex)}.</p><ol>`;
    h += `<li>Preceding move to a random point within ±${c.pre} µs of the target (varies history)</li>`;
    for (const d of c.dirs) {
      const pl = ctl.planApproach(c.target, d, ex, c.travel);
      if (pl.error) { h += `<li class="err">From ${d} PWM: ${esc(pl.error)}</li>`; continue; }
      h += `<li>From ${d} PWM: retreat to <span class="k-cmd">${us(pl.steps[0].pwm)}</span>, drive ${ms(c.driveMs)}, settle ${ms(c.windowMs)} within ${deg(c.bandDeg)}</li>`;
      h += `<li>Approach to <span class="k-cmd">${us(c.target)}</span>, drive ${ms(c.driveMs)}, settle, then measure the encoder</li>`;
    }
    h += '</ol>';
    const bad = [];
    for (const d of c.dists) for (const dir of c.dirs) { const pl = ctl.planApproach(c.target, dir, d, c.travel); if (pl.error) bad.push(`${d} µs from ${dir}`); }
    if (bad.length) h += `<p class="err">Skipped, outside verified travel: ${esc(bad.join('; '))}</p>`;
    const trials = c.dists.length * c.dirs.length * c.reps - bad.length * c.reps;
    const moves = trials * 3;
    h += `<p class="muted">${c.dists.length} distance${c.dists.length > 1 ? 's' : ''} × ${c.dirs.length} direction${c.dirs.length > 1 ? 's' : ''} × ${c.reps} repetitions = ${trials} trials, ${moves} moves · about ${num(moves * perMove / 1000, 0)} s of controller time, ${sim.hw ? 'in real time' : `${num(moves * perMove / 1000 / sim.clock.speed, 0)} s at ${sim.clock.speed}× sim speed`}. A movement under ${deg(c.stallDeg)} on the final approach counts as a stall.</p>`;
    $('bPlan').innerHTML = h;
  }
  $('bForm').addEventListener('input', renderPlan);
  $('bForm').addEventListener('change', renderPlan);
  $('simSpeed').addEventListener('change', () => LAB.tab === 'approach' && renderPlan());

  const frameAngle = (rawDeg, unwrapped) => S.cal ? C.calAngle(rawDeg, S.cal) : unwrapped;
  $('bStart').onclick = () => runTask('approach experiment', 'bMsg', async tok => {
    const c = bCfg();
    RUN = { schema: 'hy.experiment-result/1', id: 'EXP-' + Date.now().toString(36).toUpperCase(), type: c.type, createdAt: new Date().toISOString(), status: 'running', simulated: !sim.hw,
      controller: { serial: SERIAL, firmware: fwName() }, simVariant: sim.hw ? null : sim.variantKey, profileId: profile().id, calibration: S.cal ? { status: S.cal.status, spanDeg: S.cal.spanDeg } : null,
      angleFrame: S.cal ? 'calibrated' : 'session-unwrapped', config: c, trials: [], curve: [], telemetry: [] };
    const t0 = sim.clock.t; const o = { driveMs: c.driveMs, windowMs: c.windowMs, bandDeg: c.bandDeg, timeoutMs: c.timeoutMs };
    let done = 0;
    try {
      if (c.type === 'curve') {
        const pts = []; for (let p = c.curve.from; p <= c.curve.to; p += c.curve.step) pts.push(p);
        const total = c.dirs.length * pts.length;
        for (const dir of c.dirs) {
          const seq = dir === 'lower' ? pts : pts.slice().reverse();
          await ctl.move(dir === 'lower' ? Math.max(c.travel.minPwmUs, c.curve.from - 100) : Math.min(c.travel.maxPwmUs, c.curve.to + 100), o, tok);
          for (const p of seq) {
            const r = await ctl.move(p, o, tok);
            RUN.curve.push({ direction: dir, pwmUs: p, angleDeg: +frameAngle(r.end.rawDeg, r.end.unwrapped).toFixed(3), rawDeg: +r.end.rawDeg.toFixed(3), settled: r.settled, settleMs: r.settleMs });
            $('bProg').style.width = (++done / total * 100) + '%'; msg('bMsg', `Point ${done} of ${total}`);
          }
        }
      } else {
        const combos = [];
        for (const d of c.dists) for (let rep = 1; rep <= c.reps; rep++) for (const dir of c.dirs) if (!ctl.planApproach(c.target, dir, d, c.travel).error) combos.push({ d, dir, rep });
        const tgtCal = c.targetOutlet && S.cal ? S.cal.derivedTargets[c.targetOutlet - 1].targetCalDeg : null;
        for (const cb of combos) {
          const pre = Math.max(c.travel.minPwmUs, Math.min(c.travel.maxPwmUs, Math.round(c.target + (Math.random() * 2 - 1) * c.pre)));
          const ts = sim.clock.t;
          if (c.pre > 0) await ctl.move(pre, o, tok);
          const a = await ctl.approach(c.target, cb.dir, cb.d, c.travel, o, tok);
          const f = a.final;
          const ang = frameAngle(f.end.rawDeg, f.end.unwrapped);
          RUN.trials.push({ n: RUN.trials.length + 1, distanceUs: cb.d, direction: cb.dir, rep: cb.rep, prePwmUs: c.pre > 0 ? pre : null, retreatPwmUs: a.retreat ? a.retreat.pwm : null,
            targetPwmUs: c.target, finalAngleDeg: +ang.toFixed(3), finalRawDeg: +f.end.rawDeg.toFixed(3), targetCalDeg: tgtCal,
            approachMoveDeg: +f.movedDeg.toFixed(3), moved: f.movedDeg >= c.stallDeg, settled: f.settled, settleMs: f.settleMs, observed: null, tStartMs: ts - t0, tEndMs: sim.clock.t - t0 });
          $('bProg').style.width = (++done / combos.length * 100) + '%';
          msg('bMsg', `Trial ${done} of ${combos.length}`); renderTrials();
        }
      }
      RUN.status = 'complete'; msg('bMsg', 'Experiment complete. Results are in section C.', 'ok');
      ctl.setState('idle');
    } finally {
      if (RUN.status === 'running') RUN.status = 'cancelled';
      RUN.telemetry = sim.telemetry.filter(p => p.t >= t0).filter((_, i) => i % 4 === 0).map(p => [p.t - t0, p.pwm, +p.enc.toFixed(3)]);
      RUN.durationMs = sim.clock.t - t0;
      S.experiments.push(RUN); if (S.experiments.length > 10) S.experiments.shift();
      saveAll(); RES.sel = RUN.id;
    }
  });
  $('bCancel').onclick = () => ctl.cancel();
  $$('[data-bobs]').forEach(b => b.onclick = () => {
    const tr = RUN && RUN.trials[RUN.trials.length - 1];
    if (!tr) { msg('bMsg', 'No trial to annotate yet.', 'warn'); return; }
    tr.observed = b.dataset.bobs; saveAll(); renderTrials(); msg('bMsg', `Trial ${tr.n} marked "${tr.observed}" (observed).`, 'ok');
  });
  function renderTrials() {
    const t = RUN ? RUN.trials.slice(-60).reverse() : [];
    $('bCount').textContent = RUN ? `${RUN.trials.length} recorded` : '';
    $('bTrials').innerHTML = `<thead><tr><th class="n">#</th><th class="n">Distance</th><th>From</th><th class="n">Retreat</th><th class="n">Final angle</th><th class="n">Approach move</th><th class="n">Settle</th><th>Result</th><th>Observed</th></tr></thead><tbody>` +
      (t.length ? t.map(r => `<tr><td class="n">${r.n}</td><td class="n">${us(r.distanceUs)}</td><td>${r.direction}</td><td class="n k-cmd">${us(r.retreatPwmUs)}</td><td class="n k-meas">${deg(r.finalAngleDeg)}</td><td class="n k-meas">${deg(r.approachMoveDeg)}</td><td class="n">${ms(r.settleMs)}</td><td class="${r.moved && r.settled ? 'ok' : 'bad'}">${!r.settled ? 'Timeout' : r.moved ? 'Moved' : 'Stall'}</td><td>${r.observed || '—'}</td></tr>`).join('')
        : '<tr><td colspan="9" class="muted">No trials yet. Configure an experiment and start it.</td></tr>') + '</tbody>';
  }

  /* ---- C. Results ---- */
  const RES = { sel: null };
  const chC = { final: mount($('chCFinal')), rep: mount($('chCRep')), hist: mount($('chCHist')), curve: mount($('chCCurve')), enc: mount($('chCEnc')), pwm: mount($('chCPwm')) };
  const DIRC = { lower: 'var(--meas)', higher: 'var(--hi)' };
  function summarize(run) {
    const groups = {};
    for (const t of run.trials) (groups[t.distanceUs + '|' + t.direction] ||= []).push(t);
    const out = Object.values(groups).map(g => {
      const ok = g.filter(t => t.moved && t.settled);
      const st = C.stats(ok.map(t => t.finalAngleDeg));
      return { ...st, distanceUs: g[0].distanceUs, direction: g[0].direction, n: g.length, nOk: ok.length, failRate: 1 - ok.length / g.length,
        settleMeanMs: C.stats(g.map(t => t.settleMs)).mean, observedAligned: g.filter(t => t.observed === 'aligned').length, observedTotal: g.filter(t => t.observed).length };
    });
    return out.sort((a, b) => a.distanceUs - b.distanceUs || a.direction.localeCompare(b.direction));
  }
  function errorsOf(run) {
    const tgt = run.trials.find(t => t.targetCalDeg != null);
    let ref, label;
    if (tgt && run.angleFrame === 'calibrated') { ref = tgt.targetCalDeg; label = 'error vs outlet target'; }
    else {
      const maxD = Math.max(...run.trials.map(t => t.distanceUs));
      const xs = run.trials.filter(t => t.distanceUs === maxD && t.moved).map(t => t.finalAngleDeg).sort((a, b) => a - b);
      ref = xs.length ? xs[xs.length >> 1] : 0; label = `deviation from median at ${maxD} µs`;
    }
    return { ref, label, errs: run.trials.filter(t => t.settled).map(t => ({ dir: t.direction, e: t.finalAngleDeg - ref, d: t.distanceUs })) };
  }
  function renderResults() {
    const runs = S.experiments;
    if (!RES.sel && runs.length) RES.sel = runs[runs.length - 1].id;
    $('cRun').innerHTML = runs.length ? runs.slice().reverse().map(r => `<option value="${esc(r.id)}">${esc(r.id)} · ${r.type} · ${time(r.createdAt)} · ${r.status}${r.simVariant !== 'nominal' ? ' · ' + esc(SIM_VARIANTS[r.simVariant]?.label || '') : ''}</option>`).join('') : '<option>No runs yet</option>';
    if (RES.sel) $('cRun').value = RES.sel;
    const run = runs.find(r => r.id === RES.sel);
    const frame = run && run.angleFrame === 'calibrated' ? 'calibrated encoder angle' : 'unwrapped encoder angle';
    if (!run || run.type === 'curve') {
      $('cFinding').innerHTML = run ? curveFinding(run) : 'Run an approach experiment in section B to see results here.';
      ['final', 'rep', 'hist'].forEach(k => chC[k].update({ series: [], empty: run ? 'This run is a PWM to encoder curve' : 'No experiment selected' }));
      $('cStats').innerHTML = run ? curveTable(run) : '';
    } else {
      const sum = summarize(run);
      const maxFail = (+$('cMaxFail').value || 0) / 100, maxSd = +$('cMaxSd').value || 0.2;
      const dists = [...new Set(sum.map(s => s.distanceUs))].sort((a, b) => a - b);
      const passD = d => sum.filter(s => s.distanceUs === d).every(s => s.failRate <= maxFail + 1e-9 && s.sd <= maxSd && s.nOk >= 2);
      let best = null;
      for (let i = dists.length - 1; i >= 0; i--) { if (passD(dists[i])) best = dists[i]; else break; }
      const bs = sum.filter(s => s.distanceUs === best);
      $('cFinding').innerHTML = best != null
        ? `Smallest reliable approach distance: <b>${best} µs</b>. ${bs.map(s => `From ${s.direction}: σ ${deg(s.sd)}, ${s.nOk} of ${s.n} moved`).join('; ')}. Every larger distance also passes. <button class="btn sm" id="cUse">Use ${best} µs in the experimental profile</button>`
        : `No tested distance meets the criteria (failure rate ≤ ${pct(maxFail)}, σ ≤ ${deg(maxSd)}). Try larger distances or more repetitions.`;
      if ($('cUse')) $('cUse').onclick = () => useInExperimental(p => { p.approach.distanceUs = best; }, `approach distance ${best} µs`, 'cFinding');
      const jit = { lower: -0.012, higher: 0.012 };
      const span = (dists[dists.length - 1] - dists[0]) || 1;
      const series = [];
      for (const dir of ['lower', 'higher']) {
        const tr = run.trials.filter(t => t.direction === dir && t.settled);
        if (!tr.length) continue;
        series.push({ name: `From ${dir} (meas)`, color: DIRC[dir], type: 'scatter', pts: tr.map(t => [t.distanceUs + jit[dir] * span, t.finalAngleDeg]), opacity: 0.45 });
        series.push({ color: DIRC[dir], type: 'err', pts: sum.filter(s => s.direction === dir && s.nOk).map(s => [s.distanceUs + jit[dir] * span * 2.2, s.mean, s.sd]) });
      }
      const obs = run.trials.filter(t => t.observed);
      if (obs.length) series.push({ name: 'Observed aligned', color: 'var(--obs)', type: 'scatter', shape: 'diamond', pts: obs.filter(t => t.observed === 'aligned').map(t => [t.distanceUs, t.finalAngleDeg]) });
      const tc = run.trials.find(t => t.targetCalDeg != null);
      chC.final.update({ series, x: { label: 'approach distance, µs', fmt: v => num(v, 0) }, y: { label: frame + ', °' }, hlines: tc && run.angleFrame === 'calibrated' ? [{ y: tc.targetCalDeg, label: 'outlet target (calc)', color: 'var(--calc)' }] : [] });
      const rs = [];
      for (const dir of ['lower', 'higher']) {
        const ss = sum.filter(s => s.direction === dir && s.nOk);
        if (!ss.length) continue;
        rs.push({ name: `σ from ${dir}`, color: DIRC[dir], type: 'line', dots: true, pts: ss.map(s => [s.distanceUs, s.sd]) });
        rs.push({ name: `p-p from ${dir}`, color: DIRC[dir], type: 'line', dash: '4 3', pts: ss.map(s => [s.distanceUs, s.pp]) });
      }
      chC.rep.update({ series: rs, x: { label: 'approach distance, µs', fmt: v => num(v, 0) }, y: { label: 'spread, °', min: 0 }, hlines: [{ y: maxSd, label: 'σ limit', color: 'var(--muted)' }] });
      const E = errorsOf(run);
      const bw = 0.1; const lo = Math.floor(Math.min(...E.errs.map(x => x.e)) / bw) * bw, hi = Math.ceil(Math.max(...E.errs.map(x => x.e)) / bw) * bw;
      const hs = [];
      for (const [i, dir] of ['lower', 'higher'].entries()) {
        const es = E.errs.filter(x => x.dir === dir); if (!es.length) continue;
        const bins = [];
        for (let b = lo; b < hi - 1e-9; b += bw) { const c = es.filter(x => x.e >= b && x.e < b + bw).length; bins.push([b + i * bw / 2, b + (i + 1) * bw / 2, c]); }
        hs.push({ name: `From ${dir}`, color: DIRC[dir], type: 'bar', pts: bins });
      }
      chC.hist.update({ series: hs, x: { label: E.label + ', °', fmt: v => num(v, 1) }, y: { label: 'trials', min: 0, fmt: v => num(v, 0) } });
      $('cStats').innerHTML = `<thead><tr><th class="n">Distance</th><th>From</th><th class="n">Trials</th><th class="n">Moved</th><th class="n">Failure rate</th><th class="n">Mean</th><th class="n">σ</th><th class="n">Min</th><th class="n">Max</th><th class="n">Peak-to-peak</th><th class="n">Settle, mean</th><th class="n">Observed aligned</th></tr></thead><tbody>` +
        sum.map(s => `<tr class="${s.distanceUs === best ? 'cur' : ''}"><td class="n">${us(s.distanceUs)}</td><td>${s.direction}</td><td class="n">${s.n}</td><td class="n">${s.nOk}</td><td class="n ${s.failRate > maxFail ? 'bad' : ''}">${pct(s.failRate)}</td><td class="n k-calc">${deg(s.mean)}</td><td class="n k-calc ${s.sd > maxSd ? 'bad' : ''}">${deg(s.sd, 3)}</td><td class="n k-calc">${deg(s.min)}</td><td class="n k-calc">${deg(s.max)}</td><td class="n k-calc">${deg(s.pp)}</td><td class="n">${ms(s.settleMeanMs)}</td><td class="n">${s.observedTotal ? s.observedAligned + ' of ' + s.observedTotal : '—'}</td></tr>`).join('') + '</tbody>' +
        `<tfoot><tr><td colspan="12" class="muted">Angles are ${frame}. Commanded PWM, measured encoder angle and observed alignment are recorded separately per trial (see Copy run JSON).</td></tr></tfoot>`;
    }
    // Curve chart: selected run if it is a curve, else the latest curve run
    const cr = run && run.type === 'curve' ? run : runs.slice().reverse().find(r => r.type === 'curve');
    if (cr) {
      const s = ['lower', 'higher'].map(dir => ({ name: `Ascending from ${dir === 'lower' ? 'below' : 'above'}`.replace('Ascending from above', 'Descending from above'), color: DIRC[dir], type: 'line', dots: true,
        pts: cr.curve.filter(p => p.direction === dir).sort((a, b) => a.pwmUs - b.pwmUs).map(p => [p.pwmUs, p.angleDeg]) })).filter(x => x.pts.length);
      const all = cr.curve.slice().sort((a, b) => a.pwmUs - b.pwmUs);
      if (all.length > 1) { const a = all[0], b = all[all.length - 1]; s.push({ name: 'Linear between ends (calc)', color: 'var(--calc)', type: 'line', dash: '5 4', width: 1, pts: [[a.pwmUs, a.angleDeg], [b.pwmUs, b.angleDeg]] }); }
      chC.curve.update({ series: s, x: { label: 'PWM command, µs', fmt: v => num(v, 0) }, y: { label: (cr.angleFrame === 'calibrated' ? 'calibrated' : 'unwrapped') + ' encoder angle, °', fmt: v => num(v, 0) } });
    } else chC.curve.update({ series: [], empty: 'Run a PWM to encoder curve experiment in section B' });
    if (run && run.telemetry && run.telemetry.length) {
      const T = run.telemetry;
      chC.enc.update({ series: [{ name: 'Encoder, unwrapped (meas)', color: 'var(--meas)', type: 'line', pts: T.map(p => [p[0] / 1000, p[2]]) }], x: { hideAxis: true }, y: { label: '°', fmt: v => num(v, 0) } });
      chC.pwm.update({ series: [{ name: 'PWM command (cmd)', color: 'var(--cmd)', type: 'step', pts: T.map(p => [p[0] / 1000, p[1]]) }], x: { label: 's from start', fmt: v => num(v, 0) }, y: { label: 'µs', fmt: v => num(v, 0) } });
    } else { chC.enc.update({ series: [], empty: 'No telemetry stored for this run' }); chC.pwm.update({ series: [], empty: '' }); }
  }
  function curveFinding(run) {
    const pairs = {};
    run.curve.forEach(p => { (pairs[p.pwmUs] ||= {})[p.direction] = p.angleDeg; });
    const gaps = Object.values(pairs).filter(p => p.lower != null && p.higher != null).map(p => Math.abs(p.lower - p.higher));
    const g = C.stats(gaps);
    return gaps.length ? `Direction-dependent offset (hysteresis plus backlash): mean <b>${deg(g.mean)}</b>, max <b>${deg(g.max)}</b> over ${gaps.length} PWM points.` : 'Curve recorded in one direction only.';
  }
  function curveTable(run) {
    const pairs = {};
    run.curve.forEach(p => { (pairs[p.pwmUs] ||= { pwm: p.pwmUs })[p.direction] = p.angleDeg; });
    return `<thead><tr><th class="n">PWM</th><th class="n">From below</th><th class="n">From above</th><th class="n">Difference</th></tr></thead><tbody>` +
      Object.values(pairs).sort((a, b) => a.pwm - b.pwm).map(p => `<tr><td class="n k-cmd">${us(p.pwm)}</td><td class="n k-meas">${deg(p.lower)}</td><td class="n k-meas">${deg(p.higher)}</td><td class="n k-calc">${p.lower != null && p.higher != null ? deg(p.higher - p.lower) : '—'}</td></tr>`).join('') + '</tbody>';
  }
  $('cRun').onchange = e => { RES.sel = e.target.value; renderResults(); };
  $('cMaxFail').oninput = $('cMaxSd').oninput = () => renderResults();
  $('cExport').onclick = () => { const r = S.experiments.find(x => x.id === RES.sel); if (r) copyText(JSON.stringify(r, null, 2), 'cFinding'); };
  $('cDelete').onclick = () => { S.experiments = S.experiments.filter(x => x.id !== RES.sel); RES.sel = null; saveAll(); renderResults(); };

  /* ---- D. Positioning algorithm ---- */
  const chD = { conv: mount($('chDConv')), pwm: mount($('chDPwm')) };
  const DFIELDS = [
    ['direction', 'Preferred approach', 'select', ['profile', 'auto', 'lower', 'higher']], ['distanceUs', 'Approach distance', 'µs'],
    ['gain', 'Correction gain', ''], ['maxCorrUs', 'Max correction per iteration', 'µs'], ['toleranceDeg', 'Position tolerance', '°'],
    ['driveMs', 'PWM drive duration', 'ms'], ['windowMs', 'Settling window', 'ms'], ['bandDeg', 'Settling band', '°'], ['timeoutMs', 'Motion timeout', 'ms'],
    ['maxRetries', 'Max retries', ''], ['minVerifiedMoveDeg', 'Min verified movement', '°'], ['maxNoMove', 'Stalls before fault', '']
  ];
  let DP = C.paramsFromProfile(profile());
  const DRUNS = [];
  function renderAlgo() {
    $('dForm').innerHTML = DFIELDS.map(([k, l, u, opts]) => `<label class="fld"><small>${l}</small>${u === 'select'
      ? `<select class="k-edit" data-k="${k}">${opts.map(o => `<option ${DP[k] === o ? 'selected' : ''} value="${o}">${o === 'profile' ? 'Per outlet, from profile' : o[0].toUpperCase() + o.slice(1)}</option>`).join('')}</select>`
      : `<span class="inp"><input class="k-edit num" data-k="${k}" type="number" step="any" value="${DP[k]}">${u ? `<span class="unit">${u}</span>` : ''}</span>`}</label>`).join('');
    $$('#dForm [data-k]').forEach(el => el.onchange = () => { const k = el.dataset.k; DP[k] = el.tagName === 'SELECT' ? el.value : +el.value; });
    $('dNoCal').hidden = !!S.cal;
    renderDRuns();
  }
  async function runPositioning(k, tok) {
    const run = { n: DRUNS.length + 1, outlet: k, iters: [], result: null };
    DRUNS.push(run); if (DRUNS.length > 12) DRUNS.shift();
    const res = await ctl.positionOutlet(k, S.cal, { ...DP, perOutletDirection: profile().approach.perOutletDirection },
      { learnedPwm: $('dLearned').checked ? (o => S.learned.outlets[o - 1]?.learnedPwmUs ?? null) : null, onIter: it => { run.iters.push(it); renderDRuns(); } }, tok);
    run.result = res; recordHistory('lab', res); saveAll(); renderDRuns();
    return res;
  }
  const needCal = () => { if (!S.cal) { msg('dMsg', 'No assembly calibration.', 'bad'); return true; } return false; };
  $('dRun').onclick = () => !needCal() && runTask('positioning', 'dMsg', async tok => { const r = await runPositioning(+$('dOutlet').value, tok); msg('dMsg', r.result === 'ok' ? `Outlet ${r.outlet} reached in ${r.attempts} iteration${r.attempts > 1 ? 's' : ''}.` : `Fault ${r.code}.`, r.result === 'ok' ? 'ok' : 'bad'); });
  $('dAll').onclick = () => !needCal() && runTask('positioning', 'dMsg', async tok => { const N = nOut(); let f = 0; for (let k = 1; k <= N; k++) if ((await runPositioning(k, tok)).result !== 'ok') f++; msg('dMsg', f ? `${f} of ${N} outlets faulted.` : `All ${N} outlets reached.`, f ? 'bad' : 'ok'); });
  $('dRand').onclick = () => !needCal() && runTask('positioning', 'dMsg', async tok => {
    let f = 0, a = 0, last = 0;
    for (let i = 0; i < 10; i++) { let k; do { k = 1 + Math.floor(Math.random() * nOut()); } while (k === last); last = k; const r = await runPositioning(k, tok); a += r.attempts; if (r.result !== 'ok') f++; }
    msg('dMsg', `10 runs: ${10 - f} succeeded, mean ${num(a / 10, 1)} iterations.`, f ? 'warn' : 'ok');
  });
  $('dCancel').onclick = () => ctl.cancel();
  $('dLoad').onclick = () => { DP = C.paramsFromProfile(profile()); renderAlgo(); msg('dMsg', 'Loaded from ' + profile().id + '.', 'ok'); };
  $('dToExp').onclick = () => useInExperimental(p => {
    p.approach.distanceUs = DP.distanceUs; p.approach.driveMs = DP.driveMs;
    if (DP.direction !== 'profile') p.approach.preferredDirection = DP.direction;
    Object.assign(p.settling, { windowMs: DP.windowMs, bandDeg: DP.bandDeg, timeoutMs: DP.timeoutMs });
    Object.assign(p.positioning, { toleranceDeg: DP.toleranceDeg, correctionGain: DP.gain, maxCorrectionUs: DP.maxCorrUs, maxRetries: DP.maxRetries, minVerifiedMoveDeg: DP.minVerifiedMoveDeg });
    p.safety.maxConsecutiveNoMove = DP.maxNoMove;
  }, 'algorithm parameters', 'dMsg');
  $('dQuickCal').onclick = () => runTask('bench calibration', 'dMsg', async tok => {
    const t = absTravel(); const o = moveOpts(); const eps = {};
    const N = profile().mechanics.outletCount;
    for (const [k, pwm, dir] of [[1, 650, 'higher'], [N, 2400, 'lower']]) {
      const a = await ctl.approach(pwm, dir, 100, t, o, tok);
      const e = a.final.end; eps[k] = { pwm, raw: e.raw, rawDeg: e.rawDeg, unwrapped: e.unwrapped, approach: dir };
    }
    S.cal = C.buildCalibration(eps[1], eps[N], profile(), SERIAL); S.cal.simulated = !sim.hw; S.cal.status = 'bench'; S.cal.travel.verified = false;
    C.store.set(C.STORE.assembly, S.cal); ctl.setState('idle'); renderLab(); msg('dMsg', 'Bench calibration recorded at nominal endpoints (not commissioned).', 'ok');
  });
  function renderDRuns() {
    const tol = DP.toleranceDeg;
    const cur = DRUNS[DRUNS.length - 1];
    $('dSum').textContent = cur ? `run ${cur.n}, outlet ${cur.outlet}${cur.result ? (cur.result.result === 'ok' ? ', converged' : ', ' + cur.result.code) : ''}` : '';
    chD.conv.update({ series: DRUNS.map((r, i) => ({ name: i === DRUNS.length - 1 ? `Run ${r.n} error (calc)` : '', color: i === DRUNS.length - 1 ? 'var(--meas)' : 'var(--line2)', type: 'line', dots: true, width: i === DRUNS.length - 1 ? 2 : 1, pts: r.iters.map(it => [it.i, it.errDeg]) })),
      x: { label: 'iteration', min: 0.8, max: Math.max(3, ...DRUNS.map(r => r.iters.length)) + 0.2, fmt: v => Number.isInteger(v) ? v : '' }, y: { label: 'error to target, °' },
      hlines: [{ y: tol, label: '+tolerance', color: 'var(--ok)' }, { y: -tol, label: '−tolerance', color: 'var(--ok)' }, { y: 0, color: 'var(--muted)', dash: '1 3' }], empty: 'Run the algorithm to see convergence' });
    chD.pwm.update({ series: cur ? [{ name: 'Approach target PWM (cmd)', color: 'var(--cmd)', type: 'line', dots: true, pts: cur.iters.map(it => [it.i, it.pwm]) }] : [],
      x: { label: 'iteration', min: 0.8, max: Math.max(3, ...DRUNS.map(r => r.iters.length)) + 0.2, fmt: v => Number.isInteger(v) ? v : '' }, y: { label: 'µs', fmt: v => num(v, 0) }, empty: '' });
    const rows = DRUNS.slice().reverse().flatMap(r => r.iters.map(it => ({ r, it })));
    $('dTable').innerHTML = `<thead><tr><th class="n">Run</th><th class="n">Outlet</th><th class="n">Iter</th><th>From</th><th class="n">Retreat</th><th class="n">Target PWM</th><th class="n">Target enc.</th><th class="n">Measured</th><th class="n">Error</th><th class="n">Approach move</th><th class="n">Settle</th><th class="n">Next correction</th><th>Status</th></tr></thead><tbody>` +
      (rows.length ? rows.map(({ r, it }) => `<tr><td class="n">${r.n}</td><td class="n">${r.outlet}</td><td class="n">${it.i}</td><td>${it.dir}</td><td class="n k-cmd">${us(it.retreatPwm)}</td><td class="n k-cmd">${us(it.pwm)}</td><td class="n k-calc">${deg(S.cal?.derivedTargets[r.outlet - 1].targetCalDeg)}</td><td class="n k-meas">${deg(it.measCalDeg)}</td><td class="n k-calc">${sgn(it.errDeg)}°</td><td class="n k-meas">${deg(it.movedDeg)}</td><td class="n">${it.settled ? ms(it.settleMs) : 'timeout'}</td><td class="n k-calc">${it.ok ? '—' : sgn(it.correctionUs, 0) + ' µs'}</td><td class="${it.ok ? 'ok' : !it.moved ? 'bad' : 'warn'}">${it.ok ? 'In tolerance' : !it.moved ? 'No movement' : 'Correct'}</td></tr>`).join('')
        : '<tr><td colspan="13" class="muted">No iterations yet.</td></tr>') + '</tbody>';
  }

  /* ---- E. Design profiles ---- */
  const EF = [
    ['Identity', [['designId', 'Mechanical design', 'text'], ['revision', 'Revision', 'text'], ['version', 'Profile version', 'text'], ['name', 'Name', 'text'], ['notes', 'Notes', 'text']]],
    ['Mechanics', [['mechanics.outletCount', 'Outlet count', 'num'], ['mechanics.nominalOutletAnglesDeg', 'Nominal outlet angles', 'list', '°'], ['mechanics.encoderGearRatio', 'Encoder gear ratio', 'num', ':1'], ['mechanics.encoderDirection', 'Encoder direction', 'num'], ['mechanics.servoPwmAbsMinUs', 'Servo PWM absolute min', 'num', 'µs'], ['mechanics.servoPwmAbsMaxUs', 'Servo PWM absolute max', 'num', 'µs'], ['mechanics.overtravelUs', 'Overtravel past endpoints', 'num', 'µs']]],
    ['Approach', [['approach.distanceUs', 'Standard approach distance', 'num', 'µs'], ['approach.preferredDirection', 'Preferred direction', 'sel', ['auto', 'lower', 'higher']], ['approach.perOutletDirection', 'Per-outlet direction', 'list'], ['approach.driveMs', 'PWM drive duration', 'num', 'ms']]],
    ['Settling', [['settling.windowMs', 'Settling window', 'num', 'ms'], ['settling.bandDeg', 'Settling band', 'num', '°'], ['settling.timeoutMs', 'Motion timeout', 'num', 'ms']]],
    ['Positioning', [['positioning.toleranceDeg', 'Position tolerance', 'num', '°'], ['positioning.correctionGain', 'Correction gain', 'num'], ['positioning.maxCorrectionUs', 'Max correction per iteration', 'num', 'µs'], ['positioning.maxRetries', 'Max retries', 'num'], ['positioning.minVerifiedMoveDeg', 'Min verified movement', 'num', '°']]],
    ['Commissioning', [['commissioning.verifyToleranceDeg', 'Verification tolerance', 'num', '°'], ['commissioning.spotCheckOutlet', 'Visual spot-check outlet', 'num'], ['commissioning.expectedSpanDeg', 'Expected encoder span', 'num', '°'], ['commissioning.spanToleranceDeg', 'Span tolerance', 'num', '°']]],
    ['Safety', [['safety.pumpInterlockDuringMotion', 'Pump interlock during motion', 'bool'], ['safety.maxConsecutiveNoMove', 'Stalls before fault', 'num'], ['safety.motionTimeoutMs', 'Motion timeout (safety)', 'num', 'ms'], ['safety.latchFaults', 'Latch faults', 'bool']]]
  ];
  const getP = (o, p) => p.split('.').reduce((a, k) => a?.[k], o);
  const setP = (o, p, v) => { const ks = p.split('.'); const last = ks.pop(); ks.reduce((a, k) => a[k], o)[last] = v; };
  const fmtV = v => Array.isArray(v) ? v.join(', ') : typeof v === 'boolean' ? (v ? 'yes' : 'no') : String(v ?? '—');
  const ED = { sel: null, cmp: '' };
  function renderProfiles() {
    if (!ED.sel || !S.profiles.find(p => p.id === ED.sel)) ED.sel = S.activeId;
    $('eList').innerHTML = `<thead><tr><th>Profile</th><th>Status</th><th>Created</th><th></th></tr></thead><tbody>` + S.profiles.map(p =>
      `<tr data-id="${esc(p.id)}" class="${p.id === ED.sel ? 'on' : ''}"><td class="mono">${esc(p.id)}</td><td class="${p.status === 'approved' ? 'ok' : 'warn'}">${p.status === 'approved' ? 'Approved default' : 'Experimental'}</td><td>${time(p.createdAt)}</td><td>${p.id === S.activeId ? '<b>Active</b>' : ''}</td></tr>`).join('') + '</tbody>';
    $$('#eList tbody tr').forEach(tr => tr.onclick = () => { ED.sel = tr.dataset.id; renderProfiles(); });
    const p = S.profiles.find(x => x.id === ED.sel);
    $('eCmp').innerHTML = '<option value="">Nothing</option>' + S.profiles.filter(x => x.id !== p.id).map(x => `<option value="${esc(x.id)}" ${x.id === ED.cmp ? 'selected' : ''}>${esc(x.id)}</option>`).join('');
    const q = S.profiles.find(x => x.id === ED.cmp);
    const ro = p.status === 'approved';
    $('eTitle').textContent = p.id;
    $('eBanner').innerHTML = ro ? '<div class="banner info">Approved design default. Read only: duplicate it to experiment, then approve the experiment as a new version.</div>'
      : `<div class="banner info" style="border-color:var(--warn);color:var(--warn)">Experimental parameters. ${p.id === S.activeId ? 'This profile is ACTIVE: commissioning uses it.' : 'Not used by commissioning unless set active.'}</div>`;
    let h = `<thead><tr><th>Parameter</th><th>Value</th>${q ? `<th>${esc(q.id)}</th>` : ''}</tr></thead><tbody>`;
    for (const [g, fs] of EF) {
      h += `<tr class="grp"><td colspan="${q ? 3 : 2}">${g}</td></tr>`;
      for (const [path, label, type, extra] of fs) {
        const v = getP(p, path); const ov = q ? getP(q, path) : undefined;
        const diff = q && JSON.stringify(v) !== JSON.stringify(ov);
        const unit = typeof extra === 'string' ? `<span class="unit"> ${extra}</span>` : '';
        let cell;
        if (ro) cell = `<span class="mono">${esc(fmtV(v))}</span>${unit}`;
        else if (type === 'sel') cell = `<select class="k-edit" data-p="${path}" data-t="sel">${extra.map(o => `<option ${o === v ? 'selected' : ''}>${o}</option>`).join('')}</select>`;
        else if (type === 'bool') cell = `<select class="k-edit" data-p="${path}" data-t="bool"><option value="true" ${v ? 'selected' : ''}>yes</option><option value="false" ${!v ? 'selected' : ''}>no</option></select>`;
        else cell = `<input class="k-edit ${type === 'num' ? 'num' : ''}" data-p="${path}" data-t="${type}" value="${esc(fmtV(v))}">${unit}`;
        h += `<tr><td>${label}</td><td class="${diff ? 'diff' : ''}">${cell}</td>${q ? `<td class="mono ${diff ? 'diff' : ''}">${esc(fmtV(ov))}</td>` : ''}</tr>`;
      }
    }
    $('eEdit').innerHTML = h + '</tbody>';
    $('eSave').disabled = ro; $('ePromote').disabled = !!ro; $('eDel').disabled = p.id === S.activeId;
  }
  $('eCmp').onchange = e => { ED.cmp = e.target.value; renderProfiles(); };
  $('eSave').onclick = () => {
    const p = S.profiles.find(x => x.id === ED.sel); if (p.status === 'approved') return;
    const errs = [];
    $$('#eEdit [data-p]').forEach(el => {
      const t = el.dataset.t; let v = el.value;
      if (t === 'num') { v = +v; if (!isFinite(v)) errs.push(el.dataset.p); }
      else if (t === 'bool') v = v === 'true';
      else if (t === 'list') { const parts = v.split(/[,\s]+/).filter(Boolean); v = parts.every(x => isFinite(+x)) ? parts.map(Number) : parts; }
      setP(p, el.dataset.p, v);
    });
    if (errs.length) { msg('eMsg', 'Not a number: ' + errs.join(', '), 'bad'); return; }
    const bad = C.profileProblem(p);
    saveAll(); renderProfiles(); msg('eMsg', bad ? 'Saved, but this profile cannot drive a valve yet: ' + bad : 'Saved.', bad ? 'warn' : 'ok');
  };
  function dupExperimental(src) {
    const c = JSON.parse(JSON.stringify(src));
    const base = src.version.replace(/-exp.*$/, '');
    const [ma, mi] = base.split('.').map(Number);
    let v = `${ma}.${mi + 1}.0-exp`; let i = 2;
    while (S.profiles.some(p => p.version === v)) v = `${ma}.${mi + 1}.0-exp${i++}`;
    Object.assign(c, { version: v, id: `${src.designId}-${src.revision}@${v}`, status: 'experimental', createdAt: new Date().toISOString(), notes: 'Derived from ' + src.id });
    S.profiles.push(c); saveAll(); return c;
  }
  // Apply a change to an experimental profile (the selected/active one if experimental, else a new duplicate).
  function useInExperimental(fn, what, msgId) {
    let p = profile();
    if (p.status !== 'experimental') p = S.profiles.slice().reverse().find(x => x.status === 'experimental') || dupExperimental(p);
    fn(p); saveAll(); msg(msgId === 'cFinding' ? 'bMsg' : msgId, `Updated ${what} in ${p.id}.`, 'ok');
    if (msgId === 'cFinding') $('cFinding').insertAdjacentHTML('beforeend', ` <span class="inline-msg ok">Saved to ${esc(p.id)}.</span>`);
  }
  $('eDup').onclick = () => { const c = dupExperimental(S.profiles.find(x => x.id === ED.sel)); ED.sel = c.id; renderProfiles(); msg('eMsg', 'Created ' + c.id, 'ok'); };
  $('eActive').onclick = () => { S.activeId = ED.sel; saveAll(); DP = C.paramsFromProfile(profile()); renderProfiles(); renderLab(); msg('eMsg', profile().status === 'experimental' ? 'Active profile is experimental: commissioning will use unapproved parameters.' : 'Active profile set.', profile().status === 'experimental' ? 'warn' : 'ok'); };
  $('ePromote').onclick = () => {
    const src = S.profiles.find(x => x.id === ED.sel);
    const c = JSON.parse(JSON.stringify(src));
    const approved = S.profiles.filter(p => p.status === 'approved' && p.designId === src.designId).map(p => p.version.split('.').map(Number));
    const top = approved.sort((a, b) => b[0] - a[0] || b[1] - a[1])[0] || [1, 0];
    const v = `${top[0]}.${top[1] + 1}.0`;
    Object.assign(c, { version: v, id: `${src.designId}-${src.revision}@${v}`, status: 'approved', createdAt: new Date().toISOString(), approvedFrom: src.id });
    S.profiles.push(c); ED.sel = c.id; saveAll(); renderProfiles(); msg('eMsg', `Approved as ${c.id}. Set it active to use it in commissioning.`, 'ok');
  };
  $('eDel').onclick = () => {
    const p = S.profiles.find(x => x.id === ED.sel);
    if (p.id === S.activeId) return;
    if (p.status === 'approved' && S.profiles.filter(x => x.status === 'approved').length < 2) { msg('eMsg', 'Keep at least one approved profile.', 'bad'); return; }
    S.profiles = S.profiles.filter(x => x !== p); ED.sel = S.activeId; saveAll(); renderProfiles(); msg('eMsg', 'Deleted ' + p.id, 'ok');
  };
  $('eCopy').onclick = () => copyText(JSON.stringify(S.profiles.find(x => x.id === ED.sel), null, 2), 'eMsg');
  $('eDl').onclick = () => { const p = S.profiles.find(x => x.id === ED.sel); download(p.id.replace(/[^\w.-]+/g, '_') + '.json', p, 'eMsg'); };
  $('eImportBtn').onclick = () => {
    try {
      const p = JSON.parse($('eImport').value);
      if (p.schema !== 'hy.design-profile/1' || !p.id || !p.mechanics || !p.approach) throw new Error('Not a hy.design-profile/1 document');
      if (S.profiles.some(x => x.id === p.id)) throw new Error('A profile with id ' + p.id + ' already exists');
      p.status = 'experimental'; S.profiles.push(p); ED.sel = p.id; saveAll(); renderProfiles(); msg('eMsg', 'Imported as experimental.', 'ok'); $('eImport').value = '';
    } catch (e) { msg('eMsg', 'Import failed: ' + e.message, 'bad'); }
  };

  /* ============================ 3. CONTROLLER DIAGNOSTICS ============================ */
  function renderDiag() {
    const p = profile(); const cal = S.cal;
    $('gId').innerHTML = `<dt>Serial number</dt><dd>${SERIAL}</dd><dt>Firmware</dt><dd>${fwName()}</dd><dt>Hardware</dt><dd>ESP32-S3 · AS5600 · PWM servo</dd>
      <dt>Mechanical design</dt><dd>${esc(p.designId)} rev ${esc(p.revision)}</dd><dt>Active design profile</dt><dd>${esc(p.id)} (${p.status})</dd>
      <dt>Link</dt><dd>${isOpen() ? (sim.hw ? 'USB, native Serial/JTAG (' + fwName().replace(' (USB)', '') + ')' : 'USB, simulated /dev/ttyACM0') : 'Disconnected'}</dd><dt>Encoder</dt><dd>${!isOpen() ? '—' : sim.connected ? 'Answering' : esc(valveBlocked())}</dd><dt>Pump</dt><dd>${!isOpen() ? '—' : sim.pump.supported ? 'GPIO7, refused while the servo pulse is on' : 'Not on this controller'}</dd>
      <dt>${sim.hw ? 'Hardware' : 'Simulated assembly'}</dt><dd>${esc(assemblyLabel())}</dd>`;
    $('gDesign').innerHTML = `<dt>Profile</dt><dd>${esc(p.id)}</dd><dt>Status</dt><dd>${p.status}</dd><dt>Outlets</dt><dd>${p.mechanics.outletCount} at ${p.mechanics.nominalOutletAnglesDeg.join(', ')}°</dd>
      <dt>Approach</dt><dd>${p.approach.distanceUs} µs, ${p.approach.preferredDirection} (${p.approach.perOutletDirection.join(', ')})</dd>
      <dt>Settling</dt><dd>${p.settling.windowMs} ms within ${p.settling.bandDeg}°, timeout ${p.settling.timeoutMs} ms</dd>
      <dt>Positioning</dt><dd>±${p.positioning.toleranceDeg}°, gain ${p.positioning.correctionGain}, max ${p.positioning.maxCorrectionUs} µs, ${p.positioning.maxRetries} retries</dd>`;
    $('gAsm').innerHTML = !cal ? '<p class="muted">No assembly calibration stored. Run Product commissioning.</p>' :
      `<dl class="kv"><dt>Status</dt><dd class="${cal.status === 'commissioned' ? 'ok' : 'bad'}">${esc(cal.status)}${cal.savedAt ? ', saved ' + time(cal.savedAt) : ''}</dd>
      <dt>Outlet 1 endpoint</dt><dd class="k-cmd">${us(cal.endpoints.outlet1.pwmUs)} · raw ${cal.endpoints.outlet1.rawCount} (${deg(cal.endpoints.outlet1.rawDeg)}) · ${esc(cal.endpoints.outlet1.approach)}</dd>
      <dt>Outlet ${cal.endpoints.last.outlet} endpoint</dt><dd class="k-cmd">${us(cal.endpoints.last.pwmUs)} · raw ${cal.endpoints.last.rawCount} (${deg(cal.endpoints.last.rawDeg)}) · ${esc(cal.endpoints.last.approach)}</dd>
      <dt>Encoder span</dt><dd class="k-meas">${deg(cal.spanDeg)}, direction ${cal.encoder.direction > 0 ? '+1' : '−1'}</dd>
      <dt>Verified travel</dt><dd>${cal.travel.minPwmUs}–${cal.travel.maxPwmUs} µs${cal.travel.verified ? '' : ' (not verified)'}</dd>
      <dt>Verification</dt><dd>${cal.verification ? cal.verification.result + ', ' + time(cal.verification.at) + (cal.verification.visualCheck ? ', visual ' + cal.verification.visualCheck.result : '') : 'not run'}</dd></dl>`;
    $('gLearned').innerHTML = `<thead><tr><th>Outlet</th><th class="n">Linear estimate</th><th class="n">Verified PWM</th><th class="n">Learned PWM</th><th class="n">Learned − estimate</th><th class="n">Samples</th><th class="n">Mean attempts</th><th class="n">Last error</th><th class="n">Success rate</th></tr></thead><tbody>` +
      S.learned.outlets.map(o => {
        const est = cal && cal.derivedTargets[o.outlet - 1] ? cal.derivedTargets[o.outlet - 1].pwmEstimateUs : null;
        const ver = cal?.verification?.outlets?.[o.outlet - 1];
        const tot = o.successes + o.faults;
        return `<tr><td>${o.outlet}</td><td class="n k-calc">${us(est)}</td><td class="n k-cmd">${ver ? us(ver.finalPwmUs) : '—'}</td><td class="n k-cmd">${us(o.learnedPwmUs)}</td><td class="n k-calc">${o.learnedPwmUs != null && est != null ? sgn(o.learnedPwmUs - est, 0) + ' µs' : '—'}</td><td class="n">${o.samples}</td><td class="n">${o.meanAttempts == null ? '—' : num(o.meanAttempts, 2)}</td><td class="n k-meas">${o.lastErrorDeg == null ? '—' : sgn(o.lastErrorDeg) + '°'}</td><td class="n">${tot ? pct(o.successes / tot) : '—'}</td></tr>`;
      }).join('') + '</tbody>';
    const R = S.learned.reliability;
    $('gRel').innerHTML = `<dt>Moves</dt><dd>${R.moves}</dd><dt>Successes</dt><dd>${R.successes}</dd><dt>Faults</dt><dd>${R.faults}</dd><dt>First-try success</dt><dd>${R.successes ? pct(R.firstTrySuccesses / R.successes) : '—'}</dd>`;
    const H = S.history.slice(-60).reverse();
    $('gHist').innerHTML = `<thead><tr><th>Time</th><th>Source</th><th class="n">Outlet</th><th>Result</th><th class="n">Attempts</th><th class="n">Start PWM</th><th class="n">Final PWM</th><th class="n">Final error</th><th class="n">Duration</th></tr></thead><tbody>` +
      (H.length ? H.map(h => `<tr><td>${time(h.at)}</td><td>${h.source}</td><td class="n">${h.outlet}</td><td class="${h.result === 'ok' ? 'ok' : 'bad'}">${h.result === 'ok' ? 'OK' : esc(h.code)}</td><td class="n">${h.attempts}</td><td class="n k-cmd">${us(h.startPwmUs)}</td><td class="n k-cmd">${us(h.finalPwmUs)}</td><td class="n k-calc">${sgn(h.finalErrorDeg)}°</td><td class="n">${ms(h.durationMs)}</td></tr>`).join('') : '<tr><td colspan="9" class="muted">No positioning yet.</td></tr>') + '</tbody>';
    const F = S.faults.slice(-40).reverse();
    $('gFaults').innerHTML = `<thead><tr><th>Time</th><th>Code</th><th>Source</th><th>Detail</th></tr></thead><tbody>` +
      (F.length ? F.map(f => `<tr><td>${time(f.at)}</td><td class="bad">${esc(f.code)}</td><td>${esc(f.source)}</td><td>${esc(f.message)}</td></tr>`).join('') : '<tr><td colspan="4" class="muted">No faults recorded.</td></tr>') + '</tbody>';
    $('gCalMsg').textContent = sim.hw ? (isOpen() ? calNote : 'Connect to read the controller calibration.') : '';
    renderEncHealth(); renderPump(); renderDoses(); renderLog(); renderJson();
  }
  const calBtn = fn => async () => {
    if (!sim.hw || !isOpen()) { calNote = 'Connect the controller first.'; renderDiag(); return; }
    if (!sim.valveCapable) { calNote = 'This controller has no valve (WT1 weighing board).'; renderDiag(); return; }
    if (S.busy) { calNote = `Busy: ${S.busy} is running.`; renderDiag(); return; }
    await fn(); renderAll();
  };
  $('gCalRead').onclick = calBtn(() => syncFromController());
  $('gCalWrite').onclick = calBtn(async () => {
    if (!S.cal) { calNote = 'No calibration in this browser to write. Run Product commissioning.'; return; }
    S.cal.savedAt = S.cal.savedAt || new Date().toISOString();
    await writeToController(S.cal);
  });
  $('gCalClear').onclick = calBtn(async () => {
    if (!confirm('Erase the calibration stored in the controller? The browser copy is kept.')) return;
    sim.disablePwm('clearing calibration');
    const r = await USBHW.calClear();
    calNote = r === 'CAL_CLEARED' ? 'Controller calibration erased. The browser copy is kept.' : `Controller did not erase the calibration (${r}).`;
  });
  function renderEncHealth() {
    if (!sim.connected) { $('gEnc').innerHTML = `<dt>Status</dt><dd>${isOpen() ? esc(valveBlocked()) : 'Not connected'}</dd>`; return; }
    const e = sim.encoderState();
    if (!e) { $('gEnc').innerHTML = '<dt>Status</dt><dd>Waiting for readings</dd>'; return; }
    const tail = sim.telemetry.slice(-50).map(p => p.enc);
    const noise = C.stats(tail).sd;
    const still = tail.length > 10 && Math.max(...tail) - Math.min(...tail) < 1;
    $('gEnc').innerHTML = `<dt>Magnet</dt><dd class="${e.magnet === 'ok' ? 'ok' : 'bad'}">${e.magnet === 'ok' ? 'Detected, field in range (MD)' : 'Weak field (ML)'}</dd>
      <dt>AGC</dt><dd>${e.agc} of 255</dd><dt>Magnitude</dt><dd>${e.magnitude ?? '—'}</dd><dt>Raw count</dt><dd class="k-meas">${e.raw} (${deg(e.rawDeg)})</dd>
      <dt>Noise, 1 s</dt><dd class="${still && noise > 0.15 ? 'bad' : ''}">${still ? 'σ ' + deg(noise, 3) : 'moving'}</dd><dt>Resolution</dt><dd>12-bit, 0.088° per count</dd>`;
  }
  let logQueued = false;
  const queueLog = () => { if (!logQueued) { logQueued = true; setTimeout(() => { logQueued = false; renderLog(); }, 250); } };
  function renderLog() {
    const showEnc = $('gLogEnc').checked;
    const L = sim.serialLog.filter(l => showEnc || !/^ENC/.test(l.text)).slice(-300);
    const el = $('gLog'); const atEnd = el.scrollTop + el.clientHeight >= el.scrollHeight - 20;
    el.innerHTML = L.map(l => `<span class="${l.dir}">${(l.t / 1000).toFixed(2).padStart(9)}  ${l.dir === 'tx' ? '>' : l.dir === 'rx' ? '<' : '#'} ${esc(l.text)}</span>`).join('\n') || 'No serial traffic. Connect the controller.';
    if (atEnd) el.scrollTop = el.scrollHeight;
  }
  $('gLogEnc').onchange = renderLog;
  $('gLogClear').onclick = () => { sim.serialLog.length = 0; renderLog(); };
  $('gLogCopy').onclick = () => copyText(sim.serialLog.map(l => `${(l.t / 1000).toFixed(3)} ${l.dir} ${l.text}`).join('\n'), 'gJsonMsg');
  let JSEL = 'design';
  const snapshot = () => ({ schema: 'hy.controller-snapshot/1', exportedAt: new Date().toISOString(), simulated: !sim.hw,
    controller: { serial: SERIAL, firmware: fwName(), hardware: 'ESP32-S3', simVariant: sim.hw ? null : sim.variantKey },
    designProfile: profile(), assemblyCalibration: S.cal, learnedOperational: S.learned, positioningHistory: S.history.slice(-50), faultHistory: S.faults.slice(-50), doseTests: S.doses.slice(-50) });
  const jsonFor = k => k === 'design' ? profile() : k === 'assembly' ? S.cal : k === 'learned' ? S.learned : snapshot();
  function renderJson() { $('gJson').textContent = JSON.stringify(jsonFor(JSEL), null, 2) || 'null'; }
  $$('#gJsonSel button').forEach(b => b.onclick = () => { JSEL = b.dataset.j; $$('#gJsonSel button').forEach(x => x.classList.toggle('on', x === b)); renderJson(); });
  $('gJsonCopy').onclick = () => copyText($('gJson').textContent, 'gJsonMsg');
  $('gJsonDl').onclick = () => download(`${SERIAL}-${JSEL}.json`, jsonFor(JSEL), 'gJsonMsg');
  $('gClearCal').onclick = () => { S.cal = null; C.store.del(C.STORE.assembly); renderDiag(); };
  $('gResetL').onclick = () => { S.learned = C.emptyLearned(SERIAL); saveAll(); renderDiag(); };
  $('gClearF').onclick = () => { S.faults = []; saveAll(); renderDiag(); };
  $('gCycles').onclick = () => {
    if (!S.cal) { msg('gMsg', 'Commission the controller first.', 'bad'); return; }
    if (S.cal.status === 'exception') { msg('gMsg', 'This assembly is flagged as an exception and is not released for operation.', 'bad'); return; }
    runTask('watering cycles', 'gMsg', async tok => {
      const P = C.paramsFromProfile(profile()); let last = 0, att = 0, f = 0;
      for (let i = 1; i <= 10; i++) {
        let k; do { k = 1 + Math.floor(Math.random() * nOut()); } while (k === last); last = k;
        msg('gMsg', `Cycle ${i} of 10: selecting outlet ${k}`);
        const r = await ctl.positionOutlet(k, S.cal, P, { learnedPwm: o => pwmFor(o) }, tok);
        att += r.attempts; if (r.result !== 'ok') f++;
        C.learnFrom(S.learned, r); recordHistory('operation', r); saveAll();
        if (r.result === 'ok') { sim.log('sys', `cycle ${i}: outlet ${k} verified (no dose in this test; use Outlet dose test)`); }
        else break;
        renderDiag();
      }
      ctl.setState(f ? 'fault' : 'verified');
      msg('gMsg', f ? 'Stopped on a positioning fault.' : `10 cycles, mean ${num(att / 10, 1)} attempts per selection.`, f ? 'bad' : 'ok');
      renderDiag();
    });
  };

  /* ---------------- pump channel (VC2) ---------------- */
  const PUMP_TXT = { steady: 'On', tone: 'Tone' };
  const pumpLeft = p => Math.max(0, p.ms - (sim.clock.t - p.startedAt));
  function pumpHeader() {
    const p = sim.pump, w = $('hPumpWrap');
    let txt = 'Off', st = 'off';
    if (!isOpen()) txt = '—';
    else if (!p.supported) { txt = 'None'; st = 'na'; }
    else if (p.mode !== 'off') { txt = `${PUMP_TXT[p.mode]}${p.mode === 'tone' ? ' ' + p.hz + ' Hz' : ''} · ${num(pumpLeft(p) / 1000, 1)} s`; st = 'on'; }
    $('hPump').textContent = txt; w.dataset.s = st;
  }
  function renderPump() {
    const p = sim.pump;
    $$('[data-pump=tone]').forEach(el => { el.hidden = $('pMode').value !== 'tone'; });
    if (!isOpen()) { $('pState').innerHTML = '<dt>Status</dt><dd>Not connected</dd>'; return; }
    if (!p.supported) { $('pState').innerHTML = '<dt>Status</dt><dd class="bad">This controller has no pump channel (VC2 and VC3 have one).</dd>'; return; }
    $('pState').innerHTML = `<dt>Output</dt><dd class="${p.mode !== 'off' ? 'k-cmd' : ''}">${p.mode === 'off' ? 'Off' : PUMP_TXT[p.mode] + (p.mode === 'tone' ? ', ' + p.hz + ' Hz' : '')}</dd>
      <dt>Time left</dt><dd>${p.mode === 'off' ? '—' : ms(pumpLeft(p))}</dd><dt>Last stop</dt><dd>${esc(STOP_TXT[p.lastStop] || p.lastStop)}</dd>
      <dt>Runs this session</dt><dd>${p.runs}</dd><dt>Servo pulse</dt><dd class="${sim.pwmEnabled ? 'bad' : ''}">${sim.pwmEnabled ? 'On, pump refused' : 'Off'}</dd>`;
  }
  const STOP_TXT = { NONE: 'None yet', DONE: 'Run time reached', CMD: 'Stopped by command', LEASE: 'Browser stopped responding', MOTION: 'Move requested while pumping', RESET: 'Controller reset', LINK_CLOSED: 'USB link closed' };
  const PUMP_ERR = { SERVO_ACTIVE: 'the servo pulse is on. Disable PWM first.', PUMP_ACTIVE: 'the pump is already running.', INVALID_DURATION: 'run time must be 50 to 30000 ms.',
    INVALID_TONE: 'tone must be 100 to 5000 Hz.', UNSUPPORTED: 'this firmware has no pump channel. Flash VC2.', LINK_LOST: 'the link is down.', TIMEOUT: 'the controller did not answer.' };
  const pumpCfg = () => ({ mode: $('pMode').value === 'tone' ? 'tone' : 'steady', hz: Math.round(+$('pHz').value), ms: Math.round(+$('pMs').value) });
  $('pMode').onchange = renderPump;
  $('pRun').onclick = async () => {
    if (!isOpen()) { msg('pMsg', 'Connect the controller first.', 'bad'); return; }
    if (S.busy) { msg('pMsg', `Busy: ${S.busy} is running.`, 'warn'); return; }
    const c = pumpCfg();
    const r = await sim.pumpStart(c.mode, c.hz, c.ms);
    msg('pMsg', r === 'PUMP_ON' ? `Running for ${c.ms} ms.` : `Refused: ${PUMP_ERR[r] || r}`, r === 'PUMP_ON' ? 'ok' : 'bad');
    renderPump();
  };
  $('pStop').onclick = async () => { if (!isOpen()) return; await sim.pumpStop(); msg('pMsg', 'Pump stopped.'); renderPump(); };

  /* ---- Outlet dose test: seat by encoder, servo off, pump, re-check ----
     Answers the open TODO "position during pumping": how far does the valve
     drift while the pump runs with the servo pulse off? */
  const OUTLET_HZ = [1047, 1319, 1568, 2093, 2637];   // C6 E6 G6 C7 E7: one pitch per outlet
  async function meanAngle(windowMs, tok) {
    const a = []; const t0 = sim.clock.t;
    while (sim.clock.t - t0 < windowMs) { ctl.check(tok); a.push(C.calAngle(sim.encoderState().rawDeg, S.cal)); await sim.clock.sleep(20); }
    return C.stats(a).mean;
  }
  async function doseOutlet(k, tok) {
    const c = pumpCfg(), doseMs = Math.round(+$('dsMs').value), releaseMs = Math.round(+$('dsRelease').value), tol = +$('dsTol').value;
    if (c.mode === 'tone' && $('dsPitch').checked) c.hz = OUTLET_HZ[(k - 1) % OUTLET_HZ.length];
    const row = { at: new Date().toISOString(), outlet: k, mode: c.mode, hz: c.mode === 'tone' ? c.hz : null, doseMs, releaseMs, simulated: !sim.hw };
    msg('dsMsg', `Outlet ${k}: seating by encoder`);
    const P = C.paramsFromProfile(profile());
    const r = await ctl.positionOutlet(k, S.cal, P, { learnedPwm: o => pwmFor(o) }, tok);
    C.learnFrom(S.learned, r); recordHistory('dose test', r);
    Object.assign(row, { position: r.result, positionCode: r.code, attempts: r.attempts, seatErrorDeg: +r.finalErrDeg.toFixed(3), targetDeg: r.targetCalDeg });
    if (r.result !== 'ok') { row.result = 'not seated'; return row; }
    sim.disablePwm('pump interlock: servo off before dosing'); ctl.setState('disabled');
    msg('dsMsg', `Outlet ${k}: servo off, waiting ${releaseMs} ms`);
    await sim.clock.sleep(releaseMs); ctl.check(tok);
    const before = await meanAngle(200, tok);
    const ack = await sim.pumpStart(c.mode, c.hz, doseMs);
    if (ack !== 'PUMP_ON') { row.result = 'pump refused'; row.pumpAck = ack; return row; }
    msg('dsMsg', `Outlet ${k}: pumping ${doseMs} ms`);
    let lo = before, hi = before; const t0 = sim.clock.t;
    try {
      while (sim.pump.mode !== 'off' && sim.clock.t - t0 < doseMs + 1500) {
        await sim.clock.sleep(20); ctl.check(tok);
        const a = C.calAngle(sim.encoderState().rawDeg, S.cal); lo = Math.min(lo, a); hi = Math.max(hi, a);
      }
    } finally { if (sim.pump.mode !== 'off') await sim.pumpStop(); }
    row.pumpedMs = Math.round(sim.clock.t - t0); row.stop = sim.pump.lastStop;
    await sim.clock.sleep(300);
    const after = await meanAngle(200, tok);
    Object.assign(row, { beforeDeg: +before.toFixed(3), afterDeg: +after.toFixed(3), driftDeg: +(after - before).toFixed(3),
      excursionDeg: +Math.max(hi - before, before - lo).toFixed(3), errorAfterDeg: +(after - r.targetCalDeg).toFixed(3), toleranceDeg: tol });
    row.result = row.stop !== 'DONE' ? 'stopped early' : Math.abs(row.driftDeg) > tol ? 'drifted' : 'ok';
    return row;
  }
  function doseGuard() {
    if (!S.cal) { msg('dsMsg', 'Commission the controller first.', 'bad'); return false; }
    if (S.cal.status === 'exception') { msg('dsMsg', 'This assembly is flagged as an exception.', 'bad'); return false; }
    if (isOpen() && !sim.pump.supported) { msg('dsMsg', 'This controller has no pump channel (VC2 and VC3 have one).', 'bad'); return false; }
    return true;
  }
  async function runDoses(outlets) {
    if (!doseGuard()) return;
    await runTask(outlets.length > 1 ? 'dry-run cycle' : 'dose test', 'dsMsg', async tok => {
      let bad = 0;
      for (const k of outlets) {
        const row = await doseOutlet(k, tok);
        S.doses.push(row); saveAll(); renderDoses();
        if (row.result !== 'ok') { bad++; if (row.result !== 'drifted') break; }
      }
      ctl.setState(sim.pwmEnabled ? 'idle' : 'disabled');
      const last = S.doses[S.doses.length - 1];
      msg('dsMsg', !bad ? `${outlets.length === 1 ? 'Outlet ' + outlets[0] : 'All ' + outlets.length + ' outlets'} dosed, drift within ${$('dsTol').value}°.`
        : `${bad} of ${outlets.length} dose${outlets.length > 1 ? 's' : ''} not OK. Last: outlet ${last.outlet}, ${last.result}.`, bad ? 'bad' : 'ok');
      renderDiag();
    });
  }
  $('dsRun').onclick = () => runDoses([+$('dsOutlet').value]);
  $('dsCycle').onclick = () => runDoses(outlets());
  $('dsCancel').onclick = () => { ctl.cancel(); if (sim.connected && sim.pump.mode !== 'off') sim.pumpStop(); };
  const DOSE_COLS = ['at', 'outlet', 'mode', 'hz', 'doseMs', 'position', 'attempts', 'seatErrorDeg', 'beforeDeg', 'afterDeg', 'driftDeg', 'excursionDeg', 'errorAfterDeg', 'pumpedMs', 'stop', 'result', 'simulated'];
  function renderDoses() {
    const R = S.doses.slice(-40).reverse();
    $('dsTable').innerHTML = `<thead><tr><th>Time</th><th class="n">Outlet</th><th>Output</th><th class="n">Seat error</th><th class="n">Before</th><th class="n">After</th><th class="n">Drift</th><th class="n">Peak excursion</th><th class="n">Pumped</th><th>Stop</th><th>Result</th></tr></thead><tbody>` +
      (R.length ? R.map(d => `<tr><td>${time(d.at)}</td><td class="n">${d.outlet}</td><td>${d.mode === 'tone' ? 'Tone ' + d.hz + ' Hz' : 'Steady'}</td><td class="n k-calc">${d.seatErrorDeg == null ? '—' : sgn(d.seatErrorDeg) + '°'}</td>
        <td class="n k-meas">${deg(d.beforeDeg)}</td><td class="n k-meas">${deg(d.afterDeg)}</td><td class="n k-calc">${d.driftDeg == null ? '—' : sgn(d.driftDeg) + '°'}</td><td class="n k-calc">${deg(d.excursionDeg)}</td>
        <td class="n">${ms(d.pumpedMs)}</td><td>${esc(d.stop || d.pumpAck || '—')}</td><td class="${d.result === 'ok' ? 'ok' : 'bad'}">${esc(d.result)}</td></tr>`).join('')
        : '<tr><td colspan="11" class="muted">No doses yet.</td></tr>') + '</tbody>';
  }
  $('dsCopy').onclick = () => copyText([DOSE_COLS.join(','), ...S.doses.map(d => DOSE_COLS.map(c => d[c] ?? '').join(','))].join('\n'), 'dsMsg');
  $('dsClear').onclick = () => { S.doses = []; saveAll(); renderDoses(); };

  /* ---------------- export helpers ---------------- */
  function copyText(t, msgId) {
    const done = ok => msg(msgId === 'cFinding' ? 'bMsg' : msgId, ok ? 'Copied to clipboard.' : 'Copy was blocked; select the text and copy it manually.', ok ? 'ok' : 'warn');
    try { navigator.clipboard.writeText(t).then(() => done(true), () => done(false)); } catch (e) { done(false); }
  }
  function download(name, obj, msgId) {
    try {
      const url = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' }));
      const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      msg(msgId, `Download started: ${name}. If nothing downloads (some embedded viewers block it), use Copy.`, 'ok');
    } catch (e) { msg(msgId, 'Download blocked here; use Copy.', 'warn'); }
  }

  /* Outlet pickers and labels follow the valve in use. */
  function syncOutletLists() {
    const ks = outlets();
    for (const id of ['dOutlet', 'dsOutlet']) {
      const el = $(id); if (!el) continue;
      const cur = +el.value;
      if (el.options.length !== ks.length) el.innerHTML = ks.map(k => `<option>${k}</option>`).join('');
      el.value = ks.includes(cur) ? cur : Math.ceil(ks.length / 2);
    }
    const c = $('dsCycle'); if (c) c.textContent = `Dry-run cycle, outlets 1 to ${ks.length}`;
  }
  /* ---------------- boot ---------------- */
  function renderAll() {
    syncOutletLists();
    if (S.view === 'commission') { setStep(CS.step); }
    if (S.view === 'lab') renderLab();
    if (S.view === 'diagnostics') renderDiag();
  }
  applyMode();
  syncOutletLists();
  ctl.setState('disconnected');
  updateBusy();
  route();
  requestAnimationFrame(frame);
  // Test hook for automated checks (no effect on the UI).
  window.__bench = { sim, ctl, S, CS, SIMHW, USBHW };
}
