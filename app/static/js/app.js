/* AI Location Scout — front-end application.
   Hash router: every step (landing, sign-in, dashboard, forms, results, legal pages)
   has its own URL, so the browser Back button moves one step back. */
(() => {
  'use strict';

  // ── Helpers ────────────────────────────────────────────────────────────────
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const safeStore = (storage) => ({
    get(k) { try { return storage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { storage.setItem(k, v); } catch (e) { /* private mode */ } },
    del(k) { try { storage.removeItem(k); } catch (e) { /* ignore */ } },
  });
  const local = safeStore(window.localStorage);
  const session = safeStore(window.sessionStorage);

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const safeUrl = (u) => (/^https?:\/\//i.test(String(u || '')) ? String(u) : '');
  const icon = (id, cls = '') => `<svg class="${cls}" aria-hidden="true"><use href="#${id}"/></svg>`;

  const LANGS = ['en', 'ru', 'kk'];
  const LOCALES = { en: 'en-US', ru: 'ru-RU', kk: 'kk-KZ' };
  const FLOWS = ['personal', 'business'];
  const FLOW_PATH = { personal: '/apartments', business: '/business' };

  function initialLang() {
    const saved = local.get('scout_lang');
    if (LANGS.includes(saved)) return saved;
    const nav = (navigator.language || 'en').slice(0, 2).toLowerCase();
    return nav === 'kk' ? 'kk' : nav === 'ru' ? 'ru' : 'en';
  }

  // ── State ──────────────────────────────────────────────────────────────────
  const state = {
    lang: initialLang(),
    theme: document.documentElement.getAttribute('data-theme') || 'dark',
    user: null,
    demo: session.get('scout_demo') === '1',
    favorites: [],
    mode: { personal: 'rent', business: 'rent' },
    // Results of the last search in each flow. Cleared as soon as the user leaves that flow.
    flows: { personal: null, business: null },
    pending: { personal: null, business: null },
    stepTimers: { personal: [], business: [] },
    route: null,
  };

  // ── i18n ───────────────────────────────────────────────────────────────────
  function t(key, vars) {
    const dict = window.I18N[state.lang] || window.I18N.en;
    let s = dict[key];
    if (s === undefined) s = window.I18N.en[key];
    if (s === undefined) return key;
    if (vars && typeof s === 'string') s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? vars[k] : m));
    return s;
  }

  function plural(n, forms) {
    if (forms.length === 1) return forms[0];
    if (state.lang === 'ru') {
      const m10 = n % 10, m100 = n % 100;
      if (m10 === 1 && m100 !== 11) return forms[0];
      if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return forms[1];
      return forms[2];
    }
    return n === 1 ? forms[0] : forms[1];
  }

  const fmtNum = (n, d = 0) => new Intl.NumberFormat(LOCALES[state.lang], { maximumFractionDigits: d, minimumFractionDigits: d }).format(n);
  function fmtKZT(n) {
    if (n === 'locked') return null;
    if (n === null || n === undefined || n === '' || isNaN(Number(n))) return t('na');
    return `${fmtNum(Math.round(Number(n)))} ₸`;
  }

  function lookup(map, value) {
    if (!value) return null;
    const v = String(value).toLowerCase();
    for (const key of Object.keys(map)) {
      if (map[key].match.some((m) => v.includes(m))) return map[key];
    }
    return null;
  }
  function districtLabel(name) {
    if (!name) return '';
    const m = lookup(window.I18N_DATA.districts, name);
    return m ? m[state.lang] : String(name).replace(/\s*(district|район|ауданы)\s*$/i, '');
  }
  function zoneLabel(zone) {
    const m = lookup(window.I18N_DATA.zones, zone);
    return m ? m[state.lang] : (zone || '');
  }
  function addressLabel(addr) {
    if (!addr) return '';
    let s = String(addr);
    for (const d of Object.values(window.I18N_DATA.districts)) {
      const re = new RegExp(`(${d.match.join('|')})[а-яәіңғүұқөһa-z]*\\s+(district|район|ауданы)`, 'gi');
      s = s.replace(re, `${d[state.lang]} ${t('district_suffix')}`);
    }
    return s;
  }
  const BIZ_KEYS = { 'coffee shop': 'biz_coffee', restaurant: 'biz_restaurant', gym: 'biz_gym', salon: 'biz_salon', retail: 'biz_retail' };
  const AREA_KEYS = { 20: 'area_s', 50: 'area_m', 100: 'area_l', 200: 'area_xl' };

  function scoreInfo(score) {
    const s = Number(score) || 0;
    if (s >= 85) return { label: t('lbl_excellent'), tone: 'excellent' };
    if (s >= 70) return { label: t('lbl_good'), tone: 'good' };
    if (s >= 55) return { label: t('lbl_fair'), tone: 'fair' };
    if (s >= 40) return { label: t('lbl_below'), tone: 'fair' };
    return { label: t('lbl_poor'), tone: 'poor' };
  }

  // Server error → localized message.
  function describeError(status, body) {
    const d = body && body.detail;
    const text = typeof d === 'string' ? d : '';
    if (status === 0) return { message: t('err_network') };
    if (/demo search limit/i.test(text)) return { message: t('err_demo_limit'), demoLimit: true };
    if (/already registered/i.test(text)) return { message: t('err_email_taken') };
    if (/invalid email or password/i.test(text)) return { message: t('err_invalid_credentials') };
    if (/consent/i.test(text)) return { message: t('err_accept_consent') };
    if (status === 401) return { message: t('err_not_auth') };
    if (status === 422 || Array.isArray(d)) {
      const msgs = Array.isArray(d) ? d.map((e) => `${(e.loc || []).join('.')} ${e.msg || ''}`).join(' ') : text;
      if (/price_min/i.test(msgs)) return { message: t('err_price_range') };
      if (/password/i.test(msgs)) return { message: t('err_password_short') };
      if (/email/i.test(msgs)) return { message: t('err_email') };
      return { message: t('err_validation') };
    }
    return { message: t('err_server') };
  }

  async function api(url, { method = 'GET', body, signal } = {}) {
    let resp;
    try {
      resp = await fetch(url, {
        method,
        signal,
        headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
        body: body !== undefined ? JSON.stringify(body) : undefined,
        credentials: 'same-origin',
      });
    } catch (e) {
      if (e.name === 'AbortError') throw e;
      const err = new Error('network'); err.status = 0; err.body = null; throw err;
    }
    const data = await resp.json().catch(() => null);
    if (!resp.ok) { const err = new Error('http'); err.status = resp.status; err.body = data; throw err; }
    return data;
  }

  function alertHtml(kind, html) {
    const ic = kind === 'error' ? 'i-alert' : 'i-info';
    return `${icon(ic)}<div class="alert-body">${html}</div>`;
  }
  function showAlert(el, kind, html) {
    el.className = `alert alert-${kind}`;
    el.innerHTML = alertHtml(kind, html);
    el.hidden = false;
  }

  let toastTimer = null;
  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2800);
  }

  // ── Routing ────────────────────────────────────────────────────────────────
  const ROUTES = {
    '/':                   { page: 'landing', guestOnly: true },
    '/login':              { page: 'auth', guestOnly: true, mode: 'login' },
    '/register':           { page: 'auth', guestOnly: true, mode: 'register' },
    '/app':                { page: 'dashboard', app: true },
    '/apartments':         { page: 'apartments', app: true, flow: 'personal' },
    '/apartments/results': { page: 'results', app: true, flow: 'personal' },
    '/business':           { page: 'business', app: true, flow: 'business' },
    '/business/results':   { page: 'results', app: true, flow: 'business' },
    '/favorites':          { page: 'favorites', userOnly: true },
    '/terms':              { page: 'legal', doc: 'terms' },
    '/privacy':            { page: 'legal', doc: 'privacy' },
    '/consent':            { page: 'legal', doc: 'consent' },
  };

  function currentPath() {
    let h = (location.hash || '').replace(/^#/, '').split('?')[0];
    if (!h || h[0] !== '/') h = '/';
    if (h.length > 1) h = h.replace(/\/+$/, '');
    return h;
  }
  function go(path, { replace = false } = {}) {
    if (replace) location.replace(`#${path}`);
    else if (currentPath() === path) render();
    else location.hash = path;
  }

  function render() {
    const path = currentPath();
    const r = ROUTES[path];
    if (!r) return go('/', { replace: true });
    const inApp = !!state.user || state.demo;
    if (r.guestOnly && state.user) return go('/app', { replace: true });
    if (r.app && !inApp) return go('/', { replace: true });
    if (r.userOnly && !state.user) return go('/login', { replace: true });
    if (r.page === 'results' && !state.flows[r.flow]) return go(FLOW_PATH[r.flow], { replace: true });

    // Leaving a flow (e.g. apartments → business or → dashboard) discards its results
    // and cancels a search that is still running.
    FLOWS.forEach((f) => { if (f !== r.flow) resetFlow(f); });

    const prevPage = state.route && state.route.page;
    const prevPath = state.route && state.route.path;
    if (r.page === 'auth' && prevPath !== path) $('#authError').hidden = true;
    state.route = { path, ...r };
    $$('.page').forEach((p) => p.classList.toggle('active', p.dataset.page === r.page));
    renderPage();
    renderHeader();
    updateTitle();
    if (prevPage !== r.page || r.page === 'legal' || r.page === 'auth') window.scrollTo(0, 0);
  }

  function renderPage() {
    const r = state.route;
    if (!r) return;
    switch (r.page) {
      case 'auth': renderAuth(r.mode); break;
      case 'dashboard': $('#demoNotice').hidden = !(state.demo && !state.user); break;
      case 'apartments': case 'business': syncRangeLabels(); break;
      case 'results': renderResults(r.flow); break;
      case 'favorites': renderFavorites(); break;
      case 'legal': renderLegal(r.doc); break;
      default: break;
    }
  }

  function updateTitle() {
    const r = state.route;
    if (!r) return;
    const names = {
      landing: null,
      auth: r.mode === 'register' ? t('auth_register_title') : t('nav_login'),
      dashboard: t('dash_title'),
      apartments: t('nav_apartments'),
      business: t('nav_business'),
      results: r.flow === 'personal' ? t('nav_apartments') : t('nav_business'),
      favorites: t('nav_favorites'),
      legal: r.doc ? window.LEGAL[state.lang][r.doc].title : null,
    };
    const n = names[r.page];
    document.title = n ? `${n} · AI Location Scout` : 'AI Location Scout';
  }

  // ── Header ─────────────────────────────────────────────────────────────────
  function initials(name) {
    const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    const s = parts.length > 1 ? parts[0][0] + parts[1][0] : (parts[0] || '?').slice(0, 2);
    return s.toUpperCase();
  }

  function renderHeader() {
    const inApp = !!state.user || state.demo;
    const page = state.route ? state.route.page : '';
    $('#mainNav').hidden = !inApp;
    $('#navFavorites').hidden = !state.user;
    $('#favCount').textContent = state.favorites.length;
    const flow = state.route && state.route.flow;
    $$('#mainNav a').forEach((a) => {
      const key = a.dataset.nav;
      const active = (key === 'apartments' && flow === 'personal') || (key === 'business' && flow === 'business') || (key === 'favorites' && page === 'favorites');
      a.classList.toggle('active', active);
      if (active) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    $('#brandLink').setAttribute('href', inApp ? '#/app' : '#/');

    const area = $('#authArea');
    let html = '';
    if (state.user) {
      html = `
        <div class="account">
          <button type="button" class="avatar-btn" id="avatarBtn" aria-haspopup="true" aria-expanded="false" aria-label="${esc(t('account_menu'))}">
            <span class="avatar">${esc(initials(state.user.name))}</span>${icon('i-chevron')}
          </button>
          <div class="menu" id="accountMenu" role="menu">
            <div class="menu-head">
              <div class="menu-name">${esc(state.user.name)}</div>
              <div class="menu-email">${esc(state.user.email)}</div>
            </div>
            <a href="#/favorites" role="menuitem">${icon('i-star')}${esc(t('menu_favorites'))}</a>
            <a href="#/privacy" role="menuitem">${icon('i-file')}${esc(t('footer_privacy'))}</a>
            <div class="menu-sep"></div>
            <button type="button" role="menuitem" data-action="logout">${icon('i-logout')}${esc(t('menu_logout'))}</button>
            <button type="button" role="menuitem" class="danger" data-action="delete-account">${icon('i-trash')}${esc(t('menu_delete'))}</button>
          </div>
        </div>`;
    } else if (page !== 'landing' && page !== 'auth') {
      html = `${state.demo ? `<span class="demo-pill">${esc(t('demo_pill'))}</span>` : ''}
        <a href="#/login" class="btn btn-ghost btn-sm">${esc(t('nav_login'))}</a>
        <a href="#/register" class="btn btn-primary btn-sm">${esc(t('nav_register'))}</a>`;
    }
    area.innerHTML = html;
    area.style.display = html ? 'flex' : 'none';
    area.style.alignItems = 'center';
    area.style.gap = '.4rem';
    $('#headerDivider').hidden = !html;
  }

  function closeMenu() {
    const m = $('#accountMenu');
    if (m) { m.classList.remove('open'); $('#avatarBtn').setAttribute('aria-expanded', 'false'); }
  }

  // ── Theme & language ───────────────────────────────────────────────────────
  function applyTheme() {
    document.documentElement.setAttribute('data-theme', state.theme);
    // SVG elements have no .hidden property, so the attribute is toggled directly.
    $('.theme-icon-dark').toggleAttribute('hidden', state.theme === 'light');
    $('.theme-icon-light').toggleAttribute('hidden', state.theme !== 'light');
    const meta = $('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', state.theme === 'light' ? '#ffffff' : '#0b0c14');
  }

  function applyStaticText() {
    document.documentElement.lang = state.lang === 'kk' ? 'kk' : state.lang;
    $$('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
    $$('[data-i18n-placeholder]').forEach((el) => { el.placeholder = t(el.dataset.i18nPlaceholder); });
    $$('[data-i18n-aria]').forEach((el) => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
    $$('[data-i18n-title]').forEach((el) => { el.title = t(el.dataset.i18nTitle); });
    $$('.lang-switch button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === state.lang)));
    const meta = $('meta[name="description"]');
    if (meta) meta.setAttribute('content', t('hero_lead'));
    syncRangeLabels();
    syncSearchButtons();
  }

  function setLang(lang) {
    if (!LANGS.includes(lang) || lang === state.lang) return;
    state.lang = lang;
    local.set('scout_lang', lang);
    applyStaticText();
    renderPage();
    renderHeader();
    updateTitle();
    // Results already on screen are re-localised (cards, AI report, staff data).
    FLOWS.forEach((f) => { if (state.flows[f]) localizeFlow(f); });
  }

  // ── Session ────────────────────────────────────────────────────────────────
  async function checkSession() {
    try {
      state.user = await api('/me');
      state.demo = false;
      session.del('scout_demo');
      await loadFavorites();
    } catch (e) {
      state.user = null;
      state.favorites = [];
    }
  }

  async function loadFavorites() {
    if (!state.user) return;
    try {
      const data = await api('/favorites');
      state.favorites = (data && data.favorites) || [];
    } catch (e) { state.favorites = []; }
  }

  function enterDemo() {
    state.demo = true;
    session.set('scout_demo', '1');
    go('/app');
  }

  function clearUserState() {
    state.user = null;
    state.demo = false;
    state.favorites = [];
    session.del('scout_demo');
    FLOWS.forEach(resetFlow);
  }

  async function logout() {
    closeMenu();
    try { await api('/logout', { method: 'POST' }); } catch (e) { /* ignore */ }
    clearUserState();
    go('/');
    toast(t('toast_logged_out'));
  }

  async function deleteAccount() {
    closeMenu();
    if (!window.confirm(t('confirm_delete'))) return;
    try {
      await api('/me', { method: 'DELETE' });
      clearUserState();
      go('/');
      toast(t('toast_deleted'));
    } catch (e) {
      toast(describeError(e.status, e.body).message);
    }
  }

  // ── Auth page ──────────────────────────────────────────────────────────────
  function renderAuth(mode) {
    const reg = mode === 'register';
    $('#authTitle').textContent = reg ? t('auth_register_title') : t('auth_login_title');
    $('#authSubtitle').textContent = reg ? t('auth_register_sub') : t('auth_login_sub');
    $('#authBtn').textContent = reg ? t('btn_register') : t('btn_login');
    $('#authSwitchText').textContent = reg ? t('auth_has_account') : t('auth_no_account');
    const link = $('#authSwitchLink');
    link.textContent = reg ? t('link_login') : t('link_register');
    link.setAttribute('href', reg ? '#/login' : '#/register');
    $$('[data-register-only]').forEach((el) => { el.hidden = !reg; });
    $('#auth_password').setAttribute('autocomplete', reg ? 'new-password' : 'current-password');
    const linkTo = (path, text) => `<a href="#${path}" target="_blank" rel="noopener">${esc(text)}</a>`;
    $('#termsCheckText').innerHTML = esc(t('check_terms'))
      .replace('{terms}', linkTo('/terms', t('check_terms_link')))
      .replace('{privacy}', linkTo('/privacy', t('check_privacy_link')));
    $('#consentCheckText').innerHTML = esc(t('check_consent'))
      .replace('{consent}', linkTo('/consent', t('check_consent_link')));
  }

  async function submitAuth(e) {
    e.preventDefault();
    const reg = state.route && state.route.mode === 'register';
    const errBox = $('#authError');
    errBox.hidden = true;
    const email = $('#auth_email').value.trim();
    const password = $('#auth_password').value;
    const name = $('#auth_name').value.trim();
    const phone = $('#auth_phone').value.trim();

    let problem = null;
    if (!email || !password || (reg && (!name || !phone))) problem = t('err_required_fields');
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) problem = t('err_email');
    else if (reg && password.length < 6) problem = t('err_password_short');
    else if (reg && phone.replace(/\D/g, '').length < 10) problem = t('err_phone');
    else if (reg && !$('#auth_terms').checked) problem = t('err_accept_terms');
    else if (reg && !$('#auth_consent').checked) problem = t('err_accept_consent');
    if (problem) { showAlert(errBox, 'error', esc(problem)); return; }

    const btn = $('#authBtn');
    btn.disabled = true;
    btn.innerHTML = `<span class="spinner-inline"></span>${esc(t('btn_processing'))}`;
    try {
      const data = reg
        ? await api('/register', { method: 'POST', body: { name, phone_number: phone, email, password, consent: true } })
        : await api('/login', { method: 'POST', body: { email, password } });
      state.user = { name: data.name, email: data.email };
      state.demo = false;
      session.del('scout_demo');
      FLOWS.forEach(resetFlow);
      await loadFavorites();
      $('#authForm').reset();
      go('/app');
    } catch (ex) {
      showAlert(errBox, 'error', esc(describeError(ex.status, ex.body).message));
    } finally {
      btn.disabled = false;
      btn.textContent = reg ? t('btn_register') : t('btn_login');
    }
  }

  // ── Forms ──────────────────────────────────────────────────────────────────
  function syncModes() {
    $$('[data-mode-for]').forEach((group) => {
      const flow = group.dataset.modeFor;
      $$('button', group).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === state.mode[flow])));
    });
  }

  function syncRangeLabels() {
    const n1 = Number($('#p_top_n').value);
    $('#p_top_n_val').textContent = `${n1} ${plural(n1, t('opt_forms'))}`;
    const n2 = Number($('#b_top_n').value);
    $('#b_top_n_val').textContent = `${n2} ${plural(n2, t('opt_forms'))}`;
    $('#b_budget_val').textContent = fmtKZT($('#b_budget').value);
  }

  function syncSearchButtons() {
    FLOWS.forEach((flow) => {
      const btn = flow === 'personal' ? $('#personalBtn') : $('#businessBtn');
      if (state.pending[flow]) {
        btn.innerHTML = `<span class="spinner-inline"></span><span>${esc(t('btn_searching'))}</span>`;
      } else {
        btn.innerHTML = `${icon('i-search')}<span>${esc(t(flow === 'personal' ? 'btn_find_apt' : 'btn_find_biz'))}</span>`;
      }
      const loading = flow === 'personal' ? $('#personalLoading') : $('#businessLoading');
      if (!loading.hidden) renderLoading(flow, false);
    });
  }

  function renderLoading(flow, restartSteps = true) {
    const box = flow === 'personal' ? $('#personalLoading') : $('#businessLoading');
    const steps = t(flow === 'personal' ? 'steps_apt' : 'steps_biz');
    const prev = $$('li', box).map((li) => li.className);
    box.innerHTML = `
      <div class="spinner"></div>
      <div class="loading-title">${esc(t(flow === 'personal' ? 'load_apt_title' : 'load_biz_title'))}</div>
      <div class="loading-sub">${esc(t('load_sub'))}</div>
      <ol class="steps">${steps.map((s, i) => `<li class="${restartSteps ? '' : (prev[i] || '')}">${esc(s)}</li>`).join('')}</ol>`;
    box.hidden = false;
    if (!restartSteps) return;
    clearStepTimers(flow);
    [200, 2000, 4500, 8000, 12000].forEach((delay, i) => {
      state.stepTimers[flow].push(setTimeout(() => {
        const items = $$('li', box);
        if (i > 0 && items[i - 1]) items[i - 1].className = 'done';
        if (items[i]) items[i].className = 'active';
      }, delay));
    });
  }
  function clearStepTimers(flow) {
    state.stepTimers[flow].forEach(clearTimeout);
    state.stepTimers[flow] = [];
  }

  function setSearching(flow, on) {
    const btn = flow === 'personal' ? $('#personalBtn') : $('#businessBtn');
    btn.disabled = on;
    const loading = flow === 'personal' ? $('#personalLoading') : $('#businessLoading');
    if (on) { renderLoading(flow, true); loading.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    else { clearStepTimers(flow); loading.hidden = true; loading.innerHTML = ''; }
    syncSearchButtons();
  }

  function resetFlow(flow) {
    if (state.pending[flow]) { state.pending[flow].abort(); state.pending[flow] = null; }
    setSearching(flow, false);
    const err = flow === 'personal' ? $('#personalError') : $('#businessError');
    err.hidden = true;
    state.flows[flow] = null;
    session.del(`scout_flow_${flow}`);
  }

  function persistFlow(flow) {
    const fl = state.flows[flow];
    if (!fl) return;
    try {
      session.set(`scout_flow_${flow}`, JSON.stringify({ data: fl.data, payload: fl.payload, dataLang: fl.dataLang, demo: fl.demo }));
    } catch (e) { /* quota */ }
  }
  function restoreFlows() {
    FLOWS.forEach((flow) => {
      const raw = session.get(`scout_flow_${flow}`);
      if (!raw) return;
      try {
        const saved = JSON.parse(raw);
        state.flows[flow] = { ...saved, byLang: { [saved.dataLang]: saved.data }, workers: {}, listings: undefined, tab: 'locations', refreshing: false };
        startSideFetches(flow);
      } catch (e) { session.del(`scout_flow_${flow}`); }
    });
  }

  async function runSearch(flow, url, payload) {
    const errBox = flow === 'personal' ? $('#personalError') : $('#businessError');
    errBox.hidden = true;
    if (state.pending[flow]) state.pending[flow].abort();
    const ctrl = new AbortController();
    state.pending[flow] = ctrl;
    setSearching(flow, true);
    try {
      const data = await api(url, { method: 'POST', body: payload, signal: ctrl.signal });
      if (state.pending[flow] !== ctrl) return;   // superseded or cancelled
      state.pending[flow] = null;
      setSearching(flow, false);
      state.flows[flow] = {
        data, payload, dataLang: payload.lang, byLang: { [payload.lang]: data },
        demo: !state.user, workers: {}, listings: undefined, tab: 'locations', refreshing: false,
      };
      persistFlow(flow);
      startSideFetches(flow);
      go(`${FLOW_PATH[flow]}/results`);
      if (payload.lang !== state.lang) localizeFlow(flow);
    } catch (ex) {
      if (ex.name === 'AbortError' || state.pending[flow] !== ctrl) return;
      state.pending[flow] = null;
      setSearching(flow, false);
      const info = describeError(ex.status, ex.body);
      let html = esc(info.message);
      if (info.demoLimit) html += ` <a href="#/register">${esc(t('err_demo_limit_cta'))}</a>`;
      showAlert(errBox, info.demoLimit ? 'warn' : 'error', html);
    }
  }

  function submitPersonal(e) {
    e.preventDefault();
    const payload = {
      rent_or_buy: state.mode.personal,
      destination: $('#p_destination').value.trim(),
      price_min: Number($('#p_price_min').value),
      price_max: Number($('#p_price_max').value),
      city: $('#p_city').value,
      area_size: Number($('#p_area').value),
      top_n: Number($('#p_top_n').value),
      lang: state.lang,
    };
    const errBox = $('#personalError');
    if (!payload.destination || !(payload.price_min > 0) || !(payload.price_max > 0)) {
      return showAlert(errBox, 'error', esc(t('err_required_fields')));
    }
    if (payload.price_min > payload.price_max) return showAlert(errBox, 'error', esc(t('err_price_range')));
    runSearch('personal', '/scout/personal', payload);
  }

  function submitBusiness(e) {
    e.preventDefault();
    runSearch('business', '/scout', {
      business_type: $('#b_type').value,
      city: $('#b_city').value,
      budget: Number($('#b_budget').value),
      area_size: Number($('#b_area').value),
      top_n: Number($('#b_top_n').value),
      rent_or_buy: state.mode.business,
      lang: state.lang,
    });
  }

  // ── Results ────────────────────────────────────────────────────────────────
  function startSideFetches(flow) {
    fetchListings(flow);
    if (flow === 'business') fetchWorkers(flow);
  }

  async function localizeFlow(flow) {
    const fl = state.flows[flow];
    if (!fl) return;
    const lang = state.lang;
    if (flow === 'business' && fl.workers[lang] === undefined) fetchWorkers(flow);
    if (fl.byLang[lang]) {
      fl.data = fl.byLang[lang]; fl.dataLang = lang;
      persistFlow(flow);
      if (isShowing(flow)) renderResults(flow);
      return;
    }
    if (!fl.data.search_id) return;
    fl.refreshing = true;
    if (isShowing(flow)) renderResults(flow);
    try {
      const data = await api('/scout/localize', { method: 'POST', body: { search_id: fl.data.search_id, lang } });
      if (state.flows[flow] !== fl) return;
      fl.byLang[lang] = data;
      if (state.lang === lang) { fl.data = data; fl.dataLang = lang; persistFlow(flow); }
    } catch (e) { /* keep what we have */ }
    if (state.flows[flow] !== fl) return;
    fl.refreshing = false;
    if (isShowing(flow)) renderResults(flow);
  }

  const isShowing = (flow) => state.route && state.route.page === 'results' && state.route.flow === flow;

  async function fetchListings(flow) {
    const fl = state.flows[flow];
    if (!fl) return;
    fl.listings = 'loading';
    const p = fl.payload;
    try {
      const data = await api('/tools/krisha', {
        method: 'POST',
        body: { city: p.city, business_type: flow === 'personal' ? 'apartment' : p.business_type, limit: 6, area_size: p.area_size },
      });
      if (state.flows[flow] !== fl) return;
      fl.listings = Array.isArray(data) ? data : [];
    } catch (e) {
      if (state.flows[flow] !== fl) return;
      fl.listings = 'error';
    }
    if (isShowing(flow)) $('#listingsBody') && ($('#listingsBody').innerHTML = listingsHtml(fl));
  }

  async function fetchWorkers(flow) {
    const fl = state.flows[flow];
    if (!fl) return;
    const lang = state.lang;
    fl.workers[lang] = 'loading';
    try {
      const data = await api('/tools/workers', { method: 'POST', body: { city: fl.payload.city, business_type: fl.payload.business_type, lang } });
      if (state.flows[flow] !== fl) return;
      fl.workers[lang] = (data && data.workers_md) || '';
    } catch (e) {
      if (state.flows[flow] !== fl) return;
      fl.workers[lang] = 'error';
    }
    if (isShowing(flow) && state.lang === lang && $('#workersBody')) $('#workersBody').innerHTML = workersHtml(fl);
  }

  function lockedVal() { return `<span class="locked-val">${icon('i-lock')}${esc(t('locked'))}</span>`; }

  function barRow(name, value, color) {
    if (value === 'locked') {
      return `<div><div class="bar-meta"><span class="bar-name">${esc(name)}</span>${lockedVal()}</div>
        <div class="bar-track"><div class="bar-fill"></div></div></div>`;
    }
    const v = Math.max(0, Math.min(100, Number(value) || 0));
    return `<div><div class="bar-meta"><span class="bar-name">${esc(name)}</span><span class="bar-val">${fmtNum(v, 0)}/100</span></div>
      <div class="bar-track"><div class="bar-fill" data-width="${v}" style="background:var(${color})"></div></div></div>`;
  }

  function kpi(label, value, extraCls = '', wide = false) {
    const v = value === null ? lockedVal() : esc(value);
    return `<div class="kpi${wide ? ' wide' : ''}"><div class="kpi-label">${esc(label)}</div><div class="kpi-val ${extraCls}">${v}</div></div>`;
  }

  function hashStr(s) {
    let h = 5381;
    for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
    return h.toString(36);
  }
  // Stable id for favorites: ids from the server are only unique within one search.
  const favKey = (loc) => (loc.fav_key || (loc.krisha_link ? `k${hashStr(loc.krisha_link)}` : `n${hashStr(`${loc.name}|${loc.address}`)}`));
  const isFav = (loc) => { const k = favKey(loc); return state.favorites.some((f) => (f.fav_key || f.id) === k || favKey(f) === k); };

  const locIndex = new Map();

  function buildCard(loc, rank) {
    const key = favKey(loc);
    locIndex.set(key, loc);
    const personal = (loc.convenience_score ?? null) !== null || (loc.directions_url ?? null) !== null;
    const si = scoreInfo(loc.final_score);
    const score = Number(loc.final_score) || 0;
    const r = 26, circ = 2 * Math.PI * r, dash = (score / 100) * circ;

    const bars = personal
      ? [barRow(t('bar_convenience'), loc.convenience_score, '--bar-1'), barRow(t('bar_safety'), loc.safety_score, '--bar-2'), barRow(t('bar_leisure'), loc.lifestyle_score, '--bar-3')]
      : [barRow(t('bar_traffic'), loc.traffic_score, '--bar-1'), barRow(t('bar_competitors'), loc.competitor_gap, '--bar-2'), barRow(t('bar_rent'), loc.rent_affordable, '--bar-3'),
         loc.demographics_fit === 'locked' ? '' : barRow(t('bar_demographics'), loc.demographics_fit, '--bar-4')];

    let kpis;
    if (personal) {
      kpis = kpi(t('kpi_price'), fmtKZT(loc.avg_rent_kzt), '', true);
    } else {
      const roi = loc.est_annual_roi_pct;
      kpis = kpi(t('kpi_rent'), fmtKZT(loc.avg_rent_kzt))
        + kpi(t('kpi_profit'), fmtKZT(loc.est_monthly_profit), loc.est_monthly_profit === 'locked' ? '' : (Number(loc.est_monthly_profit) >= 0 ? 'pos' : 'neg'))
        + kpi(t('kpi_roi'), roi === 'locked' ? null : `${Number(roi) >= 0 ? '+' : ''}${fmtNum(Number(roi) || 0, 1)}%`, roi === 'locked' ? '' : (Number(roi) >= 0 ? 'pos' : 'neg'), true);
    }

    const chips = [];
    if (loc.district) chips.push(`<span class="chip">${esc(t('chip_district'))}: <b>${esc(districtLabel(loc.district))}</b></span>`);
    if (loc.zone) chips.push(`<span class="chip">${esc(t('chip_zone'))}: <b>${esc(zoneLabel(loc.zone))}</b></span>`);
    if (personal && loc.distance_km != null) chips.push(`<span class="chip">${esc(t('chip_distance'))}: <b>${fmtNum(Number(loc.distance_km), 1)} ${esc(t('km'))}</b></span>`);
    if (!personal) {
      const c = loc.competitor_count;
      const cv = c === 'locked' ? '🔒' : (c == null || Number(c) < 0 ? t('na') : String(c));
      chips.push(`<span class="chip">${esc(t('chip_competitors'))}: <b>${esc(cv)}</b></span>`);
    }

    const mapUrl = `https://2gis.kz/almaty/search/${encodeURIComponent(loc.address || loc.name || '')}`;
    const route = safeUrl(loc.directions_url);
    const listing = safeUrl(loc.krisha_link);
    const fav = isFav(loc);
    const actions = [
      state.user ? `<button type="button" class="btn btn-secondary btn-sm btn-fav${fav ? ' active' : ''}" data-fav="${esc(key)}">${icon(fav ? 'i-star-fill' : 'i-star')}<span>${esc(t(fav ? 'btn_saved' : 'btn_save'))}</span></button>` : '',
      `<a class="btn btn-secondary btn-sm" href="${esc(mapUrl)}" target="_blank" rel="noopener">${icon('i-map')}${esc(t('btn_map'))}</a>`,
      route ? `<a class="btn btn-secondary btn-sm" href="${esc(route)}" target="_blank" rel="noopener">${icon('i-route')}${esc(t('btn_route'))}</a>` : '',
      listing ? `<a class="btn btn-secondary btn-sm" href="${esc(listing)}" target="_blank" rel="noopener">${icon('i-external')}${esc(t('btn_listing'))}</a>` : '',
    ].join('');

    return `
      <article class="card loc-card tone-${si.tone}">
        <div class="loc-top">
          <span class="loc-rank${rank === 1 ? ' r1' : ''}">${rank}</span>
          <div class="loc-title">
            <div class="loc-name">${esc(loc.name)}</div>
            <div class="loc-address">${esc(addressLabel(loc.address))}</div>
          </div>
        </div>
        <div class="loc-score">
          <div class="ring">
            <svg width="64" height="64" viewBox="0 0 64 64"><circle class="track" cx="32" cy="32" r="${r}"/>
              <circle class="fill" cx="32" cy="32" r="${r}" stroke-dasharray="${circ}" stroke-dashoffset="${circ - dash}"/></svg>
            <div class="ring-num">${fmtNum(score, 0)}</div>
          </div>
          <div class="score-meta">
            <div class="score-caption">${esc(t('score_overall'))}</div>
            <span class="badge">${esc(si.label)}</span>
          </div>
        </div>
        <div class="loc-section bars">${bars.join('')}</div>
        <div class="loc-section kpis">${kpis}</div>
        ${chips.length ? `<div class="loc-section chips">${chips.join('')}</div>` : ''}
        <div class="loc-actions">${actions}</div>
      </article>`;
  }

  function animateBars(root) {
    requestAnimationFrame(() => setTimeout(() => {
      $$('.bar-fill[data-width]', root).forEach((el) => { el.style.width = `${el.dataset.width}%`; });
    }, 30));
  }

  function listingsHtml(fl) {
    if (fl.listings === undefined || fl.listings === 'loading') return `<div class="panel-note"><span class="spinner-inline"></span>${esc(t('loading_more'))}</div>`;
    if (fl.listings === 'error') return `<p style="color:var(--bad)">${esc(t('listings_error'))}</p>`;
    if (!fl.listings.length) return `<p style="color:var(--text-2)">${esc(t('listings_empty'))}</p>`;
    return `<p class="panel-note">${icon('i-info')}${esc(t('listings_note'))}</p>
      <div class="listing-grid">${fl.listings.map((k) => {
        const link = safeUrl(k.link);
        return `<div class="listing">
          <div class="listing-price">${esc(k.price_kzt_str || t('price_on_request'))}</div>
          <div class="listing-title">${esc(k.title)}</div>
          <div class="listing-addr">${esc(addressLabel(k.address))}</div>
          ${link ? `<a href="${esc(link)}" target="_blank" rel="noopener">${esc(t('listing_open'))} ↗</a>` : ''}
        </div>`;
      }).join('')}</div>`;
  }

  function workersHtml(fl) {
    const w = fl.workers[state.lang];
    if (w === undefined || w === 'loading') return `<div class="panel-note"><span class="spinner-inline"></span>${esc(t('loading_more'))}</div>`;
    if (w === 'error') return `<p style="color:var(--bad)">${esc(t('workers_error'))}</p>`;
    return `<div class="md">${md2html(w || t('workers_empty'))}</div>`;
  }

  function renderResults(flow) {
    const fl = state.flows[flow];
    const root = $('#resultsRoot');
    if (!fl) { root.innerHTML = ''; return; }
    const d = fl.data, p = fl.payload;
    const locs = d.top_locations || [];
    const modeText = t(p.rent_or_buy === 'buy' ? 'mode_buy' : 'mode_rent');
    const areaText = t(AREA_KEYS[p.area_size] || 'area_m');

    let title, chips;
    if (flow === 'personal') {
      title = t('res_title_apt', { dest: p.destination });
      chips = [[t('chip_mode'), modeText], [t('chip_price'), `${fmtKZT(p.price_min)} – ${fmtKZT(p.price_max)}`], [t('chip_area'), areaText], [t('chip_evaluated'), String(d.total_evaluated ?? '')]];
    } else {
      title = t('res_title_biz', { biz: t(BIZ_KEYS[p.business_type] || 'biz_coffee'), city: t('city_almaty') });
      chips = [[t('chip_mode'), modeText], [t('chip_budget'), fmtKZT(p.budget)], [t('chip_area'), areaText], [t('chip_evaluated'), String(d.total_evaluated ?? '')]];
    }

    const cards = locs.length
      ? `<div class="loc-grid">${locs.map((l, i) => buildCard(l, i + 1)).join('')}</div>`
      : `<div class="card empty"><span class="empty-icon">${icon('i-search')}</span><h3>${esc(t('no_results_title'))}</h3><p>${esc(t('no_results_desc'))}</p>
          <a href="#${FLOW_PATH[flow]}" class="btn btn-secondary">${esc(t('btn_new_search'))}</a></div>`;

    const refreshing = fl.refreshing;
    const reportPanel = flow === 'business' ? `
      <section class="card panel">
        <div class="panel-head">
          <div class="panel-title">${icon('i-sparkle')}${esc(t('report_title'))}</div>
          <span class="panel-badge">${esc(d.report_source === 'claude' ? t('report_badge_claude') : t('report_badge_template'))}</span>
        </div>
        <div class="panel-body">
          ${refreshing ? `<div class="panel-note"><span class="spinner-inline"></span>${esc(t('report_translating'))}</div>` : ''}
          <div class="md${refreshing ? ' is-refreshing' : ''}">${md2html(d.report_md)}</div>
        </div>
      </section>` : '';

    const listingsPanel = `
      <section class="card panel">
        <div class="panel-head">
          <div class="panel-title">${icon('i-building')}${esc(t('listings_title'))}</div>
          <span class="panel-badge">${esc(t('listings_badge'))}</span>
        </div>
        <div class="panel-body" id="listingsBody">${listingsHtml(fl)}</div>
      </section>`;

    const tabs = flow === 'business' ? `
      <div class="tabs" role="tablist">
        <button type="button" class="tab" role="tab" data-tab="locations" aria-selected="${fl.tab === 'locations'}">${esc(t('tab_locations'))}</button>
        <button type="button" class="tab" role="tab" data-tab="workers" aria-selected="${fl.tab === 'workers'}">${esc(t('tab_workers'))}</button>
      </div>` : '';

    const workersPanel = flow === 'business' ? `
      <div data-tabpanel="workers" ${fl.tab === 'workers' ? '' : 'hidden'}>
        <section class="card panel" style="margin-top:0">
          <div class="panel-head">
            <div class="panel-title">${icon('i-users')}${esc(t('workers_title'))}</div>
            <span class="panel-badge">${esc(t('workers_badge'))}</span>
          </div>
          <div class="panel-body" id="workersBody">${workersHtml(fl)}</div>
        </section>
      </div>` : '';

    root.innerHTML = `
      <div class="page-head">
        <a href="#${FLOW_PATH[flow]}" class="btn-back">${icon('i-arrow-left')}<span>${esc(t('btn_new_search'))}</span></a>
        <h1 class="page-title">${esc(title)}</h1>
        <div class="meta-chips">${chips.map(([k, v]) => `<span class="meta-chip">${esc(k)}: <b>${esc(v)}</b></span>`).join('')}</div>
      </div>
      ${fl.demo ? `<div class="alert alert-warn" style="margin:0 0 1.4rem">${alertHtml('warn', `${esc(t('demo_results'))} <a href="#/register">${esc(t('demo_notice_cta'))}</a>`)}</div>` : ''}
      ${tabs}
      <div data-tabpanel="locations" ${flow === 'business' && fl.tab !== 'locations' ? 'hidden' : ''}>
        <div class="${refreshing ? 'is-refreshing' : ''}">${cards}</div>
        ${reportPanel}
        ${listingsPanel}
      </div>
      ${workersPanel}`;
    animateBars(root);
  }

  // ── Favorites ──────────────────────────────────────────────────────────────
  async function toggleFavorite(key) {
    if (!state.user) { toast(t('fav_need_login')); go('/login'); return; }
    const existing = state.favorites.find((f) => (f.fav_key || f.id) === key || favKey(f) === key);
    try {
      if (existing) {
        await api(`/favorites/${encodeURIComponent(existing.id)}`, { method: 'DELETE' });
        state.favorites = state.favorites.filter((f) => f !== existing);
      } else {
        const loc = locIndex.get(key);
        if (!loc) return;
        const data = { ...loc, id: key, fav_key: key };
        await api('/favorites', { method: 'POST', body: { location_id: key, location_data: data } });
        state.favorites.push(data);
      }
    } catch (e) {
      toast(describeError(e.status, e.body).message);
      return;
    }
    renderHeader();
    if (state.route.page === 'favorites') renderFavorites();
    else {
      $$(`[data-fav="${CSS.escape(key)}"]`).forEach((btn) => {
        const on = !existing;
        btn.classList.toggle('active', on);
        btn.innerHTML = `${icon(on ? 'i-star-fill' : 'i-star')}<span>${esc(t(on ? 'btn_saved' : 'btn_save'))}</span>`;
      });
    }
  }

  function renderFavorites() {
    const root = $('#favRoot');
    if (!state.favorites.length) {
      root.innerHTML = `<div class="card empty"><span class="empty-icon">${icon('i-star')}</span>
        <h3>${esc(t('fav_empty_title'))}</h3><p>${esc(t('fav_empty_desc'))}</p>
        <a href="#/app" class="btn btn-primary">${esc(t('fav_go_search'))}</a></div>`;
      return;
    }
    root.innerHTML = `<div class="loc-grid">${state.favorites.map((l, i) => buildCard(l, i + 1)).join('')}</div>`;
    animateBars(root);
  }

  // ── Legal ──────────────────────────────────────────────────────────────────
  function renderLegal(doc) {
    const cfg = window.LEGAL_CONFIG;
    const d = window.LEGAL[state.lang][doc];
    const date = new Intl.DateTimeFormat(LOCALES[state.lang], { year: 'numeric', month: 'long', day: 'numeric' }).format(new Date(`${cfg.updated}T12:00:00`));
    const body = d.body.replace(/\{email\}/g, esc(cfg.email)).replace(/\{operator\}/g, esc(cfg.operator[state.lang]));
    $('#legalDoc').innerHTML = `<h1>${esc(d.title)}</h1><p class="legal-updated">${esc(t('legal_updated', { date }))}</p>${body}`;
    $$('.legal-nav a').forEach((a) => a.classList.toggle('active', a.dataset.doc === doc));
  }

  // ── Markdown (report text comes from the server / Claude) ──────────────────
  function md2html(md) {
    if (!md) return '';
    const lines = esc(md).split('\n');
    const out = [];
    let i = 0;
    while (i < lines.length) {
      const line = lines[i];
      if (/^### /.test(line)) { out.push(`<h3>${inline(line.slice(4))}</h3>`); i++; continue; }
      if (/^## /.test(line)) { out.push(`<h2>${inline(line.slice(3))}</h2>`); i++; continue; }
      if (/^# /.test(line)) { out.push(`<h1>${inline(line.slice(2))}</h1>`); i++; continue; }
      if (/^---+$/.test(line.trim())) { out.push('<hr/>'); i++; continue; }
      if (/^\|/.test(line)) {
        const rows = [];
        while (i < lines.length && /^\|/.test(lines[i])) rows.push(lines[i++]);
        out.push(table(rows)); continue;
      }
      if (/^\s*[-*] /.test(line)) {
        const items = [];
        while (i < lines.length && /^\s*[-*] /.test(lines[i])) items.push(`<li>${inline(lines[i++].replace(/^\s*[-*] /, ''))}</li>`);
        out.push(`<ul>${items.join('')}</ul>`); continue;
      }
      if (/^\d+\. /.test(line)) {
        const items = [];
        while (i < lines.length && /^\d+\. /.test(lines[i])) items.push(`<li>${inline(lines[i++].replace(/^\d+\. /, ''))}</li>`);
        out.push(`<ol>${items.join('')}</ol>`); continue;
      }
      if (line.trim() === '') { i++; continue; }
      out.push(`<p>${inline(line)}</p>`); i++;
    }
    return out.join('\n');
  }
  function inline(s) {
    return s
      .replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>')
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>')
      .replace(/`(.+?)`/g, '<code>$1</code>')
      .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, text, url) => {
        const u = safeUrl(url.replace(/&amp;/g, '&'));
        return u ? `<a href="${esc(u)}" target="_blank" rel="noopener">${text} ↗</a>` : text;
      });
  }
  function table(rows) {
    const cells = (r) => r.split('|').slice(1, -1).map((c) => c.trim());
    const head = cells(rows[0]);
    const body = rows.slice(rows[1] && /^[\s|:-]+$/.test(rows[1]) ? 2 : 1);
    return `<table><thead><tr>${head.map((c) => `<th>${inline(c)}</th>`).join('')}</tr></thead>
      <tbody>${body.map((r) => `<tr>${cells(r).map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  }

  // ── Events ─────────────────────────────────────────────────────────────────
  function bindEvents() {
    window.addEventListener('hashchange', () => { closeMenu(); render(); });

    $$('.lang-switch button').forEach((b) => b.addEventListener('click', () => setLang(b.dataset.lang)));
    $('#themeBtn').addEventListener('click', () => {
      state.theme = state.theme === 'light' ? 'dark' : 'light';
      local.set('scout_theme', state.theme);
      applyTheme();
    });

    $('#demoEntry').addEventListener('click', enterDemo);
    $('#authDemoBtn').addEventListener('click', enterDemo);
    $('#authForm').addEventListener('submit', submitAuth);
    $('#personalForm').addEventListener('submit', submitPersonal);
    $('#businessForm').addEventListener('submit', submitBusiness);
    ['#p_top_n', '#b_top_n', '#b_budget'].forEach((id) => $(id).addEventListener('input', syncRangeLabels));

    document.addEventListener('click', (e) => {
      const modeBtn = e.target.closest('[data-mode-for] button');
      if (modeBtn) {
        state.mode[modeBtn.closest('[data-mode-for]').dataset.modeFor] = modeBtn.dataset.mode;
        syncModes();
        return;
      }
      const favBtn = e.target.closest('[data-fav]');
      if (favBtn) { toggleFavorite(favBtn.dataset.fav); return; }

      const tab = e.target.closest('.tab[data-tab]');
      if (tab && state.route && state.route.page === 'results') {
        const fl = state.flows[state.route.flow];
        if (fl) fl.tab = tab.dataset.tab;
        $$('.tab[data-tab]').forEach((b) => b.setAttribute('aria-selected', String(b === tab)));
        $$('[data-tabpanel]').forEach((p) => { p.hidden = p.dataset.tabpanel !== tab.dataset.tab; });
        return;
      }

      const avatar = e.target.closest('#avatarBtn');
      if (avatar) {
        const menu = $('#accountMenu');
        const open = !menu.classList.contains('open');
        menu.classList.toggle('open', open);
        avatar.setAttribute('aria-expanded', String(open));
        return;
      }
      const action = e.target.closest('[data-action]');
      if (action) {
        if (action.dataset.action === 'logout') logout();
        if (action.dataset.action === 'delete-account') deleteAccount();
        return;
      }
      if (!e.target.closest('.account')) closeMenu();
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenu(); });

    $('#cookieOk').addEventListener('click', () => { local.set('scout_cookie_ok', '1'); $('#cookieNotice').hidden = true; });
  }

  // ── Boot ───────────────────────────────────────────────────────────────────
  async function boot() {
    $('#year').textContent = new Date().getFullYear();
    const email = window.LEGAL_CONFIG.email;
    const mail = $('#footerEmail');
    mail.textContent = email;
    mail.href = `mailto:${email}`;
    $('#cookieNotice').hidden = local.get('scout_cookie_ok') === '1';

    applyTheme();
    applyStaticText();
    syncModes();
    bindEvents();
    await checkSession();
    restoreFlows();
    render();
  }

  boot();
})();
