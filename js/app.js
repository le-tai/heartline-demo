/* Heartline demo — shell: hash router, navigation, breadcrumbs, agent search, clock */
(function () {
  'use strict';
  var HL = window.HL, $ = HL.$, esc = HL.esc;

  // Sidebar sections. `covers` lists extra routes that keep this item highlighted.
  var SECTIONS = [
    { id: 'board', label: 'Live agent board', icon: 'board' },
    { id: 'leaderboard', label: 'Leaderboard', icon: 'trophy' },
    { id: 'agents', label: 'Agent scorecards', icon: 'user' },
    { id: 'coaching', label: 'Coaching flags', icon: 'flag', covers: ['flags'], badge: function () { return HL.openAlerts().length; }, hot: true },
    { id: 'rewards', label: 'Rewards', icon: 'gift' },
    { id: 'timesheets', label: 'Timesheet reminders', icon: 'sms', badge: function () { return HL.timesheetCounts().missing; } }
  ];
  // Top-level routes (breadcrumb roots). Agent and call pages hang off whichever one you came from.
  var ROOTS = {
    board: 'Live agent board', leaderboard: 'Leaderboard', agents: 'Agent scorecards', coaching: 'Coaching alerts',
    flags: 'AI quality flags', rewards: 'Rewards', timesheets: 'Timesheet reminders'
  };
  var nav = (HL.nav = { origin: { id: 'board', label: ROOTS.board }, current: null });
  function sectionFor(routeId) {
    return SECTIONS.filter(function (s) { return s.id === routeId || (s.covers || []).indexOf(routeId) >= 0; })[0];
  }
  nav.originCrumb = function () { return { label: nav.origin.label, href: '#/' + nav.origin.id }; };

  HL.refreshNav = function () {
    var active = sectionFor(nav.origin.id).id;
    $('#nav').innerHTML = SECTIONS.map(function (s) {
      var n = s.badge ? s.badge() : 0;
      return '<a class="nav__item' + (s.id === active ? ' is-active' : '') + '" href="#/' + s.id + '" title="' + s.label + '"' + (s.id === active ? ' aria-current="page"' : '') + '>' +
        HL.icon(s.icon, 19) + '<span>' + s.label + '</span>' + (n ? '<b class="nav__badge' + (s.hot ? ' is-hot' : '') + '">' + n + '</b>' : '') + '</a>';
    }).join('');
  };

  /* ---------- sidebar modes: full / icon rail / off-canvas drawer ---------- */
  var NAV_KEY = 'heartline.nav', root = document.documentElement;
  var mqNarrow = window.matchMedia('(max-width: 760px)'), mqMedium = window.matchMedia('(max-width: 1180px)');
  function readPref() { try { return window.localStorage.getItem(NAV_KEY); } catch (e) { return null; } }
  function writePref(v) { try { window.localStorage.setItem(NAV_KEY, v); } catch (e) { /* storage blocked: preference lasts for this visit only */ } }
  var navPref = readPref();
  function navTier() { return mqNarrow.matches ? 'narrow' : mqMedium.matches ? 'medium' : 'wide'; }
  function setNavOpen(open) {
    root.classList.toggle('nav-open', open);
    syncToggle();
  }
  function applyNav() {
    var tier = navTier();
    root.setAttribute('data-nav', tier === 'narrow' ? 'drawer' : tier === 'medium' || navPref === 'rail' ? 'rail' : 'full');
    setNavOpen(false);
  }
  function syncToggle() {
    var btn = $('#nav-toggle'), tier = navTier(), open = tier === 'wide' ? root.getAttribute('data-nav') === 'full' : root.classList.contains('nav-open');
    btn.innerHTML = HL.icon(tier === 'narrow' ? 'menu' : 'sidebar', 18);
    btn.setAttribute('aria-expanded', open);
    btn.setAttribute('aria-label', open ? 'Collapse navigation' : 'Expand navigation');
    btn.title = open ? 'Collapse navigation' : 'Expand navigation';
  }
  $('#nav-toggle').addEventListener('click', function () {
    if (navTier() !== 'wide') { setNavOpen(!root.classList.contains('nav-open')); return; }
    navPref = root.getAttribute('data-nav') === 'full' ? 'rail' : 'full';
    writePref(navPref);
    applyNav();
  });
  $('#nav-scrim').addEventListener('click', function () { setNavOpen(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && root.classList.contains('nav-open')) setNavOpen(false); });
  [mqNarrow, mqMedium].forEach(function (mq) {
    if (mq.addEventListener) mq.addEventListener('change', applyNav); else mq.addListener(applyNav);
  });
  applyNav();

  /* ---------- theme + reset (sidebar footer; the footer is in the drawer on phones) ---------- */
  var THEME_KEY = 'heartline.theme', THEME_COLOR = { light: '#f3f2f7', dark: '#090b14' };
  var mqLight = window.matchMedia('(prefers-color-scheme: light)');
  function savedTheme() { var t = null; try { t = window.localStorage.getItem(THEME_KEY); } catch (e) { /* storage blocked */ } return t === 'light' || t === 'dark' ? t : null; }
  function drawTools() {
    var light = root.getAttribute('data-theme') === 'light', label = light ? 'Dark mode' : 'Light mode';
    $('#tools').innerHTML =
      '<button type="button" class="nav__item" id="theme-toggle" title="Switch to ' + label.toLowerCase() + '" aria-label="Switch to ' + label.toLowerCase() + '">' + HL.icon(light ? 'moon' : 'sun', 19) + '<span>' + label + '</span></button>' +
      '<button type="button" class="nav__item" id="reset-demo" title="Reset demo: clear coached alerts, rewards, nudges and reviews">' + HL.icon('reset', 19) + '<span>Reset demo</span></button>';
  }
  function applyTheme(theme) {
    root.setAttribute('data-theme', theme);
    var meta = $('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', THEME_COLOR[theme]);
    drawTools();
  }
  $('#tools').addEventListener('click', function (e) {
    if (e.target.closest('#theme-toggle')) {
      var next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
      try { window.localStorage.setItem(THEME_KEY, next); } catch (err) { /* storage blocked: the choice lasts for this visit */ }
      applyTheme(next);
    } else if (e.target.closest('#reset-demo')) {
      HL.store.reset(); // interactions only; theme and sidebar preference are kept
      try { history.replaceState(null, '', '#/board'); } catch (err) { location.hash = '#/board'; }
      location.reload();
    }
  });
  function followSystem() { if (!savedTheme()) applyTheme(mqLight.matches ? 'light' : 'dark'); }
  if (mqLight.addEventListener) mqLight.addEventListener('change', followSystem); else mqLight.addListener(followSystem);
  drawTools();

  /* ---------- routing ---------- */
  function parse() {
    var raw = (location.hash || '#/board').replace(/^#\/?/, ''), bits = raw.split('?');
    var query = {};
    (bits[1] || '').split('&').forEach(function (kv) {
      if (!kv) return;
      var p = kv.split('=');
      query[decodeURIComponent(p[0])] = decodeURIComponent(p[1] || '');
    });
    var parts = bits[0].split('/').filter(Boolean).map(decodeURIComponent);
    return { name: parts[0] || 'board', args: parts.slice(1), query: query };
  }
  /** Update the URL without re-rendering (filters, tabs). */
  HL.replaceHash = function (path) {
    try { history.replaceState(history.state, '', '#' + path); } catch (e) { return; /* URL stays as it was; the view is already drawn */ }
    if (stack.length) stack[stack.length - 1] = '#' + path;
    scrollPos['#' + path] = scrollPos[currentHash] || 0;
    currentHash = '#' + path;
  };

  /** Small per-page UI state (paging, filters) kept in the browser history entry: Back and Forward bring it back,
      a fresh visit to the page starts from the defaults. */
  HL.pageState = {
    get: function (key, fallback) {
      var s = history.state, v = s && s.hl ? s.hl[key] : null;
      return v == null ? fallback : v;
    },
    set: function (key, value) {
      var hl = {}, old = (history.state && history.state.hl) || {};
      Object.keys(old).forEach(function (k) { hl[k] = old[k]; });
      hl[key] = value;
      try { history.replaceState({ hl: hl }, '', location.href); } catch (e) { /* state lasts until the next navigation only */ }
    }
  };

  function setCrumbs(crumbs) {
    $('#crumbs').innerHTML = crumbs.map(function (c, i) {
      var last = i === crumbs.length - 1;
      return (i ? '<span class="crumbs__sep">' + HL.icon('chevron', 13) + '</span>' : '') +
        (last || !c.href ? '<span class="crumbs__here" aria-current="page">' + esc(c.label) + '</span>' : '<a href="' + c.href + '">' + esc(c.label) + '</a>');
    }).join('');
    $('#back-btn').disabled = crumbs.length < 2 && stack.length < 2;
  }
  HL.setCrumbs = setCrumbs;

  function notFound() {
    return { title: 'Not found', crumbs: [{ label: 'Not found' }],
      html: '<div class="glass panel">' + HL.ui.empty('Nothing here', 'That page does not exist in this demo.') + '<p style="text-align:center"><a class="btn" href="#/board">Back to the live board</a></p></div>' };
  }

  // In-app history for the back button. Landing on the previous entry without following a link (browser back,
  // swipe back, the back arrow) pops the stack and returns to the scroll position that page was left at.
  var stack = [], scrollPos = {}, currentHash = null, viaLink = false, LINK_FLAG_MS = 400;
  try { history.scrollRestoration = 'manual'; } catch (e) { /* older browsers: positions are restored below anyway */ }
  function markLink() { viaLink = true; setTimeout(function () { viaLink = false; }, LINK_FLAG_MS); }
  function go(hash) { markLink(); location.hash = hash; }
  document.addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('a[href^="#"]')) markLink();
  }, true);
  window.addEventListener('scroll', function () { if (currentHash) scrollPos[currentHash] = window.scrollY; }, { passive: true });

  // A smooth scroll still in flight on the page being left would carry over and move the new page.
  // Hold the intended position briefly; any input from the person (or a view that scrolls on purpose) releases it.
  var SETTLE_MS = 700, settleId = 0;
  nav.release = function () { settleId++; };
  ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach(function (type) { window.addEventListener(type, nav.release, { passive: true }); });
  function settleScroll(y) {
    var id = ++settleId, until = Date.now() + SETTLE_MS;
    (function hold() {
      if (id !== settleId) return;
      if (Math.abs(window.scrollY - y) > 1) window.scrollTo(0, y);
      if (Date.now() < until) requestAnimationFrame(hold);
    })();
  }

  function render() {
    var route = parse(), factory = HL.views[route.name], here = location.hash || '#/board';
    var isBack = !viaLink && stack.length > 1 && stack[stack.length - 2] === here;
    viaLink = false;
    nav.isBack = isBack;
    if (isBack) stack.pop();
    else if (stack[stack.length - 1] !== here) stack.push(here);
    currentHash = here;
    if (ROOTS[route.name]) nav.origin = { id: route.name, label: ROOTS[route.name] };
    else if (stack.length <= 1 && (route.name === 'agent' || route.name === 'call')) nav.origin = { id: 'agents', label: ROOTS.agents }; // deep link
    setNavOpen(false);
    var cur = nav.current;
    // same view + same entity → let the view update in place (tab switches)
    if (cur && cur.name === route.name && cur.view.update && cur.view.key === route.args[0]) {
      nav.release();
      cur.view.update(route.args, route.query);
      return;
    }
    if (cur && cur.cleanup) cur.cleanup();
    HL.chart.hideTip();
    HL.ui.closeModal();
    var view = (factory && factory(route.args, route.query)) || notFound();
    var root = $('#view');
    var backTo = isBack ? scrollPos[here] || 0 : 0;
    root.innerHTML = '<div class="view__inner" data-view="' + esc(route.name) + '">' + view.html + '</div>' +
      '<p class="demo-note">Demo data — fictional people and calls</p>';
    document.title = view.title + ' · Heartline';
    setCrumbs(view.crumbs);
    nav.current = { name: route.name, view: view, cleanup: null };
    nav.current.cleanup = (view.mount && view.mount(root.firstChild)) || null;
    HL.ui.countUp(root);
    HL.refreshNav();
    window.scrollTo(0, backTo);
    settleScroll(backTo);
    root.scrollTop = 0;
  }
  window.addEventListener('hashchange', render);

  /* ---------- top bar ---------- */
  $('#back-btn').innerHTML = HL.icon('back', 18);
  $('#back-btn').addEventListener('click', function () {
    var c = nav.current && nav.current.view.crumbs;
    if (stack.length > 1) history.back(); // lands on the previous entry, which render() treats as a back step
    else if (c && c.length > 1) go(c[c.length - 2].href);
  });
  $('.search__icon').innerHTML = HL.icon('search', 16);

  function tickClock() {
    var d = HL.nowDate();
    $('#clock').textContent = HL.fmtDay(d) + ' · ' + HL.fmtClock(d) + ' · demo time';
  }
  tickClock();
  setInterval(tickClock, 15000);

  /* ---------- agent search ---------- */
  var input = $('#search-input'), results = $('#search-results'), hits = [], sel = 0;
  function drawResults() {
    var q = input.value.trim().toLowerCase();
    hits = q ? HL.AGENTS.filter(function (a) { return (a.name + ' ' + a.team.name).toLowerCase().indexOf(q) >= 0; }).slice(0, 7) : [];
    sel = Math.min(sel, Math.max(0, hits.length - 1));
    results.hidden = !q;
    results.innerHTML = hits.length ? hits.map(function (a, i) {
      return '<a class="search__hit' + (i === sel ? ' is-sel' : '') + '" href="#/agent/' + a.id + '">' + HL.ui.avatar(a, 28) + '<span><strong>' + esc(a.name) + '</strong><small>' + esc(a.team.name) + '</small></span></a>';
    }).join('') : '<p class="search__none">No agent matches “' + esc(input.value) + '”</p>';
  }
  function closeSearch() { results.hidden = true; input.value = ''; input.blur(); }
  input.addEventListener('input', function () { sel = 0; drawResults(); });
  input.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % (hits.length || 1);
      drawResults();
    } else if (e.key === 'Enter' && hits[sel]) { go('#/agent/' + hits[sel].id); closeSearch(); }
    else if (e.key === 'Escape') closeSearch();
  });
  results.addEventListener('click', function (e) { if (e.target.closest('a')) closeSearch(); });
  document.addEventListener('click', function (e) { if (!e.target.closest('#search')) results.hidden = true; });
  document.addEventListener('keydown', function (e) {
    if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); input.focus(); }
  });

  try { HL.store.hydrate(); } catch (e) { HL.store.reset(); } // unreadable saved state: start from the clean demo
  HL.live.start();
  render();
})();
