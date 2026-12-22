/* ==========================================================================
   HomeYantric Calibration Bench — CONTROLLER LOGIC (portable to firmware)
   --------------------------------------------------------------------------
   This file holds the logic that is intended to be ported to the ESP32
   firmware: calibrated-frame encoder maths, derived outlet targets, the
   standardised approach move, settle detection, and the iterative
   encoder-verified positioning algorithm. It talks to the hardware only
   through a small interface (setPwm, disablePwm, readEncoder, clock.sleep),
   which the simulator implements.
   ========================================================================== */
(function (global) {
  'use strict';
  const { mod } = global.HYSim;

  const STORE = {
    profiles: 'hy.bench.v1.designProfiles',
    activeProfile: 'hy.bench.v1.activeProfileId',
    assembly: 'hy.bench.v1.assemblyCalibration',
    learned: 'hy.bench.v1.learnedData',
    experiments: 'hy.bench.v1.experiments',
    history: 'hy.bench.v1.positioningHistory',
    faults: 'hy.bench.v1.faultHistory',
    observations: 'hy.bench.v1.observations',
    doses: 'hy.bench.v1.doseTests'
  };
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } }
  };

  /* ---------------- Design profiles ---------------- */
  const BASE_PROFILE = {
    schema: 'hy.design-profile/1',
    id: 'HY-RSV5-C@1.2.0',
    designId: 'HY-RSV5',
    revision: 'C',
    version: '1.2.0',
    status: 'approved',
    name: 'Five-outlet rotary selector, rev C',
    createdAt: '2026-11-28T10:00:00Z',
    notes: 'Approved after approach sweep on 12 assemblies. 100 µs approach is the smallest distance with no stalls in sweep data.',
    mechanics: {
      outletCount: 5,
      nominalOutletAnglesDeg: [0, 60, 120, 180, 240],
      encoderGearRatio: 1.0,
      encoderDirection: -1,
      servoPwmAbsMinUs: 500,
      servoPwmAbsMaxUs: 2500,
      overtravelUs: 100
    },
    approach: {
      distanceUs: 100,
      preferredDirection: 'auto',
      perOutletDirection: ['higher', 'lower', 'lower', 'lower', 'lower'],
      driveMs: 250
    },
    settling: { windowMs: 300, bandDeg: 0.2, timeoutMs: 2500 },
    positioning: { toleranceDeg: 0.6, correctionGain: 0.8, maxCorrectionUs: 40, maxRetries: 4, minVerifiedMoveDeg: 0.3 },
    commissioning: { verifyToleranceDeg: 0.6, spotCheckOutlet: 3, expectedSpanDeg: 240, spanToleranceDeg: 12 },
    safety: { pumpInterlockDuringMotion: true, maxConsecutiveNoMove: 2, motionTimeoutMs: 3000, latchFaults: true }
  };

  /* Three-outlet selector (mechanical trial C02k): the same rotor, drive,
     encoder and port geometry as HY-RSV5 rev C with the 60° and 180° ports
     removed, so outlets sit at 0/120/240° and the two taught endpoints are
     the same positions as on the five-outlet valve. Parameters as 1.4.0. */
  const THREE_PROFILE = JSON.parse(JSON.stringify(BASE_PROFILE));
  Object.assign(THREE_PROFILE, { id: 'HY-RSV3-C@1.4.0', designId: 'HY-RSV3', revision: 'C', version: '1.4.0', status: 'approved',
    name: 'Three-outlet rotary selector (C02k), rev C', createdAt: '2026-12-21T20:00:00-06:00',
    notes: 'Derived from HY-RSV5-C 1.4.0 for the C02k three-outlet stator: same rotor, drive, ports and approach; 60° and 180° ports removed. Tolerance ±2.0° (end-outlet full-flow window ±5.0°). Added for owner commissioning 2026-12-21; no three-outlet assembly verified yet.' });
  THREE_PROFILE.mechanics.outletCount = 3;
  THREE_PROFILE.mechanics.nominalOutletAnglesDeg = [0, 120, 240];
  THREE_PROFILE.approach.perOutletDirection = ['higher', 'lower', 'lower'];
  THREE_PROFILE.commissioning.spotCheckOutlet = 2;
  THREE_PROFILE.positioning.toleranceDeg = 2.0;
  THREE_PROFILE.commissioning.verifyToleranceDeg = 2.0;

  /* A profile's outlet layout must agree with itself before it can drive a valve. */
  function profileProblem(p) {
    const m = p.mechanics, n = m.outletCount, a = m.nominalOutletAnglesDeg, d = p.approach.perOutletDirection;
    if (!Number.isInteger(n) || n < 2 || n > MAX_OUTLETS) return `Outlet count must be a whole number from 2 to ${MAX_OUTLETS}.`;
    if (!Array.isArray(a) || a.length !== n) return `Nominal outlet angles must list ${n} angles, one per outlet.`;
    if (a.some((x, i) => !isFinite(x) || (i && x <= a[i - 1]))) return 'Nominal outlet angles must increase from outlet 1 to the last outlet.';
    if (!Array.isArray(d) || d.length !== n) return `Per-outlet approach direction must list ${n} entries, one per outlet.`;
    const so = p.commissioning.spotCheckOutlet;
    if (!Number.isInteger(so) || so < 1 || so > n) return `Visual spot-check outlet must be between 1 and ${n}.`;
    return null;
  }

  function seedProfiles() {
    const exp = JSON.parse(JSON.stringify(BASE_PROFILE));
    Object.assign(exp, { id: 'HY-RSV5-C@1.3.0-exp', version: '1.3.0-exp', status: 'experimental', createdAt: '2026-12-08T14:20:00Z',
      notes: 'Trial: shorter 75 µs approach and higher correction gain. Not approved.' });
    exp.approach.distanceUs = 75;
    exp.positioning.correctionGain = 0.9;
    return [BASE_PROFILE, CURRENT_PROFILE, exp, THREE_PROFILE];
  }
  /* 1.4.0: tolerance from the port geometry, not the encoder's precision.
     CAD: rotor port Ø4.5 on PCD 28, stator slots 5.5 wide, swept ±7.5°
     (outlets 2-4) and ±3° (outlets 1, 5), so the port stays fully open within
     ±9.5° and ±5.0°. ±2° leaves room at the end outlets for horn/rotor/gear
     play (~1°), endpoint teaching by eye (~1°) and print error (~0.8°). */
  const CURRENT_PROFILE = JSON.parse(JSON.stringify(BASE_PROFILE));
  Object.assign(CURRENT_PROFILE, { id: 'HY-RSV5-C@1.4.0', version: '1.4.0', status: 'approved', createdAt: '2026-12-14T21:30:00-06:00',
    notes: 'Tolerance ±2.0° from port geometry (full-flow window ±9.5° outlets 2-4, ±5.0° outlets 1 and 5). Otherwise as 1.2.0.' });
  CURRENT_PROFILE.positioning.toleranceDeg = 2.0;
  CURRENT_PROFILE.commissioning.verifyToleranceDeg = 2.0;
  const MIGRATED_1_4 = 'hy.bench.migrated.profile-1.4.0';
  /* Product range. One outlet needs no selector, so a valve has 2 to
     MAX_OUTLETS. The controller's record has room for 8 (VC_MAX_OUTLETS). */
  const MAX_OUTLETS = 7;
  /* A profile for an outlet count with no profile yet. Both built selectors
     (C02k three, H021 five) space their outlets evenly over 240°, so other
     counts follow the same rule with the 1.4.0 parameters. Experimental: no
     stator with this count has been built, so its tolerance is not derived
     from its own port geometry. */
  function deriveProfile(n) {
    const p = JSON.parse(JSON.stringify(CURRENT_PROFILE));
    Object.assign(p, { id: `HY-RSV${n}-C@1.4.0-exp`, designId: `HY-RSV${n}`, version: '1.4.0-exp', status: 'experimental',
      name: `${n}-outlet rotary selector, even spacing over 240°`, createdAt: new Date().toISOString(),
      notes: `Generated for ${n} outlets: even spacing over 240°, other parameters as ${CURRENT_PROFILE.id}. No ${n}-outlet stator built or verified; tolerance not yet derived from its port geometry.` });
    p.mechanics.outletCount = n;
    p.mechanics.nominalOutletAnglesDeg = Array.from({ length: n }, (_, k) => +(240 * k / (n - 1)).toFixed(3));
    p.approach.perOutletDirection = Array.from({ length: n }, (_, k) => k ? 'lower' : 'higher');
    p.commissioning.spotCheckOutlet = Math.ceil(n / 2);
    return p;
  }
  function loadProfiles() {
    let p = store.get(STORE.profiles, null);
    if (!Array.isArray(p) || !p.length) { p = seedProfiles(); store.set(STORE.profiles, p); }
    // One-time move of an existing browser onto 1.4.0. Older profiles stay in
    // the list; if the operator later picks 1.2.0 again, it is not overridden.
    if (!store.get(MIGRATED_1_4, false)) {
      if (!p.some(x => x.id === CURRENT_PROFILE.id)) { p.push(JSON.parse(JSON.stringify(CURRENT_PROFILE))); store.set(STORE.profiles, p); }
      const active = store.get(STORE.activeProfile, null);
      if (active == null || active === BASE_PROFILE.id) store.set(STORE.activeProfile, CURRENT_PROFILE.id);
      store.set(MIGRATED_1_4, true);
    }
    // Browsers seeded before outlet count was a product choice get the three-outlet profile once.
    if (!p.some(x => x.id === THREE_PROFILE.id) && !store.get('hy.bench.migrated.profile-rsv3', false)) {
      p.push(JSON.parse(JSON.stringify(THREE_PROFILE))); store.set(STORE.profiles, p); store.set('hy.bench.migrated.profile-rsv3', true);
    }
    return p;
  }

  /* ---------------- Encoder frames ----------------
     The calibrated frame is 0° at the outlet 1 endpoint and increases toward
     the last outlet, independent of encoder mounting offset, gear direction and the
     0/360 wrap. It is computed from the raw reading only, so it survives
     power cycles (unlike the session-continuous unwrapped angle).          */
  function calAngle(rawDeg, cal) {
    if (!cal) return null;
    return mod(cal.encoder.direction * (rawDeg - cal.encoder.refRawDeg) + 60, 360) - 60;
  }
  function logicalAngle(rawDeg, cal) {
    const c = calAngle(rawDeg, cal);
    if (c == null) return null;
    const t = cal.derivedTargets, a0 = t[0].logicalDeg, aN = t[t.length - 1].logicalDeg;
    return a0 + c * (aN - a0) / cal.spanDeg;
  }
  /* Calibrations saved before outlet count was variable name the far endpoint
     outlet5; current ones call it last and record which outlet it is. */
  function normalizeCal(c) {
    if (!c || !c.endpoints) return c;
    if (c.endpoints.outlet5 && !c.endpoints.last) { c.endpoints.last = Object.assign({ outlet: 5 }, c.endpoints.outlet5); delete c.endpoints.outlet5; }
    if (!c.outletCount) c.outletCount = c.derivedTargets.length;
    return c;
  }

  /* Build an assembly calibration from the two saved endpoints: outlet 1 and
     the last outlet. The others are placed by the design's angle table. */
  function buildCalibration(ep1, epN, profile, serial) {
    const bad = profileProblem(profile);
    if (bad) throw new Error(`Design profile ${profile.id}: ${bad}`);
    const signed = epN.unwrapped - ep1.unwrapped;   // same-session continuous angle
    const direction = Math.sign(signed) || 1;
    const spanDeg = Math.abs(signed);
    const n = profile.mechanics.outletCount;
    const angles = profile.mechanics.nominalOutletAnglesDeg;
    const ov = profile.mechanics.overtravelUs;
    const lo = Math.min(ep1.pwm, epN.pwm), hi = Math.max(ep1.pwm, epN.pwm);
    const cal = {
      schema: 'hy.assembly-calibration/1',
      serial,
      designId: profile.designId,
      designRevision: profile.revision,
      profileId: profile.id,
      outletCount: n,
      createdAt: new Date().toISOString(),
      simulated: true,
      encoder: { direction, refRawDeg: +ep1.rawDeg.toFixed(3), refRawCount: ep1.raw },
      endpoints: {
        outlet1: { pwmUs: ep1.pwm, rawCount: ep1.raw, rawDeg: +ep1.rawDeg.toFixed(3), approach: ep1.approach },
        last: { outlet: n, pwmUs: epN.pwm, rawCount: epN.raw, rawDeg: +epN.rawDeg.toFixed(3), approach: epN.approach }
      },
      spanDeg: +spanDeg.toFixed(3),
      travel: {
        minPwmUs: Math.max(profile.mechanics.servoPwmAbsMinUs, lo - ov),
        maxPwmUs: Math.min(profile.mechanics.servoPwmAbsMaxUs, hi + ov),
        verified: false
      },
      derivedTargets: [],
      verification: null,
      status: 'draft'
    };
    for (let k = 0; k < n; k++) {
      const f = (angles[k] - angles[0]) / (angles[n - 1] - angles[0]);
      const tCal = spanDeg * f;
      cal.derivedTargets.push({
        outlet: k + 1,
        logicalDeg: angles[k],
        targetCalDeg: +tCal.toFixed(3),
        targetRawCount: Math.round(mod(cal.encoder.refRawDeg + direction * tCal, 360) * 4096 / 360) % 4096,
        pwmEstimateUs: Math.round(ep1.pwm + (epN.pwm - ep1.pwm) * f)
      });
    }
    return cal;
  }

  function stats(a) {
    const n = a.length;
    if (!n) return { n: 0, mean: NaN, sd: NaN, min: NaN, max: NaN, pp: NaN };
    const mean = a.reduce((s, x) => s + x, 0) / n;
    const sd = n > 1 ? Math.sqrt(a.reduce((s, x) => s + (x - mean) ** 2, 0) / (n - 1)) : 0;
    const min = Math.min(...a), max = Math.max(...a);
    return { n, mean, sd, min, max, pp: max - min };
  }

  class Cancelled extends Error { constructor(m) { super(m || 'Cancelled'); this.cancelled = true; } }
  class Fault extends Error { constructor(code, m) { super(m); this.code = code; } }

  /* ---------------- Controller ---------------- */
  class Controller {
    constructor(sim) { this.sim = sim; this.token = null; this.state = 'disconnected'; this.onState = () => {}; }
    setState(s, info) { this.state = s; this.onState(s, info); }
    newToken() { this.token = { cancelled: false }; return this.token; }
    cancel() { if (this.token) this.token.cancelled = true; }
    check(tok) {
      if (!this.sim.connected) throw new Fault('LINK_LOST', 'USB link lost');
      if (tok && tok.cancelled) throw new Cancelled();
    }
    enc() { return this.sim.readEncoder(false); }

    /* One direct move: command, drive, then wait for settle.
       Returns timing and movement measurements (all from the encoder). */
    async move(pwm, o, tok) {
      const sim = this.sim, clk = sim.clock;
      this.check(tok);
      const start = this.enc();
      const t0 = clk.t;
      sim.setPwm(pwm);
      this.setState('moving', { pwm });
      await clk.sleep(o.driveMs); this.check(tok);
      if (!sim.pwmEnabled) throw new Cancelled('PWM disabled');
      this.setState('settling', { pwm });
      const win = []; const step = 20;
      let settled = false;
      while (clk.t - t0 < o.timeoutMs) {
        await clk.sleep(step); this.check(tok);
        if (!sim.pwmEnabled) throw new Cancelled('PWM disabled');
        win.push({ t: clk.t, e: this.enc().unwrapped });
        while (win.length && win[0].t < clk.t - o.windowMs) win.shift();
        if (clk.t - t0 >= o.driveMs + o.windowMs) {
          const es = win.map(w => w.e);
          if (Math.max(...es) - Math.min(...es) <= o.bandDeg) { settled = true; break; }
        }
      }
      const end = sim.readEncoder(true);
      // Settling time: from command until the encoder last left the settle band around its final value.
      let settleMs = clk.t - t0;
      if (settled) {
        const tel = sim.telemetry; let lastOut = t0;
        for (let i = tel.length - 1; i >= 0 && tel[i].t >= t0; i--) if (Math.abs(tel[i].enc - end.unwrapped) > o.bandDeg / 2) { lastOut = tel[i].t; break; }
        settleMs = lastOut - t0 + 20;
      }
      return { pwm, start, end, movedDeg: Math.abs(end.unwrapped - start.unwrapped), settled, settleMs };
    }

    /* Plan a standardised approach move. The final approach always covers
       exactly `dist` µs, independent of how far the correction is. */
    planApproach(target, dir, dist, travel) {
      const lo = travel.minPwmUs, hi = travel.maxPwmUs;
      let use = dir, warn = null;
      if (target < lo || target > hi) return { steps: [], dir: use, error: `Target ${target} µs is outside verified travel ${lo}–${hi} µs` };
      if (dist <= 0) return { steps: [{ pwm: target, kind: 'direct' }], dir: 'direct' };
      if (use === 'auto') use = target - dist >= lo ? 'lower' : 'higher';
      let retreat = use === 'lower' ? target - dist : target + dist;
      if (retreat < lo || retreat > hi) {
        const alt = use === 'lower' ? 'higher' : 'lower';
        const altR = alt === 'lower' ? target - dist : target + dist;
        if (altR >= lo && altR <= hi) { warn = `Retreat to ${retreat} µs is outside verified travel; approaching from ${alt} PWM instead`; use = alt; retreat = altR; }
        else return { steps: [], dir: use, error: `Retreat point ${retreat} µs is outside verified travel ${lo}–${hi} µs` };
      }
      return { steps: [{ pwm: retreat, kind: 'retreat' }, { pwm: target, kind: 'approach' }], dir: use, warn };
    }

    async approach(target, dir, dist, travel, o, tok) {
      const plan = this.planApproach(target, dir, dist, travel);
      if (plan.error) throw new Fault('TRAVEL_LIMIT', plan.error);
      const res = [];
      for (const s of plan.steps) res.push(await this.move(s.pwm, o, tok));
      const fin = res[res.length - 1];
      return { plan, moves: res, final: fin, retreat: res.length > 1 ? res[0] : null };
    }

    /* Iterative encoder-verified positioning (design lab D, commissioning
       verification and normal operation all use this one routine). */
    async positionOutlet(k, cal, P, hooks, tok) {
      const sim = this.sim;
      const tgt = cal.derivedTargets[k - 1];
      const ep1 = cal.endpoints.outlet1.pwmUs, epN = cal.endpoints.last.pwmUs;
      const usPerDeg = (epN - ep1) / cal.spanDeg;
      const learned = hooks.learnedPwm ? hooks.learnedPwm(k) : null;
      let pwm = learned != null ? learned : tgt.pwmEstimateUs;
      const dir = P.direction === 'profile' ? (P.perOutletDirection[k - 1] || 'auto') : P.direction;
      const o = { driveMs: P.driveMs, windowMs: P.windowMs, bandDeg: P.bandDeg, timeoutMs: P.timeoutMs };
      const iters = []; let noMove = 0;
      const t0 = sim.clock.t;
      for (let i = 1; i <= P.maxRetries + 1; i++) {
        this.check(tok);
        const r = await this.approach(pwm, dir, P.distanceUs, cal.travel, o, tok);
        const meas = calAngle(r.final.end.rawDeg, cal);
        const err = meas - tgt.targetCalDeg;          // measured − target
        const expected = r.retreat ? Math.abs(P.distanceUs / usPerDeg) : null;
        const moved = expected == null ? true : r.final.movedDeg >= Math.min(P.minVerifiedMoveDeg, expected * 0.5);
        const ok = Math.abs(err) <= P.toleranceDeg && r.final.settled;
        let corr = 0;
        if (!ok) {
          corr = -P.gain * err * usPerDeg;
          corr = Math.max(-P.maxCorrUs, Math.min(P.maxCorrUs, corr));
          corr = Math.round(corr) || -Math.sign(err * usPerDeg);
        }
        const it = { i, pwm, retreatPwm: r.retreat ? r.retreat.pwm : null, dir: r.plan.dir, measCalDeg: meas, errDeg: err,
          settled: r.final.settled, settleMs: r.final.settleMs, movedDeg: r.final.movedDeg, moved, correctionUs: corr, ok, warn: r.plan.warn };
        iters.push(it);
        hooks.onIter && hooks.onIter(it);
        if (!r.final.settled) return this._finish(k, tgt, iters, 'fault', 'SETTLE_TIMEOUT', t0);
        if (!moved) { if (++noMove >= P.maxNoMove) return this._finish(k, tgt, iters, 'fault', 'NO_MOVEMENT', t0); } else noMove = 0;
        if (ok) return this._finish(k, tgt, iters, 'ok', null, t0);
        const next = pwm + corr;
        if (next < cal.travel.minPwmUs || next > cal.travel.maxPwmUs) return this._finish(k, tgt, iters, 'fault', 'TRAVEL_LIMIT', t0);
        pwm = next;
      }
      return this._finish(k, tgt, iters, 'fault', 'RETRIES_EXHAUSTED', t0);
    }
    _finish(k, tgt, iters, result, code, t0) {
      const last = iters[iters.length - 1];
      this.setState(result === 'ok' ? 'verified' : 'fault', { outlet: k, code });
      return { outlet: k, targetCalDeg: tgt.targetCalDeg, result, code, iters, attempts: iters.length,
        finalPwm: last.pwm, finalErrDeg: last.errDeg, measCalDeg: last.measCalDeg, durationMs: this.sim.clock.t - t0 };
    }
  }

  /* Merge a design profile into the flat parameter set used by positionOutlet. */
  function paramsFromProfile(p) {
    return {
      direction: p.approach.preferredDirection === 'auto' ? 'profile' : p.approach.preferredDirection,
      perOutletDirection: p.approach.perOutletDirection,
      distanceUs: p.approach.distanceUs, driveMs: p.approach.driveMs,
      windowMs: p.settling.windowMs, bandDeg: p.settling.bandDeg, timeoutMs: p.settling.timeoutMs,
      toleranceDeg: p.positioning.toleranceDeg, gain: p.positioning.correctionGain, maxCorrUs: p.positioning.maxCorrectionUs,
      maxRetries: p.positioning.maxRetries, minVerifiedMoveDeg: p.positioning.minVerifiedMoveDeg,
      maxNoMove: p.safety.maxConsecutiveNoMove
    };
  }

  /* Learned operational data: updated after every successful positioning. */
  const learnedSlot = o => ({ outlet: o, learnedPwmUs: null, samples: 0, successes: 0, faults: 0, meanAttempts: null, lastErrorDeg: null });
  function emptyLearned(serial, n = 5) {
    return { schema: 'hy.learned-operational/1', serial, updatedAt: null, simulated: true,
      outlets: Array.from({ length: n }, (_, i) => learnedSlot(i + 1)),
      reliability: { moves: 0, successes: 0, faults: 0, firstTrySuccesses: 0 },
      correctionHistory: [] };
  }
  function learnFrom(L, res) {
    while (L.outlets.length < res.outlet) L.outlets.push(learnedSlot(L.outlets.length + 1));
    const o = L.outlets[res.outlet - 1];
    L.reliability.moves++;
    if (res.result === 'ok') {
      L.reliability.successes++;
      if (res.attempts === 1) L.reliability.firstTrySuccesses++;
      o.learnedPwmUs = o.learnedPwmUs == null ? res.finalPwm : Math.round(0.7 * o.learnedPwmUs + 0.3 * res.finalPwm);
      o.samples++; o.successes++;
      o.meanAttempts = o.meanAttempts == null ? res.attempts : +(0.8 * o.meanAttempts + 0.2 * res.attempts).toFixed(2);
      o.lastErrorDeg = +res.finalErrDeg.toFixed(3);
    } else { L.reliability.faults++; o.faults++; }
    L.correctionHistory.push({ at: new Date().toISOString(), outlet: res.outlet, result: res.result, code: res.code, attempts: res.attempts,
      startPwmUs: res.iters[0].pwm, finalPwmUs: res.finalPwm, finalErrorDeg: +res.finalErrDeg.toFixed(3) });
    if (L.correctionHistory.length > 100) L.correctionHistory.shift();
    L.updatedAt = new Date().toISOString();
    return L;
  }

  global.HYCore = { STORE, store, BASE_PROFILE, CURRENT_PROFILE, THREE_PROFILE, MAX_OUTLETS, deriveProfile, loadProfiles, seedProfiles, profileProblem, normalizeCal, calAngle, logicalAngle, buildCalibration, stats,
    Controller, Cancelled, Fault, paramsFromProfile, emptyLearned, learnFrom };
})(window);
