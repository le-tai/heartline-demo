/* View: agent detail — scorecard, call history, ADP attendance, coaching & rewards */
(function () {
  'use strict';
  var HL = window.HL, ui = HL.ui, $ = HL.$, esc = HL.esc, T = HL.T, N = HL.N;
  var TABS = [
    { id: 'scorecard', label: 'Scorecard' }, { id: 'calls', label: 'Call history' },
    { id: 'attendance', label: 'Attendance' }, { id: 'coaching', label: 'Coaching & rewards' }
  ];
  var TAB_GAP = 16; // px between the tab strip and the tab's first row (the tab body's grid gap)
  function dayLabels(len) { return HL.DAYS.slice(N - len).map(HL.fmtDate); }
  function pct(v) { return v.toFixed(1) + '%'; }

  /* ---------- scorecard ---------- */
  function statTile(label, value, delta, spark, note) {
    return '<article class="stat glass"><small>' + label + '</small><div class="stat__row"><strong class="mono">' + value + '</strong>' + spark + '</div>' +
      '<div class="stat__foot">' + delta + (note ? '<em>' + note + '</em>' : '') + '</div></article>';
  }
  function scorecard(a, period) {
    var m = HL.metrics(a, period), sc = HL.score(a, period, 0), s = a.s, W = HL.WEIGHTS, vs = 'vs. prior ' + (period === 'today' ? 'shift' : period);
    var vsCalls = period === 'today' ? 'so far · vs. same time yesterday' : vs + ' to date';
    function sp(arr, bad) { return HL.chart.spark(HL.win(arr, 22, 0), { w: 84, h: 30, color: bad ? 'var(--bad)' : 'var(--chart-1)' }); }
    var tiles =
      statTile('Calls handled', HL.fmtNum(m.calls.now), ui.delta(m.calls.now, m.calls.prev, { dp: 0 }), HL.chart.spark(HL.win(s.calls, 22, 1), { w: 84, h: 30 }), vsCalls) +
      statTile('Avg handle time', HL.fmtDur(m.aht.now), ui.delta(m.aht.now, m.aht.prev, { invert: true, fmt: function (v) { return Math.round(v) + 's'; }, dp: 0 }), sp(s.aht, m.aht.now > a.team.aht * 1.2), 'target ' + HL.fmtDur(a.team.aht)) +
      statTile('Transfer rate', pct(m.transfer.now), ui.delta(m.transfer.now, m.transfer.prev, { invert: true, suffix: ' pts' }), sp(s.transfer, m.transfer.now > 12), vs) +
      statTile('Quality score', m.qa.now.toFixed(1), ui.delta(m.qa.now, m.qa.prev, { suffix: ' pts' }), sp(s.q, m.qa.now < HL.QA_MIN), 'minimum ' + HL.QA_MIN) +
      statTile('CSAT', m.csat.now.toFixed(2) + '<i>/5</i>', ui.delta(m.csat.now, m.csat.prev, { dp: 2 }), sp(s.csat, m.csat.now < 3.8), vs) +
      statTile('First-call resolution', pct(m.fcr.now), ui.delta(m.fcr.now, m.fcr.prev, { suffix: ' pts' }), sp(s.fcr, m.fcr.now < 68), vs) +
      statTile('Schedule adherence', pct(m.adh.now), ui.delta(m.adh.now, m.adh.prev, { suffix: ' pts' }), sp(s.adh, m.adh.now < 86), vs) +
      statTile('Attendance score', Math.round(sc.a) + '<i>/100</i>', '<span class="delta ' + (a.strikes ? 'bad' : 'good') + '">' + a.strikes + ' of ' + HL.STRIKE_LIMIT + ' strikes</span>',
        '<span class="mini-pips">' + [1, 2, 3].map(function (n) { return '<i class="' + (n <= a.strikes ? 'is-on' : '') + '"></i>'; }).join('') + '</span>', 'from ADP punches');

    var parts = HL.PARTS.map(function (p) {
      var v = sc[p.key];
      return '<div class="part-row"><div><strong>' + p.label + '</strong><small>' + p.hint + '</small></div><span class="part-row__w mono">' + Math.round(W[p.key] * 100) + '%</span>' +
        HL.chart.meter(v, { tone: v < 75 ? 'bad' : '' }) + '<b class="mono">' + v.toFixed(1) + '</b><em class="mono">+' + (v * W[p.key]).toFixed(1) + '</em></div>';
    }).join('');

    var flags = HL.flagsFor(a).slice(0, 4);
    var flagList = flags.length ? flags.map(function (f) {
      return '<a class="mini-flag" data-sev="' + f.sev + '" href="#/call/' + f.call.id + '?turn=' + f.turn + '"><span class="mini-flag__ico">' + HL.icon(f.meta.icon, 15) + '</span>' +
        '<span><strong>' + f.meta.label + '</strong><q>' + esc(f.line.text) + '</q></span><small>' + HL.relDay(f.time) + ' · ' + HL.fmtClock(f.time) + '</small></a>';
    }).join('') : ui.empty('No flags', 'Nothing flagged in the last three shifts.');

    return '<div class="tab-tools"><h2>Scorecard</h2>' + ui.seg('period', Object.keys(HL.PERIODS).map(function (k) { return { value: k, label: HL.PERIODS[k].label }; }), period) + '</div>' +
      '<section class="stat-grid">' + tiles + '</section>' +
      '<section class="split"><article class="glass panel"><header class="panel__head"><div><h3>Performance score</h3><small>Daily weighted score · last 30 shifts</small></div></header><div class="chart" id="ch-score"></div></article>' +
      '<article class="glass panel"><header class="panel__head"><div><h3>Call volume</h3><small>Calls handled per shift · last 15 shifts · today so far</small></div></header><div class="chart" id="ch-calls"></div></article></section>' +
      '<section class="split"><article class="glass panel"><header class="panel__head"><div><h3>How the score is built</h3><small>' + HL.PERIODS[period].label + ' · weighted total <b class="mono">' + sc.total.toFixed(1) + '</b></small></div></header><div class="parts">' + parts + '</div></article>' +
      '<article class="glass panel"><header class="panel__head"><div><h3>Latest AI flags</h3><small>From this agent’s recent calls</small></div><a class="btn btn--ghost btn--sm" href="#/agent/' + a.id + '/calls">All calls' + HL.icon('chevron', 14) + '</a></header><div class="mini-flags">' + flagList + '</div></article></section>';
  }
  function mountScorecard(root, a, state, redraw) {
    HL.chart.line($('#ch-score', root), { values: HL.dailyScores(a, 30), labels: dayLabels(30), name: 'Performance score', label: 'Performance score, last 30 shifts', height: 210 });
    HL.chart.bars($('#ch-calls', root), { values: HL.win(a.s.calls, 15, 0), labels: dayLabels(15), name: 'calls handled', label: 'Calls handled per shift', height: 210, lastPartial: true });
    ui.onChips(root, 'period', function (v) { state.period = v; redraw(); });
  }

  /* ---------- call history ---------- */
  function callRow(c) {
    return '<a class="call-row" role="row" href="#/call/' + c.id + '"><span class="mono" role="cell">' + HL.fmtClock(c.start) + '</span>' +
      '<span role="cell"><strong>' + esc(c.customer) + '</strong><small>' + c.ref + '</small></span><span role="cell">' + esc(c.topic) + '</span>' +
      '<span class="mono" role="cell">' + HL.fmtDur(c.dur) + '</span><span role="cell"><span class="outcome" data-outcome="' + c.outcome + '">' + c.outcome + '</span></span>' +
      '<span role="cell">' + ui.scoreChip(c.score) + '</span><span class="call-row__flags" role="cell">' + c.flags.map(function (f) {
        var m = HL.FLAGS[f.type];
        return '<i class="flag-dot" data-sev="' + m.sev + '" data-tip="' + m.label + '" role="img" aria-label="' + m.label + '" tabindex="0">' + HL.icon(m.icon, 13) + '</i>';
      }).join('') + '</span><span class="lb-go" role="cell">' + HL.icon('chevron', 16) + '</span></a>';
  }
  function callsTab(a, state) {
    var all = HL.callsFor(a);
    var list = all.filter(function (c) {
      return state.callFilter === 'flagged' ? c.flags.some(function (f) { return f.type !== 'empathy'; }) : state.callFilter === 'low' ? c.score < HL.QA_MIN : true;
    });
    var shown = list.slice(0, state.callLimit), html = '', lastDay = null;
    shown.forEach(function (c) {
      if (c.day !== lastDay) { lastDay = c.day; html += '<div class="call-day">' + HL.relDay(HL.DAYS[c.day]) + '<span>' + HL.fmtDay(HL.DAYS[c.day]) + '</span></div>'; }
      html += callRow(c);
    });
    var counts = { all: all.length, flagged: all.filter(function (c) { return c.flags.some(function (f) { return f.type !== 'empathy'; }); }).length, low: all.filter(function (c) { return c.score < HL.QA_MIN; }).length };
    return '<div class="tab-tools"><h2>Call history</h2>' + ui.seg('callFilter', [{ value: 'all', label: 'All calls', count: counts.all }, { value: 'flagged', label: 'Flagged', count: counts.flagged }, { value: 'low', label: 'Below QA ' + HL.QA_MIN, count: counts.low }], state.callFilter) + '</div>' +
      '<section class="glass panel calls" role="table" aria-label="Call history"><div class="call-head" role="row"><span>Time</span><span>Customer</span><span>Topic</span><span>Length</span><span>Outcome</span><span>AI score</span><span>Flags</span><span></span></div>' +
      (html || ui.empty('No calls match', 'Try a different filter.')) +
      (list.length > shown.length ? '<button type="button" class="btn btn--ghost more" id="more-calls">Show ' + Math.min(40, list.length - shown.length) + ' more of ' + (list.length - shown.length) + '</button>' : '') + '</section>';
  }

  /* ---------- attendance ---------- */
  function attendanceTab(a) {
    var s = a.s, sh = a.team.shift, rows = '';
    for (var d = T; d > T - 10; d--) {
      var st = s.att[d], day = HL.DAYS[d], inAt = new Date(HL.at(day, sh[0], sh[1]).getTime() + s.lateMin[d] * 60e3);
      var outAt = HL.at(day, sh[0] + 8, sh[1] + 30 + (HL.hash(a.id + d) % 9));
      var hours = ((outAt - inAt) / 36e5 - 0.5).toFixed(2), today = d === T;
      rows += '<div class="punch-row" role="row"><span role="cell"><strong>' + HL.relDay(day) + '</strong><small>' + HL.fmtDay(day) + '</small></span>' +
        '<span class="mono" role="cell" data-label="Scheduled">' + HL.fmtClock(HL.at(day, sh[0], sh[1])) + ' – ' + HL.fmtClock(HL.at(day, sh[0] + 8, sh[1] + 30)) + '</span>' +
        '<span class="mono" role="cell" data-label="Clock in">' + (st === 'noshow' ? '—' : HL.fmtClock(inAt)) + '</span><span class="mono" role="cell" data-label="Clock out">' + (st === 'noshow' ? '—' : today ? 'On shift' : HL.fmtClock(outAt)) + '</span>' +
        '<span class="mono" role="cell" data-label="Hours">' + (st === 'noshow' ? '0.00' : today ? '—' : hours) + '</span>' +
        '<span role="cell"><span class="att-tag" data-att="' + st + '">' + (st === 'ok' ? 'On time' : st === 'late' ? 'Late · ' + s.lateMin[d] + ' min' : 'No-call / no-show') + '</span></span></div>';
    }
    var strip = '';
    for (var k = N - HL.STRIKE_WINDOW; k < N; k++) {
      var dayTip = HL.fmtDay(HL.DAYS[k]) + ' — ' + (s.att[k] === 'ok' ? 'On time' : s.att[k] === 'late' ? 'Late ' + s.lateMin[k] + ' min' : 'No-call / no-show');
      strip += '<i data-att="' + s.att[k] + '" data-tip="' + dayTip + '" role="img" aria-label="' + dayTip + '" tabindex="0"></i>';
    }
    var pips = '';
    for (var p = 1; p <= HL.STRIKE_LIMIT; p++) pips += '<i class="' + (p <= a.strikes ? 'is-on' : '') + '"></i>';
    var onTime = HL.win(s.att, 22, 0).filter(function (x) { return x === 'ok'; }).length;
    var log = a.strikeLog.length ? a.strikeLog.slice().reverse().map(function (x, i) {
      return '<li><span class="strike-n">' + (a.strikeLog.length - i) + '</span><div><strong>' + x.reason + '</strong><small>' + HL.fmtDay(HL.DAYS[x.day]) + ' · recorded from ADP punch data</small></div></li>';
    }).join('') : '<li class="muted">No strikes in the rolling 30 days.</li>';

    return '<div class="tab-tools"><h2>Attendance</h2><span class="source-tag"><i class="pulse"></i>Synced from ADP Workforce Now · 6 min ago</span></div>' +
      '<section class="split split--att"><article class="glass panel strikes" data-level="' + a.strikes + '"><header class="panel__head"><div><h3>3-strike rule</h3><small>No-show = 1 strike · every 3rd late in 30 days = 1 strike</small></div></header>' +
      '<div class="strikes__meter"><div class="pips">' + pips + '</div><div><strong class="mono">' + a.strikes + ' <i>of ' + HL.STRIKE_LIMIT + '</i></strong><small>' +
      (a.strikes >= 2 ? 'Next strike triggers a termination review' : a.strikes === 1 ? 'One strike on record' : 'Clean record') + '</small></div></div><ul class="strike-log">' + log + '</ul></article>' +
      '<article class="glass panel"><header class="panel__head"><div><h3>Last 30 days</h3><small>One block per scheduled shift</small></div><div class="legend"><span><i data-att="ok"></i>On time</span><span><i data-att="late"></i>Late</span><span><i data-att="noshow"></i>No-show</span></div></header>' +
      '<div class="att-strip">' + strip + '</div><div class="att-stats"><div><small>On-time shifts</small><strong class="mono">' + onTime + '<i>/22</i></strong></div><div><small>Late arrivals</small><strong class="mono">' + a.lates30 + '</strong></div>' +
      '<div><small>No-shows</small><strong class="mono">' + a.noShows30 + '</strong></div><div><small>On-time streak</small><strong class="mono">' + a.streak + '<i> days</i></strong></div></div></article></section>' +
      '<section class="glass panel punches" role="table" aria-label="ADP punches"><header class="panel__head"><div><h3>Punches</h3><small>Last 10 scheduled shifts</small></div></header>' +
      '<div class="punch-head" role="row"><span>Shift</span><span>Scheduled</span><span>Clock in</span><span>Clock out</span><span>Hours</span><span>Status</span></div>' + rows + '</section>';
  }

  /* ---------- coaching & rewards ---------- */
  function coachingTab(a) {
    var hist = HL.coachingHistory(a), rewards = HL.rewardsFor(a), badges = HL.badges(a);
    var open = HL.openAlerts().filter(function (al) { return al.agent === a; });
    return '<div class="tab-tools"><h2>Coaching &amp; rewards</h2>' + (open.length ? '<a class="btn btn--sm" href="#/coaching">' + HL.icon('alert', 14) + open.length + ' open coaching alert' + (open.length > 1 ? 's' : '') + '</a>' : '') + '</div>' +
      '<section class="split"><article class="glass panel"><header class="panel__head"><div><h3>Coaching history</h3><small>Sessions logged by ' + esc(a.team.lead) + '</small></div></header><ol class="timeline">' +
      hist.map(function (h) {
        return '<li><time>' + HL.fmtDay(h.date) + '</time><strong>' + esc(h.topic) + '</strong><p>' + esc(h.notes) + '</p><span class="outcome-tag" data-o="' + esc(h.outcome) + '">' + esc(h.outcome) + '</span><small>Coach: ' + esc(h.coach) + '</small></li>';
      }).join('') + '</ol></article>' +
      '<div class="stack"><article class="glass panel"><header class="panel__head"><div><h3>Badges</h3><small>Earned automatically from the scorecard</small></div></header><div class="badges badges--lg">' +
      (badges.length ? badges.map(badge).join('') : '<p class="muted">No badges yet — the next one unlocks at a 30-day on-time streak.</p>') + '</div></article>' +
      '<article class="glass panel"><header class="panel__head"><div><h3>Rewards earned</h3><small>' + (rewards.length ? HL.fmtMoney(HL.sum(rewards.map(function (r) { return r.amount; }))) + ' in the last 30 days' : 'Last 30 days') + '</small></div></header><ul class="reward-list">' +
      (rewards.length ? rewards.map(function (r) {
        return '<li><span class="reward-ico">' + HL.icon(r.rule === 'top10' ? 'trophy' : r.rule === 'streak' ? 'calendar' : r.rule === 'quality' ? 'star' : 'gift', 16) + '</span><div><strong>' + esc(r.item) + '</strong><small>' + esc(r.why) + '</small></div><time>' + HL.fmtDate(r.when) + '</time></li>';
      }).join('') : '<li class="muted">No rewards issued in the last 30 days.</li>') + '</ul></article></div></section>';
  }
  function badge(b) { return '<span class="badge" data-tone="' + b.tone + '">' + HL.icon(b.icon, 14) + esc(b.label) + '</span>'; }

  /* ---------- view ---------- */
  HL.views.agent = function (args) {
    var a = HL.agent(args[0]);
    if (!a) return null;
    var state = { tab: 'scorecard', period: 'week', callFilter: 'all', callLimit: 40 };
    var wk = HL.weekRank(a), root = null;
    function tabOf(args2) { return TABS.filter(function (t) { return t.id === args2[1]; })[0] ? args2[1] : 'scorecard'; }
    state.tab = tabOf(args);
    function crumbs() {
      var c = [HL.nav.originCrumb(), { label: a.name, href: '#/agent/' + a.id }];
      if (state.tab !== 'scorecard') c.push({ label: TABS.filter(function (t) { return t.id === state.tab; })[0].label });
      return c;
    }
    var tenure = a.tenure >= 12 ? Math.floor(a.tenure / 12) + ' yr ' + (a.tenure % 12 ? (a.tenure % 12) + ' mo' : '') : a.tenure + ' mo';
    var html =
      '<header class="agent-hero glass"><div class="agent-hero__id">' + ui.avatar(a, 84) + '<div><p class="eyebrow">' + ui.teamDot(a.team) + esc(a.team.name) + ' · reports to ' + esc(a.team.lead) + '</p><h1>' + esc(a.name) + '</h1>' +
      '<div class="agent-hero__meta"><span id="hero-status"></span><span>' + HL.icon('clock', 14) + 'Tenure ' + tenure + '</span><span>' + HL.icon('calendar', 14) + 'Shift ' + HL.fmtClock(HL.at(HL.todayDate, a.team.shift[0], a.team.shift[1])) + '</span></div>' +
      '<div class="badges">' + HL.badges(a).map(badge).join('') + (a.strikes ? '<span class="badge" data-tone="red">' + HL.icon('alert', 14) + a.strikes + ' of 3 strikes</span>' : '') + '</div></div></div>' +
      '<div class="agent-hero__score">' + HL.chart.ring(+wk.sc.total.toFixed(1), { size: 132, stroke: 10, sub: 'this week' }) +
      '<div class="agent-hero__rank"><small>Rank</small><strong class="mono">#' + wk.rank + '<i> of ' + HL.AGENTS.length + '</i></strong>' +
      (wk.delta ? '<span class="move ' + (wk.delta > 0 ? 'up' : 'down') + '">' + HL.icon(wk.delta > 0 ? 'up' : 'down', 13) + Math.abs(wk.delta) + ' vs. last week</span>' : '<span class="move flat">No change vs. last week</span>') + '</div></div></header>' +
      '<nav class="tabs" aria-label="Agent sections">' + TABS.map(function (t) {
        return '<a class="tabs__tab" data-tab="' + t.id + '" href="#/agent/' + a.id + (t.id === 'scorecard' ? '' : '/' + t.id) + '">' + t.label + '</a>';
      }).join('') + '</nav><div id="tab-body" class="tab-body"></div>';

    function drawTab() {
      var body = $('#tab-body', root);
      HL.$$('.tabs__tab', root).forEach(function (t) {
        var on = t.getAttribute('data-tab') === state.tab;
        t.classList.toggle('is-active', on);
        if (on) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current');
        // phones: the tab strip scrolls sideways, so keep the active tab in view
        if (on && t.parentNode.scrollWidth > t.parentNode.clientWidth) t.parentNode.scrollLeft = t.offsetLeft - (t.parentNode.clientWidth - t.offsetWidth) / 2;
      });
      HL.chart.hideTip();
      if (state.tab === 'scorecard') { body.innerHTML = scorecard(a, state.period); mountScorecard(body, a, state, drawTab); }
      else if (state.tab === 'calls') {
        body.innerHTML = callsTab(a, state);
        ui.onChips(body, 'callFilter', function (v) { state.callFilter = v; state.callLimit = 40; drawTab(); });
        var more = $('#more-calls', body);
        if (more) more.addEventListener('click', function () { state.callLimit += 40; drawTab(); });
      } else if (state.tab === 'attendance') body.innerHTML = attendanceTab(a);
      else body.innerHTML = coachingTab(a);
      body.classList.remove('tab-in'); void body.offsetWidth; body.classList.add('tab-in');
    }
    function paintStatus() {
      var st = HL.live.state[a.id], el = $('#hero-status', root);
      if (!el) return;
      // rebuild the pill only when the status changes, so it does not replay its entrance animation on every tick
      if (el.getAttribute('data-shown') !== st.status) {
        el.setAttribute('data-shown', st.status);
        el.innerHTML = ui.statusPill(st.status) + '<b class="mono"></b><em></em>';
      }
      $('b', el).textContent = HL.fmtDur(HL.live.elapsed(a.id));
      $('em', el).textContent = st.call ? st.call.topic : '';
      $('em', el).hidden = !st.call;
    }
    var view = {
      title: a.name, key: a.id, crumbs: crumbs(), html: html,
      mount: function (el) { root = el; drawTab(); paintStatus(); return HL.live.subscribe(paintStatus); },
      update: function (args2) {
        state.tab = tabOf(args2);
        view.crumbs = crumbs();
        HL.setCrumbs(view.crumbs);
        drawTab();
        // a new tab starts at its top: if the page was scrolled past the tab strip, bring the strip back under the top bar
        var tabs = $('.tabs', root), body = $('#tab-body', root), bar = $('.topbar');
        var top = body.getBoundingClientRect().top + window.scrollY - (bar ? bar.offsetHeight : 0) - tabs.offsetHeight - TAB_GAP;
        if (window.scrollY > top) window.scrollTo(0, Math.max(0, top));
      }
    };
    return view;
  };
})();
