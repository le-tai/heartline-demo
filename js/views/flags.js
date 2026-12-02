/* View: AI call-quality flag feed */
(function () {
  'use strict';
  var HL = window.HL, ui = HL.ui, $ = HL.$, esc = HL.esc;
  var PAGE_WIDE = 12, PAGE_PHONE = 6;

  function flagCard(f) {
    var done = HL.state.reviewed[f.id], who = f.line.who === 'agent' ? f.agent.first : f.line.who === 'cust' ? f.call.customer : 'System';
    return '<article class="flag-card glass' + (done ? ' is-reviewed' : '') + '" data-sev="' + f.sev + '" data-id="' + esc(f.id) + '">' +
      '<header class="flag-card__head"><span class="flag-card__ico">' + HL.icon(f.meta.icon, 18) + '</span><div><strong>' + f.meta.label + '</strong><small>' + HL.relDay(f.time) + ' · ' + HL.fmtClock(f.time) + ' · ' + esc(f.call.topic) + ' · ' + HL.fmtDur(f.line.t) + ' into the call</small></div>' + ui.sev(f.sev) + '</header>' +
      '<div class="snippet">' + (f.before ? '<p class="snippet__ctx"><b>' + esc(f.before.who === 'agent' ? f.agent.first : f.before.who === 'cust' ? f.call.customer : 'System') + '</b>' + esc(f.before.text) + '</p>' : '') +
      '<p class="snippet__hit"><b>' + esc(who) + '</b><mark>' + esc(f.line.text) + '</mark></p></div>' +
      '<p class="flag-card__why">' + HL.icon('bolt', 14) + '<span><b>Why it was flagged:</b> ' + esc(f.note) + '</span></p>' +
      '<footer class="flag-card__foot">' + ui.agentLink(f.agent, { size: 30 }) + '<span class="flag-card__score">Call score ' + ui.scoreChip(f.call.score) + '</span>' +
      '<div class="flag-card__actions">' + (f.sev === 'positive' ? '' : '<button type="button" class="btn btn--ghost btn--sm" data-review>' + (done ? HL.icon('check', 14) + 'Reviewed' : 'Mark reviewed') + '</button>') +
      '<a class="btn btn--sm" href="#/call/' + f.call.id + '?turn=' + f.turn + '">Open full call' + HL.icon('chevron', 14) + '</a></div></footer></article>';
  }

  HL.views.flags = function () {
    var all = HL.allFlags(), PAGE = HL.isPhone() ? PAGE_PHONE : PAGE_WIDE;
    // filters + paging live in the history entry, so Back returns to the same list at the same length
    var st = HL.pageState.get('flags', { sev: 'all', type: 'all', team: 'all', limit: PAGE });
    function keep() { HL.pageState.set('flags', st); }
    var types = Object.keys(HL.FLAGS), maxCount = 1;
    var byType = {};
    types.forEach(function (t) { byType[t] = all.filter(function (f) { return f.type === t; }).length; maxCount = Math.max(maxCount, byType[t]); });
    var neg = all.filter(function (f) { return f.sev !== 'positive'; });
    var totalCalls = HL.sum(HL.AGENTS.map(function (a) { return HL.callsFor(a).length; }));
    var flaggedCalls = {};
    neg.forEach(function (f) { flaggedCalls[f.call.id] = 1; });

    var html = ui.coachTabs('flags') +
      '<header class="page-head"><div><p class="eyebrow">Coaching flags · AI quality monitoring</p><h1>AI quality flags</h1>' +
      '<p class="lede">Every call is transcribed and scored. These are the moments the AI reviewer pulled out, with the exact words that triggered each flag.</p></div>' +
      '<div class="queue glass"><div><small>Calls reviewed</small><strong class="mono" data-count="' + totalCalls + '">0</strong><em>last 3 shifts</em></div><div><small>Calls with an issue</small><strong class="mono" data-count="' + ((Object.keys(flaggedCalls).length / totalCalls) * 100).toFixed(1) + '" data-dp="1" data-suffix="%">0</strong></div>' +
      '<div><small>Critical</small><strong class="mono" data-tone="warn" data-count="' + all.filter(function (f) { return f.sev === 'critical'; }).length + '">0</strong></div></div></header>' +
      '<section class="glass panel type-bars" aria-label="Flags by type">' + types.map(function (t) {
        var m = HL.FLAGS[t];
        return '<button type="button" class="type-bar" data-type="' + t + '" data-sev="' + m.sev + '" aria-pressed="false"><span class="type-bar__label">' + HL.icon(m.icon, 15) + m.label + '</span>' +
          '<span class="type-bar__track"><i style="--v:' + ((byType[t] / maxCount) * 100).toFixed(1) + '%"></i></span><b class="mono">' + byType[t] + '</b></button>';
      }).join('') + '</section>' +
      '<div class="toolbar">' + ui.chips('sev', [{ value: 'all', label: 'All', count: all.length }].concat(Object.keys(HL.SEV).map(function (s) {
        return { value: s, label: HL.SEV[s].label, count: all.filter(function (f) { return f.sev === s; }).length };
      })), st.sev) + ui.teamChips(st.team) + '</div>' +
      '<section class="flag-feed" id="feed"></section>';

    function mount(root) {
      function list() {
        return all.filter(function (f) {
          return (st.sev === 'all' || f.sev === st.sev) && (st.type === 'all' || f.type === st.type) && (st.team === 'all' || f.agent.team.id === st.team);
        });
      }
      function draw() {
        var items = list(), shown = items.slice(0, st.limit);
        $('#feed', root).innerHTML = (shown.length ? shown.map(flagCard).join('') : '<div class="glass panel">' + ui.empty('No flags match', 'Clear a filter to see more.') + '</div>') +
          (items.length > shown.length ? '<button type="button" class="btn btn--ghost more" id="more">Show more · ' + (items.length - shown.length) + ' remaining</button>' : '');
        HL.$$('.type-bar', root).forEach(function (b) {
          var on = b.getAttribute('data-type') === st.type;
          b.classList.toggle('is-active', on); b.setAttribute('aria-pressed', on);
        });
      }
      draw();
      ui.onChips(root, 'sev', function (v) { st.sev = v; st.limit = PAGE; keep(); draw(); });
      ui.onChips(root, 'team', function (v) { st.team = v; st.limit = PAGE; keep(); draw(); });
      $('.type-bars', root).addEventListener('click', function (e) {
        var b = e.target.closest('.type-bar');
        if (!b) return;
        st.type = st.type === b.getAttribute('data-type') ? 'all' : b.getAttribute('data-type'); st.limit = PAGE; keep(); draw();
      });
      $('#feed', root).addEventListener('click', function (e) {
        if (e.target.closest('#more')) { st.limit += PAGE; keep(); draw(); return; }
        var btn = e.target.closest('[data-review]');
        if (!btn) return;
        var card = btn.closest('.flag-card'), id = card.getAttribute('data-id');
        if (HL.state.reviewed[id]) return;
        HL.state.reviewed[id] = Date.now(); HL.store.save();
        card.classList.add('is-reviewed');
        btn.innerHTML = HL.icon('check', 14) + 'Reviewed';
        HL.refreshNav();
        ui.toast('Flag marked as reviewed', { action: { label: 'Undo', fn: function () { delete HL.state.reviewed[id]; HL.store.save(); HL.refreshNav(); if (root.isConnected) draw(); } } });
      });
    }
    return { title: 'AI quality flags', crumbs: [{ label: 'AI quality flags' }], html: html, mount: mount };
  };
})();
