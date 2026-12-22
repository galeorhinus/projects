/* ==========================================================================
   HomeYantric Calibration Bench — REAL HARDWARE LINK (Web Serial, VC1)
   --------------------------------------------------------------------------
   Implements the same small interface as the simulator (sim.js), so the
   controller logic in core.js runs unchanged against the real valve:

     connected, pwmEnabled, pwm, clock {t, speed, sleep(ms)}, telemetry[],
     serialLog[], setPwm(us), disablePwm(reason), readEncoder(), encoderState(),
     truth() → null, on(fn), connect(), disconnect().

   Firmware protocol (VC1, native USB Serial/JTAG, 115200):
     VC1 RATE 20   → encoder stream "VC1 E t_ms valid raw unwrapped status agc holding pulse"
     VC1 HOLD us   → continuous 50 Hz pulse train at us (500–2500)
     VC1 OFF       → stop the pulse train
     VC1 PING      → keeps the host lease alive
   VC2 adds the pump channel on GPIO7 (VC1 firmware answers UNKNOWN):
     VC1 PUMP GET          → "PUMP mode hz left_ms last_stop runs" (mode 0 off, 1 steady, 2 tone)
     VC1 PUMP RUN ms       → gate on for ms (50–30000)
     VC1 PUMP TONE hz ms   → 50% square wave at hz (100–5000) for ms, for a passive buzzer
     VC1 PUMP OFF          → pump off; VC1 OFF also stops it
     events: "VC1 EVENT PUMP_ON mode hz ms", "VC1 EVENT PUMP_OFF reason ran_ms"
   The firmware refuses a run while the servo pulse is on, stops the pump and
   refuses any move while it runs, and stops it if the host lease lapses.
   The firmware ends a held pulse if no command arrives for 1 s, and stops
   streaming after 2 s, so a closed tab or unplugged cable stops the servo.
   VC3 (labs/watering/bench-vc3, VC1 VERSION → VC3) adds WT1 weighing on the
   same port: "WT1 ..." lines go to this.wt1 (the Weighing tab) and
   sendRaw('WT1 ...') sends its commands. WT1 traffic never renews the lease.

   One link for every controller: the port stays open whatever the board
   has. `connected` means the encoder is answering, so valve moves are
   allowed; `open` means the port is usable for the pump, the calibration
   record and weighing. A board running WT1 alone (no VC1 replies) opens as
   weighing only. Losing the encoder turns the servo off and raises a fault,
   but keeps the port; silence from the board for SILENT_MS closes it.
   ========================================================================== */
(function (global) {
  'use strict';
  const COUNTS = 4096;
  const STALE_MS = 400;          // no encoder line for this long = link not usable
  const PING_MS = 250;
  const SILENT_MS = 3000;        // no line at all for this long = board gone
  const FILTERS = [{ usbVendorId: 0x303a, usbProductId: 0x1001 }];   // ESP32-S3 native USB Serial/JTAG

  class RealClock {
    constructor() { this.t0 = performance.now(); this.speed = 1; this.waiters = new Set(); }
    get t() { return performance.now() - this.t0; }
    sleep(ms) {
      return new Promise(r => {
        const w = { r, id: setTimeout(() => { this.waiters.delete(w); r(); }, ms) };
        this.waiters.add(w);
      });
    }
    releaseAll() { this.waiters.forEach(w => { clearTimeout(w.id); w.r(); }); this.waiters.clear(); }
  }

  class UsbLink {
    constructor(serialApi) {
      this.serialApi = serialApi || null;   // default: navigator.serial, looked up at connect
      this.hw = true;
      this.clock = new RealClock();
      this.listeners = new Set();
      this.serialLog = [];
      this.telemetry = [];
      this.pwmEnabled = false;
      this.pwm = 1500;
      this.last = null;            // last parsed encoder line
      this.lastAt = -1e9;
      this.acks = [];              // FIFO of { cmd, expect, resolve }
      this.port = this.reader = this.writer = null;
      this.open = false;
      this.fault = null;
      this.logEncoder = false;
      this.pump = { supported: false, mode: 'off', hz: 0, ms: 0, startedAt: 0, lastStop: 'NONE', runs: 0 };
    }
    get connected() { return this.open && this.clock.t - this.lastAt < STALE_MS; }

    on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
    emit(type, data) { this.listeners.forEach(fn => fn(type, data)); }
    log(dir, text) {
      const line = { t: this.clock.t, wall: new Date().toISOString(), dir, text };
      this.serialLog.push(line);
      if (this.serialLog.length > 800) this.serialLog.shift();
      this.emit('serial', line);
    }

    /* ---------- link ---------- */
    async connect() {
      if (this.open) return;
      const api = this.serialApi || (global.navigator && global.navigator.serial);
      if (!api) throw new Error('Web Serial is not available. Use desktop Chrome or Edge.');
      const port = await api.requestPort({ filters: FILTERS });
      try { await port.open({ baudRate: 115200 }); }
      catch (e) {
        if (e.name === 'InvalidStateError') throw new Error('That port is already open, in another browser tab or a serial monitor. Close it there first.');
        throw e;
      }
      this.port = port; this.reader = port.readable.getReader(); this.writer = port.writable.getWriter();
      this.open = true; this.fault = null; this.pwmEnabled = false; this.lastAt = -1e9;
      this.last = null; this.unwrapCounts = 0; this.discontinuities = 0; this.trackLost = false; this.sawState = false; this.sawInvalid = false; this.sawWt1 = false; this.version = null;
      this.log('sys', 'USB link opened (native USB Serial/JTAG)');
      this.rxAt = this.clock.t;
      this._listen();
      const off = await this.send('OFF');           // first, so a pulse left on by an earlier session stops at once
      this.version = off === 'TIMEOUT' ? 'TIMEOUT' : await this.send('VERSION');   // VC2, VC3; older VC1 answers UNKNOWN
      if (this.version === 'TIMEOUT') {
        // No VC1 reply: a weighing board running WT1 alone, or nothing we know.
        const t0 = this.clock.t;
        while (this.clock.t - t0 < 1500 && !this.sawWt1) await this.clock.sleep(20);
        if (!this.sawWt1) { await this.disconnect(); throw new Error('No reply from the controller. Check that this is the native USB port (left side) and that VC3 (or VC2, WT1) is flashed.'); }
        this.version = 'WT1';
        this.log('sys', 'WT1 weighing board: no valve or pump on this controller');
      } else {
        await this.send('RATE 20');
        this._pumpGet(await this.send('PUMP GET'));
        this._ping = setInterval(() => { this.send('PING'); }, PING_MS);
        // Give the encoder stream a moment; the link stays open without it.
        const t0 = this.clock.t;
        while (this.clock.t - t0 < 1500 && !this.connected) await this.clock.sleep(20);
        if (!this.connected) this.log('sys', 'Encoder (AS5600) not answering: valve moves are off until it does');
      }
      this.encoderWas = this.connected;
      this._watch = setInterval(() => this._checkStale(), 100);
      this.emit('link', true);
    }
    /* What the controller has, for the header and the tabs. */
    get valveCapable() { return this.open && this.version !== 'WT1'; }
    get encoderProblem() {
      if (!this.valveCapable || this.connected) return null;
      if (this.sawState && !this.sawInvalid && !this.last && !['VC2', 'VC3'].includes(this.version))
        return 'This VC1 build has no encoder stream. Flash VC3.';
      return 'The encoder (AS5600) is not answering. Check its 3V3, GND, SDA IO1 and SCL IO47 wires. Weighing and the pump still work.';
    }
    async disconnect(reason) {
      if (!this.open) return;
      clearInterval(this._ping); clearInterval(this._watch);
      try { await this.send('OFF'); await this.send('RATE 0'); } catch (e) { /* best effort */ }
      this.open = false; this.pwmEnabled = false;
      if (this.pump.mode !== 'off') { this.pump.mode = 'off'; this.pump.lastStop = 'LINK_CLOSED'; this.emit('pump', this.pump); }
      try { await this.reader.cancel(); } catch (e) { /* ignore */ }
      try { this.writer.releaseLock(); } catch (e) { /* ignore */ }
      try { await this.port.close(); } catch (e) { /* ignore */ }
      this.port = this.reader = this.writer = null;
      this.acks.forEach(a => a.resolve('LINK_LOST')); this.acks = [];
      this.clock.releaseAll();
      this.log('sys', 'USB link closed' + (reason ? ' (' + reason + ')' : ''));
      this.emit('link', false);
    }
    _checkStale() {
      if (!this.open) return;
      if (this.clock.t - this.rxAt > SILENT_MS) { this.log('sys', `Nothing from the controller for ${SILENT_MS} ms`); this.disconnect('controller silent'); return; }
      const ok = this.connected;
      if (ok === this.encoderWas) return;
      this.encoderWas = ok;
      if (!ok) {
        this.log('sys', `No encoder reading for ${STALE_MS} ms`);
        if (this.pwmEnabled) { this.send('OFF'); this._fault('ENCODER_LOST', 'Encoder stopped answering; servo turned off'); }
      } else this.log('sys', 'Encoder answering again');
      this.emit('encoder', ok);
    }
    async _listen() {
      const dec = new TextDecoder(); let buf = '';
      try {
        for (;;) {
          const { value, done } = await this.reader.read();
          if (done) break;
          const lines = (buf + dec.decode(value, { stream: true })).split('\n');
          buf = lines.pop().slice(-512);
          lines.forEach(l => this._line(l.trim()));
        }
      } catch (e) { if (this.open) this.log('sys', 'USB read error: ' + e.message); }
      if (this.open) this.disconnect('port closed');
    }
    _line(l) {
      if (!l) return;
      this.rxAt = this.clock.t;
      if (l.startsWith('WT1 ')) { this.sawWt1 = true; if (this.wt1) this.wt1(l); return; }
      if (l.startsWith('VC1 E ')) {
        const v = l.slice(6).split(' ').map(Number);
        if (v.length !== 8 || !v.every(Number.isFinite)) return;
        const [tMs, valid, raw, , status, agc, holding, pulse] = v;
        if (!valid) {   // firmware lost tracking; it also ends any held pulse
          this.sawInvalid = true;
          if (!this.trackLost) { this.trackLost = true; if (this.pwmEnabled) { this.send('OFF'); this._fault('TRACK_LOST', 'Encoder tracking lost'); } }
          return;
        }
        this.trackLost = false;
        // Unwrap on the host from the single-turn reading, so the session angle
        // stays continuous across a firmware tracking reset. At 50 Hz the valve
        // moves a few degrees per line, far below the half-turn ambiguity.
        const now = this.clock.t;
        if (this.last && now - this.lastAt <= 250) {
          let d = raw - this.last.raw; if (d > COUNTS / 2) d -= COUNTS; if (d < -COUNTS / 2) d += COUNTS;
          this.unwrapCounts += d;
        } else {
          if (this.last) { this.discontinuities++; this.log('sys', 'Encoder stream gap: session angle restarted'); }
          this.unwrapCounts = raw;
        }
        const pos = this.unwrapCounts;
        this.last = { tMs, raw, pos, status, agc, holding: !!holding, pulse };
        this.lastAt = now;
        if (this.pwmEnabled && !holding && !this.acks.some(a => a.expect === 'HOLD')) this.pwmEnabled = false;
        this.telemetry.push({ t: this.clock.t, pwm: this.pwmEnabled ? this.pwm : null, enc: pos * 360 / COUNTS, rotor: null });
        if (this.telemetry.length > 40000) this.telemetry.splice(0, 5000);
        if (this.logEncoder) this.log('rx', l);
        return;
      }
      if (l.startsWith('VC1 STATE ')) { this.sawState = true; return; }
      if (l.startsWith('VC1 CAL ')) this.calLine = l.slice(8);
      if (l.startsWith('VC1 ACK ')) {
        const a = this.acks.shift();
        if (!a || a.cmd !== 'PING') this.log('rx', l);
        if (a) a.resolve(l.slice(8));
        return;
      }
      this.log('rx', l);
      if (l.startsWith('VC1 EVENT PUMP_')) { this._pumpEvent(l.slice(15).split(' ')); return; }
      if (l === 'VC1 EVENT LEASE_EXPIRED' || l === 'VC1 EVENT HOLD_END') {
        if (this.pwmEnabled) this._fault(l.slice(10), 'Firmware ended the held pulse');
      }
    }
    /* ---------- pump channel (VC2) ---------- */
    _pumpGet(ack) {
      const f = typeof ack === 'string' ? ack.split(' ') : [];
      if (f[0] !== 'PUMP' || f.length !== 6) { this.pump.supported = false; return; }
      const MODES = ['off', 'steady', 'tone'];
      const left = +f[3];
      Object.assign(this.pump, { supported: true, mode: MODES[+f[1]] || 'off', hz: +f[2], ms: left, startedAt: this.clock.t, lastStop: f[4], runs: +f[5] });
      this.emit('pump', this.pump);
    }
    _pumpEvent(f) {
      if (f[0] === 'ON') {
        Object.assign(this.pump, { mode: f[1] === '2' ? 'tone' : 'steady', hz: +f[2], ms: +f[3], startedAt: this.clock.t });
        this.pump.runs++;
      } else if (f[0] === 'OFF') { this.pump.mode = 'off'; this.pump.hz = 0; this.pump.lastStop = f[1]; }
      this.emit('pump', this.pump);
    }
    /* Resolves with the ACK text: PUMP_ON or a rejection (SERVO_ACTIVE, PUMP_ACTIVE, INVALID_*, UNSUPPORTED). */
    pumpStart(mode, hz, ms) {
      if (!this.pump.supported) return Promise.resolve('UNSUPPORTED');
      return this.send(mode === 'tone' ? `PUMP TONE ${Math.round(hz)} ${Math.round(ms)}` : `PUMP RUN ${Math.round(ms)}`);
    }
    pumpStop() { return this.send('PUMP OFF'); }
    /* VC3 weighing channel: a raw "WT1 ..." line, answered by "WT1 ACK", not "VC1 ACK". */
    sendRaw(text) {
      if (!this.writer) return false;
      this.log('tx', text);
      this.writer.write(new TextEncoder().encode(text + '\n')).catch(e => this.log('sys', 'USB write failed: ' + e.message));
      return true;
    }

    _fault(code, text) {
      this.pwmEnabled = false; this.fault = { code, text, at: this.clock.t };
      this.log('sys', `${code}: ${text}`);
      this.emit('fault', this.fault);
    }
    /* Send a command; resolves with the ACK text (or 'LINK_LOST'). */
    send(cmd) {
      if (!this.writer) return Promise.resolve('LINK_LOST');
      const expect = cmd.split(' ')[0];
      return new Promise(resolve => {
        const a = { cmd, expect, resolve };
        this.acks.push(a);
        if (cmd !== 'PING') this.log('tx', 'VC1 ' + cmd);
        this.writer.write(new TextEncoder().encode('VC1 ' + cmd + '\n')).catch(e => {
          this.acks = this.acks.filter(x => x !== a); resolve('LINK_LOST'); this.log('sys', 'USB write failed: ' + e.message);
        });
        setTimeout(() => { if (this.acks.includes(a)) { this.acks = this.acks.filter(x => x !== a); resolve('TIMEOUT'); } }, 1000);
      });
    }

    /* ---------- calibration in controller memory (NVS) ----------
       Record: integers (version 2: 13 + outlet count; version 1 firmware:
       17, five outlets; see the valve-commission README) plus the CRC. */
    _parseCal(text) {
      if (!text) return { state: 'NO_REPLY' };
      const f = text.split(' ');
      if (f.length === 1) return { state: f[0] };                 // NONE | CORRUPT | STORE_UNAVAILABLE
      const v = f.slice(0, -1).map(Number);
      const want = v[0] === 1 ? 17 : v[0] === 2 ? 13 + v[2] : NaN;
      if (v.length !== want || !v.every(Number.isSafeInteger)) return { state: 'MALFORMED' };
      return { state: 'OK', fields: v, crc: f[f.length - 1] };
    }
    async calGet() {
      this.calLine = null;
      const ack = await this.send('CAL GET');
      if (ack !== 'CAL') return { state: ack === 'UNKNOWN' ? 'UNSUPPORTED' : ack };
      return this._parseCal(this.calLine);
    }
    async calSave(fields) {
      this.calLine = null;
      const ack = await this.send('CAL SAVE ' + fields.join(' '));
      const back = this._parseCal(this.calLine);
      const same = back.state === 'OK' && back.fields.join(' ') === fields.join(' ');
      return { ok: ack === 'CAL_SAVED' && same, ack, back };
    }
    async calClear() { return this.send('CAL CLEAR'); }

    /* ---------- the controller interface ---------- */
    setPwm(us) {
      if (!this.connected) throw new Error('Not connected');
      us = Math.round(us);
      this.pwm = us; this.pwmEnabled = true; this.fault = null;
      this.send('HOLD ' + us).then(r => {
        if (r !== 'HOLD' && this.pwm === us) this._fault('HOLD_REJECTED', `HOLD ${us} → ${r}`);
      });
      this.emit('cmd', us);
    }
    disablePwm(reason) {
      if (!this.open) return;
      this.pwmEnabled = false;
      this.send('OFF');
      if (reason) this.log('sys', 'PWM off (' + reason + ')');
      this.emit('cmd', null);
    }
    readEncoder(logIt) {
      const r = this.encoderState();
      if (logIt && r) this.log('sys', `ENC raw=${r.raw} deg=${r.rawDeg.toFixed(2)} unwrapped=${r.unwrapped.toFixed(2)}`);
      return r;
    }
    encoderState() {
      const e = this.last; if (!e) return null;
      const weak = !(e.status & 32) || (e.status & 24);
      return { raw: e.raw, rawDeg: e.raw * 360 / COUNTS, unwrapped: e.pos * 360 / COUNTS,
        magnet: weak ? 'weak' : 'ok', agc: e.agc, magnitude: null };
    }
    truth() { return null; }
  }

  global.HYUsb = { UsbLink, RealClock, FILTERS };
})(window);
