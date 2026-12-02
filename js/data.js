/* Heartline demo — teams, agents, daily metric series, attendance, weighted scoring */
(function () {
  'use strict';
  var HL = window.HL, N = HL.N, T = HL.T, clamp = HL.clamp;

  HL.CLIENT = 'Northpeak Fiber';
  HL.WEIGHTS = { q: 0.30, o: 0.30, p: 0.25, a: 0.15 };
  HL.PARTS = [
    { key: 'q', label: 'Quality', hint: 'AI + QA call scores' },
    { key: 'o', label: 'Outcomes', hint: 'CSAT, first-call resolution, saves' },
    { key: 'p', label: 'Productivity', hint: 'Volume, handle time, adherence' },
    { key: 'a', label: 'Attendance', hint: 'ADP punches, lates, no-shows' }
  ];
  HL.PERIODS = { today: { len: 1, label: 'Today' }, week: { len: 5, label: 'This week' }, month: { len: 22, label: 'This month' } };
  HL.QA_MIN = 80;
  HL.STRIKE_LIMIT = 3;
  HL.STRIKE_WINDOW = 22; // workdays ≈ rolling 30 calendar days

  HL.TEAMS = [
    { id: 'support', name: 'Inbound Support', lead: 'Renee Castillo', color: 'var(--team-1)', aht: 380, calls: 46, shift: [8, 0] },
    { id: 'billing', name: 'Billing', lead: 'Darnell Hughes', color: 'var(--team-2)', aht: 340, calls: 50, shift: [8, 30] },
    { id: 'retention', name: 'Sales & Retention', lead: 'Sofia Marchetti', color: 'var(--team-3)', aht: 520, calls: 30, shift: [9, 0] },
    { id: 'tech', name: 'Tech Escalations', lead: 'Hyun-woo Park', color: 'var(--team-4)', aht: 690, calls: 22, shift: [8, 0] }
  ];
  HL.team = function (id) { return HL.TEAMS.filter(function (t) { return t.id === id; })[0]; };

  /* name, team, archetype, overrides
     drop: {q,o,p} points the metric has fallen over the last `over` workdays
     lates / noShows: workdays-ago indexes; flags: per-call flag rates */
  var ROSTER = [
    ['Imani Okafor', 'support', 'star', { q: 96.5, o: 93, p: 90, flags: { empathy: 0.13 }, tenure: 31 }],
    ['Tyler Brooks', 'support', 'risk', { q: 81, o: 76, p: 71, lates: [0, 3, 7, 12], noShows: [5], flags: { deviation: 0.05, unresolved: 0.035 }, tenure: 4 }],
    ['Hannah Nguyen', 'support', 'solid', {}],
    ['Luis Herrera', 'support', 'solid', {}],
    ['Aaliyah Jackson', 'support', 'solid', { q: 90.5, o: 87 }],
    ['Connor Walsh', 'support', 'solid', { q: 84, o: 80, p: 80, drop: { q: 5, o: 6, p: 4 }, over: 9 }],
    ['Fatima Al-Sayed', 'support', 'solid', {}],
    ['Jerome Baptiste', 'support', 'solid', {}],
    ['Priya Raman', 'billing', 'star', { q: 94.5, o: 91, p: 92.5, streak: 64, tenure: 26 }],
    ['Kayla Whitfield', 'billing', 'risk', { q: 71, o: 75, p: 81, drop: { q: 8, o: 3, p: 0 }, over: 18, flags: { compliance: 0.22, deviation: 0.07 }, tenure: 7 }],
    ['Andre Thompson', 'billing', 'solid', {}],
    ['Mei-Ling Chen', 'billing', 'solid', { q: 91, p: 88 }],
    ['Samuel Ortiz', 'billing', 'solid', {}],
    ['Olivia Petrov', 'billing', 'solid', {}],
    ['Mateo Alvarez', 'retention', 'star', { q: 94, o: 95.5, p: 91, flags: { empathy: 0.1 }, tenure: 38 }],
    ['Marcus Delgado', 'retention', 'risk', { q: 73, o: 68, p: 82, drop: { q: 13, o: 14, p: 2 }, over: 14, noShows: [11], flags: { rude: 0.2, unresolved: 0.04 }, tenure: 15 }],
    ['Jasmine Carter', 'retention', 'solid', { o: 88 }],
    ['Ethan Goldberg', 'retention', 'solid', {}],
    ['Nia Robinson', 'retention', 'solid', {}],
    ['Viktor Sokolov', 'retention', 'solid', {}],
    ['Daniel Kim', 'tech', 'star', { q: 97, o: 91.5, p: 88.5, flags: { empathy: 0.12 }, tenure: 44 }],
    ['Brianna Scott', 'tech', 'risk', { q: 76, o: 66, p: 63, drop: { q: 4, o: 8, p: 9 }, over: 16, lates: [1, 8, 13], flags: { dead_air: 0.3, unresolved: 0.16 }, tenure: 9 }],
    ['Omar Farouk', 'tech', 'solid', {}],
    ['Chloe Bennett', 'tech', 'solid', { q: 89.5 }],
    ['Rajesh Patel', 'tech', 'solid', {}]
  ];

  /* shifts: today's shift is only part-way through, so today's volume is counted up to the demo clock */
  var SHIFT_SECS = 8.5 * 3600, MIN_SHIFT_MS = 2 * 3600e3;
  HL.SHIFT_SECS = SHIFT_SECS;
  HL.shiftStart = function (team, dayIdx, lateMin) { return HL.at(HL.DAYS[dayIdx], team.shift[0], team.shift[1] + Math.max(0, lateMin)); };
  function todayFrac(team, lateMin) {
    var start = HL.shiftStart(team, T, lateMin).getTime();
    return clamp((Math.max(HL.now(), start + MIN_SHIFT_MS) - start) / 1000 / SHIFT_SECS, 0, 1);
  }

  function buildAgent(row) {
    var name = row[0], o = row[3], r = HL.rng('agent:' + name);
    var team = HL.team(row[1]), arch = row[2];
    var base = {
      q: o.q || r.range(83, 90), o: o.o || r.range(79, 87), p: o.p || r.range(79, 89)
    };
    var drop = o.drop || { q: r.range(-2.5, 1.5), o: r.range(-2.5, 1.5), p: r.range(-2, 1.5) };
    var over = o.over || 30;
    var noise = arch === 'star' ? 0.55 : 1;
    var s = { q: [], o: [], p: [], calls: [], aht: [], transfer: [], csat: [], fcr: [], adh: [], att: [], lateMin: [] };

    // attendance events (workdays ago)
    var lates = (o.lates || []).slice(), noShows = (o.noShows || []).slice();
    if (arch === 'solid' && r.chance(0.4)) lates.push(r.int(2, 40));
    if (arch === 'solid' && r.chance(0.12)) lates.push(r.int(23, 41));

    for (var d = 0; d < N; d++) {
      var agoD = T - d, ramp = clamp(agoD / over, 0, 1);
      var q = clamp(base.q + drop.q * ramp + r.norm() * 1.7 * noise, 40, 99.6);
      var oc = clamp(base.o + drop.o * ramp + r.norm() * 2.1 * noise, 40, 99.4);
      var p = clamp(base.p + drop.p * ramp + r.norm() * 2.4 * noise, 40, 99.2);
      var st = noShows.indexOf(agoD) >= 0 ? 'noshow' : lates.indexOf(agoD) >= 0 ? 'late' : 'ok';
      s.q.push(q); s.o.push(oc); s.p.push(p); s.att.push(st);
      s.lateMin.push(st === 'late' ? r.int(8, 34) : st === 'ok' ? r.int(-9, 3) : 0);
      s.calls.push(st === 'noshow' ? 0 : Math.round(team.calls * (p / 85) * r.range(0.92, 1.08) * (st === 'late' ? 0.93 : 1)));
      s.aht.push(Math.round(team.aht * (1 + (85 - p) / 60) * r.range(0.96, 1.04)));
      s.transfer.push(clamp(4 + (95 - oc) * 0.36 + r.norm() * 0.9, 1, 30));
      s.csat.push(clamp(3 + ((oc - 50) / 50) * 1.9 + r.norm() * 0.04, 1, 5));
      s.fcr.push(clamp(oc - 6 + r.norm() * 1.5, 30, 99));
      s.adh.push(clamp(88 + (p - 70) * 0.36 + r.norm() * 1.1 - (st === 'late' ? 6 : 0), 55, 99.5));
    }

    // today so far: every "today" volume (scorecard tile, charts, call history) uses this same count
    var frac = todayFrac(team, s.lateMin[T]);
    s.calls[T] = s.att[T] === 'noshow' ? 0 : Math.max(1, Math.round(s.calls[T] * frac));

    var first = name.split(' ')[0];
    var a = {
      id: HL.slug(name), name: name, first: first, initials: name.split(/[ -]/).map(function (w) { return w[0]; }).slice(0, 2).join(''),
      team: team, arch: arch, s: s, todayFrac: frac, hue: HL.hash(name) % 360,
      tenure: o.tenure || r.int(5, 40), // months
      phone: '(555) 01' + r.int(10, 99) + '-' + r.int(1000, 9999),
      flagRates: o.flags || {}
    };

    // streak of consecutive on-time workdays
    var streak = 0;
    for (var k = T; k >= 0 && s.att[k] === 'ok'; k--) streak++;
    a.streak = streak === N ? (o.streak || r.int(45, 58)) : streak;
    if (o.streak) a.streak = o.streak;

    // strikes inside the rolling window
    var log = [], lateRun = 0, lateCount = 0, nsCount = 0;
    for (var w = N - HL.STRIKE_WINDOW; w < N; w++) {
      if (s.att[w] === 'noshow') { nsCount++; log.push({ day: w, reason: 'No-call / no-show' }); }
      if (s.att[w] === 'late') {
        lateCount++; lateRun++;
        if (lateRun === 3) { lateRun = 0; log.push({ day: w, reason: '3rd late arrival inside 30 days' }); }
      }
    }
    a.strikes = log.length; a.strikeLog = log; a.lates30 = lateCount; a.noShows30 = nsCount;
    return a;
  }

  HL.AGENTS = ROSTER.map(buildAgent);
  HL.agent = function (id) { return HL.AGENTS.filter(function (a) { return a.id === id; })[0]; };

  /* ---------- period math ---------- */
  HL.win = function (arr, len, offset) { // slice of `len` days ending `offset` days before today
    var end = N - (offset || 0);
    return arr.slice(Math.max(0, end - len), end);
  };
  HL.avg = function (arr, len, offset) { return HL.mean(HL.win(arr, len, offset)); };

  function attScore(a, len, offset) {
    var w = HL.win(a.s.att, len, offset);
    if (len === 1) return w[0] === 'ok' ? 100 : w[0] === 'late' ? 70 : 0;
    var l = 0, n = 0;
    w.forEach(function (x) { if (x === 'late') l++; if (x === 'noshow') n++; });
    return Math.max(0, 100 - 8 * l - 20 * n);
  }
  HL.attScore = attScore;

  HL.score = function (a, periodKey, offset) {
    var len = HL.PERIODS[periodKey].len, W = HL.WEIGHTS;
    var r = { q: HL.avg(a.s.q, len, offset), o: HL.avg(a.s.o, len, offset), p: HL.avg(a.s.p, len, offset), a: attScore(a, len, offset) };
    r.total = r.q * W.q + r.o * W.o + r.p * W.p + r.a * W.a;
    return r;
  };

  HL.dailyScore = function (a, d) {
    var W = HL.WEIGHTS, att = a.s.att[d] === 'ok' ? 100 : a.s.att[d] === 'late' ? 70 : 0;
    return a.s.q[d] * W.q + a.s.o[d] * W.o + a.s.p[d] * W.p + att * W.a;
  };
  HL.dailyScores = function (a, len) {
    var out = [];
    for (var d = N - len; d < N; d++) out.push(HL.dailyScore(a, d));
    return out;
  };

  /** Ranked list for a period; `delta` = places gained vs the previous equal-length period. */
  HL.ranking = function (periodKey, teamId) {
    var len = HL.PERIODS[periodKey].len;
    var pool = HL.AGENTS.filter(function (a) { return !teamId || teamId === 'all' || a.team.id === teamId; });
    function order(offset) {
      return pool.map(function (a) { return { agent: a, sc: HL.score(a, periodKey, offset) }; })
        .sort(function (x, y) { return y.sc.total - x.sc.total; });
    }
    var prev = {};
    order(len).forEach(function (row, i) { prev[row.agent.id] = { rank: i + 1, total: row.sc.total }; });
    return order(0).map(function (row, i) {
      return { agent: row.agent, sc: row.sc, rank: i + 1, delta: prev[row.agent.id].rank - (i + 1), prevTotal: prev[row.agent.id].total };
    });
  };

  HL.weekRank = function (a) {
    var list = HL.ranking('week');
    for (var i = 0; i < list.length; i++) if (list[i].agent === a) return list[i];
    return null;
  };

  /** Headline metrics for an agent over a period, with the previous period for deltas. */
  HL.metrics = function (a, periodKey) {
    var len = HL.PERIODS[periodKey].len, s = a.s;
    function pair(arr, fn) { fn = fn || HL.mean; return { now: fn(HL.win(arr, len, 0)), prev: fn(HL.win(arr, len, len)) }; }
    // calls: today is a partial shift, so the previous period is counted to the same point in its last shift
    var prevCalls = HL.win(s.calls, len, len), calls = { now: HL.sum(HL.win(s.calls, len, 0)) };
    calls.prev = HL.sum(prevCalls) - prevCalls[prevCalls.length - 1] * (1 - a.todayFrac);
    return {
      calls: calls, aht: pair(s.aht), transfer: pair(s.transfer), qa: pair(s.q),
      csat: pair(s.csat), fcr: pair(s.fcr), adh: pair(s.adh)
    };
  };
})();
