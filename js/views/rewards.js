/* View: rewards — automatic gift cards and bonus points, budget, feed, issue-reward flow */
(function () {
  'use strict';
  var HL = window.HL, ui = HL.ui, $ = HL.$, esc = HL.esc;
  var CATALOG = [
    { item: '$10 coffee card', amount: 10 }, { item: '$25 gift card', amount: 25 }, { item: '$50 gift card', amount: 50 },
    { item: '1,000 bonus points', amount: 10 }, { item: '2,500 bonus points', amount: 25 }
  ];
  var RULE_ICON = { top10: 'trophy', streak: 'calendar', quality: 'star', manual: 'gift' };
  var RULE_NAME = { top10: 'Weekly top 10%', streak: 'Attendance streak', quality: 'Quality milestone', manual: 'Spot reward' };

  function feedItem(r) {
    return '<li class="feed-item' + (r.fresh ? ' is-fresh' : '') + '"><span class="reward-ico" data-rule="' + r.rule + '">' + HL.icon(RULE_ICON[r.rule], 16) + '</span>' +
      '<div class="feed-item__main">' + ui.agentLink(r.agent, { size: 28, noTeam: true }) + '<span>earned <b>' + esc(r.item) + '</b></span><small>' + RULE_NAME[r.rule] + ' · ' + esc(r.why) + '</small></div>' +
      '<div class="feed-item__meta"><b class="mono">' + HL.fmtMoney(r.amount) + '</b><time>' + (r.fresh ? 'just now' : HL.fmtDate(r.when)) + '</time></div></li>';
  }

  HL.views.rewards = function () {
    var FEED_PAGE = 9, st = { limit: HL.pageState.get('rewardsLimit', FEED_PAGE) };
    var html =
      '<header class="page-head"><div><p class="eyebrow">Recognition</p><h1>Rewards</h1>' +
      '<p class="lede">Gift cards and bonus points go out automatically when the scorecard says someone earned them. No spreadsheets, no forgotten shout-outs.</p></div>' +
      '<button type="button" class="btn btn--primary" id="issue-btn">' + HL.icon('plus', 16) + 'Issue reward</button></header>' +
      '<section class="rewards-top"><article class="glass panel budget" id="budget"></article>' +
      '<div class="rules">' + HL.REWARD_RULES.map(function (r) {
        return '<article class="glass panel rule"><header><span class="reward-ico" data-rule="' + r.id + '">' + HL.icon(r.icon, 17) + '</span><span class="switch" role="img" aria-label="Automation active"><i></i>Active</span></header>' +
          '<h3>' + r.name + '</h3><p>' + r.gives + '</p><small>' + HL.icon('bolt', 12) + r.when + '</small><b class="rule__count" data-rule-count="' + r.id + '"></b></article>';
      }).join('') + '</div></section>' +
      '<section class="split split--rewards"><article class="glass panel"><header class="panel__head"><div><h3>Recent rewards</h3><small>Issued automatically unless marked as a spot reward</small></div></header><ul class="feed" id="feed"></ul></article>' +
      '<div class="stack"><article class="glass panel"><header class="panel__head"><div><h3>Up next</h3><small>Auto-issues at this week’s close</small></div></header><ul class="pending" id="pending"></ul></article>' +
      '<article class="glass panel"><header class="panel__head"><div><h3>Top earners</h3><small>Last 30 days</small></div></header><div class="earners" id="earners"></div></article></div></section>';

    function mount(root) {
      function drawBudget(from) {
        var used = HL.rewardSpend(), left = HL.REWARD_BUDGET - used, frac = used / HL.REWARD_BUDGET;
        $('#budget', root).innerHTML = '<header class="panel__head"><div><h3>Monthly budget</h3><small>Rolling 30 days · ' + HL.state.rewards.length + ' rewards issued</small></div></header>' +
          '<div class="budget__body">' + HL.chart.ring(Math.round(frac * 100), { size: 148, stroke: 12, dp: 0, html: '<strong><span data-count="' + Math.round(frac * 100) + '" data-from="' + (from == null ? 0 : Math.round((from / HL.REWARD_BUDGET) * 100)) + '" data-suffix="%">0%</span></strong>', sub: 'used' }) +
          '<dl><div><dt>Used</dt><dd class="mono" data-count="' + used + '" data-from="' + (from || 0) + '" data-prefix="$">$0</dd></div><div><dt>Remaining</dt><dd class="mono" data-tone="good">' + HL.fmtMoney(left) + '</dd></div><div><dt>Budget</dt><dd class="mono muted">' + HL.fmtMoney(HL.REWARD_BUDGET) + '</dd></div></dl></div>';
        ui.countUp($('#budget', root));
        HL.REWARD_RULES.forEach(function (r) {
          $('[data-rule-count="' + r.id + '"]', root).textContent = HL.state.rewards.filter(function (x) { return x.rule === r.id; }).length + ' issued';
        });
      }
      function drawFeed() {
        var items = HL.state.rewards;
        $('#feed', root).innerHTML = items.slice(0, st.limit).map(feedItem).join('') +
          (items.length > st.limit ? '<li class="feed-more"><button type="button" class="btn btn--ghost btn--sm" id="more">Show more · ' + (items.length - st.limit) + ' earlier</button></li>' : '');
      }
      function drawPending() {
        var p = HL.pendingRewards();
        $('#pending', root).innerHTML = p.length ? p.map(function (x) {
          return '<li data-id="' + x.id + '">' + ui.agentLink(x.agent, { size: 34 }) + '<div class="pending__what"><b>' + x.item + '</b><small>' + esc(x.why) + '</small></div><button type="button" class="btn btn--sm" data-issue>Issue now</button></li>';
        }).join('') : '<li class="muted">All of this week’s rewards have been issued.</li>';
      }
      function drawEarners() {
        var by = {};
        HL.state.rewards.forEach(function (r) { by[r.agent.id] = (by[r.agent.id] || 0) + r.amount; });
        var rows = Object.keys(by).map(function (id) { return { a: HL.agent(id), v: by[id] }; }).sort(function (x, y) { return y.v - x.v; }).slice(0, 5);
        var max = rows[0] ? rows[0].v : 1;
        $('#earners', root).innerHTML = rows.map(function (r) {
          return '<a class="earner" href="#/agent/' + r.a.id + '/coaching">' + ui.avatar(r.a, 30) + '<span class="earner__name">' + esc(r.a.name) + '</span><span class="earner__track"><i style="--v:' + ((r.v / max) * 100).toFixed(1) + '%"></i></span><b class="mono">' + HL.fmtMoney(r.v) + '</b></a>';
        }).join('');
      }
      function issue(entry, sourceEl) {
        var before = HL.rewardSpend();
        entry.fresh = true; entry.byUser = true; entry.when = HL.nowDate();
        HL.issueReward(entry);
        HL.store.save();
        ui.burst(sourceEl);
        drawBudget(before); drawFeed(); drawPending(); drawEarners();
        ui.toast('<b>' + esc(entry.item) + '</b> sent to ' + esc(entry.agent.name) + ' · they’ll get a text and an email', { icon: 'gift' });
      }
      drawBudget(); drawFeed(); drawPending(); drawEarners();

      root.addEventListener('click', function (e) {
        if (e.target.closest('#more')) { st.limit += FEED_PAGE; HL.pageState.set('rewardsLimit', st.limit); drawFeed(); return; }
        var btn = e.target.closest('[data-issue]');
        if (!btn) return;
        var id = btn.closest('li').getAttribute('data-id'), p = HL.pendingRewards().filter(function (x) { return x.id === id; })[0];
        if (!p) return;
        HL.state.pendingIssued[id] = true;
        issue({ agent: p.agent, rule: 'top10', item: p.item, amount: p.amount, why: p.why + ' · issued early' }, btn);
      });

      $('#issue-btn', root).addEventListener('click', function () {
        var left = HL.REWARD_BUDGET - HL.rewardSpend();
        ui.modal({
          title: 'Issue a spot reward',
          body: '<form class="form" id="reward-form" novalidate><label>Agent<select name="agent">' + HL.AGENTS.map(function (a) { return '<option value="' + a.id + '">' + esc(a.name) + ' — ' + esc(a.team.name) + '</option>'; }).join('') + '</select></label>' +
            '<fieldset><legend>Reward</legend><div class="choice-grid">' + CATALOG.map(function (c, i) {
              return '<label class="choice"><input type="radio" name="item" value="' + i + '"' + (i === 1 ? ' checked' : '') + '><span><b>' + c.item + '</b><small>' + HL.fmtMoney(c.amount) + ' from budget</small></span></label>';
            }).join('') + '</div></fieldset>' +
            '<label>Reason <input type="text" name="why" maxlength="90" placeholder="e.g. Turned around a very difficult escalation"></label>' +
            '<p class="form__hint" id="form-hint">' + HL.fmtMoney(left) + ' remaining in this month’s budget</p>' +
            '<footer class="form__foot"><button type="button" class="btn btn--ghost" data-cancel>Cancel</button><button type="submit" class="btn btn--primary">' + HL.icon('send', 15) + 'Send reward</button></footer></form>',
          mount: function (modal, close) {
            var form = $('#reward-form', modal);
            $('[data-cancel]', modal).addEventListener('click', close);
            form.addEventListener('submit', function (e) {
              e.preventDefault();
              var c = CATALOG[+form.elements.namedItem('item').value], // not .item: that is the collection's own item() method
                  a = HL.agent(form.elements.agent.value), why = form.elements.why.value.trim();
              if (!a || !c) return;
              if (c.amount > HL.REWARD_BUDGET - HL.rewardSpend()) {
                $('#form-hint', modal).textContent = 'That is more than the remaining budget. Pick a smaller reward.';
                $('#form-hint', modal).setAttribute('data-tone', 'bad');
                return;
              }
              close();
              if (root.isConnected) issue({ agent: a, rule: 'manual', item: c.item, amount: c.amount, why: why || 'Supervisor spot reward' }, $('#issue-btn', root));
            });
          }
        });
      });
    }
    return { title: 'Rewards', crumbs: [{ label: 'Rewards' }], html: html, mount: mount };
  };
})();
