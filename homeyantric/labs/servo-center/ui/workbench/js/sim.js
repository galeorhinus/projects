/* ==========================================================================
   HomeYantric Calibration Bench — SIMULATED HARDWARE
   --------------------------------------------------------------------------
   Everything in this file is a model. Nothing here talks to real hardware.
   It stands in for: USB serial link, ESP32-S3 firmware command handler,
   PWM servo, rotary selector valve, AS5600 encoder (1:1 meshed gear, so the
   encoder turns OPPOSITE to the horn), and the pump interlock.

   Physical frames used by the model (degrees):
     horn   : servo output horn angle, 0 = outlet 1 physically aligned
     rotor  : valve rotor angle. Follows horn through a play dead-zone.
     gear   : encoder gear angle. Follows horn through a backlash dead-zone.
     raw    : AS5600 reading = (offset - gear) mod 360, quantised to 4096.

   Imperfections modelled:
     - per-assembly PWM offset, gain error and a smooth non-linearity
     - static friction: a breakaway threshold re-sampled for every command,
       so 10–50 µs commands often produce little or no movement
     - servo deadband / stop-short: the servo stops short of the commanded
       angle by an amount that depends on approach direction and is larger
       and noisier after short moves (low momentum)
     - backlash between horn and encoder gear (direction dependent reading)
     - play between horn and rotor (direction dependent physical alignment)
     - encoder noise and 12-bit quantisation, magnet status
     - optional binding zone (high friction at one region of travel)
   ========================================================================== */
(function (global) {
  'use strict';

  const US_PER_RANGE = 1750;           // 650..2400 µs nominal for 0..240°
  const DEG_PER_US = 240 / US_PER_RANGE;
  const COUNTS = 4096;

  // Assembly variants selectable from the header (simulation only).
  const SIM_VARIANTS = {
    nominal:  { label: 'Nominal assembly',        pwmOffset: 14,  gain: 1.012, nonlin: 1.6, breakMean: 2.6, breakSd: 1.0, stopBase: 0.30, stopExtra: 1.3, noise: 0.04, backlash: 0.55, play: 0.9, bind: null, magnet: 'ok' },
    friction: { label: 'High static friction',    pwmOffset: -8,  gain: 0.992, nonlin: 2.1, breakMean: 4.6, breakSd: 1.5, stopBase: 0.45, stopExtra: 2.2, noise: 0.04, backlash: 0.7,  play: 1.1, bind: null, magnet: 'ok' },
    backlash: { label: 'Large gear backlash',     pwmOffset: 22,  gain: 1.020, nonlin: 1.2, breakMean: 2.4, breakSd: 0.9, stopBase: 0.30, stopExtra: 1.2, noise: 0.04, backlash: 1.8,  play: 2.4, bind: null, magnet: 'ok' },
    binding:  { label: 'Binding near outlet 3',   pwmOffset: 6,   gain: 1.004, nonlin: 1.8, breakMean: 2.8, breakSd: 1.0, stopBase: 0.35, stopExtra: 1.4, noise: 0.04, backlash: 0.6,  play: 1.0, bind: { from: 104, to: 128, factor: 5.5, drag: 2.6 }, magnet: 'ok' },
    magnet:   { label: 'Weak encoder magnet',     pwmOffset: 10,  gain: 1.008, nonlin: 1.5, breakMean: 2.6, breakSd: 1.0, stopBase: 0.30, stopExtra: 1.3, noise: 0.42, backlash: 0.55, play: 0.9, bind: null, magnet: 'weak' }
  };

  // Gaussian random (Box–Muller)
  function randn() {
    let u = 0, v = 0;
    while (u === 0) u = Math.random();
    while (v === 0) v = Math.random();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }
  const mod = (a, n) => ((a % n) + n) % n;

  /* ---------------- Virtual clock -----------------------------------------
     The simulation runs in virtual time. Real time is advanced by a timer,
     multiplied by `speed`, so long experiments can run faster than real
     time. All waits in the controller logic use clock.sleep(ms) (virtual).  */
  class Clock {
    constructor() { this.t = 0; this.speed = 1; this.waiters = []; }
    sleep(ms) { return new Promise(r => this.waiters.push({ at: this.t + ms, r })); }
    fire() {
      if (!this.waiters.length) return 0;
      const due = this.waiters.filter(w => w.at <= this.t);
      if (!due.length) return 0;
      this.waiters = this.waiters.filter(w => w.at > this.t);
      due.forEach(w => w.r());
      return due.length;
    }
  }

  class HardwareSim {
    constructor() {
      this.clock = new Clock();
      this.listeners = new Set();
      this.serialLog = [];
      this.telemetry = [];            // {t, pwm (null when disabled), enc (unwrapped deg), rotor}
      this.connected = false;
      this.setVariant('nominal');
      this._timer = null;
      this._lastSample = 0;
    }

    setVariant(key) {
      this.variantKey = key;
      this.v = SIM_VARIANTS[key];
      // Fixed per-assembly encoder mounting offset (where outlet 1 reads on raw scale).
      // Chosen so that the travel crosses the 0/360 wrap, as a real assembly might.
      this.encOffset = 205.3;
      this.reset();
    }

    reset() {
      this.pwmEnabled = false;
      this.pwm = 1500;
      this.horn = this.pwmToHornDeg(1500) + (Math.random() - 0.5) * 3;
      this.rotor = this.horn;
      this.gear = this.horn;
      this.moving = false;
      this.cmdDeg = this.horn;
      this.breakThr = 0;
      this.stopShort = 0;
      this.dir = 0;
      this.lastRawInt = Math.round(this.rawCountFloat()) % COUNTS;
      this.unwrapped = this.lastRawInt * 360 / COUNTS;
    }

    /* Servo transfer function (assembly-specific, unknown to the controller). */
    pwmToHornDeg(pwm) {
      const x = pwm - (650 + this.v.pwmOffset);
      return x * DEG_PER_US * this.v.gain + this.v.nonlin * Math.sin(Math.PI * (pwm - 650) / US_PER_RANGE);
    }

    rawCountFloat() {
      const deg = mod(this.encOffset - this.gear, 360);
      return deg / 360 * COUNTS;
    }

    on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
    emit(type, data) { this.listeners.forEach(fn => fn(type, data)); }

    log(dir, text) {
      const line = { t: this.clock.t, wall: new Date().toISOString(), dir, text };
      this.serialLog.push(line);
      if (this.serialLog.length > 800) this.serialLog.shift();
      this.emit('serial', line);
    }

    /* ---------- link ---------- */
    connect() {
      if (this.connected) return;
      this.connected = true;
      this.reset();
      this.log('sys', 'SIM USB link opened on /dev/ttyACM0 (simulated)');
      this.log('tx', 'HELLO');
      this.log('rx', 'HY-WC FW=0.9.3-sim HW=ESP32-S3 DESIGN=HY-RSV5 REV=C SN=HYW-24-0117');
      this.log('tx', 'PUMP OFF');
      this.log('rx', 'OK PUMP=OFF INTERLOCK=CAL');
      this._timer = setInterval(() => { if (!this._ticking) this.tick(20); }, 20);
      this.emit('link', true);
    }
    disconnect() {
      if (!this.connected) return;
      this.connected = false;
      clearInterval(this._timer);
      this._timer = null;
      this.pwmEnabled = false;
      this.moving = false;
      this.log('sys', 'SIM USB link closed');
      // Release any waiting promises so cancelled tasks can unwind.
      this.clock.waiters.forEach(w => w.r());
      this.clock.waiters = [];
      this.emit('link', false);
    }

    /* ---------- firmware-level commands (simulated) ---------- */
    setPwm(us) {
      if (!this.connected) throw new Error('Not connected');
      us = Math.round(us);
      this.log('tx', `SERVO PWM ${us}`);
      this.pwm = us;
      this.pwmEnabled = true;
      this._newCommand();
      this.log('rx', `OK PWM=${us} PUMP=OFF`);
      this.emit('cmd', us);
    }
    disablePwm(reason) {
      if (!this.connected) return;
      this.log('tx', 'SERVO OFF');
      this.pwmEnabled = false;
      this.moving = false;
      this.log('rx', 'OK PWM=OFF' + (reason ? ' (' + reason + ')' : ''));
      this.emit('cmd', null);
    }
    readEncoder(logIt) {
      const r = this.encoderState();
      if (logIt) {
        this.log('tx', 'ENC?');
        this.log('rx', `ENC RAW=${r.raw} DEG=${r.rawDeg.toFixed(2)} MD=${r.magnet === 'ok' ? 1 : 0} AGC=${r.agc}`);
      }
      return r;
    }
    encoderState() {
      return {
        raw: this.lastRawInt,
        rawDeg: this.lastRawInt * 360 / COUNTS,
        unwrapped: this.unwrapped,
        magnet: this.v.magnet,
        agc: this.v.magnet === 'ok' ? 128 + Math.round(randn() * 3) : 252,
        magnitude: this.v.magnet === 'ok' ? 2380 + Math.round(randn() * 20) : 610 + Math.round(randn() * 30)
      };
    }

    /* Ground truth, only available in simulation. Used to emulate what an
       operator SEES when looking at the outlet ("visual alignment"). */
    truth() { return { horn: this.horn, rotor: this.rotor, gear: this.gear, moving: this.moving }; }

    _newCommand() {
      this.cmdDeg = this.pwmToHornDeg(this.pwm);
      const err = this.cmdDeg - this.horn;
      const dist = Math.abs(err);
      const v = this.v;
      let thr = Math.max(0.35, v.breakMean + randn() * v.breakSd);
      if (v.bind && this.horn > v.bind.from && this.horn < v.bind.to) thr *= v.bind.factor;
      this.breakThr = this.moving ? 0 : thr;
      const lowMomentum = Math.exp(-dist / 9);
      let s = v.stopBase + v.stopExtra * lowMomentum + randn() * (0.05 + 0.28 * lowMomentum);
      if (v.bind && this.cmdDeg > v.bind.from && this.cmdDeg < v.bind.to) s += v.bind.drag * (0.6 + Math.random() * 0.8);
      this.stopShort = Math.max(0, Math.min(s, dist * 0.98));
      this.dir = Math.sign(err);
      this.creep = dist < this.breakThr && dist > this.breakThr * 0.55 ? dist * (0.08 + Math.random() * 0.2) : 0;
      if (dist >= this.breakThr && dist > 0.05) this.moving = true;
      else if (this.creep > 0) { this.moving = true; this.stopShort = dist - this.creep; }
    }

    /* Advance virtual time. Whenever a sleeping task is woken, yield to the
       microtask queue so it can run (and schedule its next sleep) before
       time moves on; otherwise fast sim speeds would blur task timing. */
    async tick(realMs) {
      this._ticking = true;
      const total = realMs * this.clock.speed;
      const step = 5;
      for (let done = 0; done < total && this.connected; done += step) {
        this.clock.t += step;
        this._physics(step);
        if (this.clock.t - this._lastSample >= 20) {
          this._lastSample = this.clock.t;
          this.telemetry.push({ t: this.clock.t, pwm: this.pwmEnabled ? this.pwm : null, enc: this.unwrapped, rotor: this.rotor });
          if (this.telemetry.length > 40000) this.telemetry.splice(0, 5000);
        }
        if (this.clock.fire()) for (let i = 0; i < 12; i++) await null;
      }
      this._ticking = false;
      this.emit('tick');
    }

    _physics(dt) {
      const v = this.v;
      if (this.moving && this.pwmEnabled) {
        const stopAt = this.cmdDeg - this.dir * this.stopShort;
        const rem = stopAt - this.horn;
        if (Math.sign(rem) !== this.dir || Math.abs(rem) < 0.01) {
          this.moving = false;
        } else {
          let vmax = 0.26;                          // deg per ms ≈ 260°/s under load
          if (v.bind && this.horn > v.bind.from && this.horn < v.bind.to) vmax *= 0.45;
          const vel = Math.min(vmax, 0.025 * Math.abs(rem) + 0.004);
          const d = Math.min(Math.abs(rem), vel * dt);
          this.horn += this.dir * d;
        }
      }
      // horn -> rotor (play) and horn -> encoder gear (backlash): dead-zones
      const hp = v.play / 2, hb = v.backlash / 2;
      if (this.horn - this.rotor > hp) this.rotor = this.horn - hp;
      if (this.rotor - this.horn > hp) this.rotor = this.horn + hp;
      if (this.horn - this.gear > hb) this.gear = this.horn - hb;
      if (this.gear - this.horn > hb) this.gear = this.horn + hb;
      // encoder sample with noise + quantisation, then unwrap
      const rawF = mod(this.rawCountFloat() + randn() * v.noise * COUNTS / 360, COUNTS);
      const raw = Math.round(rawF) % COUNTS;
      let d = raw - (this.lastRawInt ?? raw);
      if (d > COUNTS / 2) d -= COUNTS;
      if (d < -COUNTS / 2) d += COUNTS;
      this.unwrapped += d * 360 / COUNTS;
      this.lastRawInt = raw;
    }
  }

  global.HYSim = { HardwareSim, SIM_VARIANTS, DEG_PER_US, COUNTS, randn, mod };
})(window);
