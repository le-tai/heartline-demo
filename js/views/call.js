/* View: single call — transcript with AI quality score and flagged moments */
(function () {
  'use strict';
  var HL = window.HL, ui = HL.ui, $ = HL.$, $$ = HL.$$, esc = HL.esc;
  var BARS = 110, SPEED = 8;

  function summary(call) {
    var neg = call.flags.filter(function (f) { return f.type !== 'empathy'; });
    var out = { Resolved: 'The issue was resolved on the call.', Saved: 'The customer agreed to stay after a revised offer.', Cancelled: 'The customer chose to cancel; the agent closed respectfully.', Transferred: 'The agent handed off to a specialist team with notes.', Unresolved: 'The call ended with the issue still open and no next step.' }[call.outcome];
    var tail = neg.length ? ' The AI reviewer flagged ' + neg.map(function (f) { return HL.FLAGS[f.type].label.toLowerCase(); }).join(' and ') + '.'
      : call.flags.length ? ' The AI reviewer highlighted standout empathy.' : ' No issues were flagged.';
    return esc(call.customer) + ' called about ' + esc(call.topic.toLowerCase().replace('cancel — price', 'cancelling over price')) + '. ' + out + tail;
  }

  HL.views.call = function (args, query) {
    var call = HL.findCall(args[0]);
    if (!call) return null;
    var a = call.agent, tx = HL.transcript(call), r = HL.rng('wave:' + call.id);
    var dead = call.flags.filter(function (f) { return f.type === 'dead_air'; })[0];
    var deadFrom = dead ? tx[dead.turn].t : -1, deadTo = dead ? deadFrom + call.deadAir : -1;

    var wave = '';
    for (var i = 0; i < BARS; i++) {
      var t = (i / BARS) * call.dur, quiet = t >= deadFrom && t < deadTo;
      wave += '<i style="--h:' + (quiet ? 6 : Math.round(18 + r() * 70 * (0.55 + 0.45 * Math.sin(i / 5)) + r() * 12)) + '%"' + (quiet ? ' class="is-quiet"' : '') + '></i>';
    }
    var markers = call.flags.map(function (f) {
      var m = HL.FLAGS[f.type];
      return '<button type="button" class="wave-mark" data-sev="' + m.sev + '" data-turn="' + f.turn + '" style="left:' + ((tx[f.turn].t / call.dur) * 100).toFixed(2) + '%" data-tip="' + m.label + ' · ' + HL.fmtDur(tx[f.turn].t) + '" aria-label="Jump to ' + m.label + '">' + HL.icon(m.icon, 12) + '</button>';
    }).join('');

    var turns = tx.map(function (t, i) {
      var m = t.flag ? HL.FLAGS[t.flag] : null, f = t.flag ? call.flags.filter(function (x) { return x.turn === i; })[0] : null;
      var who = t.who === 'agent' ? a.first : t.who === 'cust' ? call.customer : 'System';
      return '<li class="turn turn--' + t.who + (m ? ' is-flagged' : '') + '" data-i="' + i + '" data-t="' + t.t + '"' + (m ? ' data-sev="' + m.sev + '"' : '') + ' id="turn-' + i + '">' +
        '<div class="turn__meta"><button type="button" class="turn__time mono" data-seek="' + t.t + '" title="Play from here" aria-label="Play from ' + HL.fmtDur(t.t) + '">' + HL.fmtDur(t.t) + '</button><span>' + esc(who) + '</span></div>' +
        '<div class="turn__bubble"><p>' + esc(t.text) + '</p>' +
        (m ? '<aside class="turn__flag">' + ui.sev(m.sev) + '<strong>' + m.label + '</strong><span>' + esc(f.note) + '</span></aside>' : '') + '</div></li>';
    }).join('');

    var cats = HL.CATS.map(function (c) {
      var v = call.cats[c.key];
      return '<div class="cat-row"><span>' + c.key + '</span>' + HL.chart.meter(v, { tone: v < 60 ? 'bad' : v < HL.QA_MIN ? 'warn' : '' }) + '<b class="mono">' + Math.round(v) + '</b></div>';
    }).join('');
    var flagList = call.flags.length ? call.flags.map(function (f) {
      var m = HL.FLAGS[f.type];
      return '<button type="button" class="mini-flag" data-sev="' + m.sev + '" data-turn="' + f.turn + '"><span class="mini-flag__ico">' + HL.icon(m.icon, 15) + '</span><span><strong>' + m.label + '</strong><q>' + esc(f.note) + '</q></span><small class="mono">' + HL.fmtDur(tx[f.turn].t) + '</small></button>';
    }).join('') : '<p class="muted">Nothing flagged on this call.</p>';
    var tone = ui.scoreTone(call.score);
    var ringColors = tone === 'bad' || tone === 'warn' ? ['var(--sev-high)', 'var(--sev-critical)'] : null;

    var html =
      '<header class="call-hero glass"><div><p class="eyebrow">Call ' + call.ref + ' · ' + HL.relDay(call.start) + ', ' + HL.fmtClock(call.start) + '</p><h1>' + esc(call.topic) + '</h1>' +
      '<div class="call-hero__meta">' + ui.agentLink(a, { size: 30 }) + '<span><small>Customer</small><b>' + esc(call.customer) + '</b></span><span><small>Length</small><b class="mono">' + HL.fmtDur(call.dur) + '</b></span>' +
      '<span><small>Outcome</small><b><span class="outcome" data-outcome="' + call.outcome + '">' + call.outcome + '</span></b></span><span><small>CSAT survey</small><b>' + (call.csat ? call.csat + ' / 5' : 'No response') + '</b></span>' +
      '<span><small>Sentiment</small><b>' + call.sentiment + '</b></span></div></div></header>' +
      '<section class="player glass"><button type="button" class="player__btn" id="play" aria-label="Play call recording">' + HL.icon('play', 18) + '</button>' +
      '<div class="player__wave" id="wave"><div class="player__marks">' + markers + '</div><div class="player__bars">' + wave + '</div></div>' +
      '<span class="player__time mono"><b id="cur">0:00</b> / ' + HL.fmtDur(call.dur) + '</span><span class="player__speed">simulated · ' + SPEED + '× speed</span></section>' +
      '<section class="call-layout"><article class="glass panel transcript"><header class="panel__head"><div><h3>Transcript</h3><small>AI-condensed transcript · flagged moments are highlighted</small></div></header><ol class="turns" id="turns">' + turns + '</ol></article>' +
      '<aside class="call-rail"><article class="glass panel ai-score" data-tone="' + tone + '"><header class="panel__head"><div><h3>AI quality score</h3><small>Scored against the ' + esc(a.team.name) + ' rubric</small></div></header>' +
      '<div class="ai-score__top">' + HL.chart.ring(call.score, { size: 116, stroke: 9, dp: 0, sub: 'of 100', colors: ringColors }) + '<p>' + summary(call) + '</p></div><div class="cats">' + cats + '</div></article>' +
      '<article class="glass panel"><header class="panel__head"><div><h3>Flagged moments</h3><small>' + call.flags.length + ' on this call</small></div></header><div class="mini-flags">' + flagList + '</div></article>' +
      '<a class="btn btn--ghost" href="#/agent/' + a.id + '/calls">' + HL.icon('back', 15) + 'Back to ' + esc(a.first) + '’s call history</a></aside></section>';

    function mount(root) {
      var bars = $$('.player__bars i', root), turnEls = $$('.turn', root), cur = 0, timer = null, activeTurn = -1;
      function paint() {
        var upto = Math.floor((cur / call.dur) * BARS);
        bars.forEach(function (b, i) { b.classList.toggle('is-played', i <= upto && cur > 0); });
        $('#cur', root).textContent = HL.fmtDur(cur);
        var idx = -1;
        for (var k = 0; k < tx.length; k++) if (tx[k].t <= cur) idx = k;
        if (idx !== activeTurn) {
          if (turnEls[activeTurn]) turnEls[activeTurn].classList.remove('is-now');
          activeTurn = idx;
          if (timer && turnEls[idx]) {
            HL.nav.release();
            turnEls[idx].classList.add('is-now');
            turnEls[idx].scrollIntoView({ block: 'nearest', behavior: HL.reducedMotion ? 'auto' : 'smooth' });
          }
        }
      }
      function stop() {
        clearInterval(timer); timer = null;
        $('#play', root).innerHTML = HL.icon('play', 18);
        $('#play', root).classList.remove('is-playing');
        if (turnEls[activeTurn]) turnEls[activeTurn].classList.remove('is-now');
        activeTurn = -1;
      }
      function play() {
        if (cur >= call.dur) cur = 0;
        $('#play', root).innerHTML = HL.icon('pause', 18);
        $('#play', root).classList.add('is-playing');
        timer = setInterval(function () {
          cur = Math.min(call.dur, cur + (SPEED * 0.1));
          paint();
          if (cur >= call.dur) stop();
        }, 100);
        paint();
      }
      function jump(i, flash) {
        var el = turnEls[i];
        if (!el) return;
        HL.nav.release(); // this scroll is intended
        cur = tx[i].t; activeTurn = -1; paint();
        el.scrollIntoView({ block: 'center', behavior: HL.reducedMotion ? 'auto' : 'smooth' });
        if (flash) { el.classList.remove('is-ping'); void el.offsetWidth; el.classList.add('is-ping'); }
      }
      $('#play', root).addEventListener('click', function () { if (timer) stop(); else play(); });
      $('.player__bars', root).addEventListener('click', function (e) {
        var box = e.currentTarget.getBoundingClientRect();
        cur = HL.clamp((e.clientX - box.left) / box.width, 0, 1) * call.dur; activeTurn = -1; paint();
      });
      root.addEventListener('click', function (e) {
        var mark = e.target.closest('[data-turn]'), seek = e.target.closest('[data-seek]');
        if (mark) jump(+mark.getAttribute('data-turn'), true);
        else if (seek) { cur = +seek.getAttribute('data-seek'); activeTurn = -1; paint(); if (!timer) play(); }
      });
      if (query.turn != null && turnEls[+query.turn] && !HL.nav.isBack) setTimeout(function () { if (root.isConnected) jump(+query.turn, true); }, 420);
      return function () { clearInterval(timer); };
    }

    return {
      title: 'Call ' + call.ref, html: html, mount: mount,
      crumbs: [HL.nav.originCrumb(), { label: a.name, href: '#/agent/' + a.id }, { label: 'Call history', href: '#/agent/' + a.id + '/calls' }, { label: call.ref }]
    };
  };
})();
