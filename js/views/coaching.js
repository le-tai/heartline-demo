/* View: coaching alerts with evidence and suggested actions */
(function () {
  'use strict';
  var HL = window.HL, ui = HL.ui, $ = HL.$, esc = HL.esc;
  var KIND = {
    attendance: { label: 'Attendance', icon: 'calendar' }, quality: { label: 'Quality minimum', icon: 'shield' },
    trend: { label: 'Trending down', icon: 'trend' }, pattern: { label: 'Repeated behavior', icon: 'loop' }
  };

  var PHONE_PAGE = 6; // phones show this many alerts per "Show more" step (see mobile.css)
  var phoneLimit = PHONE_PAGE; // remembered for the visit, so coming back from a record keeps the list open

  function alertCard(al, isExtra) {
    var a = al.agent, coachedAt = HL.state.coached[al.id], k = KIND[al.kind];
    var ev = al.evidence.map(function (e) { return '<li><span>' + esc(e.text) + '</span><em>' + e.src + '</em></li>'; }).join('');
    var extra = '';
    if (al.spark) extra += '<div class="alert__spark">' + HL.chart.spark(al.spark, { w: 220, h: 46, color: 'var(--bad)', min: al.sparkMin, label: 'Trend' }) + '<small>' + (al.sparkMin ? 'Daily QA · dashed line = ' + al.sparkMin + ' minimum' : 'Daily performance score · 25 shifts') + '</small></div>';
    if (al.flags) extra += al.flags.map(function (f) {
      return '<a class="quote" href="#/call/' + f.call.id + '?turn=' + f.turn + '"><q>' + esc(f.line.text) + '</q><small>' + f.call.ref + ' · ' + HL.relDay(f.time) + ' ' + HL.fmtClock(f.time) + HL.icon('chevron', 12) + '</small></a>';
    }).join('');
    if (al.calls) extra += '<div class="alert__calls">' + al.calls.map(function (c) {
      return '<a class="call-pill" href="#/call/' + c.id + '">' + ui.scoreChip(c.score) + '<span>' + esc(c.topic) + '<small>' + c.ref + ' · ' + HL.relDay(c.start) + '</small></span>' + HL.icon('chevron', 13) + '</a>';
    }).join('') + '</div>';

    return '<article class="alert glass' + (coachedAt ? ' is-coached' : '') + (isExtra ? ' is-extra' : '') + '" data-sev="' + al.sev + '" data-key="' + esc(al.id) + '">' +
      '<header class="alert__head">' + ui.agentLink(a, { size: 40 }) + '<div class="alert__tags"><span class="kind-tag">' + HL.icon(k.icon, 13) + k.label + '</span>' + ui.sev(al.sev) + '</div></header>' +
      '<h3>' + esc(al.title) + '</h3><p class="alert__summary">' + esc(al.summary) + '</p>' +
      '<div class="alert__body"><div class="alert__evidence"><h4>Evidence</h4><ul>' + ev + '</ul>' + extra + '</div>' +
      '<div class="alert__action"><h4>' + HL.icon('bolt', 14) + 'Suggested coaching action</h4><p>' + esc(al.action) + '</p><small>Owner: ' + esc(a.team.lead) + ', ' + esc(a.team.name) + ' lead</small></div></div>' +
      '<footer class="alert__foot">' + (coachedAt
        ? '<span class="coached-note">' + HL.icon('check', 15) + 'Coached by ' + esc(a.team.lead) + ' · ' + HL.ago(coachedAt) + '</span><button type="button" class="btn btn--ghost btn--sm" data-undo>Reopen</button>'
        : '<a class="btn btn--ghost btn--sm" href="' + al.link + '">View the record</a><button type="button" class="btn btn--primary btn--sm" data-coach>' + HL.icon('check', 15) + 'Mark as coached</button>') + '</footer></article>';
  }

  HL.views.coaching = function () {
    var st = { tab: 'open', team: 'all' };
    var all = HL.alerts();
    var html = ui.coachTabs('coaching') +
      '<header class="page-head"><div><p class="eyebrow">Coaching flags · supervisor queue</p><h1>Coaching alerts</h1>' +
      '<p class="lede">Agents trending down, under the quality minimum, or collecting attendance strikes — each with the evidence and a next step.</p></div>' +
      '<div class="queue glass"><div><small>Open alerts</small><strong class="mono" id="n-open">0</strong></div><div><small>Agents affected</small><strong class="mono" id="n-agents">0</strong><em>of ' + HL.AGENTS.length + '</em></div>' +
      '<div><small>Coached this session</small><strong class="mono" id="n-done" data-tone="good">0</strong></div></div></header>' +
      '<div class="toolbar"><div id="tab-slot"></div>' + ui.teamChips('all') + '</div><section class="alert-list" id="alerts"></section>';

    function mount(root) {
      function stats() {
        var open = HL.openAlerts(), agents = {};
        open.forEach(function (al) { agents[al.agent.id] = 1; });
        $('#n-open', root).textContent = open.length;
        $('#n-agents', root).textContent = Object.keys(agents).length;
        $('#n-done', root).textContent = all.length - open.length;
        $('#tab-slot', root).innerHTML = ui.seg('tab', [{ value: 'open', label: 'Open', count: open.length }, { value: 'coached', label: 'Coached', count: all.length - open.length }], st.tab);
        ui.onChips(root, 'tab', function (v) { st.tab = v; draw(false); });
      }
      function draw(animate) {
        var host = $('#alerts', root);
        var items = all.filter(function (al) {
          return (!!HL.state.coached[al.id]) === (st.tab === 'coached') && (st.team === 'all' || al.agent.team.id === st.team);
        });
        var paint = function () {
          host.innerHTML = items.length ? items.map(function (al, i) { return alertCard(al, i >= phoneLimit); }).join('') +
              (items.length > phoneLimit ? '<button type="button" class="btn btn--ghost more alert-more" id="more-alerts">Show more · ' + (items.length - phoneLimit) + ' remaining</button>' : '')
            : '<div class="glass panel">' + (st.tab === 'open' ? ui.empty('Queue is clear', 'Every alert for this team has been coached.') : ui.empty('Nothing coached yet', 'Alerts you mark as coached will collect here.')) + '</div>';
        };
        if (animate) ui.flip(host, paint); else paint();
        stats();
        HL.refreshNav();
      }
      draw(false);
      ui.onChips(root, 'team', function (v) { st.team = v; draw(false); });
      $('#alerts', root).addEventListener('click', function (e) {
        if (e.target.closest('#more-alerts')) { phoneLimit += PHONE_PAGE; draw(false); return; }
        var coach = e.target.closest('[data-coach]'), undo = e.target.closest('[data-undo]');
        if (!coach && !undo) return;
        var card = e.target.closest('.alert'), id = card.getAttribute('data-key');
        var al = all.filter(function (x) { return x.id === id; })[0], a = al.agent;
        if (undo) { reopen(al); draw(true); return; }
        HL.state.coached[id] = Date.now();
        HL.state.coachLog[a.id] = [{ date: HL.nowDate(), topic: al.title, notes: 'Coached from alert: ' + al.summary + '. ' + al.action, outcome: 'Monitoring', coach: a.team.lead, alertId: id }].concat(HL.state.coachLog[a.id] || []);
        card.classList.add('is-leaving');
        setTimeout(function () { if (root.isConnected) draw(true); }, 300);
        ui.toast('<b>' + esc(a.name) + '</b> marked as coached · added to coaching history', {
          action: { label: 'Undo', fn: function () { reopen(al); if (root.isConnected) draw(true); else HL.refreshNav(); } }
        });
      });
      function reopen(al) {
        delete HL.state.coached[al.id];
        HL.state.coachLog[al.agent.id] = (HL.state.coachLog[al.agent.id] || []).filter(function (h) { return h.alertId !== al.id; });
      }
    }
    return { title: 'Coaching alerts', crumbs: [{ label: 'Coaching alerts' }], html: html, mount: mount };
  };
})();
