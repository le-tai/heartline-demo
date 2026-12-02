/* Heartline demo — call histories, generated transcripts, AI quality flags */
(function () {
  'use strict';
  var HL = window.HL, T = HL.T, clamp = HL.clamp;

  HL.FLAGS = {
    compliance: { label: 'Missed compliance disclosure', sev: 'critical', icon: 'shield', cat: 'Compliance' },
    rude: { label: 'Rude tone', sev: 'high', icon: 'frown', cat: 'Empathy & tone' },
    unresolved: { label: 'Unresolved issue', sev: 'high', icon: 'loop', cat: 'Resolution' },
    dead_air: { label: 'Long dead air', sev: 'medium', icon: 'mute', cat: 'Call control' },
    deviation: { label: 'Script deviation', sev: 'medium', icon: 'script', cat: 'Opening & verification' },
    empathy: { label: 'Excellent empathy', sev: 'positive', icon: 'heart', cat: 'Empathy & tone' }
  };
  HL.SEV = {
    critical: { label: 'Critical', rank: 0 }, high: { label: 'High', rank: 1 },
    medium: { label: 'Medium', rank: 2 }, positive: { label: 'Positive', rank: 3 }
  };
  HL.CATS = [
    { key: 'Opening & verification', w: 0.15 }, { key: 'Compliance', w: 0.25 }, { key: 'Empathy & tone', w: 0.20 },
    { key: 'Call control', w: 0.15 }, { key: 'Resolution', w: 0.25 }
  ];
  var NEG = ['compliance', 'rude', 'unresolved', 'dead_air', 'deviation'];

  var SCEN = {
    support: [
      { topic: 'Service outage',
        open: "Hi, my internet's been down since about seven this morning and I work from home. I really need this fixed.",
        probe: 'Can you tell me what the lights on the modem are doing right now — solid, blinking, or off?',
        detail: "The top one is blinking orange. It's been doing that all morning.",
        action: "That orange blink means the modem lost its signal. I'm sending a reset from my side now, which takes about two minutes.",
        push: "I already unplugged it twice. Is this actually going to do anything different?",
        reassure: "Fair question. Unplugging restarts the modem, but this re-provisions it on our network, which is a different fix. Stay with me and we'll watch it come back together.",
        resolve: "There it is — I'm showing you online with full signal. I've also added a $15 credit for the downtime." },
      { topic: 'Install appointment',
        open: "I had a technician scheduled for today between ten and noon and nobody showed up. I took the morning off work for this.",
        probe: "Let me look at the work order. Did you get a text or a call from the technician at any point this morning?",
        detail: "Nothing. No text, no call, no knock on the door.",
        action: "I can see the job was reassigned at 9:40 and the notification never went out. That's on us. I have a 4-to-6 slot today or first thing tomorrow at 8.",
        push: "Tomorrow doesn't work, and how do I know someone will actually come this afternoon?",
        reassure: "Understood. I've booked the 4-to-6 slot, flagged it as a priority re-visit, and I'm texting you the technician's direct dispatch number right now.",
        resolve: "You're confirmed for today, 4 to 6. I've waived the install fee as an apology, and you'll get a text when the tech is 30 minutes out." },
      { topic: 'Account access',
        open: "I'm locked out of my online account and the reset email never arrives. I've tried four times.",
        probe: "Which email address are you expecting the reset link at?",
        detail: "It should be my Gmail, but I think the account might still have my old work email on it.",
        action: "That's exactly it — the account still lists the old work address. I can update it once we finish a security check, then trigger a fresh link.",
        push: "Can't you just reset the password for me right now? This is taking forever.",
        reassure: "I wish I could shortcut it. The check protects your account from anyone pretending to be you, and it takes under a minute. I'll stay on until you're logged in.",
        resolve: "Email updated and the new link is sent. You should see it within a minute — and I see you just logged in. Perfect." },
      { topic: 'Moving service',
        open: "We're moving across town on the 15th and I need to transfer my service to the new place.",
        probe: "Congratulations on the move. What's the new address so I can check which plans are available there?",
        detail: "It's 418 Alder Court, the townhomes off Ridgeline.",
        action: "Good news — Alder Court is wired for fiber, so you can keep your plan or step up to the gig tier for the same price for 12 months.",
        push: "Will there be a gap? I can't be without internet for a week while you switch things.",
        reassure: "No gap. I'll keep the current address live through the 16th and activate Alder Court on the 14th, so they overlap by two days.",
        resolve: "All set: activation on the 14th, self-install kit ships Monday, and the old address shuts off on the 16th. Confirmation is in your inbox." }
    ],
    billing: [
      { topic: 'Unexpected charge',
        open: "My bill jumped by thirty-two dollars this month and nobody told me anything about a price change.",
        probe: "I'll go through it line by line with you. Do you have the statement in front of you?",
        detail: "Yes. There's something called an 'equipment protection plan' that I never signed up for.",
        action: "I see it. That plan was added on the 3rd during a chat session. I don't see a recorded consent for it, so I'm removing it and refunding the charge.",
        push: "How does that even happen? Am I going to have to check my bill every single month now?",
        reassure: "You shouldn't have to. I've put a note on the account that no add-ons can be applied without a verbal confirmation from you.",
        resolve: "The plan is removed, the $32 is credited back, and your next bill returns to $74.99. I've emailed you the adjusted statement." },
      { topic: 'Card payment',
        open: "I need to pay my past-due balance today before my service gets interrupted.",
        probe: "I can take care of that now. Are you paying the full past-due amount of $148.20, or would a split payment help?",
        detail: "The full amount. I'll use my Visa.",
        action: "Before I take the card: you're authorizing a one-time payment of $148.20 today, and this call is recorded for payment verification. Do you agree?",
        push: "Yes, I agree. Will this stop the disconnection notice?",
        reassure: "It will. Once the payment posts I'll remove the disconnect flag myself, so nothing happens overnight.",
        resolve: "Payment approved, confirmation ending 4471. The disconnect notice is cleared and your account is current." },
      { topic: 'Late fee dispute',
        open: "I got hit with a late fee but I paid on the due date. I have the bank confirmation.",
        probe: "Let me check when it posted on our side. What date does your bank show?",
        detail: "The 12th, which was the due date. Your system says the 14th.",
        action: "You're right. It was submitted on the 12th and took two business days to post. That's a processing delay, not a late payment.",
        push: "So do I have to do this every month? I always pay on the due date.",
        reassure: "No. I'm reversing the fee, and if you'd like I can move your due date three days later so posting time never catches you again.",
        resolve: "The $10 fee is reversed and your due date is now the 15th. You'll see both changes on the next statement." }
    ],
    retention: [
      { topic: 'Cancel — price',
        open: "I want to cancel. I'm paying ninety dollars a month and that's just too much for what I use.",
        probe: "I hear you, and I can help either way. Before I do — what do you mostly use the connection for?",
        detail: "Streaming and email, mostly. It's just me and my wife.",
        action: "Then you're paying for much more speed than you need. I can move you to the 300 plan at $55, with a 12-month price lock and no contract.",
        push: "The other company is advertising forty-five a month, though.",
        reassure: "That's an intro rate that rises to $70 after six months, plus a $99 install. Ours stays at $55 for the full year. I'd rather you have the real math.",
        resolve: "Done — you're on the 300 plan at $55 starting today, price-locked for 12 months. Thank you for giving us the chance to make it right." },
      { topic: 'Competitor offer',
        open: "I got a flyer offering a gig for sixty bucks. Match it or I'm switching this week.",
        probe: "Thanks for telling me before you switched. Do you have the flyer handy so I can check the details with you?",
        detail: "It says $60 a month for a gig, free install, with a two-year agreement.",
        action: "The two-year agreement is the catch — there's a $240 early-exit fee. I can do a gig at $65 with no contract, plus a $100 loyalty credit today.",
        push: "Sixty-five isn't sixty.",
        reassure: "True. With the $100 credit you come out $40 ahead over the first year, and you can leave any time. I'll put that in writing.",
        resolve: "You're upgraded to the gig at $65, the $100 credit is applied, and the offer summary is on its way to your email." },
      { topic: 'Plan downgrade',
        open: "My daughter moved out, so I don't need the big TV-and-internet bundle anymore.",
        probe: "That makes sense. Which channels would you truly miss if we trimmed things down?",
        detail: "Honestly just local news and the sports package in the fall.",
        action: "Then I'd suggest internet plus the Local tier, and adding Sports only September through January. That drops you from $164 to $88 most of the year.",
        push: "Is there a fee for changing? I've been burned by that before.",
        reassure: "No change fee and no new contract. I'm also noting the account so the seasonal sports add-on doesn't auto-renew without asking you.",
        resolve: "You're switched to Internet + Local at $88 effective today. I've set a September reminder to check in about the sports add-on." }
    ],
    tech: [
      { topic: 'Slow speeds',
        open: "I'm paying for 500 megs and getting maybe 40 in my office. Tier one already had me restart everything.",
        probe: "Thanks for doing those steps. Is the 40 on Wi-Fi or with a computer plugged directly into the router?",
        detail: "Wi-Fi. The office is upstairs at the back of the house.",
        action: "The line is delivering 512 to your router, so the bottleneck is Wi-Fi. Your office device is on a congested 2.4 gigahertz channel. I'm moving it to 5 gigahertz now.",
        push: "I've been told it's 'the Wi-Fi' before and nothing changed.",
        reassure: "Then let's prove it instead of promising. Run a speed test while I'm on the line, and if it's under 300 I'll ship a mesh extender at no charge.",
        resolve: "You just tested at 286, so the extender ships today, free. It's plug-and-play and I've linked the two-minute setup guide in a text." },
      { topic: 'Router configuration',
        open: "I need a port forwarded for my security cameras, and the settings in the app are greyed out.",
        probe: "Got it. Which port and which device are we forwarding to?",
        detail: "Port 8443 to the recorder. It's at 192.168.1.50.",
        action: "The app greys that out when the gateway is in managed mode. I'm switching it to advanced mode and reserving that address so it never changes.",
        push: "Is that going to wipe my Wi-Fi name and password? Every device in this house is connected.",
        reassure: "No, your network name and password stay exactly as they are. Advanced mode only unlocks the extra settings.",
        resolve: "Port 8443 is forwarded and the address is reserved. I tested it from outside and your recorder answers. You're all set." },
      { topic: 'Intermittent drops',
        open: "My connection drops for a minute or two every evening around eight. It's been going on for two weeks.",
        probe: "That pattern helps a lot. Does everything drop at once, or just certain devices?",
        detail: "Everything. The TV, the phones, my laptop — all at the same time.",
        action: "Your modem logs show signal errors spiking every evening, which points to a line problem outside, not your equipment. This needs a field technician at the pole.",
        push: "So I've wasted two weeks restarting my router for nothing?",
        reassure: "That's frustrating, and I'm sorry. I've attached the error logs to the ticket so the technician goes straight to the line and doesn't re-check your equipment.",
        resolve: "A line technician is booked for tomorrow, 8 to 10 AM. You don't need to be home, and I'll personally check the logs tomorrow evening." }
    ]
  };

  var FIRST = ['Dana', 'Marcus', 'Ellen', 'Robert', 'Yolanda', 'Greg', 'Thanh', 'Patricia', 'Devon', 'Sandra', 'Miguel', 'Karen', 'Abdul', 'Lauren', 'Terrence', 'Beth', 'Sunil', 'Angela', 'Victor', 'Joyce', 'Kwame', 'Rosa', 'Phil', 'Naomi'];
  var LAST = 'ABCDFGHJKLMNPRSTVW'.split('');
  var NOTES = {
    compliance: 'Call-recording disclosure was not given in the first 30 seconds of the call.',
    rude: 'Dismissive language after customer pushback. Customer sentiment dropped sharply on the next turn.',
    unresolved: 'Call ended without a resolution or a scheduled next step.',
    deviation: 'Account details were discussed before identity verification was completed.',
    empathy: "Named the customer's frustration specifically and took ownership of the fix."
  };

  /* ---------- call generation ---------- */
  function shiftWindow(agent, dayIdx) {
    var start = HL.at(HL.DAYS[dayIdx], agent.team.shift[0], agent.team.shift[1] + Math.max(0, agent.s.lateMin[dayIdx]));
    var full = 8.5 * 3600, frac = 1;
    if (dayIdx === T) {
      var floor = start.getTime() + 2 * 3600e3;
      frac = clamp((Math.max(HL.now(), floor) - start.getTime()) / 1000 / full, 0, 1);
    }
    return { start: start, secs: full * frac, frac: frac };
  }

  function scoreCall(call, r) {
    var agent = call.agent, base = agent.s.q[call.day] + 2.5 + r.norm() * 3.2;
    var cats = {};
    HL.CATS.forEach(function (c) { cats[c.key] = clamp(base + r.norm() * 3.5, 45, 100); });
    call.flags.forEach(function (f) {
      var cat = HL.FLAGS[f.type].cat;
      if (f.type === 'empathy') cats[cat] = r.range(96, 100);
      else if (f.type === 'dead_air') cats[cat] = r.range(38, 54);
      else if (f.type === 'deviation') cats[cat] = r.range(34, 50);
      else cats[cat] = r.range(18, 36);
    });
    var total = 0;
    HL.CATS.forEach(function (c) { total += cats[c.key] * c.w; });
    call.cats = cats;
    call.score = Math.round(clamp(total, 20, 100));
  }

  function buildCalls(agent) {
    var out = [];
    for (var day = T; day >= T - 2; day--) {
      if (agent.s.att[day] === 'noshow') continue;
      var win = shiftWindow(agent, day);
      var n = Math.max(1, Math.round(agent.s.calls[day] * win.frac));
      var gap = win.secs / n;
      for (var i = n - 1; i >= 0; i--) {
        var id = agent.id + '.' + day + '.' + i, r = HL.rng('call:' + id);
        var scen = r.pick(SCEN[agent.team.id]);
        var flags = [];
        NEG.forEach(function (type) {
          var rate = agent.flagRates[type] != null ? agent.flagRates[type] : (agent.arch === 'star' ? 0.002 : 0.011);
          if (flags.length < 2 && r.chance(rate)) flags.push({ type: type });
        });
        var hasRude = flags.some(function (f) { return f.type === 'rude'; });
        var empRate = agent.flagRates.empathy != null ? agent.flagRates.empathy : (agent.arch === 'risk' ? 0.008 : 0.022);
        if (!hasRude && flags.length < 2 && r.chance(empRate)) flags.push({ type: 'empathy' });
        var unresolved = flags.some(function (f) { return f.type === 'unresolved'; });
        var dur = clamp(agent.s.aht[day] * (0.55 + r() * 0.95), 95, gap * 0.9);
        var deadAir = flags.some(function (f) { return f.type === 'dead_air'; }) ? r.int(38, 76) : 0;
        var outcome = 'Resolved';
        if (unresolved) outcome = 'Unresolved';
        else if (r.chance(agent.s.transfer[day] / 100)) outcome = 'Transferred';
        else if (agent.team.id === 'retention') outcome = r.chance(clamp((agent.s.o[day] - 38) / 70, 0.2, 0.85)) ? 'Saved' : 'Cancelled';
        var call = {
          id: id, ref: 'C-' + (10000 + HL.hash(id) % 89999), agent: agent, day: day, idx: i,
          start: new Date(win.start.getTime() + (i + r() * 0.08) * gap * 1000),
          dur: Math.round(dur + deadAir), deadAir: deadAir, scen: scen, topic: scen.topic,
          customer: r.pick(FIRST) + ' ' + r.pick(LAST) + '.', outcome: outcome, flags: flags
        };
        scoreCall(call, r);
        call.csat = r.chance(0.34) ? clamp(Math.round((call.score - 38) / 12 + r.norm() * 0.5), 1, 5) : null;
        call.sentiment = call.score >= 86 ? 'Positive' : call.score >= 70 ? 'Neutral' : 'Negative';
        out.push(call);
      }
    }
    return out;
  }

  var callCache = {};
  HL.callsFor = function (agent) { return callCache[agent.id] || (callCache[agent.id] = buildCalls(agent)); };
  HL.findCall = function (id) {
    var agent = HL.agent(String(id).split('.')[0]);
    if (!agent) return null;
    return HL.callsFor(agent).filter(function (c) { return c.id === id; })[0] || null;
  };

  /* ---------- transcript generation ---------- */
  function has(call, type) { return call.flags.filter(function (f) { return f.type === type; })[0]; }

  function buildTranscript(call) {
    var r = HL.rng('tx:' + call.id), s = call.scen, a = call.agent, cust = call.customer.split(' ')[0];
    var turns = [];
    function say(who, text, flag, extra) {
      var t = { who: who, text: text, weight: text.length + 24 };
      if (flag) { t.flag = flag.type; flag.turn = turns.length; flag.note = (extra && extra.note) || NOTES[flag.type]; }
      if (extra && extra.fixed) { t.fixed = extra.fixed; t.weight = 0; }
      turns.push(t);
    }
    var fl = { c: has(call, 'compliance'), r: has(call, 'rude'), u: has(call, 'unresolved'), d: has(call, 'dead_air'), v: has(call, 'deviation'), e: has(call, 'empathy') };

    if (fl.c) say('agent', r.pick([
      'Hey, ' + HL.CLIENT + ', this is ' + a.first + '. What’s going on today?',
      HL.CLIENT + ' ' + a.team.name + ', ' + a.first + ' speaking. What can I do for you?',
      'Hi there, you’ve reached ' + a.first + ' at ' + HL.CLIENT + '. Go ahead.'
    ]), fl.c);
    else say('agent', 'Thank you for calling ' + HL.CLIENT + ' ' + a.team.name + ', this is ' + a.first + ' on a recorded line. How can I help you today?');
    say('cust', s.open);
    if (fl.e) say('agent', r.pick([
      'Oh no — I’m really sorry, ' + cust + '. That would frustrate me too, especially when you’ve already put time into it. You have my full attention and we’re going to get this sorted on this call.',
      'I’m so sorry you’ve had to deal with that. You did everything right and it still landed on you. Let me own this from here so you don’t have to chase anyone else.',
      'Thank you for telling me, ' + cust + ', and I’m sorry — that’s a lot to deal with on top of your day. I’m staying with you until this is fixed, however long it takes.'
    ]), fl.e);
    if (fl.v) {
      say('agent', 'Sure, I can pull that up. I see the account under this phone number — looks like the last payment was $74.99 on the 2nd, card ending 0318.', fl.v);
      say('cust', 'Okay… yes, that’s mine.');
    } else {
      say('agent', (fl.e ? 'First, can' : 'I can absolutely help with that. Can') + ' I get your full name and the ZIP code on the account so I can verify you?');
      say('cust', 'It’s ' + call.customer.replace('.', '') + ', and the ZIP is ' + r.int(10000, 98999) + '.');
      say('agent', 'Thank you, ' + cust + ', you’re verified.');
    }
    say('agent', s.probe);
    say('cust', s.detail);
    if (fl.d) {
      say('sys', 'Dead air — ' + call.deadAir + ' seconds of silence', fl.d,
        { note: call.deadAir + ' seconds of silence with no hold statement or status update.', fixed: call.deadAir });
      say('cust', r.pick(['Hello? Are you still there?', 'Um… hello? Did I lose you?']));
      say('agent', r.pick(['Yeah. Still looking.', 'Yep, sorry, the system is slow. One sec.']));
    }
    say('agent', s.action);
    say('cust', s.push);
    if (fl.r) {
      say('agent', r.pick([
        'Look, like I already said, that’s the policy. I don’t make the rules, and going around in circles isn’t going to change it.',
        'I just explained that. If you’d let me finish instead of interrupting, this would go a lot faster.',
        'I can’t help you if you’re not going to listen. That’s just how it works.'
      ]), fl.r);
      say('cust', r.pick(['Wow. Okay. There’s no need to talk to me like that.', 'Excuse me? I’m asking a simple question.']));
    } else say('agent', s.reassure);

    if (fl.u) {
      say('agent', r.pick([
        'The system isn’t letting me finish this on my end. You’ll have to call back tomorrow and someone else can pick it up.',
        'Honestly I’m not sure what else to try. I’d just call back later and see if another department can do something.'
      ]), fl.u);
      say('cust', 'So I’ve been on the phone this whole time and nothing is fixed? Is there at least a ticket number?');
      say('agent', 'There’s nothing more I can do right now. Thanks for calling.');
    } else if (call.outcome === 'Transferred') {
      say('agent', 'This last step needs our specialist team. I’ve written up everything we covered so you won’t have to repeat it, and I’ll stay on the line while I connect you.');
      say('cust', 'Okay, thank you for explaining it.');
    } else if (call.outcome === 'Cancelled') {
      say('cust', 'I appreciate it, but I’ve made up my mind. Please go ahead and cancel.');
      say('agent', 'I understand, and I respect that. The cancellation is set for the end of your billing cycle and a confirmation email is on its way. The door is always open if things change.');
    } else if (fl.r) { // the fix still happens, but nobody is thanking anybody after that exchange
      say('agent', s.resolve);
      say('cust', r.pick(['Fine. Thanks.', 'Okay. That’s all I needed.', 'Alright. Goodbye.']));
      say('agent', 'Thanks for calling ' + HL.CLIENT + '.');
    } else {
      say('agent', s.resolve);
      say('cust', r.pick(['That’s great. Thank you, ' + a.first + ', you’ve been really helpful.', 'Perfect. I appreciate you sticking with it.', 'Okay, good. Thanks for sorting that out.']));
      say('agent', 'My pleasure, ' + cust + '. Is there anything else I can help with? … Thanks for being a ' + HL.CLIENT + ' customer.');
    }

    var total = HL.sum(turns.map(function (t) { return t.weight; })), acc = 0;
    var talk = call.dur - call.deadAir;
    turns.forEach(function (t) {
      t.t = Math.round(acc);
      acc += t.fixed ? t.fixed : (t.weight / total) * talk;
    });
    return turns;
  }

  var txCache = {};
  HL.transcript = function (call) { return txCache[call.id] || (txCache[call.id] = buildTranscript(call)); };

  /* ---------- flag feed ---------- */
  var flagCache = null;
  HL.allFlags = function () {
    if (flagCache) return flagCache;
    var out = [];
    HL.AGENTS.forEach(function (agent) {
      HL.callsFor(agent).forEach(function (call) {
        if (!call.flags.length) return;
        var tx = HL.transcript(call);
        call.flags.forEach(function (f) {
          out.push({
            id: call.id + ':' + f.type, call: call, agent: agent, type: f.type, meta: HL.FLAGS[f.type], sev: HL.FLAGS[f.type].sev,
            note: f.note, turn: f.turn, line: tx[f.turn], before: tx[f.turn - 1] || null,
            time: new Date(call.start.getTime() + tx[f.turn].t * 1000)
          });
        });
      });
    });
    out.sort(function (a, b) { return b.time - a.time; });
    return (flagCache = out);
  };
  HL.flagsFor = function (agent) { return HL.allFlags().filter(function (f) { return f.agent === agent; }); };
  HL.state.reviewed = {};
})();
