/* Heartline demo — live floor simulation: agent statuses change on their own every few seconds */
(function () {
  'use strict';
  var HL = window.HL, r = HL.rng('live-floor');
  var TOPICS = {
    support: ['Service outage', 'Install appointment', 'Account access', 'Moving service'],
    billing: ['Unexpected charge', 'Card payment', 'Late fee dispute'],
    retention: ['Cancel — price', 'Competitor offer', 'Plan downgrade'],
    tech: ['Slow speeds', 'Router configuration', 'Intermittent drops']
  };
  var TYPICAL = { oncall: 210, acw: 70, available: 60, brk: 420 }; // sim pacing, seconds
  var STEP_MS = 2600;
  var live = (HL.live = { state: {}, subs: [], events: [], queue: { waiting: 3, longest: 48, sla: 88.4 } });

  function newCall(a) { return { topic: r.pick(TOPICS[a.team.id]) }; }

  // seeded initial floor
  var now = Date.now();
  HL.AGENTS.forEach(function (a) {
    var x = r(), status = x < 0.54 ? 'oncall' : x < 0.74 ? 'available' : x < 0.9 ? 'acw' : 'brk';
    var elapsed = status === 'oncall' ? r.range(15, a.team.aht * 1.25) : status === 'acw' ? r.range(5, 110) : status === 'available' ? r.range(3, 150) : r.range(40, 780);
    live.state[a.id] = { status: status, since: now - elapsed * 1000, call: status === 'oncall' ? newCall(a) : null };
  });
  // the struggling tech agent is always mid-way through a long call at load
  live.state['brianna-scott'] = { status: 'oncall', since: now - 1124e3, call: { topic: 'Intermittent drops' } };

  live.counts = function (teamId) {
    var c = { oncall: 0, available: 0, acw: 0, brk: 0, total: 0 };
    HL.AGENTS.forEach(function (a) {
      if (teamId && teamId !== 'all' && a.team.id !== teamId) return;
      c[live.state[a.id].status]++; c.total++;
    });
    return c;
  };
  live.elapsed = function (id) { return (Date.now() - live.state[id].since) / 1000; };
  live.subscribe = function (fn) {
    live.subs.push(fn);
    return function () { live.subs = live.subs.filter(function (f) { return f !== fn; }); };
  };
  function emit(type, payload) { live.subs.slice().forEach(function (fn) { fn(type, payload); }); }

  function transition(a) {
    var st = live.state[a.id], prev = st.status, dur = live.elapsed(a.id), next, text;
    if (prev === 'oncall') { next = 'acw'; text = 'wrapped a ' + HL.fmtDur(dur) + ' call · ' + st.call.topic; }
    else if (prev === 'acw') {
      var onBreak = live.counts().brk;
      next = onBreak < 3 && r.chance(0.16) ? 'brk' : 'available';
      text = next === 'brk' ? 'went on break' : 'is available';
    } else if (prev === 'available') { next = 'oncall'; }
    else { next = 'available'; text = 'is back from break'; }
    live.state[a.id] = { status: next, since: Date.now(), call: next === 'oncall' ? newCall(a) : null };
    if (next === 'oncall') text = 'picked up · ' + live.state[a.id].call.topic;
    live.events.unshift({ agent: a, text: text, at: Date.now(), status: next });
    live.events.length = Math.min(live.events.length, 12);
    return a.id;
  }

  function step() {
    var weights = HL.AGENTS.map(function (a) {
      var st = live.state[a.id];
      return Math.pow(live.elapsed(a.id) / TYPICAL[st.status], 1.6) + 0.02;
    });
    var n = r() < 0.6 ? 1 : r() < 0.85 ? 2 : 3, changed = [];
    for (var k = 0; k < n; k++) {
      var total = HL.sum(weights), x = r() * total, i = 0;
      while (i < weights.length - 1 && (x -= weights[i]) > 0) i++;
      weights[i] = 0;
      changed.push(transition(HL.AGENTS[i]));
    }
    var c = live.counts(), q = live.queue;
    q.waiting = HL.clamp(Math.round(q.waiting + r.range(-1.6, 1.6) + (c.available < 4 ? 0.7 : -0.5)), 0, 11);
    q.longest = q.waiting ? HL.clamp(Math.round(q.longest + r.range(-18, 22)), 9, 190) : 0;
    q.sla = HL.clamp(q.sla + r.range(-0.5, 0.5) - (q.waiting > 6 ? 0.3 : -0.12), 78, 96.5);
    emit('change', changed);
  }

  live.start = function () {
    if (live.timer) return;
    live.timer = setInterval(step, STEP_MS);
    live.ticker = setInterval(function () { emit('tick'); }, 1000);
  };
})();
