/* View: agent scorecards — index grid that drills into agent detail */
(function () {
  'use strict';
  var HL = window.HL, ui = HL.ui, $ = HL.$, esc = HL.esc;
  var PHONE_CARDS = 8; // phones list this many cards until "Show all" is tapped
  var SORTS = [{ value: 'rank', label: 'Top score' }, { value: 'attention', label: 'Needs attention' }, { value: 'name', label: 'A–Z' }];

  function card(row, alerts) {
    var a = row.agent, m = HL.metrics(a, 'week'), spark = HL.dailyScores(a, 14), tone = ui.scoreTone(row.sc.total);
    var low = tone === 'bad' || tone === 'warn', badges = HL.badges(a), tags = '';
    if (a.strikes) tags += '<span class="badge" data-tone="red">' + HL.icon('alert', 13) + a.strikes + ' of 3 strikes</span>';
    if (alerts) tags += '<span class="badge" data-tone="gold">' + HL.icon('coach', 13) + alerts + ' coaching alert' + (alerts > 1 ? 's' : '') + '</span>';
    if (!tags && badges[0]) tags = '<span class="badge" data-tone="' + badges[0].tone + '">' + HL.icon(badges[0].icon, 13) + esc(badges[0].label) + '</span>';
    return '<a class="score-card glass" href="#/agent/' + a.id + '" data-tone="' + tone + '">' +
      '<header class="score-card__head">' + ui.avatar(a, 44) + '<div><strong>' + esc(a.name) + '</strong><small>' + ui.teamDot(a.team) + esc(a.team.name) + '</small></div><span class="score-card__rank mono">#' + row.rank + '</span></header>' +
      '<div class="score-card__main">' + HL.chart.ring(+row.sc.total.toFixed(1), { size: 84, stroke: 7, colors: low ? ['var(--sev-high)', 'var(--sev-critical)'] : null }) +
      '<dl><div><dt>QA</dt><dd class="mono">' + m.qa.now.toFixed(1) + '</dd></div><div><dt>CSAT</dt><dd class="mono">' + m.csat.now.toFixed(2) + '</dd></div><div><dt>AHT</dt><dd class="mono">' + HL.fmtDur(m.aht.now) + '</dd></div></dl></div>' +
      '<div class="score-card__parts">' + HL.PARTS.map(function (p) {
        var v = row.sc[p.key];
        return '<span><small>' + p.label + '</small>' + HL.chart.meter(v, { tone: v < (p.key === 'q' ? HL.QA_MIN : 70) ? 'bad' : '' }) + '<b class="mono">' + Math.round(v) + '</b></span>';
      }).join('') + '</div>' +
      '<footer class="score-card__foot"><div class="badges">' + (tags || '<span class="muted">On track</span>') + '</div>' +
      HL.chart.spark(spark, { w: 86, h: 28, color: spark[13] - spark[0] < -2.5 ? 'var(--bad)' : 'var(--chart-1)', label: '14-day score trend' }) + '</footer></a>';
  }

  HL.views.agents = function (args, query) {
    var st = { team: HL.team(query.team) ? query.team : 'all', sort: SORTS.some(function (s) { return s.value === query.sort; }) ? query.sort : 'rank' };
    var html =
      '<header class="page-head"><div><p class="eyebrow">People</p><h1>Agent scorecards</h1>' +
      '<p class="lede">One card per agent for this week. Open any card for the full scorecard, call history, attendance and coaching record.</p></div>' +
      '<div class="queue glass"><div><small>Agents</small><strong class="mono" data-count="' + HL.AGENTS.length + '">0</strong></div>' +
      '<div><small>Avg score</small><strong class="mono" data-count="' + HL.mean(HL.ranking('week').map(function (r) { return r.sc.total; })).toFixed(1) + '" data-dp="1">0</strong><em>this week</em></div>' +
      '<div><small>Below QA ' + HL.QA_MIN + '</small><strong class="mono" data-tone="warn" data-count="' + HL.AGENTS.filter(function (a) { return HL.avg(a.s.q, 5, 0) < HL.QA_MIN; }).length + '">0</strong></div></div></header>' +
      '<div class="toolbar">' + ui.teamChips(st.team) + ui.seg('sort', SORTS, st.sort) + '</div><section class="score-grid" id="score-grid" aria-label="Agent scorecards"></section>';

    function mount(root) {
      var showAll = HL.pageState.get('agentsAll', false); // kept in the history entry, so Back reopens the list as it was left
      function setAll(v) { showAll = v; HL.pageState.set('agentsAll', v); }
      function draw() {
        var open = {};
        HL.openAlerts().forEach(function (al) { open[al.agent.id] = (open[al.agent.id] || 0) + 1; });
        var rows = HL.ranking('week').filter(function (r) { return st.team === 'all' || r.agent.team.id === st.team; });
        if (st.sort === 'name') rows.sort(function (x, y) { return x.agent.name.localeCompare(y.agent.name); });
        if (st.sort === 'attention') rows.sort(function (x, y) { return (open[y.agent.id] || 0) - (open[x.agent.id] || 0) || x.sc.total - y.sc.total; });
        var grid = $('#score-grid', root);
        var shown = HL.isPhone() && !showAll ? rows.slice(0, PHONE_CARDS) : rows;
        grid.innerHTML = shown.map(function (r) { return card(r, open[r.agent.id] || 0); }).join('') +
          (rows.length > shown.length ? '<button type="button" class="btn btn--ghost more" id="more-agents">Show all ' + rows.length + '</button>' : '');
        ui.countUp(grid);
        HL.replaceHash('/agents' + (st.team !== 'all' || st.sort !== 'rank' ? '?sort=' + st.sort + (st.team !== 'all' ? '&team=' + st.team : '') : ''));
      }
      draw();
      $('#score-grid', root).addEventListener('click', function (e) { if (e.target.closest('#more-agents')) { setAll(true); draw(); } });
      ui.onChips(root, 'team', function (v) { st.team = v; setAll(false); draw(); });
      ui.onChips(root, 'sort', function (v) { st.sort = v; setAll(false); draw(); });
    }
    return { title: 'Agent scorecards', crumbs: [{ label: 'Agent scorecards' }], html: html, mount: mount };
  };
})();
