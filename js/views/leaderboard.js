/* View: leaderboard — weighted performance score with rank movement */
(function () {
  'use strict';
  var HL = window.HL, ui = HL.ui, $ = HL.$, esc = HL.esc;
  var PREV = { today: 'yesterday', week: 'last week', month: 'last month' };
  var PHONE_ROWS = 10; // phones list this many rows until "Show all" is tapped (see mobile.css)

  function move(delta) {
    if (!delta) return '<span class="move flat" title="No change">–</span>';
    return '<span class="move ' + (delta > 0 ? 'up' : 'down') + '" title="' + (delta > 0 ? 'Up ' : 'Down ') + Math.abs(delta) + '">' + HL.icon(delta > 0 ? 'up' : 'down', 13) + Math.abs(delta) + '</span>';
  }
  function sparkColor(vals) { return vals[vals.length - 1] - vals[0] < -2.5 ? 'var(--bad)' : 'var(--chart-1)'; }

  function podium(rows, period) {
    var order = [rows[1], rows[0], rows[2]].filter(Boolean);
    return order.map(function (row) {
      var a = row.agent;
      return '<a class="podium__card glass" data-place="' + row.rank + '" href="#/agent/' + a.id + '">' +
        '<span class="podium__rank">' + row.rank + '</span>' + ui.avatar(a, row.rank === 1 ? 68 : 56) +
        '<strong>' + esc(a.name) + '</strong><small>' + ui.teamDot(a.team) + esc(a.team.name) + '</small>' +
        '<div class="podium__score"><b class="mono" data-count="' + row.sc.total.toFixed(1) + '" data-dp="1">' + row.sc.total.toFixed(1) + '</b>' + move(row.delta) + '</div>' +
        '<div class="podium__parts">' + HL.PARTS.map(function (p) { return '<span><small>' + p.label + '</small><b>' + Math.round(row.sc[p.key]) + '</b></span>'; }).join('') + '</div>' +
        (row.rank === 1 ? '<span class="podium__crown">' + HL.icon('trophy', 15) + 'Leading ' + HL.PERIODS[period].label.toLowerCase() + '</span>' : '') + '</a>';
    }).join('');
  }

  function rowHtml(row) {
    var a = row.agent, spark = HL.dailyScores(a, 14);
    return '<a class="lb-row" role="row" data-key="' + a.id + '" href="#/agent/' + a.id + '">' +
      '<span class="lb-rank mono" role="cell">' + row.rank + '</span><span class="lb-move" role="cell">' + move(row.delta) + '</span>' +
      '<span class="lb-agent" role="cell">' + ui.avatar(a, 34) + '<span><strong>' + esc(a.name) + '</strong><small>' + ui.teamDot(a.team) + esc(a.team.name) + '</small></span></span>' +
      '<span class="lb-score mono" role="cell" data-tone="' + ui.scoreTone(row.sc.total) + '">' + row.sc.total.toFixed(1) + '</span>' +
      '<span class="lb-parts">' + HL.PARTS.map(function (p) {
        var v = row.sc[p.key];
        return '<span class="lb-part" role="cell" data-label="' + p.label + '"><b class="mono">' + Math.round(v) + '</b>' + HL.chart.meter(v, { tone: v < (p.key === 'q' ? HL.QA_MIN : 70) ? 'bad' : '' }) + '</span>';
      }).join('') + '</span>' +
      '<span class="lb-spark" role="cell">' + HL.chart.spark(spark, { w: 104, h: 30, color: sparkColor(spark), label: '14-day score trend' }) + '</span>' +
      '<span class="lb-go" role="cell">' + HL.icon('chevron', 16) + '</span></a>';
  }

  HL.views.leaderboard = function (args, query) {
    var st = { period: HL.PERIODS[query.period] ? query.period : 'week', team: HL.team(query.team) ? query.team : 'all' };
    var W = HL.WEIGHTS;
    var html =
      '<header class="page-head"><div><p class="eyebrow">Performance</p><h1>Leaderboard</h1>' +
      '<p class="lede">One weighted score per agent, rebuilt from calls, QA and ADP attendance.</p></div>' +
      '<div class="formula glass" aria-label="Score weights">' + HL.PARTS.map(function (p) {
        return '<div data-tip="' + esc(p.label + ': ' + p.hint) + '" tabindex="0"><b class="mono">' + Math.round(W[p.key] * 100) + '%</b><span>' + p.label + '</span></div>';
      }).join('<i>+</i>') + '</div></header>' +
      '<div class="toolbar">' + ui.teamChips(st.team) +
      ui.seg('period', Object.keys(HL.PERIODS).map(function (k) { return { value: k, label: HL.PERIODS[k].label }; }), st.period) + '</div>' +
      '<section class="podium" id="podium"></section>' +
      '<section class="glass panel lb" role="table" aria-label="Agent ranking">' +
      '<div class="lb-head" role="row"><span role="columnheader">#</span><span role="columnheader" id="lb-vs" data-tip="Places gained or lost" tabindex="0">Move</span><span role="columnheader">Agent</span><span role="columnheader">Score</span>' +
      HL.PARTS.map(function (p) { return '<span role="columnheader" data-tip="' + esc(p.hint) + '" tabindex="0">' + p.label + ' <em>' + Math.round(W[p.key] * 100) + '%</em></span>'; }).join('') +
      '<span role="columnheader">14-day trend</span><span></span></div><div id="lb-body" role="rowgroup"></div>' +
      '<button type="button" class="btn btn--ghost more lb-more" id="lb-more"></button></section>';

    function mount(root) {
      var showAll = HL.pageState.get('lbAll', false); // kept in the history entry, so Back reopens the list as it was left
      function setAll(v) { showAll = v; HL.pageState.set('lbAll', v); }
      function draw(animate) {
        var rows = HL.ranking(st.period, st.team), body = $('#lb-body', root);
        $('#podium', root).innerHTML = podium(rows, st.period);
        $('#lb-vs', root).setAttribute('data-tip', 'Places gained or lost vs. ' + PREV[st.period]);
        var paint = function () { body.innerHTML = rows.map(rowHtml).join(''); };
        if (animate) ui.flip(body, paint); else paint();
        var more = $('#lb-more', root);
        $('.lb', root).classList.toggle('is-all', showAll);
        more.hidden = showAll || rows.length <= PHONE_ROWS;
        more.textContent = 'Show all ' + rows.length;
        ui.countUp($('#podium', root));
        HL.replaceHash('/leaderboard?period=' + st.period + (st.team !== 'all' ? '&team=' + st.team : ''));
      }
      draw(false);
      $('#lb-more', root).addEventListener('click', function () { setAll(true); draw(false); });
      ui.onChips(root, 'team', function (v) { st.team = v; setAll(false); draw(true); });
      ui.onChips(root, 'period', function (v) { st.period = v; setAll(false); draw(true); });
    }
    return { title: 'Leaderboard', crumbs: [{ label: 'Leaderboard' }], html: html, mount: mount };
  };
})();
