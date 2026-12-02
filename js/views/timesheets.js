/* View: timesheet reminders — Nicole's ADP auto-text flow */
(function () {
  'use strict';
  var HL = window.HL, ui = HL.ui, $ = HL.$, esc = HL.esc;
  var STATUS = {
    ontime: { label: 'Submitted on time', tone: 'good' }, after1: { label: 'Submitted after 1st text', tone: 'ok' },
    after2: { label: 'Submitted after follow-up', tone: 'ok' }, afternudge: { label: 'Submitted after nudge', tone: 'ok' },
    missing: { label: 'Still missing', tone: 'bad' }
  };
  var REPLY_DELAY_MS = 4200;

  function stamp(d) { return HL.relDay(d) + ' ' + HL.fmtClock(d); }

  HL.views.timesheets = function () {
    var ts = HL.state.timesheets, st = { filter: 'all', sel: 'connor-walsh' };
    var d1 = ts.d1;
    var html =
      '<header class="page-head"><div><p class="eyebrow">Payroll automation · ADP</p><h1>Timesheet reminders</h1>' +
      '<p class="lede">When a timesheet is missing in ADP, a text goes out in Nicole’s name. Follow-ups are automatic, and a lead is only pulled in when someone is still missing after two texts.</p></div>' +
      '<div class="owner glass"><span class="avatar" style="--h:332;--sz:46px;--team:var(--brand-b)">N</span><div><small>Flow owner</small><strong>Nicole</strong><span>Payroll &amp; admin · HeartCentrix</span></div></div></header>' +
      '<section class="stat-grid stat-grid--4" id="ts-stats"></section>' +
      '<section class="split split--ts"><article class="glass panel"><header class="panel__head"><div><h3>Reminder funnel</h3><small>Pay period ' + ts.label + ' · ' + ts.rows.length + ' timesheets due</small></div></header><div class="funnel" id="funnel"></div></article>' +
      '<article class="glass panel"><header class="panel__head"><div><h3>The automation</h3><small>Runs every pay period, no clicks needed</small></div></header><ol class="flow">' +
      '<li><span class="flow__when mono">' + HL.fmtDay(d1).split(',')[0] + ' 9:00 AM</span><strong>ADP check + first text</strong><p>Pulls unapproved timecards from ADP and texts each person.</p></li>' +
      '<li><span class="flow__when mono">' + HL.fmtDay(d1).split(',')[0] + ' 1:00 PM</span><strong>Follow-up text</strong><p>Only to people still missing. Includes the 3-tap steps.</p></li>' +
      '<li><span class="flow__when mono">' + HL.fmtDay(d1).split(',')[0] + ' 4:30 PM</span><strong>Final text + lead copied</strong><p>Team lead is looped in so payroll is not delayed.</p></li>' +
      '<li><span class="flow__when mono">On submit</span><strong>Thank-you + stop</strong><p>ADP confirms the timecard; reminders stop instantly.</p></li></ol></article></section>' +
      '<section class="split split--phone"><article class="glass panel ts-table"><header class="panel__head"><div><h3>Who’s where</h3><small>Select a person to see their text thread</small></div><div id="ts-filter"></div></header>' +
      '<div class="ts-head" role="row"><span>Agent</span><span>Status</span><span>Texts sent</span><span>Submitted</span></div><div id="ts-rows"></div></article>' +
      '<aside class="phone-wrap"><div class="phone" id="phone"></div></aside></section>';

    function mount(root) {
      var timers = [];
      function row(id) { return ts.rows.filter(function (r) { return r.agent.id === id; })[0]; }
      function sentCount(r) { return r.thread.filter(function (m) { return m.from === 'nicole' && !m.auto; }).length; }

      function drawStats() {
        var c = HL.timesheetCounts(), texts = HL.sum(ts.rows.map(sentCount));
        function tile(label, value, foot) { return '<article class="stat glass"><small>' + label + '</small><div class="stat__row"><strong class="mono">' + value + '</strong></div><div class="stat__foot"><em>' + foot + '</em></div></article>'; }
        $('#ts-stats', root).innerHTML =
          tile('Submitted', (c.total - c.missing) + '<i>/' + c.total + '</i>', c.ontime + ' before any reminder') +
          tile('Recovered by auto-text', c.recovered + '<i>/' + c.reminded + '</i>', Math.round((c.recovered / c.reminded) * 100) + '% of people who were reminded') +
          tile('Still missing', '<span data-tone="' + (c.missing ? 'bad' : 'good') + '">' + c.missing + '</span>', c.missing ? 'Team leads have been copied' : 'Payroll can close') +
          tile('Texts sent', texts, 'Zero manual chasing by Nicole');
      }
      function drawFunnel() {
        var c = HL.timesheetCounts();
        var steps = [
          { n: c.total, label: 'Timesheets due', note: '' },
          { n: c.reminded, label: 'Missing at 9:00 AM → first text sent', note: c.ontime + ' had already submitted' },
          { n: c.followed, label: 'Still missing at 1:00 PM → follow-up sent', note: c.after1 + ' submitted after the first text' },
          { n: c.missing + c.afternudge, label: 'Still missing at 4:30 PM → final text, lead copied', note: c.after2 + ' submitted after the follow-up' }
        ];
        if (c.afternudge) steps.push({ n: c.missing, label: 'Still missing now', note: c.afternudge + ' submitted after a manual nudge' });
        $('#funnel', root).innerHTML = steps.map(function (s, i) {
          return (s.note ? '<p class="funnel__drop">' + HL.icon('check', 13) + s.note + '</p>' : '') +
            '<div class="funnel__step" data-last="' + (i === steps.length - 1) + '"><span class="funnel__bar" style="--v:' + Math.max(4, (s.n / c.total) * 100).toFixed(1) + '%"><b class="mono">' + s.n + '</b></span><span class="funnel__label">' + s.label + '</span></div>';
        }).join('');
      }
      function drawRows() {
        var c = HL.timesheetCounts();
        $('#ts-filter', root).innerHTML = ui.seg('tsf', [{ value: 'all', label: 'All', count: c.total }, { value: 'missing', label: 'Missing', count: c.missing }, { value: 'reminded', label: 'Reminded', count: c.reminded }], st.filter);
        ui.onChips(root, 'tsf', function (v) { st.filter = v; drawRows(); });
        var order = { missing: 0, afternudge: 1, after2: 2, after1: 3, ontime: 4 };
        var rows = ts.rows.filter(function (r) { return st.filter === 'all' || (st.filter === 'missing' ? r.status === 'missing' : r.status !== 'ontime'); })
          .sort(function (x, y) { return order[x.status] - order[y.status] || x.agent.name.localeCompare(y.agent.name); });
        $('#ts-rows', root).innerHTML = rows.map(function (r) {
          var n = sentCount(r);
          return '<button type="button" class="ts-row' + (r.agent.id === st.sel ? ' is-sel' : '') + '" data-id="' + r.agent.id + '" role="row">' +
            '<span class="lb-agent">' + ui.avatar(r.agent, 32) + '<span><strong>' + esc(r.agent.name) + '</strong><small>' + esc(r.agent.team.name) + '</small></span></span>' +
            '<span><span class="ts-tag" data-tone="' + STATUS[r.status].tone + '">' + STATUS[r.status].label + '</span></span>' +
            '<span class="ts-dots" aria-label="' + n + ' texts sent">' + (n ? new Array(n + 1).join('<i></i>') + '<small>' + n + '</small>' : '<small class="muted">none needed</small>') + '</span>' +
            '<span class="mono">' + (r.submitted ? stamp(r.submitted) : r.escalatedTo ? '<small class="muted">Lead copied: ' + esc(r.escalatedTo) + '</small>' : '—') + '</span></button>';
        }).join('') || ui.empty('Nobody here', 'No one matches this filter.');
      }
      function drawPhone() {
        var r = row(st.sel), a = r.agent;
        var bubbles = r.thread.length ? r.thread.map(function (m) {
          return '<div class="sms sms--' + (m.from === 'nicole' ? 'out' : 'in') + (m.fresh ? ' is-fresh' : '') + '"><p>' + esc(m.text) + '</p><small>' + stamp(m.at) + (m.from === 'nicole' ? ' · ' + (m.pending ? 'Sending…' : 'Delivered') : '') + '</small></div>';
        }).join('') : '<p class="phone__none">' + HL.icon('check', 18) + esc(a.first) + ' submitted on time, so no texts were needed this period.</p>';
        $('#phone', root).innerHTML = '<header class="phone__head"><button type="button" class="icon-btn phone__back" id="ts-back" aria-label="Back to list" title="Back to list">' + HL.icon('back', 18) + '</button>' + ui.avatar(a, 34) + '<div><strong>' + esc(a.name) + '</strong><small>' + a.phone + ' · sent as Nicole, HeartCentrix Payroll</small></div></header>' +
          '<div class="phone__thread" id="thread">' + bubbles + (r.typing ? '<div class="sms sms--in sms--typing"><i></i><i></i><i></i></div>' : '') + '</div>' +
          '<footer class="phone__foot">' + (r.status === 'missing'
            ? '<button type="button" class="btn btn--primary" id="nudge"' + (ts.nudged[a.id] ? ' disabled' : '') + '>' + HL.icon('send', 15) + (ts.nudged[a.id] ? 'Nudge sent' : 'Send a nudge now') + '</button>'
            : '<span class="ts-tag" data-tone="' + STATUS[r.status].tone + '">' + HL.icon('check', 13) + STATUS[r.status].label + '</span>') +
          '<a class="btn btn--ghost btn--sm" href="#/agent/' + a.id + '/attendance">ADP record</a></footer>';
        var thread = $('#thread', root);
        thread.scrollTop = thread.scrollHeight;
        r.thread.forEach(function (m) { m.fresh = false; });
      }
      function redraw() { if (!root.isConnected) return; drawStats(); drawFunnel(); drawRows(); drawPhone(); HL.refreshNav(); }

      function nudge() {
        var r = row(st.sel), a = r.agent;
        if (ts.nudged[a.id]) return;
        ts.nudged[a.id] = true;
        var msg = { from: 'nicole', at: HL.nowDate(), fresh: true, pending: true, text: 'Hi ' + a.first + ', Nicole here again. Payroll closes shortly and your timesheet for ' + ts.label + ' is the last one I need. Can you approve it in ADP right now?' };
        r.thread.push(msg);
        redraw();
        ui.toast('Nudge texted to <b>' + esc(a.name) + '</b>', { icon: 'sms' });
        timers.push(setTimeout(function () { msg.pending = false; r.typing = a.id !== 'tyler-brooks'; redraw(); }, 900));
        if (a.id === 'tyler-brooks') return; // Tyler stays missing: consistent with his attendance alert
        timers.push(setTimeout(function () {
          r.typing = false;
          r.status = 'afternudge'; r.submitted = HL.nowDate(); r.escalatedTo = null;
          r.thread.push({ from: 'agent', at: HL.nowDate(), fresh: true, text: 'So sorry Nicole!! Approving it right now.' });
          r.thread.push({ from: 'nicole', at: HL.nowDate(), fresh: true, auto: true, text: 'Got it — your timesheet is in. Thanks, ' + a.first + '!' });
          redraw();
          if (root.isConnected) ui.toast('<b>' + esc(a.name) + '</b> just submitted in ADP', { icon: 'check' });
        }, REPLY_DELAY_MS));
      }

      drawStats(); drawFunnel(); drawRows(); drawPhone();
      root.addEventListener('click', function (e) {
        var rowEl = e.target.closest('.ts-row');
        if (rowEl) {
          st.sel = rowEl.getAttribute('data-id'); drawRows(); drawPhone();
          // stacked layouts (phone, iPad portrait): the thread sits below the list, so bring it into view
          var wrap = $('.phone-wrap', root);
          if (wrap && getComputedStyle(wrap).position !== 'sticky') wrap.scrollIntoView({ block: 'start', behavior: HL.reducedMotion ? 'auto' : 'smooth' });
          return;
        }
        if (e.target.closest('#ts-back')) {
          var list = $('.ts-table', root);
          if (list) list.scrollIntoView({ block: 'start', behavior: HL.reducedMotion ? 'auto' : 'smooth' });
          return;
        }
        if (e.target.closest('#nudge')) nudge();
      });
      return function () { /* pending replies still land in state; nothing to tear down */ void timers; };
    }
    return { title: 'Timesheet reminders', crumbs: [{ label: 'Timesheet reminders' }], html: html, mount: mount };
  };
})();
