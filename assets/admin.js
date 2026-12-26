/* لوحة إدارة نبض جيم */
(function () {
  'use strict';
  var API = window.NABDAPI;
  var DAYS = ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'];
  var D = { me: null, members: [], classes: [], todayBookings: [], resets: [], checkinsToday: [], view: 'members', q: '' };

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function toast(m) { var t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(function () { t.classList.remove('on'); }, 2400); }
  function money(n) { return Number(n || 0).toLocaleString('en-US'); }
  function localIso(d) { var z = new Date(d.getTime() - d.getTimezoneOffset() * 60000); return z.toISOString().slice(0, 10); }
  function todayIso() { return localIso(new Date()); }
  function parseIso(s) { var p = String(s || '').split('-'); return new Date(+p[0], (+p[1] || 1) - 1, +p[2] || 1); }
  function daysBetween(a, b) { return Math.round((parseIso(b) - parseIso(a)) / 86400000); }
  function arDate(d) { return d.toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' }); }
  function arShort(d) { return d.toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' }); }
  function errAr(e) {
    var m = (e && e.message) || 'حصلت مشكلة';
    if (/invalid login credentials/i.test(m)) return 'اسم المستخدم أو كلمة السر غلط';
    if (/unauthorized/i.test(m)) return 'مش مسموح — الحساب مش مدير';
    if (/failed to fetch|networkerror/i.test(m)) return 'مشكلة اتصال — جرب تاني';
    return m;
  }
  function openSheet(h) { $('#sheetBody').innerHTML = '<div class="sheet__grab"></div>' + h; $('#sheet').classList.add('on'); }
  function closeSheet() { $('#sheet').classList.remove('on'); }

  async function loadAll() {
    var t = todayIso();
    var res = await Promise.all([
      API.rest('profiles?select=*&order=joined_at.desc'),
      API.rest('classes?select=*&order=day_index.asc'),
      API.rest('bookings?select=*,profiles(display_name,username,phone)&class_date=eq.' + t),
      API.rest('reset_requests?select=*&handled=eq.false&order=created_at.desc'),
      API.rest('checkins?select=*&at=gte.' + t + 'T00:00:00')
    ]);
    D.members = res[0] || [];
    D.classes = res[1] || [];
    D.todayBookings = res[2] || [];
    D.resets = res[3] || [];
    D.checkinsToday = res[4] || [];
  }

  function kpis() {
    var t = todayIso();
    var active = D.members.filter(function (m) { return m.plan_end && daysBetween(t, m.plan_end) >= 0; });
    var soon = D.members.filter(function (m) { var d = m.plan_end ? daysBetween(t, m.plan_end) : -1; return d >= 0 && d <= 7; });
    var bookings = D.todayBookings.filter(function (b) { return b.status === 'booked'; }).length;
    $('#kpis').innerHTML =
      '<div class="kpi"><b>' + D.members.length + '</b><span>إجمالي الأعضاء</span></div>' +
      '<div class="kpi"><b>' + active.length + '</b><span>عضوية نشطة</span></div>' +
      '<div class="kpi warn"><b>' + soon.length + '</b><span>تنتهي خلال ٧ أيام</span></div>' +
      '<div class="kpi"><b>' + bookings + '</b><span>حجوزات النهارده</span></div>';
  }

  function memberRow(m) {
    var t = todayIso();
    var d = m.plan_end ? daysBetween(t, m.plan_end) : null;
    var pill = d === null ? '<span class="pill">بدون باقة</span>'
      : d < 0 ? '<span class="pill bad">منتهية</span>'
      : d <= 7 ? '<span class="pill warn">' + d + ' يوم</span>'
      : '<span class="pill ok">' + d + ' يوم</span>';
    return '<div class="mrow" data-mid="' + esc(m.id) + '" data-uname="' + esc(m.username) + '">' +
      '<div class="who"><b>' + esc(m.display_name) + ' <span class="pill">@' + esc(m.username) + '</span></b>' +
      '<span>' + esc(m.phone || 'بدون رقم') + ' · عضو من ' + (m.joined_at ? arShort(parseIso(m.joined_at)) : '—') + '</span></div>' +
      '<div class="meta">' + esc(m.plan_name || 'بدون باقة') + (m.plan_end ? '<br><span style="font-size:11px;color:var(--muted)">لحد ' + arShort(parseIso(m.plan_end)) + '</span>' : '') + '</div>' +
      '<div class="acts">' + pill +
      '<button class="btn btn--sm btn--ghost" data-extend="' + esc(m.id) + '">+٣٠ يوم</button>' +
      '<button class="btn btn--sm btn--ghost" data-temp="' + esc(m.id) + '" data-uname="' + esc(m.username) + '">كلمة سر مؤقتة</button>' +
      '</div></div>';
  }

  function render() {
    kpis();
    var p = $('#panel');
    if (D.view === 'members') {
      var list = D.members.filter(function (m) {
        if (!D.q) return true;
        var q = D.q.toLowerCase();
        return (m.display_name || '').toLowerCase().indexOf(q) > -1 || (m.username || '').indexOf(q) > -1 || (m.phone || '').indexOf(q) > -1;
      });
      p.innerHTML = '<h3>الأعضاء (' + list.length + ')</h3>' +
        '<input class="search" id="mSearch" placeholder="دوّر بالاسم أو اسم المستخدم أو الموبايل" value="' + esc(D.q) + '">' +
        (list.length ? list.map(memberRow).join('') : '<div class="empty">مفيش نتايج.</div>');
      var s = $('#mSearch');
      if (s) s.addEventListener('input', function () { D.q = s.value; render(); var el = $('#mSearch'); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } });
    } else if (D.view === 'bookings') {
      var rows = D.todayBookings.slice().sort(function (a, b) {
        var ca = D.classes.filter(function (c) { return c.id === a.class_id; })[0] || {};
        var cb = D.classes.filter(function (c) { return c.id === b.class_id; })[0] || {};
        return String(ca.time_label || '').localeCompare(String(cb.time_label || ''));
      });
      p.innerHTML = '<h3>حجوزات النهارده — ' + arDate(new Date()) + ' (' + rows.length + ')</h3>' +
        (rows.length ? rows.map(function (b) {
          var c = D.classes.filter(function (x) { return x.id === b.class_id; })[0] || {};
          var pr = b.profiles || {};
          return '<div class="mrow"><div class="who"><b>' + esc(pr.display_name || 'عضو') + ' <span class="pill">@' + esc(pr.username || '') + '</span></b>' +
            '<span>' + esc(pr.phone || '') + '</span></div>' +
            '<div class="meta">' + esc(c.name || b.class_id) + '<br><span style="font-size:11px;color:var(--muted)">' + esc(c.time_label || '') + ' · ' + esc(c.coach || '') + '</span></div>' +
            '<div class="acts">' + (b.status === 'booked' ? '<span class="pill ok">محجوز</span>' : '<span class="pill warn">انتظار</span>') + '</div></div>';
        }).join('') : '<div class="empty">مفيش حجوزات النهارده.</div>');
    } else {
      p.innerHTML = '<h3>طلبات كلمة سر (' + D.resets.length + ')</h3>' +
        (D.resets.length ? D.resets.map(function (r) {
          var m = D.members.filter(function (x) { return x.username === r.username; })[0];
          return '<div class="mrow"><div class="who"><b>@' + esc(r.username) + '</b><span>' + esc(r.phone || 'بدون رقم') + ' · ' + arShort(new Date(r.created_at)) + '</span></div>' +
            '<div class="meta">' + (m ? esc(m.display_name) : '<span style="color:var(--red)">مفيش عضو بالاسم ده</span>') + '</div>' +
            '<div class="acts">' + (m ? '<button class="btn btn--sm" data-temp="' + esc(m.id) + '" data-uname="' + esc(m.username) + '">كلمة سر مؤقتة</button>' : '') +
            '<button class="btn btn--sm btn--ghost" data-handle="' + r.id + '">تم</button></div></div>';
        }).join('') : '<div class="empty">مفيش طلبات.</div>');
    }
  }

  function tempPassword() {
    var abc = 'abcdefghjkmnpqrstuvwxyz', ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ', num = '23456789';
    var all = abc + ABC + num, out = '', buf = new Uint32Array(10);
    (window.crypto || window.msCrypto).getRandomValues(buf);
    out += abc[buf[0] % abc.length] + ABC[buf[1] % ABC.length] + num[buf[2] % num.length];
    for (var i = 3; i < 10; i++) out += all[buf[i] % all.length];
    return out;
  }

  async function setTemp(memberId, username) {
    var pw = tempPassword();
    try {
      await API.rpc('admin_set_member_password', { p_member: memberId, p_password: pw });
      openSheet('<h3>كلمة سر مؤقتة لـ @' + esc(username) + '</h3>' +
        '<p class="muted" style="font-size:12.5px">ابعت الرقم ده للعضو، وهو يقدر يدخل بيه ويغيّره بعدين من الاستقبال.</p>' +
        '<div class="tmp">' + esc(pw) + '</div>' +
        '<p class="muted" style="font-size:11.5px">هتظهر مرة واحدة بس — انسخها دلوقتي.</p>' +
        '<button class="btn" style="margin-top:12px" data-close="1">تم</button>');
    } catch (e) { toast(errAr(e)); }
  }

  async function extend(memberId) {
    var m = D.members.filter(function (x) { return x.id === memberId; })[0];
    if (!m) return;
    var base = m.plan_end && daysBetween(todayIso(), m.plan_end) > 0 ? parseIso(m.plan_end) : new Date();
    var next = new Date(base.getFullYear(), base.getMonth(), base.getDate() + 30);
    try {
      await API.rest('profiles?id=eq.' + memberId, { method: 'PATCH', body: { plan_end: localIso(next), plan_name: m.plan_name || 'شهري', plan_id: m.plan_id || 'm1' }, headers: { Prefer: 'return=minimal' } });
      await loadAll(); render(); toast('تم تمديد العضوية ٣٠ يوم');
    } catch (e) { toast(errAr(e)); }
  }

  document.addEventListener('click', async function (e) {
    var t = e.target.closest('[data-view],[data-extend],[data-temp],[data-handle],[data-close],#logoutBtn');
    if (!t) return;
    var d = t.dataset || {};
    if (d.view) { D.view = d.view; $$('.tabs button').forEach(function (b) { b.classList.toggle('on', b.dataset.view === d.view); }); render(); return; }
    if (d.extend) { extend(d.extend); return; }
    if (d.temp) { setTemp(d.temp, d.uname); return; }
    if (d.handle) {
      try { await API.rest('reset_requests?id=eq.' + d.handle, { method: 'PATCH', body: { handled: true }, headers: { Prefer: 'return=minimal' } }); await loadAll(); render(); toast('تم'); } catch (err) { toast(errAr(err)); }
      return;
    }
    if (d.close) { closeSheet(); return; }
    if (t.id === 'logoutBtn') { await API.logout(); location.reload(); return; }
  });
  document.addEventListener('click', function (e) { if (e.target.id === 'sheet' && !e.target.closest('.sheet__b')) closeSheet(); });

  $('#adminLogin').addEventListener('submit', async function (e) {
    e.preventDefault();
    var btn = $('#adBtn'), err = $('#adErr');
    err.textContent = '';
    btn.disabled = true; btn.textContent = 'بيدخل…';
    try {
      await API.login($('#adUser').value.trim(), $('#adPass').value);
      await boot();
    } catch (ex) { err.textContent = errAr(ex); }
    finally { btn.disabled = false; btn.textContent = 'دخول'; }
  });

  async function boot() {
    API.loadSession();
    var u = await API.me();
    if (!u) { $('#loginView').hidden = false; $('#dashView').hidden = true; $('#logoutBtn').hidden = true; return; }
    var prof = (await API.rest('profiles?select=*&id=eq.' + u.id))[0];
    if (!prof || prof.role !== 'admin') {
      $('#loginView').hidden = false; $('#dashView').hidden = true; $('#logoutBtn').hidden = true;
      $('#adErr').textContent = 'الحساب ده مش حساب إدارة.';
      await API.logout();
      return;
    }
    D.me = prof;
    await loadAll();
    $('#loginView').hidden = true; $('#dashView').hidden = false; $('#logoutBtn').hidden = false;
    render();
  }

  boot();
})();
