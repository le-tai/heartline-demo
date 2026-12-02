/* Heartline demo — derived views of the data: badges, coaching alerts, rewards, timesheets */
(function () {
  'use strict';
  var HL = window.HL, T = HL.T;

  /* ---------- badges ---------- */
  HL.badges = function (a) {
    var out = [], wk = HL.weekRank(a), m = HL.metrics(a, 'month');
    var emp = HL.flagsFor(a).filter(function (f) { return f.type === 'empathy'; }).length;
    if (wk.rank <= 3) out.push({ icon: 'trophy', label: 'Top 10% this week', tone: 'gold' });
    if (a.streak >= 60) out.push({ icon: 'calendar', label: a.streak + '-day perfect attendance', tone: 'gold' });
    else if (a.streak >= 30) out.push({ icon: 'calendar', label: a.streak + '-day attendance streak', tone: 'teal' });
    if (m.qa.now >= 93) out.push({ icon: 'star', label: 'QA 93+ club', tone: 'violet' });
    if (emp >= 6) out.push({ icon: 'heart', label: 'Empathy ace', tone: 'rose' });
    if (a.team.id === 'retention' && m.fcr.now >= 84) out.push({ icon: 'target', label: 'Save master', tone: 'teal' });
    if (a.team.id !== 'retention' && m.fcr.now >= 83) out.push({ icon: 'bolt', label: 'First-call fixer', tone: 'blue' });
    if (a.tenure >= 36) out.push({ icon: 'shield', label: '3-year veteran', tone: 'blue' });
    return out;
  };

  /* ---------- coaching history ---------- */
  var HISTORY = {
    'tyler-brooks': [
      [4, 'Attendance — written warning', 'Reviewed the no-call/no-show and the 3-strike policy. Tyler cited an unreliable ride to the early shift; agreed to trial a 9:00 start for two weeks.', 'Follow-up due'],
      [14, 'Punctuality check-in', 'Second late arrival in two weeks. Verbal reminder, shared the shift-swap process.', 'No improvement'],
      [31, 'Verification-first workflow', 'Side-by-side on two calls where account details came before ID check.', 'Improved']
    ],
    'kayla-whitfield': [
      [4, 'Recorded-line disclosure', 'Listened to three flagged openings together. Kayla drops the disclosure when the queue is deep; added it to her soft-phone greeting card.', 'Monitoring'],
      [17, 'Payment authorization script', 'Role-played the card-payment disclosure until word-perfect.', 'Improved'],
      [36, 'Quarterly development check-in', 'Strong speed and accuracy; compliance consistency set as the growth goal.', 'Goal set']
    ],
    'marcus-delgado': [
      [6, 'De-escalation & tone', 'Reviewed two calls with "like I already said" phrasing. Marcus says save targets feel out of reach this month; discussed pacing.', 'Monitoring'],
      [10, 'Attendance — no-call/no-show', 'First strike documented. Marcus acknowledged he did not call in.', 'Documented'],
      [40, 'Save-offer positioning', 'Excellent month: 41% save rate. Shared his competitor-math approach with the team.', 'Recognized']
    ],
    'brianna-scott': [
      [3, 'Hold etiquette & dead air', 'Three calls with 45s+ silences. Brianna is reading the knowledge base silently; practiced narrating each step aloud.', 'Monitoring'],
      [15, 'Escalation paths', 'Mapped which issues go to field dispatch vs. network. Built a one-page cheat sheet.', 'Improved'],
      [28, 'Punctuality check-in', 'Late twice this month; confirmed 8:00 start still works.', 'Monitoring']
    ],
    'connor-walsh': [[20, 'Quarterly development check-in', 'Solid quarter. Wants to cross-train on Tech Escalations.', 'Goal set']]
  };
  var GENERIC = [
    ['Quarterly development check-in', 'Reviewed scorecard and career goals. On track across all four score components.', 'Goal set'],
    ['Call control & handle time', 'Practiced summarizing the issue back in one sentence before troubleshooting.', 'Improved'],
    ['Recognition 1:1', 'Shared two standout customer comments and thanked them for consistency.', 'Recognized'],
    ['New-policy walkthrough', 'Covered the updated credit and refund limits.', 'Completed']
  ];
  HL.state.coachLog = {}; // agentId -> entries added during this session
  HL.coachingHistory = function (a) {
    var r = HL.rng('coach:' + a.id), rows = HISTORY[a.id];
    if (!rows) {
      rows = [];
      var n = a.arch === 'star' ? 2 : r.int(1, 2), pool = r.shuffle(GENERIC);
      for (var i = 0; i < n; i++) rows.push([r.int(6, 20) + i * 18].concat(a.arch === 'star' && i === 0 ? GENERIC[2] : pool[i]));
    }
    var seeded = rows.map(function (h) {
      return { date: HL.workday(h[0]), topic: h[1], notes: h[2], outcome: h[3], coach: a.team.lead };
    });
    return (HL.state.coachLog[a.id] || []).concat(seeded);
  };

  /* ---------- coaching alerts ---------- */
  var PATTERN_ACTION = {
    compliance: 'Run the recorded-line disclosure drill and pin the disclosure to the top of the soft-phone greeting. Audit the next 15 calls.',
    rude: 'De-escalation role-play using the flagged calls. Agree on two replacement phrases for "like I already said."',
    dead_air: 'Coach the hold-statement habit: narrate what you are doing at least every 15 seconds. Check whether tool slowness is a factor.',
    unresolved: 'Review escalation paths together and agree that no call ends without a ticket number or a scheduled next step.',
    deviation: 'Re-certify on the verification-first workflow before any account detail is read out.'
  };
  var alertCache = null;
  HL.alerts = function () {
    if (alertCache) return alertCache;
    var out = [];
    HL.AGENTS.forEach(function (a) {
      var wk = HL.score(a, 'week', 0), base = HL.mean(HL.dailyScores(a, 25).slice(0, 20));
      var flags = HL.flagsFor(a), qa = HL.avg(a.s.q, 5, 0);

      if (a.strikes >= 1) {
        var two = a.strikes >= 2;
        out.push({
          id: a.id + ':strikes', agent: a, kind: 'attendance', sev: two ? 'critical' : 'medium',
          title: two ? 'One strike away from termination review' : 'Attendance strike on record',
          summary: a.strikes + ' of ' + HL.STRIKE_LIMIT + ' strikes in the rolling 30 days',
          evidence: a.strikeLog.map(function (s) { return { text: HL.fmtDay(HL.DAYS[s.day]) + ' — ' + s.reason, src: 'ADP' }; })
            .concat([{ text: a.lates30 + ' late arrival' + (a.lates30 === 1 ? '' : 's') + ' and ' + a.noShows30 + ' no-show' + (a.noShows30 === 1 ? '' : 's') + ' in the last 30 days' + (a.s.att[T] === 'late' ? ', including a late punch today' : ''), src: 'ADP' }]),
          action: two
            ? 'Hold a documented attendance conversation today with HR present. Ask about barriers (transport, childcare, shift fit) and issue the final written warning under the 3-strike policy.'
            : 'Informal check-in this week: restate the 3-strike policy and confirm the current shift still works.',
          link: '#/agent/' + a.id + '/attendance'
        });
      }
      if (qa < HL.QA_MIN) {
        var worst = HL.callsFor(a).slice().sort(function (x, y) { return x.score - y.score; }).slice(0, 2);
        out.push({
          id: a.id + ':quality', agent: a, kind: 'quality', sev: qa < 75 ? 'high' : 'medium',
          title: 'Below the quality minimum',
          summary: 'QA ' + qa.toFixed(1) + ' this week vs. the ' + HL.QA_MIN + ' minimum',
          spark: HL.win(a.s.q, 22, 0), sparkMin: HL.QA_MIN,
          evidence: [
            { text: 'Weekly QA average ' + qa.toFixed(1) + ' — ' + (HL.QA_MIN - qa).toFixed(1) + ' points under the minimum', src: 'AI QA' },
            { text: HL.win(a.s.q, 10, 0).filter(function (v) { return v < HL.QA_MIN; }).length + ' of the last 10 shifts scored under ' + HL.QA_MIN, src: 'AI QA' }
          ],
          calls: worst,
          action: 'Side-by-side review of the two lowest-scoring calls below, then re-score the next 10 calls. Escalate to a performance plan if the weekly average stays under ' + HL.QA_MIN + '.',
          link: '#/agent/' + a.id
        });
      }
      if (base - wk.total >= 3.5) {
        var parts = HL.PARTS.filter(function (p) { return p.key !== 'a'; }).map(function (p) {
          return { p: p, d: HL.avg(a.s[p.key], 5, 0) - HL.avg(a.s[p.key], 20, 5) };
        }).sort(function (x, y) { return x.d - y.d; });
        out.push({
          id: a.id + ':trend', agent: a, kind: 'trend', sev: base - wk.total >= 8 ? 'high' : 'medium',
          title: 'Trending down',
          summary: 'Score down ' + (base - wk.total).toFixed(1) + ' pts vs. the prior four weeks',
          spark: HL.dailyScores(a, 25),
          evidence: [
            { text: 'Performance score ' + wk.total.toFixed(1) + ' this week vs. ' + base.toFixed(1) + ' four-week baseline', src: 'Scorecard' },
            { text: parts[0].p.label + ' moved most: ' + parts[0].d.toFixed(1) + ' pts', src: 'Scorecard' },
            { text: 'CSAT ' + HL.avg(a.s.csat, 5, 0).toFixed(2) + ' now vs. ' + HL.avg(a.s.csat, 20, 5).toFixed(2) + ' before', src: 'Surveys' }
          ],
          action: 'Book a 20-minute 1:1 this week. Lead with what has changed for them, then review ' + parts[0].p.label.toLowerCase() + ', the component that moved most.',
          link: '#/agent/' + a.id
        });
      }
      Object.keys(PATTERN_ACTION).forEach(function (type) {
        var hits = flags.filter(function (f) { return f.type === type; });
        if (hits.length < 6) return;
        out.push({
          id: a.id + ':' + type, agent: a, kind: 'pattern', sev: HL.FLAGS[type].sev === 'critical' ? 'critical' : 'high',
          title: 'Repeated flag: ' + HL.FLAGS[type].label.toLowerCase(),
          summary: hits.length + ' calls flagged in the last 3 shifts',
          evidence: [{ text: hits.length + ' of ' + HL.callsFor(a).length + ' recent calls flagged for ' + HL.FLAGS[type].label.toLowerCase(), src: 'AI QA' }],
          flags: hits.slice(0, 2), action: PATTERN_ACTION[type], link: '#/agent/' + a.id + '/calls'
        });
      });
    });
    out.sort(function (x, y) { return HL.SEV[x.sev].rank - HL.SEV[y.sev].rank || x.agent.name.localeCompare(y.agent.name); });
    return (alertCache = out);
  };
  HL.state.coached = {}; // alertId -> timestamp
  /** Mark an alert as coached at `when` (ms) and log the session in the agent's coaching history. */
  HL.markCoached = function (al, when) {
    var a = al.agent;
    HL.state.coached[al.id] = when;
    HL.state.coachLog[a.id] = [{ date: new Date(when), topic: al.title, notes: 'Coached from alert: ' + al.summary + '. ' + al.action, outcome: 'Monitoring', coach: a.team.lead, alertId: al.id }]
      .concat((HL.state.coachLog[a.id] || []).filter(function (h) { return h.alertId !== al.id; }));
  };
  HL.reopenAlert = function (al) {
    delete HL.state.coached[al.id];
    HL.state.coachLog[al.agent.id] = (HL.state.coachLog[al.agent.id] || []).filter(function (h) { return h.alertId !== al.id; });
  };
  HL.openAlerts = function () { return HL.alerts().filter(function (al) { return !HL.state.coached[al.id]; }); };

  /* ---------- rewards ---------- */
  HL.REWARD_BUDGET = 2000;
  HL.REWARD_RULES = [
    { id: 'top10', icon: 'trophy', name: 'Weekly top 10%', when: 'At weekly close, 5:00 PM', gives: '$50 gift card', amount: 50, item: '$50 gift card' },
    { id: 'streak', icon: 'calendar', name: 'Perfect-attendance streak', when: 'At 30 and 60 on-time days (ADP)', gives: '$25 at 30 days · $50 at 60', amount: 25, item: '$25 gift card' },
    { id: 'quality', icon: 'star', name: 'Quality milestone', when: 'Weekly QA average of 94+', gives: '1,000 bonus points ($10)', amount: 10, item: '1,000 bonus points' }
  ];
  function weekTop(offsetWeeks) {
    return HL.AGENTS.map(function (a) { return { a: a, sc: HL.score(a, 'week', offsetWeeks * 5) }; })
      .sort(function (x, y) { return y.sc.total - x.sc.total; });
  }
  function buildRewards() {
    var feed = [];
    for (var w = 1; w <= 4; w++) {
      var ranked = weekTop(w), day = HL.DAYS[T - w * 5];
      ranked.slice(0, 3).forEach(function (row, i) {
        feed.push({ agent: row.a, rule: 'top10', item: '$50 gift card', amount: 50, when: HL.at(day, 17, 0), why: '#' + (i + 1) + ' of 25 for the week · score ' + row.sc.total.toFixed(1) });
      });
      ranked.filter(function (row) { return row.sc.q >= 94; }).forEach(function (row) {
        feed.push({ agent: row.a, rule: 'quality', item: '1,000 bonus points', amount: 10, when: HL.at(day, 17, 0), why: 'Weekly QA average ' + row.sc.q.toFixed(1) });
      });
    }
    HL.AGENTS.forEach(function (a) {
      [[60, 50], [30, 25]].forEach(function (m) {
        var since = a.streak - m[0];
        if (since >= 0 && since < 22) feed.push({ agent: a, rule: 'streak', item: '$' + m[1] + ' gift card', amount: m[1], when: HL.at(HL.workday(since), 8, 30), why: m[0] + ' consecutive on-time days in ADP' });
      });
    });
    feed.sort(function (x, y) { return y.when - x.when; });
    return feed;
  }
  HL.state.rewards = buildRewards();
  HL.state.pendingIssued = {};
  HL.pendingRewards = function () {
    return weekTop(0).slice(0, 3).map(function (row, i) {
      return { id: 'pending:' + row.a.id, agent: row.a, rule: 'top10', item: '$50 gift card', amount: 50, why: 'Currently #' + (i + 1) + ' this week · score ' + row.sc.total.toFixed(1) };
    }).filter(function (p) { return !HL.state.pendingIssued[p.id]; });
  };
  HL.rewardSpend = function () { return HL.sum(HL.state.rewards.map(function (r) { return r.amount; })); };
  HL.rewardsFor = function (a) { return HL.state.rewards.filter(function (r) { return r.agent === a; }); };
  HL.issueReward = function (entry) { HL.state.rewards = [entry].concat(HL.state.rewards); };

  /* ---------- timesheets (Nicole's ADP auto-text flow) ---------- */
  function buildTimesheets() {
    var d1 = HL.workday(1); // reminder day = previous workday
    var end = new Date(d1); end.setDate(end.getDate() - (end.getDay() === 0 ? 7 : end.getDay())); // Sunday before
    var start = new Date(end); start.setDate(start.getDate() - 13);
    var label = HL.fmtDate(start) + ' – ' + HL.fmtDate(end);
    var r = HL.rng('timesheets');
    var forced = { 'tyler-brooks': 'missing', 'brianna-scott': 'after2', 'marcus-delgado': 'after2', 'kayla-whitfield': 'after1', 'connor-walsh': 'missing' };
    var pool = r.shuffle(HL.AGENTS.filter(function (a) { return !forced[a.id] && a.arch !== 'star'; }));
    pool.slice(0, 5).forEach(function (a) { forced[a.id] = 'after1'; });
    pool.slice(5, 6).forEach(function (a) { forced[a.id] = 'after2'; });

    var rows = HL.AGENTS.map(function (a) {
      var rr = HL.rng('ts:' + a.id), status = forced[a.id] || 'ontime', thread = [];
      var row = { agent: a, status: status, thread: thread, hours: (rr.range(74, 80)).toFixed(1) };
      if (status === 'ontime') { row.submitted = HL.at(HL.workday(rr.int(2, 3)), rr.int(14, 17), rr.int(0, 59)); return row; }
      var t1 = HL.at(d1, 9, 0), t2 = HL.at(d1, 13, 0), t3 = HL.at(d1, 16, 30);
      thread.push({ from: 'nicole', at: t1, text: 'Hi ' + a.first + ', this is Nicole from HeartCentrix payroll. Your ADP timesheet for ' + label + ' hasn’t been submitted yet. Please approve it in the ADP app by 5:00 PM today so your paycheck isn’t delayed. Reply HELP if you’re stuck.' });
      if (status === 'after1') {
        row.submitted = HL.at(d1, 9, rr.int(8, 55));
        thread.push({ from: 'agent', at: new Date(row.submitted.getTime() + 60e3), text: rr.pick(['Done, thanks Nicole!', 'Just submitted. Sorry about that!', 'Submitted 👍', 'Oops — done now.']) });
        thread.push({ from: 'nicole', at: new Date(row.submitted.getTime() + 120e3), text: 'Got it — your timesheet is in. Thanks, ' + a.first + '!', auto: true });
        return row;
      }
      thread.push({ from: 'nicole', at: t2, text: 'Friendly follow-up, ' + a.first + ': your timesheet for ' + label + ' is still missing and payroll closes at 5:00 PM. It takes about a minute: ADP app → Timecard → Approve.' });
      if (status === 'after2') {
        row.submitted = HL.at(d1, 13, rr.int(12, 58));
        thread.push({ from: 'agent', at: new Date(row.submitted.getTime() + 60e3), text: rr.pick(['Done now, thank you', 'Submitted. Was on calls all morning, sorry!', 'Ok it’s in']) });
        thread.push({ from: 'nicole', at: new Date(row.submitted.getTime() + 120e3), text: 'Got it — your timesheet is in. Thanks, ' + a.first + '!', auto: true });
        return row;
      }
      thread.push({ from: 'nicole', at: t3, text: 'Final reminder, ' + a.first + ': your timesheet for ' + label + ' is still not in. ' + a.team.lead + ' has been copied so we can get you paid on time. Please approve it in ADP now or call me at (555) 0142.' });
      row.escalatedTo = a.team.lead;
      return row;
    });
    return { rows: rows, label: label, d1: d1, owner: 'Nicole', nudged: {}, nudgedAt: {} };
  }
  HL.state.timesheets = buildTimesheets();
  HL.NUDGE_REPLY_MS = 4200;
  HL.timesheetRow = function (id) { return HL.state.timesheets.rows.filter(function (r) { return r.agent.id === id; })[0]; };
  HL.nudgeGetsReply = function (row) { return row.agent.id !== 'tyler-brooks'; }; // Tyler stays missing: consistent with his attendance alert
  /** Manual nudge text sent `at` (Date). Returns the message so the caller can show it as pending. */
  HL.timesheetNudge = function (row, at) {
    var ts = HL.state.timesheets, a = row.agent;
    ts.nudged[a.id] = true; ts.nudgedAt[a.id] = at.getTime();
    var msg = { from: 'nicole', at: at, pending: true, text: 'Hi ' + a.first + ', Nicole here again. Payroll closes shortly and your timesheet for ' + ts.label + ' is the last one I need. Can you approve it in ADP right now?' };
    row.thread.push(msg);
    return msg;
  };
  HL.timesheetReply = function (row, at) {
    row.typing = false; row.status = 'afternudge'; row.submitted = at; row.escalatedTo = null;
    row.thread.push({ from: 'agent', at: at, text: 'So sorry Nicole!! Approving it right now.' });
    row.thread.push({ from: 'nicole', at: at, auto: true, text: 'Got it — your timesheet is in. Thanks, ' + row.agent.first + '!' });
  };
  HL.timesheetCounts = function () {
    var c = { total: 0, ontime: 0, after1: 0, after2: 0, afternudge: 0, missing: 0 };
    HL.state.timesheets.rows.forEach(function (r) { c.total++; c[r.status]++; });
    c.reminded = c.total - c.ontime; c.followed = c.after2 + c.missing + c.afternudge; c.recovered = c.after1 + c.after2 + c.afternudge;
    return c;
  };
})();
