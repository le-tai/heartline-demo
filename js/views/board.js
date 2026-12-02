/* View: live agent board */
(function () {
  'use strict';
  var HL = window.HL, ui = HL.ui, $ = HL.$, $$ = HL.$$, esc = HL.esc;
  var ORDER = ['oncall', 'available', 'acw', 'brk'];
  var filter = { team: 'all', status: 'all' };

  function overState(a, st, secs) {
    if (st.status === 'oncall' && secs > a.team.aht * 1.6) return 'Long call';
    if (st.status === 'acw' && secs > 120) return 'Long wrap-up';
    if (st.status === 'brk' && secs > 900) return 'Over break';
    return '';
  }
  function limitFor(a, status) { return status === 'oncall' ? a.team.aht : status === 'acw' ? 90 : status === 'brk' ? 900 : 120; }

  function card(a) {
    return '<a class="agent-card glass" href="#/agent/' + a.id + '" data-id="' + a.id + '" data-team="' + a.team.id + '">' +
      '<div class="agent-card__top">' + ui.avatar(a, 40) + '<div class="agent-card__who"><strong>' + esc(a.name) + '</strong><small>' + ui.teamDot(a.team) + esc(a.team.name) + '</small></div>' +
      (a.strikes ? '<span class="strike-tag" data-tip="' + a.strikes + ' of 3 attendance strikes in the rolling 30 days" aria-label="' + a.strikes + ' of 3 attendance strikes" tabindex="0">' + HL.icon('alert', 11) + a.strikes + '/3</span>' : '') + '</div>' +
      '<div class="agent-card__status"><span data-slot="pill"></span><span class="over-tag" data-slot="over"></span></div>' +
      '<dl class="agent-card__timers"><div><dt>In status</dt><dd class="mono" data-slot="since">0:00</dd></div>' +
      '<div><dt>Current call</dt><dd data-slot="call">—</dd></div></dl>' +
      '<span class="agent-card__bar"><i data-slot="bar"></i></span></a>';
  }

  HL.views.board = function () {
    var html =
      '<header class="page-head"><div><p class="eyebrow"><i class="pulse"></i>Live floor · ' + esc(HL.CLIENT) + '</p><h1>Agent board</h1>' +
      '<p class="lede">Every agent, right now. Statuses update on their own as calls start, wrap and clear.</p></div>' +
      '<div class="queue glass"><div><small>In queue</small><strong class="mono" data-q="waiting">0</strong></div><div><small>Longest wait</small><strong class="mono" data-q="longest">0:00</strong></div>' +
      '<div><small>Service level</small><strong class="mono" data-q="sla">0%</strong><em>target 85%</em></div></div></header>' +
      '<section class="status-tiles" aria-label="Status summary">' + ORDER.map(function (s) {
        return '<button type="button" class="status-tile glass" data-status="' + s + '" aria-pressed="false"><span class="status-tile__label"><i class="pulse"></i>' + ui.STATUS[s].label + '</span>' +
          '<strong class="mono" data-count-for="' + s + '">0</strong><span class="status-tile__share"><i></i></span><small data-share-for="' + s + '"></small></button>';
      }).join('') + '</section>' +
      '<div class="toolbar">' + ui.teamChips(filter.team) + '<p class="ticker" id="ticker" aria-live="off"></p></div>' +
      '<section class="board-grid" id="board-grid" aria-label="Agents">' + HL.AGENTS.map(card).join('') + '</section>' +
      '<p class="board-empty" id="board-empty" hidden>No agents match this filter right now.</p>';

    function mount(root) {
      var cards = {};
      $$('.agent-card', root).forEach(function (el) {
        var slots = {};
        $$('[data-slot]', el).forEach(function (s) { slots[s.getAttribute('data-slot')] = s; });
        cards[el.getAttribute('data-id')] = { el: el, slots: slots };
      });

      function paintStatus(a, flash) {
        var st = HL.live.state[a.id], c = cards[a.id];
        c.el.setAttribute('data-status', st.status);
        c.slots.pill.innerHTML = ui.statusPill(st.status);
        if (flash) { c.el.classList.remove('is-flash'); void c.el.offsetWidth; c.el.classList.add('is-flash'); }
      }
      function paintTimers(a) {
        var st = HL.live.state[a.id], c = cards[a.id], secs = HL.live.elapsed(a.id), over = overState(a, st, secs);
        c.slots.since.textContent = HL.fmtDur(secs);
        c.slots.call.innerHTML = st.call ? '<b class="mono">' + HL.fmtDur(secs) + '</b><small>' + esc(st.call.topic) + '</small>' : '<span class="muted">—</span>';
        c.slots.over.textContent = over;
        c.el.toggleAttribute('data-over', !!over);
        c.slots.bar.style.transform = 'scaleX(' + Math.min(1, secs / limitFor(a, st.status)).toFixed(3) + ')';
      }
      function paintSummary() {
        var c = HL.live.counts(filter.team), q = HL.live.queue;
        ORDER.forEach(function (s) {
          var el = $('[data-count-for="' + s + '"]', root);
          if (el.textContent !== String(c[s])) { el.textContent = c[s]; el.classList.remove('is-bump'); void el.offsetWidth; el.classList.add('is-bump'); }
          var share = c.total ? c[s] / c.total : 0;
          $('[data-share-for="' + s + '"]', root).textContent = Math.round(share * 100) + '% of ' + c.total;
          $('.status-tile[data-status="' + s + '"] .status-tile__share i', root).style.transform = 'scaleX(' + share.toFixed(3) + ')';
        });
        $('[data-q="waiting"]', root).textContent = q.waiting;
        $('[data-q="longest"]', root).textContent = HL.fmtDur(q.longest);
        var sla = $('[data-q="sla"]', root);
        sla.textContent = q.sla.toFixed(1) + '%';
        sla.setAttribute('data-tone', q.sla >= 85 ? 'good' : 'warn');
      }
      function applyFilter() {
        var shown = 0;
        HL.AGENTS.forEach(function (a) {
          var ok = (filter.team === 'all' || a.team.id === filter.team) && (filter.status === 'all' || HL.live.state[a.id].status === filter.status);
          cards[a.id].el.hidden = !ok;
          if (ok) shown++;
        });
        $('#board-empty', root).hidden = shown > 0;
        $$('.status-tile', root).forEach(function (t) {
          var on = t.getAttribute('data-status') === filter.status;
          t.classList.toggle('is-active', on); t.setAttribute('aria-pressed', on);
        });
      }
      function paintTicker() {
        var ev = HL.live.events[0], el = $('#ticker', root);
        if (!ev) { el.innerHTML = '<span class="muted">Watching the floor…</span>'; return; }
        el.innerHTML = '<span class="ticker__item" data-status="' + ev.status + '"><i class="pulse"></i><a href="#/agent/' + ev.agent.id + '">' + esc(ev.agent.name) + '</a> ' + esc(ev.text) + '</span>';
      }

      HL.AGENTS.forEach(function (a) { paintStatus(a, false); paintTimers(a); });
      paintSummary(); applyFilter(); paintTicker();

      ui.onChips(root, 'team', function (v) { filter.team = v; applyFilter(); paintSummary(); });
      $('.status-tiles', root).addEventListener('click', function (e) {
        var t = e.target.closest('.status-tile');
        if (!t) return;
        var s = t.getAttribute('data-status');
        filter.status = filter.status === s ? 'all' : s;
        applyFilter();
      });

      return HL.live.subscribe(function (type, ids) {
        if (type === 'tick') { HL.AGENTS.forEach(paintTimers); return; }
        ids.forEach(function (id) { var a = HL.agent(id); paintStatus(a, true); paintTimers(a); });
        paintSummary(); applyFilter(); paintTicker();
      });
    }
    return { title: 'Live agent board', crumbs: [{ label: 'Live agent board' }], html: html, mount: mount };
  };
})();
