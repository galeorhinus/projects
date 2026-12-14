/* ==========================================================================
   Minimal SVG chart helper (no dependencies).
   HYChart.mount(el) -> chart; chart.update(spec) redraws; redraws on resize.
   spec = {
     series: [{ name, color, type: 'line'|'step'|'scatter'|'bar'|'err', pts, dash, r, width }],
       line/step/scatter pts: [[x,y],...]; err pts: [[x,mean,sd],...]; bar pts: [[x0,x1,y],...]
     x: { label, min, max, fmt }, y: { label, min, max, fmt },
     hlines: [{ y, label, color, dash }], vbands: [{ x0, x1, color }],
     empty: 'text when no data', legend: true
   }
   ========================================================================== */
(function (global) {
  'use strict';
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function niceTicks(min, max, n) {
    if (!isFinite(min) || !isFinite(max)) return [];
    if (min === max) { min -= 1; max += 1; }
    const span = max - min;
    const step0 = span / Math.max(1, n);
    const mag = Math.pow(10, Math.floor(Math.log10(step0)));
    const f = step0 / mag;
    const step = (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * mag;
    const out = [];
    for (let v = Math.ceil(min / step) * step; v <= max + step * 1e-9; v += step) out.push(+v.toPrecision(12));
    return out;
  }
  function extent(spec, axis) {
    let lo = Infinity, hi = -Infinity;
    for (const s of spec.series || []) {
      for (const p of s.pts || []) {
        if (axis === 'x') {
          if (s.type === 'bar') { lo = Math.min(lo, p[0]); hi = Math.max(hi, p[1]); }
          else { lo = Math.min(lo, p[0]); hi = Math.max(hi, p[0]); }
        } else {
          if (s.type === 'bar') { lo = Math.min(lo, 0); hi = Math.max(hi, p[2]); }
          else if (s.type === 'err') { lo = Math.min(lo, p[1] - p[2]); hi = Math.max(hi, p[1] + p[2]); }
          else if (p[1] != null) { lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]); }
        }
      }
    }
    if (axis === 'y') for (const h of spec.hlines || []) { lo = Math.min(lo, h.y); hi = Math.max(hi, h.y); }
    return [lo, hi];
  }

  function mount(el) {
    el.classList.add('chart');
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    el.appendChild(svg);
    let spec = { series: [] };
    const draw = () => {
      const W = el.clientWidth, H = el.clientHeight;
      if (!W || !H) return;
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      const narrow = W < 420;
      const m = { l: narrow ? 40 : 52, r: 12, t: spec.legend === false ? 10 : 24, b: spec.x && spec.x.hideAxis ? 8 : 30 };
      const pw = W - m.l - m.r, ph = H - m.t - m.b;
      let [x0, x1] = extent(spec, 'x');
      let [y0, y1] = extent(spec, 'y');
      const has = isFinite(x0) && isFinite(y0);
      if (spec.x && spec.x.min != null) x0 = spec.x.min;
      if (spec.x && spec.x.max != null) x1 = spec.x.max;
      if (spec.y && spec.y.min != null) y0 = spec.y.min;
      if (spec.y && spec.y.max != null) y1 = spec.y.max;
      if (!has) {
        svg.innerHTML = `<rect x="${m.l}" y="${m.t}" width="${Math.max(0, pw)}" height="${Math.max(0, ph)}" class="c-frame"/><text x="${W / 2}" y="${H / 2}" class="c-empty" text-anchor="middle">${esc(spec.empty || 'No data yet')}</text>`;
        return;
      }
      if (x0 === x1) { x0 -= 1; x1 += 1; }
      if (y0 === y1) { const d = Math.max(0.5, Math.abs(y0) * 0.01); y0 -= d; y1 += d; }
      if (!(spec.y && spec.y.min != null && spec.y.max != null)) { const pad = (y1 - y0) * 0.08; y0 -= pad; y1 += pad; }
      const X = v => m.l + (v - x0) / (x1 - x0) * pw;
      const Y = v => m.t + ph - (v - y0) / (y1 - y0) * ph;
      const fx = (spec.x && spec.x.fmt) || (v => +v.toFixed(2));
      const fy = (spec.y && spec.y.fmt) || (v => +v.toFixed(2));
      let g = `<rect x="${m.l}" y="${m.t}" width="${pw}" height="${ph}" class="c-frame"/>`;
      for (const b of spec.vbands || []) g += `<rect x="${X(Math.max(b.x0, x0))}" y="${m.t}" width="${Math.max(0, X(Math.min(b.x1, x1)) - X(Math.max(b.x0, x0)))}" height="${ph}" fill="${b.color}" opacity=".12"/>`;
      let lastY = null;
      for (const t of niceTicks(y0, y1, narrow ? 3 : 5)) if (String(fy(t)) !== lastY && (lastY = String(fy(t)))) g += `<line x1="${m.l}" x2="${m.l + pw}" y1="${Y(t)}" y2="${Y(t)}" class="c-grid"/><text x="${m.l - 6}" y="${Y(t) + 4}" class="c-tick" text-anchor="end">${esc(fy(t))}</text>`;
      if (!(spec.x && spec.x.hideAxis)) for (const t of niceTicks(x0, x1, narrow ? 3 : 6)) g += `<line x1="${X(t)}" x2="${X(t)}" y1="${m.t}" y2="${m.t + ph}" class="c-grid"/><text x="${X(t)}" y="${m.t + ph + 14}" class="c-tick" text-anchor="middle">${esc(fx(t))}</text>`;
      if (spec.x && spec.x.label && !spec.x.hideAxis) g += `<text x="${m.l + pw}" y="${H - 3}" class="c-label" text-anchor="end">${esc(spec.x.label)}</text>`;
      if (spec.y && spec.y.label) g += `<text x="${m.l}" y="${m.t - 8}" class="c-label">${esc(spec.y.label)}</text>`;
      g += `<clipPath id="clip${el.id}"><rect x="${m.l}" y="${m.t}" width="${pw}" height="${ph}"/></clipPath><g clip-path="url(#clip${el.id})">`;
      for (const h of spec.hlines || []) g += `<line x1="${m.l}" x2="${m.l + pw}" y1="${Y(h.y)}" y2="${Y(h.y)}" stroke="${h.color || 'currentColor'}" stroke-dasharray="${h.dash || '4 3'}" stroke-width="1"/>`;
      for (const s of spec.series || []) {
        const pts = s.pts || [];
        const c = s.color;
        if (s.type === 'scatter') {
          for (const p of pts) g += s.shape === 'diamond'
            ? `<path d="M${X(p[0])} ${Y(p[1]) - 5}l5 5-5 5-5-5z" fill="${c}" stroke="var(--panel)" stroke-width="1"/>`
            : `<circle cx="${X(p[0])}" cy="${Y(p[1])}" r="${s.r || 2.6}" fill="${c}" fill-opacity="${s.opacity || 0.75}"/>`;
        } else if (s.type === 'err') {
          for (const p of pts) g += `<line x1="${X(p[0])}" x2="${X(p[0])}" y1="${Y(p[1] - p[2])}" y2="${Y(p[1] + p[2])}" stroke="${c}" stroke-width="1.5"/><line x1="${X(p[0]) - 4}" x2="${X(p[0]) + 4}" y1="${Y(p[1] - p[2])}" y2="${Y(p[1] - p[2])}" stroke="${c}"/><line x1="${X(p[0]) - 4}" x2="${X(p[0]) + 4}" y1="${Y(p[1] + p[2])}" y2="${Y(p[1] + p[2])}" stroke="${c}"/><rect x="${X(p[0]) - 3}" y="${Y(p[1]) - 3}" width="6" height="6" fill="${c}"/>`;
        } else if (s.type === 'bar') {
          for (const p of pts) g += `<rect x="${X(p[0]) + 1}" y="${Y(p[2])}" width="${Math.max(1, X(p[1]) - X(p[0]) - 2)}" height="${Math.max(0, Y(0) - Y(p[2]))}" fill="${c}" fill-opacity=".8"/>`;
        } else {
          let d = '', pen = false, prev = null;
          for (const p of pts) {
            if (p[1] == null) { pen = false; prev = null; continue; }
            if (!pen) { d += `M${X(p[0]).toFixed(1)} ${Y(p[1]).toFixed(1)}`; pen = true; }
            else if (s.type === 'step') d += `H${X(p[0]).toFixed(1)}V${Y(p[1]).toFixed(1)}`;
            else d += `L${X(p[0]).toFixed(1)} ${Y(p[1]).toFixed(1)}`;
            prev = p;
          }
          if (s.type === 'step' && prev && pts.length) d += `H${X(pts[pts.length - 1][0]).toFixed(1)}`;
          g += `<path d="${d}" fill="none" stroke="${c}" stroke-width="${s.width || 1.5}" stroke-dasharray="${s.dash || ''}" stroke-linejoin="round"/>`;
          if (s.dots) for (const p of pts) if (p[1] != null) g += `<circle cx="${X(p[0])}" cy="${Y(p[1])}" r="2.8" fill="${c}"/>`;
        }
      }
      g += '</g>';
      for (const h of spec.hlines || []) if (h.label) g += `<text x="${m.l + pw - 4}" y="${Y(h.y) - 4}" class="c-tick" text-anchor="end" fill="${h.color || 'currentColor'}">${esc(h.label)}</text>`;
      if (spec.legend !== false) {
        let lx = m.l + (spec.y && spec.y.label ? Math.min(220, spec.y.label.length * 6.4 + 18) : 0);
        for (const s of (spec.series || []).filter(s => s.name)) {
          const w = s.name.length * 6.2 + 22;
          if (lx + w > W) break;
          g += `<rect x="${lx}" y="${m.t - 15}" width="10" height="${s.type === 'line' || s.type === 'step' ? 2 : 8}" transform="translate(0 ${s.type === 'line' || s.type === 'step' ? 3 : 0})" fill="${s.color}"/><text x="${lx + 14}" y="${m.t - 8}" class="c-legend">${esc(s.name)}</text>`;
          lx += w;
        }
      }
      svg.innerHTML = g;
    };
    const ro = new ResizeObserver(draw);
    ro.observe(el);
    return { update(s) { spec = s; draw(); }, redraw: draw };
  }

  global.HYChart = { mount, esc };
})(window);
