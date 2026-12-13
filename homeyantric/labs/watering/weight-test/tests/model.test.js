// node tests/model.test.js — dashboard model checks with synthetic data.
'use strict';
const assert = require('assert');
const WT = require('../ui/model.js');
const near = (a, b, tol, msg) => assert(Math.abs(a - b) <= (tol || 1e-9), msg + ': ' + a + ' vs ' + b);

// Protocol
assert.deepStrictEqual(WT.parseLine('WT1 S 12 3456 -81234 -81200 10 0'),
  { type: 'S', seq: 12, t: 3456, raw: -81234, filtered: -81200, filled: 10, flags: 0 });
const h = WT.parseLine('WT1 H 5000 OK 10012 37 48 0 0 1 10 500');
assert(h.type === 'H' && h.state === 'OK' && h.rateHz === 10.012 && h.age === 37 && h.saturated === 1 && h.timeoutMs === 500);
assert(WT.parseLine('WT1 H 5000 OK 0 -1 0 0 0 0 10 500').age === -1, 'no valid sample yet');
assert.deepStrictEqual(WT.parseLine('WT1 INFO 1 5 6 10 500'), { type: 'INFO', protocol: 1, dt: 5, sck: 6, avg: 10, timeoutMs: 500 });
assert.deepStrictEqual(WT.parseLine('WT1 ACK AVG'), { type: 'ACK', result: 'AVG' });
for (const bad of ['WT1 S 1 2 3', 'WT1 S a b c d e f', 'WT1 H 1 BAD 0 0 0 0 0 0 10 500', 'VC1 STATE 1', 'garbage', ''])
  assert.strictEqual(WT.parseLine(bad), null, bad);
assert(WT.usable({ flags: 0 }) && !WT.usable({ flags: WT.FLAG.SETTLING }));

// Statistics
const s = WT.stats([2, 4, 4, 4, 5, 5, 7, 9]);
near(s.mean, 5, 0, 'mean'); near(s.sd, Math.sqrt(32 / 7), 1e-12, 'sample sd'); assert(s.p2p === 7 && s.min === 2 && s.max === 9);
assert(WT.stats([]).n === 0 && Number.isNaN(WT.stats([]).mean));

// Steadiness guard
const still = Array(50).fill(0).map((_, i) => 1000 + (i % 5) - 2);
assert(WT.steady(still).steady, 'noise only');
assert(!WT.steady(still.map((v, i) => i < 3 ? v : v - 21500)).steady, 'weight placed during capture');
assert(!WT.steady(still.map((v, i) => v + i)).steady, 'ramp of 50 counts');
assert(!WT.steady([1, 2]).steady, 'too short');

// Calibration, both signs
const tare = -81000;
const fPos = WT.factorFrom(tare, tare + 21500, 500), fNeg = WT.factorFrom(tare, tare - 21500, 500);
near(fPos, 43, 0, 'positive factor'); near(fNeg, -43, 0, 'negative factor');
near(WT.grams(tare - 4300, { tare, factor: fNeg }), 100, 1e-9, 'negative factor grams');
assert(WT.factorFrom(tare, tare + 20, 500) === null, 'noise-level change rejected');
assert(WT.factorFrom(tare, tare + 2000, 0) === null, 'zero weight rejected');
assert(WT.grams(123, { tare: null, factor: 43 }) === null && WT.grams(123, null) === null, 'uncalibrated');
assert(!WT.calibrated({ tare, factor: 0 }));

// Linearity: points at 43.0 counts/g with a 0.2 % non-linearity at 1000 g
const lin = WT.linearity([{ grams: 200, delta: 8600 }, { grams: 500, delta: 21500 }, { grams: 1000, delta: 43086 }], 43);
near(lin.rows[2].activeError, 2, 1e-9, 'active error');
assert(lin.fit > 43 && lin.fit < 43.1 && lin.worstPercentOfMax < 0.2);

// Press response: three sensors push down, one reversed
const base = Array(30).fill(0).map((_, i) => 1000 + (i % 3) - 1);
const pressDown = base.map(() => 1000 - 900), pressUp = base.map(() => 1000 + 850);
const release = base.slice();
const r = WT.pressResponse(base, pressDown, release);
assert(r.direction === -1 && r.distinct && Math.abs(r.peak + 900) < 1 && Math.abs(r.residual) < 1);
const weak = WT.pressResponse(base, base.map(v => v + 3), release);
assert(!weak.distinct, 'noise-level press not distinct');
assert.deepStrictEqual(WT.agreement({ 1: r, 2: r, 3: r }), { tested: 3, agree: true, direction: -1 });
assert(WT.agreement({ 1: r, 2: WT.pressResponse(base, pressUp, release) }).agree === false);
assert(WT.agreement({ 1: r, 2: weak }).agree === null, 'weak test excluded');

// Corner loading
const c = WT.corners([{ location: 'center', grams: 500 }, { location: 'center', grams: 501 },
  { location: 's1', grams: 497 }, { location: 's2', grams: 503 }], 500);
const s1 = c.rows.find(x => x.location === 's1');
near(s1.vsCenter, -3.5, 1e-9, 'corner vs centre'); near(c.spread, 6, 1e-9, 'spread'); near(s1.vsNominal, -3, 1e-9, 'vs nominal');

// Drift: 0.5 g/min ramp over 5 minutes
const pts = []; for (let t = 0; t <= 300000; t += 100) pts.push({ t, v: 0.5 * t / 60000 });
const d = WT.drift(pts, 10000);
near(d.slopePerMin, 0.5, 1e-9, 'slope'); near(d.change, 2.5 - 0.5 * 10000 / 60000, 1e-6, 'start/end change'); near(d.durationS, 300, 0, 'duration');
assert(WT.drift(pts.slice(0, 3)) === null);

// Persistence record and CSV
assert(WT.validCalibration({ schema: WT.SCHEMA, factor: 43, tare, points: [] }));
assert(!WT.validCalibration({ schema: WT.SCHEMA, factor: 0, tare, points: [] }) && !WT.validCalibration({ factor: 43, tare, points: [] }));
const text = WT.csv([{ host_time: 'x', seq: 1, raw: -5, grams: null, note: 'load "A", placed' }]);
const lines = text.trim().split('\n');
assert(lines[0] === WT.CSV_HEADER.join(',') && lines[1] === 'x,,1,-5,,,,,,,"load ""A"", placed"');

console.log('PASS dashboard model: protocol, statistics, signed calibration, linearity, press direction, corners, drift, CSV');
