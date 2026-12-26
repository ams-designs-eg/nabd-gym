/* عميل صغير لـ Supabase (Auth + REST) بدون مكتبات خارجية */
(function () {
  'use strict';
  var CFG = window.NABD || {};
  var SESSION_KEY = 'nabd_session_v1';
  var session = null;

  function ls(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function base(p) { return String(CFG.url || '').replace(/\/$/, '') + p; }

  function headers(extra) {
    var h = { apikey: CFG.key, 'Content-Type': 'application/json' };
    if (session && session.access_token) h.Authorization = 'Bearer ' + session.access_token;
    if (extra) for (var k in extra) h[k] = extra[k];
    return h;
  }

  function parse(r) {
    return r.text().then(function (t) {
      var d = null;
      try { d = t ? JSON.parse(t) : null; } catch (e) { d = t; }
      if (!r.ok) {
        var m = (d && (d.message || d.error_description || d.msg || d.error || d.hint)) || ('HTTP ' + r.status);
        var err = new Error(String(m));
        err.status = r.status;
        err.body = d;
        throw err;
      }
      return d;
    });
  }

  function saveSession(s) {
    session = s;
    if (s) {
      if (!s.expires_at) s.expires_at = Date.now() + (Number(s.expires_in || 3600) * 1000);
      lsSet(SESSION_KEY, JSON.stringify(s));
    } else lsDel(SESSION_KEY);
  }

  function loadSession() {
    try {
      var s = JSON.parse(ls(SESSION_KEY) || 'null');
      if (s && s.access_token) { session = s; return s; }
    } catch (e) {}
    return null;
  }

  function emailFor(username) {
    return String(username || '').trim().toLowerCase().replace(/\s+/g, '') + '@' + (CFG.emailDomain || 'nabdgym.app');
  }

  async function post(path, body) {
    var r = await fetch(base(path), { method: 'POST', headers: { apikey: CFG.key, 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
    return parse(r);
  }

  async function refresh() {
    if (!session || !session.refresh_token) return null;
    try {
      var d = await post('/auth/v1/token?grant_type=refresh_token', { refresh_token: session.refresh_token });
      saveSession(d);
      return d;
    } catch (e) { saveSession(null); return null; }
  }

  async function login(username, password) {
    var d = await post('/auth/v1/token?grant_type=password', { email: emailFor(username), password: password });
    saveSession(d);
    return d;
  }

  async function signup(username, displayName, phone, password) {
    var d = await post('/auth/v1/signup', {
      email: emailFor(username),
      password: password,
      data: { username: String(username).toLowerCase(), display_name: displayName, phone: phone }
    });
    if (d && d.access_token) saveSession(d);
    return d;
  }

  async function logout() {
    try { if (session) await fetch(base('/auth/v1/logout'), { method: 'POST', headers: headers() }); } catch (e) {}
    saveSession(null);
  }

  async function me() {
    if (!session) return null;
    if (session.expires_at && Date.now() > session.expires_at - 60000) { if (!(await refresh())) return null; }
    var r = await fetch(base('/auth/v1/user'), { headers: headers() });
    if (!r.ok) { saveSession(null); return null; }
    return r.json();
  }

  async function rest(path, opts) {
    opts = opts || {};
    if (session && session.expires_at && Date.now() > session.expires_at - 60000) { await refresh(); }
    var h = headers(opts.headers);
    var r = await fetch(base('/rest/v1/' + path), {
      method: opts.method || 'GET',
      headers: h,
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body)
    });
    return parse(r);
  }

  function rpc(fn, args) { return rest('rpc/' + fn, { method: 'POST', body: args || {} }); }

  function userId() { return (session && session.user && session.user.id) || null; }

  loadSession();

  window.NABDAPI = {
    login: login, signup: signup, logout: logout, me: me,
    rest: rest, rpc: rpc, loadSession: loadSession, refresh: refresh,
    userId: userId, session: function () { return session; }, emailFor: emailFor
  };
})();
