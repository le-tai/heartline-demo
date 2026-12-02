/* Heartline demo — core: namespace, seeded RNG, formatting, dates, icons */
(function () {
  'use strict';
  var HL = (window.HL = { views: {}, state: {} });

  /* ---------- seeded RNG (mulberry32 + FNV-1a string hash) ---------- */
  function hash(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
    return h >>> 0;
  }
  HL.hash = hash;
  HL.rng = function (seed) {
    var a = typeof seed === 'string' ? hash(seed) : seed >>> 0;
    function r() {
      a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    r.range = function (lo, hi) { return lo + r() * (hi - lo); };
    r.int = function (lo, hi) { return Math.floor(r.range(lo, hi + 1)); };
    r.pick = function (arr) { return arr[Math.floor(r() * arr.length)]; };
    r.chance = function (p) { return r() < p; };
    r.norm = function () { return (r() + r() + r() + r() - 2) / 0.58; }; // ~N(0,1)
    r.shuffle = function (arr) {
      var out = arr.slice();
      for (var i = out.length - 1; i > 0; i--) {
        var j = Math.floor(r() * (i + 1));
        var tmp = out[i]; out[i] = out[j]; out[j] = tmp;
      }
      return out;
    };
    return r;
  };

  /* ---------- small utils ---------- */
  HL.clamp = function (v, lo, hi) { return Math.max(lo, Math.min(hi, v)); };
  HL.esc = function (s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  HL.sum = function (arr) { var s = 0; for (var i = 0; i < arr.length; i++) s += arr[i]; return s; };
  HL.mean = function (arr) { return arr.length ? HL.sum(arr) / arr.length : 0; };
  HL.$ = function (sel, root) { return (root || document).querySelector(sel); };
  HL.$$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  HL.slug = function (s) { return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); };
  var mqPhone = window.matchMedia ? window.matchMedia('(max-width: 760px)') : null;
  HL.isPhone = function () { return !!(mqPhone && mqPhone.matches); }; // same breakpoint as the phone layer in mobile.css
  HL.reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- formatting ---------- */
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  HL.fmtDur = function (sec) {
    sec = Math.max(0, Math.round(sec));
    var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    return h ? h + ':' + pad(m) + ':' + pad(s) : m + ':' + pad(s);
  };
  HL.fmtClock = function (d) {
    var h = d.getHours(), m = d.getMinutes();
    return ((h + 11) % 12 + 1) + ':' + pad(m) + ' ' + (h < 12 ? 'AM' : 'PM');
  };
  var DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  HL.fmtDate = function (d) { return MON[d.getMonth()] + ' ' + d.getDate(); };
  HL.fmtDay = function (d) { return DOW[d.getDay()] + ', ' + HL.fmtDate(d); };
  HL.fmtNum = function (n, dp) {
    return Number(n).toLocaleString('en-US', { minimumFractionDigits: dp || 0, maximumFractionDigits: dp || 0 });
  };
  HL.fmtMoney = function (n) { return '$' + HL.fmtNum(n, n % 1 ? 2 : 0); };

  /* ---------- dates: index 0 = oldest workday … T = today ---------- */
  /* Demo clock: "now" is the real time on a weekday afternoon; otherwise it is mapped to mid-afternoon on the
     latest weekday (fixed offset taken at load, so it still ticks). Keeps today's calls from being stamped in the future. */
  var DEMO_FROM_MIN = 13 * 60, DEMO_TO_MIN = 16 * 60, DEMO_ANCHOR = [14, 36];
  var demoOffset = (function () {
    var real = new Date(), anchor = new Date(real), mins = real.getHours() * 60 + real.getMinutes();
    var weekend = real.getDay() === 0 || real.getDay() === 6;
    if (!weekend && mins >= DEMO_FROM_MIN && mins <= DEMO_TO_MIN) return 0;
    while (anchor.getDay() === 0 || anchor.getDay() === 6) anchor.setDate(anchor.getDate() - 1);
    anchor.setHours(DEMO_ANCHOR[0], DEMO_ANCHOR[1], real.getSeconds(), 0);
    return anchor.getTime() - real.getTime();
  })();
  HL.now = function () { return Date.now() + demoOffset; };
  HL.nowDate = function () { return new Date(HL.now()); };

  var midnight = HL.nowDate(); midnight.setHours(0, 0, 0, 0);
  HL.todayDate = midnight;
  HL.workday = function (k) { // k workdays before today (0 = today)
    var d = new Date(midnight);
    while (k > 0) {
      d.setDate(d.getDate() - 1);
      if (d.getDay() !== 0 && d.getDay() !== 6) k--;
    }
    return d;
  };
  HL.N = 44; HL.T = 43;
  HL.DAYS = [];
  for (var i = 0; i < HL.N; i++) HL.DAYS.push(HL.workday(HL.T - i));
  HL.relDay = function (d) {
    var diff = Math.round((midnight - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
    if (diff === 0) return 'Today';
    if (diff === 1) return 'Yesterday';
    return HL.fmtDay(d);
  };
  HL.at = function (day, h, m) { var d = new Date(day); d.setHours(h, m || 0, 0, 0); return d; };
  HL.ago = function (ts) {
    var s = Math.max(0, Math.round((HL.now() - ts) / 1000));
    if (s < 45) return 'just now';
    if (s < 3600) return Math.round(s / 60) + ' min ago';
    if (s < 86400) return Math.round(s / 3600) + ' hr ago';
    return Math.round(s / 86400) + 'd ago';
  };

  /* ---------- icons (inline SVG, 24px grid, stroke) ---------- */
  var P = {
    board: '<rect x="3" y="3" width="7" height="9" rx="2"/><rect x="14" y="3" width="7" height="5" rx="2"/><rect x="14" y="12" width="7" height="9" rx="2"/><rect x="3" y="16" width="7" height="5" rx="2"/>',
    trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4Z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
    flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
    coach: '<path d="M12 3 2 8l10 5 10-5-10-5Z"/><path d="M6 10.5V16c0 1.5 3 3 6 3s6-1.5 6-3v-5.5M22 8v6"/>',
    gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M5 12v9h14v-9M12 8v13M12 8S10.5 3 8 3a2.5 2.5 0 0 0 0 5h4ZM12 8s1.5-5 4-5a2.5 2.5 0 0 1 0 5h-4Z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z"/>',
    back: '<path d="M15 6l-6 6 6 6"/>',
    chevron: '<path d="M9 6l6 6-6 6"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
    down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
    alert: '<path d="M12 3 2 20h20L12 3Z"/><path d="M12 10v4M12 17v.5"/>',
    shield: '<path d="M12 3 4 6v6c0 4.5 3.4 8 8 9 4.600-1 8-4.500 8-9V6l-8-3Z"/>',
    heart: '<path d="M12 20s-7-4.500-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.500-9 9-9 9Z"/>',
    mute: '<path d="M4 9v6h4l5 4V5L8 9H4Z"/><path d="m17 9 4 6M21 9l-4 6"/>',
    script: '<path d="M6 3h9l4 4v14H6V3Z"/><path d="M14 3v5h5M9 12h7M9 16h5"/>',
    loop: '<path d="M4 12a8 8 0 0 1 14-5l2 2M20 5v4h-4M20 12a8 8 0 0 1-14 5l-2-2M4 19v-4h4"/>',
    frown: '<circle cx="12" cy="12" r="9"/><path d="M8.500 16s1.200-2 3.500-2 3.500 2 3.500 2M9 9.500v.5M15 9.500v.5"/>',
    star: '<path d="m12 3 2.700 5.800 6.300.800-4.600 4.400 1.200 6.300L12 17.200 6.400 20.300l1.200-6.300L3 9.600l6.300-.800L12 3Z"/>',
    play: '<path d="M7 4.500v15l12-7.500-12-7.500Z"/>',
    pause: '<path d="M7 4h3.500v16H7zM13.500 4H17v16h-3.500z"/>',
    sms: '<path d="M4 5h16v11H9l-5 4V5Z"/><path d="M8 9.500h8M8 12.500h5"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.600-6 8-6s8 2 8 6"/>',
    bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    send: '<path d="M4 12 20 4l-6 16-3-7-7-1Z"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    sidebar: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 4v16"/>',
    trend: '<path d="M3 17l6-6 4 4 8-8M15 7h6v6"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.500 12H22M4.900 4.900l1.800 1.800M17.300 17.300l1.800 1.800M4.900 19.100l1.800-1.800M17.300 6.700l1.800-1.800"/>',
    moon: '<path d="M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500Z"/>',
    reset: '<path d="M4 12a8 8 0 1 0 2.600-5.900L4 8.500M4 4v4.500h4.500"/>'
  };
  HL.icon = function (name, size) {
    var s = size || 18;
    return '<svg class="ico" width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      (P[name] || '').replace(/(\d)\.(\d)00/g, '$1.$2') + '</svg>';
  };
})();
