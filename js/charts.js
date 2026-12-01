/* Heartline demo — SVG charts: sparkline, line (crosshair + tooltip), bars, ring gauge */
(function () {
  'use strict';
  var HL = window.HL, chart = (HL.chart = {}), uid = 0;
  var FIXED = 'vector-effect="non-scaling-stroke"', MIN_W = 200, TOUCH_TIP_MS = 1800;

  function extent(values, pad, floorMin, ceilMax) {
    var lo = Math.min.apply(null, values), hi = Math.max.apply(null, values);
    if (floorMin != null) lo = Math.min(lo, floorMin);
    if (ceilMax != null) hi = Math.max(hi, ceilMax);
    var span = hi - lo || 1;
    return [lo - span * pad, hi + span * pad];
  }
  function path(pts) {
    return pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join('');
  }

  /** Inline sparkline (no axes, no hover): a trend glyph beside a number. */
  chart.spark = function (values, opts) {
    opts = opts || {};
    var w = opts.w || 96, h = opts.h || 28, pad = 3, id = 'sp' + ++uid;
    var ex = extent(values, 0.08, opts.min), n = values.length;
    var pts = values.map(function (v, i) {
      return [pad + (i / (n - 1)) * (w - pad * 2), pad + (1 - (v - ex[0]) / (ex[1] - ex[0])) * (h - pad * 2)];
    });
    var color = opts.color || 'var(--chart-1)', last = pts[n - 1];
    var floor = '';
    if (opts.min != null) {
      var fy = pad + (1 - (opts.min - ex[0]) / (ex[1] - ex[0])) * (h - pad * 2);
      floor = '<line x1="0" x2="' + w + '" y1="' + fy.toFixed(1) + '" y2="' + fy.toFixed(1) + '" stroke="var(--line-strong)" stroke-dasharray="2 3" ' + FIXED + '/>';
    }
    // preserveAspectRatio="none" lets CSS stretch a sparkline to its container; strokes and the end dot keep their pixel size
    var dot = 'M' + last[0].toFixed(1) + ' ' + last[1].toFixed(1) + 'h0.01';
    return '<svg class="spark" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" role="img" aria-label="' + (opts.label || 'Trend') + '">' +
      '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + color + '" stop-opacity=".32"/><stop offset="1" stop-color="' + color + '" stop-opacity="0"/></linearGradient></defs>' +
      floor + '<path d="' + path(pts) + 'L' + last[0].toFixed(1) + ' ' + h + 'L' + pts[0][0] + ' ' + h + 'Z" fill="url(#' + id + ')"/>' +
      '<path d="' + path(pts) + '" fill="none" stroke="' + color + '" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" ' + FIXED + '/>' +
      '<path d="' + dot + '" fill="none" stroke="var(--surface-solid)" stroke-width="8.2" stroke-linecap="round" ' + FIXED + '/>' +
      '<path d="' + dot + '" fill="none" stroke="' + color + '" stroke-width="5.2" stroke-linecap="round" ' + FIXED + '/></svg>';
  };

  /* ---------- shared tooltip ---------- */
  function tip() {
    var el = document.getElementById('chart-tip');
    if (!el) { el = document.createElement('div'); el.id = 'chart-tip'; el.className = 'chart-tip'; document.body.appendChild(el); }
    return el;
  }
  function showTip(html, x, y) {
    var el = tip();
    el.innerHTML = html;
    el.classList.add('is-on');
    var w = el.offsetWidth, left = Math.max(8, Math.min(window.innerWidth - w - 8, x - w / 2));
    el.style.transform = 'translate(' + left + 'px,' + Math.max(8, y - el.offsetHeight - 14) + 'px)';
  }
  function hideTip() { clearTimeout(tipTimer); tip().classList.remove('is-on'); }
  chart.hideTip = hideTip;
  chart.showTip = showTip;

  /** Hover with a mouse; tap or drag sideways with a finger (the value lingers briefly after lift-off). */
  var tipTimer = null;
  function track(target, show, hide) {
    function on(e) { clearTimeout(tipTimer); show(e); }
    function off() { hide(); hideTip(); }
    target.addEventListener('pointerdown', on);
    target.addEventListener('pointermove', on);
    target.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') off(); });
    target.addEventListener('pointerup', function (e) { if (e.pointerType !== 'mouse') { clearTimeout(tipTimer); tipTimer = setTimeout(off, TOUCH_TIP_MS); } });
    target.addEventListener('pointercancel', off);
  }

  function watch(el, draw) {
    draw();
    if (!window.ResizeObserver) return;
    var last = el.clientWidth;
    var ro = new ResizeObserver(function () {
      if (!el.isConnected) { ro.disconnect(); return; }
      if (Math.abs(el.clientWidth - last) >= 1) { last = el.clientWidth; draw(); }
    });
    ro.observe(el);
  }

  /** Line chart with gridlines, optional target line, crosshair + tooltip. */
  chart.line = function (el, o) {
    if (!el) return;
    watch(el, function () {
      var w = Math.max(MIN_W, el.clientWidth), h = o.height || 200, m = { l: 36, r: 14, t: 12, b: 24 };
      var vals = o.values, n = vals.length, id = 'ln' + ++uid, fmt = o.fmt || function (v) { return v.toFixed(1); };
      var ex = extent(vals, 0.12, o.target, o.target);
      function X(i) { return m.l + (i / (n - 1)) * (w - m.l - m.r); }
      function Y(v) { return m.t + (1 - (v - ex[0]) / (ex[1] - ex[0])) * (h - m.t - m.b); }
      var pts = vals.map(function (v, i) { return [X(i), Y(v)]; }), color = o.color || 'var(--chart-1)';
      var grid = '';
      for (var g = 0; g <= 3; g++) {
        var gv = ex[0] + ((ex[1] - ex[0]) * g) / 3, gy = Y(gv);
        grid += '<line class="grid" x1="' + m.l + '" x2="' + (w - m.r) + '" y1="' + gy + '" y2="' + gy + '"/><text class="tick" x="' + (m.l - 8) + '" y="' + (gy + 3.5) + '" text-anchor="end">' + (o.tickFmt || fmt)(gv) + '</text>';
      }
      var xl = '';
      [0, Math.floor((n - 1) / 2), n - 1].forEach(function (i, k) {
        xl += '<text class="tick" x="' + X(i) + '" y="' + (h - 6) + '" text-anchor="' + (k === 0 ? 'start' : k === 2 ? 'end' : 'middle') + '">' + o.labels[i] + '</text>';
      });
      var target = '';
      if (o.target != null) {
        target = '<line class="target" x1="' + m.l + '" x2="' + (w - m.r) + '" y1="' + Y(o.target) + '" y2="' + Y(o.target) + '"/>' +
          '<text class="tick tick--target" x="' + (w - m.r) + '" y="' + (Y(o.target) - 5) + '" text-anchor="end">' + (o.targetLabel || 'Target') + '</text>';
      }
      var last = pts[n - 1];
      el.innerHTML = '<svg class="chart-svg" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="' + (o.label || 'Line chart') + '">' +
        '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + color + '" stop-opacity=".26"/><stop offset="1" stop-color="' + color + '" stop-opacity="0"/></linearGradient></defs>' +
        grid + xl + target +
        '<path d="' + path(pts) + 'L' + last[0] + ' ' + (h - m.b) + 'L' + pts[0][0] + ' ' + (h - m.b) + 'Z" fill="url(#' + id + ')"/>' +
        '<path class="draw" d="' + path(pts) + '" fill="none" stroke="' + color + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" pathLength="1"/>' +
        '<circle cx="' + last[0] + '" cy="' + last[1] + '" r="4" fill="' + color + '" stroke="var(--surface-solid)" stroke-width="2"/>' +
        '<g class="cross" opacity="0"><line y1="' + m.t + '" y2="' + (h - m.b) + '"/><circle r="4.5" fill="' + color + '" stroke="var(--surface-solid)" stroke-width="2"/></g>' +
        '<rect class="hit" x="' + m.l + '" y="0" width="' + (w - m.l - m.r) + '" height="' + h + '" fill="transparent"/></svg>';
      var svg = el.firstChild, cross = HL.$('.cross', svg), hit = HL.$('.hit', svg);
      track(hit, function (e) {
        var box = svg.getBoundingClientRect(), x = e.clientX - box.left;
        var i = HL.clamp(Math.round(((x - m.l) / (w - m.l - m.r)) * (n - 1)), 0, n - 1);
        cross.setAttribute('opacity', 1);
        cross.firstChild.setAttribute('x1', pts[i][0]); cross.firstChild.setAttribute('x2', pts[i][0]);
        cross.lastChild.setAttribute('cx', pts[i][0]); cross.lastChild.setAttribute('cy', pts[i][1]);
        showTip('<small>' + o.labels[i] + '</small><strong>' + fmt(vals[i]) + '</strong>' + (o.name ? '<span>' + o.name + '</span>' : ''), box.left + pts[i][0], box.top + pts[i][1]);
      }, function () { cross.setAttribute('opacity', 0); });
    });
  };

  /** Bar chart: thin bars, rounded tops, 2px gaps, per-bar hover tooltip. */
  chart.bars = function (el, o) {
    if (!el) return;
    watch(el, function () {
      var w = Math.max(MIN_W, el.clientWidth), h = o.height || 200, m = { l: 36, r: 8, t: 12, b: 24 };
      var vals = o.values, n = vals.length, fmt = o.fmt || function (v) { return String(Math.round(v)); };
      var hi = Math.max.apply(null, vals) * 1.12 || 1, slot = (w - m.l - m.r) / n, bw = Math.max(4, Math.min(22, slot - 2));
      function Y(v) { return m.t + (1 - v / hi) * (h - m.t - m.b); }
      var grid = '', bars = '';
      for (var g = 0; g <= 3; g++) {
        var gv = (hi * g) / 3, gy = Y(gv);
        grid += '<line class="grid" x1="' + m.l + '" x2="' + (w - m.r) + '" y1="' + gy + '" y2="' + gy + '"/><text class="tick" x="' + (m.l - 8) + '" y="' + (gy + 3.5) + '" text-anchor="end">' + Math.round(gv) + '</text>';
      }
      vals.forEach(function (v, i) {
        var x = m.l + i * slot + (slot - bw) / 2, y = Y(v), bh = Math.max(0, h - m.b - y), r = Math.min(4, bw / 2, bh);
        var d = 'M' + x + ' ' + (h - m.b) + 'V' + (y + r) + 'q0 ' + -r + ' ' + r + ' ' + -r + 'h' + (bw - 2 * r) + 'q' + r + ' 0 ' + r + ' ' + r + 'V' + (h - m.b) + 'Z';
        bars += '<g class="bar' + (i === n - 1 && o.lastPartial ? ' bar--partial' : '') + '" data-i="' + i + '"><rect x="' + (m.l + i * slot) + '" y="' + m.t + '" width="' + slot + '" height="' + (h - m.t - m.b) + '" fill="transparent"/>' +
          (bh > 0 ? '<path d="' + d + '" style="animation-delay:' + i * 18 + 'ms"/>' : '') + '</g>';
      });
      var xl = '';
      [0, Math.floor((n - 1) / 2), n - 1].forEach(function (i) {
        xl += '<text class="tick" x="' + (m.l + i * slot + slot / 2) + '" y="' + (h - 6) + '" text-anchor="middle">' + o.labels[i] + '</text>';
      });
      el.innerHTML = '<svg class="chart-svg" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="' + (o.label || 'Bar chart') + '">' + grid + xl + bars + '</svg>';
      var svg = el.firstChild;
      track(svg, function (e) {
        var g = e.target.closest('.bar');
        if (!g) { hideTip(); return; }
        var i = +g.getAttribute('data-i'), box = svg.getBoundingClientRect();
        showTip('<small>' + o.labels[i] + '</small><strong>' + fmt(vals[i]) + '</strong>' + (o.name ? '<span>' + o.name + '</span>' : ''), box.left + m.l + i * slot + slot / 2, box.top + Y(vals[i]));
      }, function () {});
    });
  };

  /** Ring gauge (single headline value). */
  chart.ring = function (value, o) {
    o = o || {};
    var size = o.size || 120, sw = o.stroke || 9, r = (size - sw) / 2, c = 2 * Math.PI * r, max = o.max || 100;
    var frac = HL.clamp(value / max, 0, 1), id = 'rg' + ++uid;
    var grad = o.colors || ['var(--brand-a)', 'var(--brand-b)'];
    return '<div class="ring" style="--sz:' + size + 'px"><svg width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '" aria-hidden="true">' +
      '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + grad[0] + '"/><stop offset="1" stop-color="' + grad[1] + '"/></linearGradient></defs>' +
      '<circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="var(--line)" stroke-width="' + sw + '"/>' +
      '<circle class="ring__arc" cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="url(#' + id + ')" stroke-width="' + sw + '" stroke-linecap="round" ' +
      'stroke-dasharray="' + c + '" style="--c:' + c + ';--off:' + c * (1 - frac) + '" transform="rotate(-90 ' + size / 2 + ' ' + size / 2 + ')"/></svg>' +
      '<div class="ring__label">' + (o.html || '<strong data-count="' + value + '" data-dp="' + (o.dp == null ? 1 : o.dp) + '">' + value.toFixed(o.dp == null ? 1 : o.dp) + '</strong>') + (o.sub ? '<small>' + o.sub + '</small>' : '') + '</div></div>';
  };

  /** Horizontal meter bar (0–100). */
  chart.meter = function (value, o) {
    o = o || {};
    return '<span class="meter" data-tone="' + (o.tone || '') + '"><i style="--v:' + HL.clamp(value, 0, 100) + '%"></i></span>';
  };
})();
