// WT1 dashboard model: protocol parsing, statistics, calibration and analyses.
// Pure functions, no DOM. Runs in the browser and in Node (tests/model.test.js).
// Kept to ES2018 so the repository's Node runtime can test it.
'use strict';
(function (root) {
  const FLAG = { SATURATED: 1, SETTLING: 2, STUCK: 4 };
  const SCHEMA = 'WT1-calibration-1';

  function ints(fields, n) {
    if (fields.length !== n) return null;
    const out = fields.map(Number);
    return out.every(Number.isInteger) ? out : null;
  }

  // Parse one device line. Unknown or malformed lines return null.
  function parseLine(line) {
    const f = String(line).trim().split(/\s+/);
    if (f[0] !== 'WT1') return null;
    if (f[1] === 'S') {
      const v = ints(f.slice(2), 6);
      if (!v) return null;
      return { type: 'S', seq: v[0], t: v[1], raw: v[2], filtered: v[3], filled: v[4], flags: v[5] };
    }
    if (f[1] === 'H') {
      const state = f[3];
      const v = ints([f[2]].concat(f.slice(4)), 9);
      if (!v || ['WAIT', 'OK', 'TIMEOUT', 'STUCK'].indexOf(state) < 0) return null;
      return { type: 'H', t: v[0], state, rateHz: v[1] / 1000, age: v[2], valid: v[3], timeouts: v[4],
        invalid: v[5], saturated: v[6], avg: v[7], timeoutMs: v[8] };
    }
    if (f[1] === 'INFO') {
      const v = ints(f.slice(2), 5);
      if (!v) return null;
      return { type: 'INFO', protocol: v[0], dt: v[1], sck: v[2], avg: v[3], timeoutMs: v[4] };
    }
    if (f[1] === 'ACK' && f.length === 3) return { type: 'ACK', result: f[2] };
    if (f[1] === 'EVENT' && f.length === 3) return { type: 'EVENT', name: f[2] };
    return null;
  }

  // A sample that represents a settled, unsaturated conversion.
  const usable = s => s.flags === 0;

  function stats(values) {
    const n = values.length;
    if (!n) return { n: 0, min: NaN, max: NaN, mean: NaN, sd: NaN, p2p: NaN };
    let min = Infinity, max = -Infinity, sum = 0;
    for (const v of values) { if (v < min) min = v; if (v > max) max = v; sum += v; }
    const mean = sum / n;
    let ss = 0;
    for (const v of values) ss += (v - mean) * (v - mean);
    return { n, min, max, mean, sd: n > 1 ? Math.sqrt(ss / (n - 1)) : 0, p2p: max - min };
  }

  // A capture is steady if its two halves agree within max(5 x noise, floor)
  // counts. Noise is estimated from the median absolute successive difference
  // (median |dx| = 0.954 sigma for Gaussian noise), which a single step from a
  // weight being placed or removed cannot inflate.
  function steady(values, floor) {
    const h = Math.floor(values.length / 2);
    if (h < 2) return { steady: false, shift: NaN, tolerance: NaN, noise: NaN };
    const diffs = [];
    for (let i = 1; i < values.length; i++) diffs.push(Math.abs(values[i] - values[i - 1]));
    diffs.sort((x, y) => x - y);
    const m = diffs.length, median = m % 2 ? diffs[(m - 1) / 2] : (diffs[m / 2 - 1] + diffs[m / 2]) / 2;
    const noise = median / 0.954;
    const tolerance = Math.max(5 * noise, floor || 20);
    const shift = stats(values.slice(h)).mean - stats(values.slice(0, h)).mean;
    return { steady: Math.abs(shift) <= tolerance, shift, tolerance, noise };
  }

  // Calibration: grams = (counts - tare) / factor. factor is counts per gram, either sign.
  function calibrated(cal) {
    return !!cal && Number.isFinite(cal.factor) && cal.factor !== 0 && Number.isFinite(cal.tare);
  }
  function grams(counts, cal) {
    return calibrated(cal) && Number.isFinite(counts) ? (counts - cal.tare) / cal.factor : null;
  }
  // Counts per gram from a tare mean and a loaded mean. Requires a change of at
  // least minDelta counts so that noise cannot produce a calibration.
  function factorFrom(tare, loaded, knownGrams, minDelta) {
    if (!Number.isFinite(tare) || !Number.isFinite(loaded) || !(knownGrams > 0)) return null;
    const delta = loaded - tare;
    if (Math.abs(delta) < (minDelta || 50)) return null;
    return delta / knownGrams;
  }
  // Least-squares slope through the tare (origin) of {grams, delta} points,
  // and each point's error in grams against both the active and fitted factor.
  function linearity(points, activeFactor) {
    const pts = points.filter(p => p.grams > 0 && Number.isFinite(p.delta));
    if (!pts.length) return null;
    let sxy = 0, sxx = 0, maxLoad = 0;
    for (const p of pts) { sxy += p.grams * p.delta; sxx += p.grams * p.grams; maxLoad = Math.max(maxLoad, p.grams); }
    const fit = sxy / sxx;
    const rows = pts.map(p => ({
      grams: p.grams, delta: p.delta,
      activeError: activeFactor ? p.delta / activeFactor - p.grams : null,
      fitError: p.delta / fit - p.grams,
    }));
    const worst = rows.reduce((m, r) => Math.max(m, Math.abs(r.fitError)), 0);
    return { fit, rows, worstFitError: worst, worstPercentOfMax: 100 * worst / maxLoad };
  }

  // Operator press test on one sensor: baseline (hands off), press, release.
  // Uses raw counts from usable samples only.
  function pressResponse(baseline, press, release) {
    const b = stats(baseline), r = stats(release.slice(Math.floor(release.length / 2)));
    if (!b.n || !press.length || !r.n) return null;
    let peak = 0;
    for (const v of press) if (Math.abs(v - b.mean) > Math.abs(peak)) peak = v - b.mean;
    const residual = r.mean - b.mean;
    return {
      baseline: b.mean, baselineSd: b.sd, peak, direction: peak > 0 ? 1 : peak < 0 ? -1 : 0,
      residual, residualPercent: peak ? 100 * Math.abs(residual) / Math.abs(peak) : null,
      // A response is distinguishable only if it clearly exceeds baseline noise.
      distinct: Math.abs(peak) > Math.max(10 * b.sd, 20),
    };
  }
  // Direction agreement of the latest test per sensor.
  function agreement(latest) {
    const dirs = Object.keys(latest).map(k => latest[k]).filter(t => t && t.distinct).map(t => t.direction);
    if (dirs.length < 2) return { tested: dirs.length, agree: null };
    return { tested: dirs.length, agree: dirs.every(d => d === dirs[0]), direction: dirs[0] };
  }

  // Corner loading: rows {location, grams}. Compares location means to the centre mean.
  function corners(rows, nominal) {
    const by = {};
    for (const r of rows) (by[r.location] = by[r.location] || []).push(r.grams);
    const centre = by.center ? stats(by.center).mean : null;
    const out = Object.keys(by).map(location => {
      const s = stats(by[location]);
      return { location, n: s.n, mean: s.mean, sd: s.sd, range: s.p2p,
        vsCenter: centre === null ? null : s.mean - centre,
        vsCenterPercent: centre ? 100 * (s.mean - centre) / centre : null,
        vsNominal: nominal > 0 ? s.mean - nominal : null };
    });
    const spread = out.length > 1 ? stats(out.map(r => r.mean)).p2p : null;
    return { rows: out, spread };
  }

  // Drift over a recording of {t (ms), v}: end-window minus start-window means,
  // least-squares slope per minute and overall spread.
  function drift(points, windowMs) {
    if (points.length < 4) return null;
    const w = windowMs || 10000, t0 = points[0].t, t1 = points[points.length - 1].t;
    const head = points.filter(p => p.t - t0 <= w).map(p => p.v);
    const tail = points.filter(p => t1 - p.t <= w).map(p => p.v);
    let st = 0, sv = 0;
    for (const p of points) { st += p.t; sv += p.v; }
    const mt = st / points.length, mv = sv / points.length;
    let num = 0, den = 0;
    for (const p of points) { num += (p.t - mt) * (p.v - mv); den += (p.t - mt) * (p.t - mt); }
    const all = stats(points.map(p => p.v));
    const start = stats(head).mean, end = stats(tail).mean;
    return { durationS: (t1 - t0) / 1000, start, end, change: end - start,
      slopePerMin: den ? 60000 * num / den : 0, sd: all.sd, p2p: all.p2p, n: all.n };
  }

  function validCalibration(c) {
    return !!c && c.schema === SCHEMA && Number.isFinite(c.factor) && c.factor !== 0 &&
      Number.isFinite(c.tare) && Array.isArray(c.points);
  }

  const CSV_HEADER = ['host_time', 'device_ms', 'seq', 'raw', 'filtered', 'avg_window', 'flags',
    'tare_counts', 'counts_per_gram', 'grams', 'note'];
  function csvCell(v) {
    if (v === null || v === undefined || (typeof v === 'number' && !Number.isFinite(v))) return '';
    const s = String(v);
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function csv(rows) {
    return [CSV_HEADER.join(',')].concat(rows.map(r => CSV_HEADER.map(k => csvCell(r[k])).join(','))).join('\n') + '\n';
  }

  const api = { FLAG, SCHEMA, parseLine, usable, stats, steady, calibrated, grams, factorFrom, linearity,
    pressResponse, agreement, corners, drift, validCalibration, csv, CSV_HEADER };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.WT = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
