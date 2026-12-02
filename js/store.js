/* Heartline demo — remembers the light interactions of a visit in localStorage: coached alerts, reviewed flags,
   rewards you issued and timesheet nudges. "Reset demo" in the sidebar clears them. Transient UI is never stored. */
(function () {
  'use strict';
  var HL = window.HL, KEY = 'heartline.demo.v1', store = (HL.store = {});

  function read() {
    try { return JSON.parse(window.localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } // blocked or corrupt: start clean
  }
  store.save = function () {
    var st = HL.state, data = {
      coached: st.coached, reviewed: st.reviewed, pendingIssued: st.pendingIssued, nudges: st.timesheets.nudgedAt,
      rewards: st.rewards.filter(function (r) { return r.byUser; }).map(function (r) {
        return { agent: r.agent.id, rule: r.rule, item: r.item, amount: r.amount, why: r.why, when: r.when.getTime() };
      })
    };
    try { window.localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* storage blocked: state lasts for this visit only */ }
  };
  store.reset = function () {
    try { window.localStorage.removeItem(KEY); } catch (e) { /* nothing was stored */ }
  };

  /** Re-apply a saved visit on top of the freshly generated demo data. Unknown ids are ignored. */
  store.hydrate = function () {
    var data = read(), st = HL.state, alerts = {};
    HL.alerts().forEach(function (al) { alerts[al.id] = al; });
    Object.keys(data.coached || {}).forEach(function (id) {
      if (alerts[id]) HL.markCoached(alerts[id], data.coached[id]);
    });
    Object.keys(data.reviewed || {}).forEach(function (id) { st.reviewed[id] = data.reviewed[id]; });
    Object.keys(data.pendingIssued || {}).forEach(function (id) { st.pendingIssued[id] = true; });
    var mine = (data.rewards || []).map(function (r) {
      var a = HL.agent(r.agent);
      return a && { agent: a, rule: r.rule, item: String(r.item), amount: +r.amount || 0, why: String(r.why), when: new Date(r.when), byUser: true };
    }).filter(Boolean);
    st.rewards = mine.concat(st.rewards).sort(function (x, y) { return y.when - x.when; });
    Object.keys(data.nudges || {}).forEach(function (id) {
      var row = HL.timesheetRow(id);
      if (!row || row.status !== 'missing') return;
      var at = new Date(data.nudges[id]);
      HL.timesheetNudge(row, at).pending = false;
      if (HL.nudgeGetsReply(row)) HL.timesheetReply(row, new Date(at.getTime() + HL.NUDGE_REPLY_MS));
    });
  };
})();
