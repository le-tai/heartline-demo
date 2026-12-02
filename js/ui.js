/* Heartline demo — shared UI pieces: avatars, pills, toasts, count-up, modal, FLIP */
(function () {
  'use strict';
  var HL = window.HL, esc = HL.esc, ui = (HL.ui = {});

  ui.avatar = function (a, size) {
    return '<span class="avatar" style="--h:' + a.hue + ';--sz:' + (size || 36) + 'px;--team:' + a.team.color + '" aria-hidden="true">' + esc(a.initials) + '</span>';
  };
  ui.agentLink = function (a, opts) {
    opts = opts || {};
    return '<a class="agent-link" href="#/agent/' + a.id + (opts.tab ? '/' + opts.tab : '') + '">' + ui.avatar(a, opts.size || 32) +
      '<span class="agent-link__text"><strong>' + esc(a.name) + '</strong>' + (opts.noTeam ? '' : '<small>' + esc(a.team.name) + '</small>') + '</span></a>';
  };
  ui.teamDot = function (team) { return '<i class="team-dot" style="--team:' + team.color + '"></i>'; };

  ui.STATUS = {
    oncall: { label: 'On call', icon: 'phone' }, available: { label: 'Available', icon: 'check' },
    acw: { label: 'After-call work', icon: 'script' }, brk: { label: 'Break', icon: 'clock' }
  };
  ui.statusPill = function (status) {
    return '<span class="status-pill" data-status="' + status + '"><i class="pulse"></i><span>' + ui.STATUS[status].label + '</span></span>';
  };
  ui.sev = function (sev) {
    var icon = sev === 'positive' ? 'heart' : sev === 'critical' ? 'alert' : sev === 'high' ? 'alert' : 'flag';
    return '<span class="sev" data-sev="' + sev + '">' + HL.icon(icon, 13) + HL.SEV[sev].label + '</span>';
  };
  ui.scoreTone = function (v) { return v >= 90 ? 'great' : v >= HL.QA_MIN ? 'ok' : v >= 70 ? 'warn' : 'bad'; };
  ui.scoreChip = function (v) { return '<span class="score-chip" data-tone="' + ui.scoreTone(v) + '">' + Math.round(v) + '</span>'; };

  /** Delta badge. `invert` = lower is better (AHT, transfer rate). */
  ui.delta = function (now, prev, opts) {
    opts = opts || {};
    var d = now - prev, dp = opts.dp == null ? 1 : opts.dp, mag = Math.abs(d);
    if (mag < Math.pow(10, -dp) / 2) return '<span class="delta flat">— no change</span>';
    var up = d > 0, good = opts.invert ? !up : up;
    var txt = opts.fmt ? opts.fmt(mag) : mag.toFixed(dp) + (opts.suffix || '');
    return '<span class="delta ' + (good ? 'good' : 'bad') + '">' + HL.icon(up ? 'up' : 'down', 12) + txt + '</span>';
  };

  ui.chips = function (name, options, active) {
    return '<div class="chips" role="group" data-chips="' + name + '">' + options.map(function (o) {
      return '<button type="button" class="chip' + (o.value === active ? ' is-active' : '') + '" data-value="' + esc(o.value) + '" aria-pressed="' + (o.value === active) + '">' +
        (o.dot ? '<i class="team-dot" style="--team:' + o.dot + '"></i>' : '') + esc(o.label) + (o.count != null ? '<b>' + o.count + '</b>' : '') + '</button>';
    }).join('') + '</div>';
  };
  ui.teamChips = function (active) {
    return ui.chips('team', [{ value: 'all', label: 'All teams' }].concat(HL.TEAMS.map(function (t) {
      return { value: t.id, label: t.name, dot: t.color };
    })), active);
  };
  ui.seg = function (name, options, active) {
    return '<div class="seg" role="tablist" data-chips="' + name + '">' + options.map(function (o) {
      return '<button type="button" role="tab" class="seg__btn' + (o.value === active ? ' is-active' : '') + '" data-value="' + esc(o.value) + '" aria-selected="' + (o.value === active) + '">' + esc(o.label) + (o.count != null ? '<b>' + o.count + '</b>' : '') + '</button>';
    }).join('') + '</div>';
  };
  /** Wire a chips/seg group: toggles active state and calls back with the value. */
  ui.onChips = function (root, name, fn) {
    var group = HL.$('[data-chips="' + name + '"]', root);
    if (!group) return;
    group.addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-value]');
      if (!btn || btn.classList.contains('is-active')) return;
      HL.$$('button', group).forEach(function (b) {
        var on = b === btn;
        b.classList.toggle('is-active', on);
        b.setAttribute(b.hasAttribute('aria-selected') ? 'aria-selected' : 'aria-pressed', on);
      });
      fn(btn.getAttribute('data-value'));
    });
  };

  /** Switch between the two halves of the "Coaching flags" section. */
  ui.coachTabs = function (active) {
    return '<nav class="seg subnav" aria-label="Coaching flags">' + [['coaching', 'Coaching alerts', 'coach'], ['flags', 'AI quality flags', 'flag']].map(function (t) {
      return '<a class="seg__btn' + (t[0] === active ? ' is-active' : '') + '" href="#/' + t[0] + '"' + (t[0] === active ? ' aria-current="page"' : '') + '>' + HL.icon(t[2], 15) + t[1] + '</a>';
    }).join('') + '</nav>';
  };

  ui.empty = function (title, text) {
    return '<div class="empty">' + HL.icon('check', 22) + '<strong>' + esc(title) + '</strong><span>' + esc(text || '') + '</span></div>';
  };

  /* ---------- count-up numbers: <span data-count="93.4" data-dp="1" data-prefix="$"> ---------- */
  ui.countUp = function (root) {
    HL.$$('[data-count]', root).forEach(function (el) {
      var to = parseFloat(el.getAttribute('data-count')), dp = +(el.getAttribute('data-dp') || 0);
      var pre = el.getAttribute('data-prefix') || '', suf = el.getAttribute('data-suffix') || '';
      var from = parseFloat(el.getAttribute('data-from') || 0);
      function set(v) { el.textContent = pre + HL.fmtNum(v, dp) + suf; }
      if (HL.reducedMotion || isNaN(to)) { set(to); return; }
      var t0 = null, dur = 900;
      function step(ts) {
        if (!el.isConnected) return;
        if (t0 === null) t0 = ts;
        var k = Math.min(1, (ts - t0) / dur), e = 1 - Math.pow(1 - k, 4);
        set(from + (to - from) * e);
        if (k < 1) requestAnimationFrame(step);
      }
      set(from);
      requestAnimationFrame(step);
      el.setAttribute('data-from', to);
    });
  };

  /* ---------- toasts ---------- */
  ui.toast = function (msg, opts) {
    opts = opts || {};
    var host = HL.$('#toasts'), el = document.createElement('div');
    el.className = 'toast';
    el.setAttribute('role', 'status');
    el.innerHTML = '<span class="toast__icon" data-tone="' + (opts.tone || 'good') + '">' + HL.icon(opts.icon || 'check', 16) + '</span><span class="toast__msg">' + msg + '</span>' +
      (opts.action ? '<button type="button" class="toast__action">' + esc(opts.action.label) + '</button>' : '');
    host.appendChild(el);
    var gone = false;
    function close() {
      if (gone) return; gone = true;
      el.classList.add('is-leaving');
      setTimeout(function () { el.remove(); }, 260);
    }
    if (opts.action) HL.$('.toast__action', el).addEventListener('click', function () { opts.action.fn(); close(); });
    setTimeout(close, opts.ms || 4200);
  };

  /* ---------- modal ---------- */
  ui.modal = function (opts) {
    var host = HL.$('#modal-host'), prevFocus = document.activeElement;
    host.innerHTML = '<div class="modal-scrim" data-close></div><div class="modal glass" role="dialog" aria-modal="true" aria-labelledby="modal-title">' +
      '<header class="modal__head"><h2 id="modal-title">' + esc(opts.title) + '</h2><button type="button" class="icon-btn" data-close aria-label="Close">' + HL.icon('x', 18) + '</button></header>' +
      '<div class="modal__body">' + opts.body + '</div></div>';
    host.classList.add('is-open');
    document.documentElement.classList.add('is-locked'); // stop the page scrolling behind the sheet on touch devices
    function close() {
      host.classList.remove('is-open');
      document.documentElement.classList.remove('is-locked');
      document.removeEventListener('keydown', onKey);
      setTimeout(function () { if (!host.classList.contains('is-open')) host.innerHTML = ''; }, 220);
      if (prevFocus && prevFocus.focus) prevFocus.focus();
    }
    function onKey(e) { if (e.key === 'Escape') close(); }
    document.addEventListener('keydown', onKey);
    HL.$$('[data-close]', host).forEach(function (b) { b.addEventListener('click', close); });
    if (opts.mount) opts.mount(HL.$('.modal', host), close);
    var first = HL.$('.modal select, .modal input, .modal button:not([data-close])', host);
    if (first) first.focus();
    return close;
  };
  ui.closeModal = function () {
    var host = HL.$('#modal-host');
    if (host) { host.classList.remove('is-open'); host.innerHTML = ''; }
    document.documentElement.classList.remove('is-locked');
  };

  /* ---------- hints: one tooltip for anything marked [data-tip] — hover with a mouse, tap, or keyboard focus ---------- */
  var TIP_MS = 2600, tipTimer = null, tipFor = null;
  var canHover = window.matchMedia && window.matchMedia('(hover: hover)').matches;
  function tipTarget(node) { return node && node.closest ? node.closest('[data-tip]') : null; }
  function showHint(el, lingerMs) {
    var box = el.getBoundingClientRect();
    tipFor = el;
    HL.chart.showTip('<span>' + esc(el.getAttribute('data-tip')) + '</span>', box.left + box.width / 2, box.top);
    clearTimeout(tipTimer);
    tipTimer = lingerMs ? setTimeout(hideHint, lingerMs) : null;
  }
  function hideHint() { clearTimeout(tipTimer); tipTimer = null; tipFor = null; HL.chart.hideTip(); }
  function keyboardFocused(el) { try { return el.matches(':focus-visible'); } catch (e) { return true; } }
  document.addEventListener('click', function (e) {
    var el = tipTarget(e.target);
    if (!el) { if (tipFor) hideHint(); return; }
    if (el.closest('a') && !el.hasAttribute('data-turn')) e.preventDefault(); // a hint inside a tappable row explains itself first; the rest of the row still opens
    showHint(el, TIP_MS);
  });
  document.addEventListener('mouseover', function (e) {
    var el = canHover ? tipTarget(e.target) : null;
    if (el && el !== tipFor) showHint(el, 0);
  });
  document.addEventListener('mouseout', function (e) {
    if (canHover && tipFor && tipTarget(e.target) === tipFor && !tipFor.contains(e.relatedTarget)) hideHint();
  });
  document.addEventListener('focusin', function (e) {
    if (e.target.hasAttribute && e.target.hasAttribute('data-tip') && keyboardFocused(e.target)) showHint(e.target, 0);
  });
  document.addEventListener('focusout', function (e) { if (e.target === tipFor) hideHint(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && tipFor) hideHint(); });
  window.addEventListener('scroll', function () { if (tipFor) hideHint(); }, { passive: true });

  /* ---------- FLIP: animate keyed children to their new positions after `mutate` ---------- */
  ui.flip = function (container, mutate) {
    var before = {};
    HL.$$('[data-key]', container).forEach(function (el) { before[el.getAttribute('data-key')] = el.offsetParent === null ? null : el.getBoundingClientRect().top; }); // hidden rows count as new
    mutate();
    if (HL.reducedMotion) return;
    HL.$$('[data-key]', container).forEach(function (el) {
      var key = el.getAttribute('data-key'), top = el.getBoundingClientRect().top;
      if (before[key] == null) { el.classList.add('fade-in'); return; }
      var dy = before[key] - top;
      if (!dy) return;
      el.style.transition = 'none';
      el.style.transform = 'translateY(' + dy + 'px)';
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          el.style.transition = 'transform 520ms var(--ease-out)';
          el.style.transform = '';
        });
      });
    });
  };

  /* ---------- tiny burst of sparks for reward moments ---------- */
  ui.burst = function (el) {
    if (HL.reducedMotion || !el) return;
    var r = el.getBoundingClientRect(), host = document.createElement('div');
    host.className = 'burst';
    host.style.left = r.left + r.width / 2 + 'px';
    host.style.top = r.top + r.height / 2 + 'px';
    for (var i = 0; i < 14; i++) {
      var s = document.createElement('i'), ang = (i / 14) * Math.PI * 2, dist = 36 + (i % 3) * 16;
      s.style.setProperty('--dx', Math.cos(ang) * dist + 'px');
      s.style.setProperty('--dy', Math.sin(ang) * dist + 'px');
      s.style.setProperty('--c', ['#ffb36b', '#ff6f91', '#7fd4c1', '#9887ef'][i % 4]);
      host.appendChild(s);
    }
    document.body.appendChild(host);
    setTimeout(function () { host.remove(); }, 900);
  };
})();
