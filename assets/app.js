/* نبض جيم — تطبيق النادي (حساب لكل عضو + بيانات على السيرفر) */
(function () {
  'use strict';

  var API = window.NABDAPI;
  var DAYS = ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'];
  var COACH_REPLIES = [
    [/تمرين|جدول|تمارين/, 'جدولك النهارده موجود في تبويب «التمارين». لو حابب نعدّل أي تمرين قولي وأنا أظبطه لك.'],
    [/وزن|دهون|تخسيس/, 'أفضل طريقة نبدأ بيها: نقيس وزن ودهون الأسبوع الجاي، وبعدها نظبط السعرات على ٥٠٠ سعرة أقل من احتياجك.'],
    [/موعد|ميعاد|جلسة/, 'أقرب مواعيد الجلسات الخاصة: الثلاثاء ٧م، الخميس ٨م. تحب أحجزلك واحد؟'],
    [/باقة|اشتراك|تجديد/, 'باقتك الحالية ظاهرة في «حسابي». التجديد من تبويب «الباقات» وبيتفعل فورًا.'],
    [/تغذية|أكل|بروتين/, 'هدفك اليوم: ١٤٠ جرام بروتين و٢.٥ لتر مياه. ابعتلي صورة وجبة الغداء وأنا أعدلها لو محتاجة.'],
    [/شكرا|شكرًا|تمام/, 'العفو، موجود هنا لو احتجت أي حاجة.']
  ];

  var DB = { profile: null, plans: [], classes: [], bookings: [], avail: {}, workouts: [], progress: [], payments: [], measurements: [], notifs: [], checkins: [] };
  var UI = { tab: 'home', day: 0, wd: 0, busy: false };
  var ME = null;

  /* ---------- helpers ---------- */
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function toast(msg) { var t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(function () { t.classList.remove('on'); }, 2400); }
  function money(n) { return Number(n || 0).toLocaleString('en-US'); }
  function todayIdx() { return (new Date().getDay() + 1) % 7; }
  function localIso(d) { var z = new Date(d.getTime() - d.getTimezoneOffset() * 60000); return z.toISOString().slice(0, 10); }
  function todayIso() { return localIso(new Date()); }
  function parseIso(s) { var p = String(s || '').split('-'); return new Date(+p[0], (+p[1] || 1) - 1, +p[2] || 1); }
  function daysBetween(a, b) { return Math.round((parseIso(b) - parseIso(a)) / 86400000); }
  function startOfWeek() { var n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate() - todayIdx()); }
  function dateFor(i) { var s = startOfWeek(); return new Date(s.getFullYear(), s.getMonth(), s.getDate() + i); }
  function arDate(d) { return d.toLocaleDateString('ar-EG', { day: 'numeric', month: 'long' }); }
  function arShort(d) { return d.toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' }); }
  function monthName(d) { return d.toLocaleDateString('ar-EG', { month: 'long' }); }

  function errAr(e) {
    var m = (e && (e.message || '')) + '';
    if (/invalid login credentials/i.test(m)) return 'اسم المستخدم أو كلمة السر غلط';
    if (/user already registered|already been registered/i.test(m)) return 'اسم المستخدم ده محجوز — اختار غيره';
    if (/password should be at least|password.*6 characters/i.test(m)) return 'كلمة السر قصيرة — ٨ حروف على الأقل';
    if (/unable to validate email|invalid email/i.test(m)) return 'اسم المستخدم مش صحيح — استخدم حروف إنجليزي وأرقام و _';
    if (/email not confirmed/i.test(m)) return 'الحساب محتاج تأكيد — كلم الاستقبال';
    if (/rate limit|too many/i.test(m)) return 'محاولات كتير — استنى شوية وجرب تاني';
    if (/duplicate key|profiles_username_key/i.test(m)) return 'اسم المستخدم ده محجوز — اختار غيره';
    if (/failed to fetch|networkerror/i.test(m)) return 'مشكلة في الاتصال — اتأكد من النت وجرب تاني';
    return m || 'حصلت مشكلة، جرب تاني';
  }

  /* ---------- data ---------- */
  async function loadCore() {
    var uid = API.userId();
    var ws = localIso(startOfWeek()), we = localIso(dateFor(6));
    var res = await Promise.all([
      API.rest('profiles?select=*&id=eq.' + uid),
      API.rest('plans?select=*&order=sort.asc'),
      API.rest('classes?select=*&order=day_index.asc'),
      API.rest('workouts?select=*&order=day_index.asc'),
      API.rest('notifications?select=*&or=(member_id.is.null,member_id.eq.' + uid + ')&order=created_at.desc&limit=12'),
      API.rest('payments?select=*&member_id=eq.' + uid + '&order=paid_at.desc&limit=24'),
      API.rest('measurements?select=*&member_id=eq.' + uid + '&order=taken_on.desc&limit=12'),
      API.rest('checkins?select=*&member_id=eq.' + uid + '&order=at.desc&limit=60'),
      API.rpc('class_availability', { p_from: ws, p_to: we })
    ]);
    DB.profile = res[0][0] || null;
    DB.plans = res[1] || [];
    DB.classes = res[2] || [];
    DB.workouts = res[3] || [];
    DB.notifs = res[4] || [];
    DB.payments = res[5] || [];
    DB.measurements = res[6] || [];
    DB.checkins = res[7] || [];
    DB.avail = {};
    (res[8] || []).forEach(function (r) { DB.avail[r.class_id + '|' + r.class_date] = r; });
    await loadWeek();
    await loadProgress();
  }

  async function loadWeek() {
    var uid = API.userId();
    var ws = localIso(startOfWeek()), we = localIso(dateFor(6));
    DB.bookings = await API.rest('bookings?select=*&member_id=eq.' + uid + '&class_date=gte.' + ws + '&class_date=lte.' + we) || [];
  }

  async function loadProgress() {
    var uid = API.userId();
    DB.progress = await API.rest('workout_progress?select=*&member_id=eq.' + uid + '&done_on=eq.' + todayIso()) || [];
  }

  async function refreshAvail() {
    var ws = localIso(startOfWeek()), we = localIso(dateFor(6));
    var rows = await API.rpc('class_availability', { p_from: ws, p_to: we }) || [];
    DB.avail = {};
    rows.forEach(function (r) { DB.avail[r.class_id + '|' + r.class_date] = r; });
  }

  /* ---------- membership helpers ---------- */
  function plan() { return DB.plans.filter(function (p) { return p.id === DB.profile.plan_id; })[0] || null; }
  function daysLeft() { return DB.profile.plan_end ? daysBetween(todayIso(), DB.profile.plan_end) : null; }
  function memberActive() { var d = daysLeft(); return d !== null && d >= 0; }
  function planPct() {
    if (!DB.profile.plan_start || !DB.profile.plan_end) return 0;
    var total = daysBetween(DB.profile.plan_start, DB.profile.plan_end);
    var left = daysLeft();
    if (!total || total <= 0) return 0;
    return Math.max(0, Math.min(100, Math.round((left / total) * 100)));
  }
  function classById(id) { return DB.classes.filter(function (c) { return c.id === id; })[0] || null; }
  function bookingFor(classId, dateIso) {
    return DB.bookings.filter(function (b) { return b.class_id === classId && b.class_date === dateIso && b.status !== 'cancelled'; })[0] || null;
  }
  function availFor(classId, dateIso) { return DB.avail[classId + '|' + dateIso] || { booked: 0, waitlist: 0 }; }
  function workoutFor(i) { return DB.workouts.filter(function (w) { return w.day_index === i; })[0] || { focus: 'راحة', exercises: [] }; }
  function doneToday(dayIdx) { return DB.progress.filter(function (p) { return p.day_index === dayIdx; }).map(function (p) { return p.ex_index; }); }

  /* ---------- الرئيسية ---------- */
  function renderHome() {
    var p = DB.profile || {};
    var t = todayIdx(), w = workoutFor(t), done = doneToday(t);
    var pl = plan(), dl = daysLeft(), active = memberActive();
    var myBookings = DB.bookings.filter(function (b) { return b.status === 'booked'; });

    var html = '';
    html += '<div class="hello"><h1>أهلاً ' + esc((p.display_name || '').split(' ')[0] || 'يا بطل') + '</h1><p>' + DAYS[t] + ' · ' + esc(w.focus) + '</p></div>';

    html += '<div class="hero-card">';
    html += '<div class="between"><span class="chip">' + (active ? 'عضوية نشطة' : (p.plan_name ? 'العضوية منتهية' : 'بدون باقة')) + '</span>' +
      (active ? '<span class="muted mono">' + dl + ' يوم متبقي</span>' : '<button class="btn btn--sm" data-go="plans">اشترك</button>') + '</div>';
    html += '<div class="big">' + (p.plan_name ? esc(p.plan_name) + (pl ? ' · ' + money(pl.price) + ' ج.م' : '') : '—') + '</div>';
    html += '<p class="muted">' + (active ? 'الباقة سارية لحد ' + arDate(parseIso(p.plan_end)) : (p.plan_name ? 'جدد من تبويب الباقات' : 'اختار باقة عشان تبدأ الحصص والتمارين')) + '</p>';
    if (p.plan_end) html += '<div class="bar" style="margin-top:12px"><i style="width:' + planPct() + '%"></i></div>';
    html += '</div>';

    html += '<div class="stat-grid">';
    html += '<div class="stat"><b>' + myBookings.length + '</b><span>حصص محجوزة</span></div>';
    html += '<div class="stat"><b>' + done.length + '/' + w.exercises.length + '</b><span>تمارين اليوم</span></div>';
    html += '<div class="stat"><b>' + (p.streak || 0) + '</b><span>يوم متتابع</span></div>';
    html += '</div>';

    html += '<div class="card" style="margin-top:14px"><div class="hd"><h2>حصة اليوم</h2><span class="chip chip--grey">' + w.exercises.length + ' تمارين</span></div>';
    if (!w.exercises.length) {
      html += '<p class="muted">مفيش تمارين مسجلة لليوم ده.</p>';
    } else {
      w.exercises.slice(0, 3).forEach(function (e, i) {
        var isDone = done.indexOf(i) > -1;
        html += '<div class="class-row"><div class="class-time"><b>' + (i + 1) + '</b><span>تمرين</span></div>' +
          '<div class="class-info"><b>' + esc(e.n) + '</b><span>' + esc(e.s) + '</span></div>' +
          '<div class="class-act">' + (isDone ? '<span class="chip">تم ✓</span>' : '<span class="chip chip--grey">لسه</span>') + '</div></div>';
      });
    }
    html += '<button class="btn btn--ghost" style="margin-top:12px" data-go="workout">افتح جدول التمارين</button></div>';

    var nx = nextClass();
    if (nx) {
      var s = nx.cls, ds = localIso(nx.date), bk = bookingFor(s.id, ds), av = availFor(s.id, ds);
      var left = Math.max(0, s.capacity - av.booked);
      html += '<div class="card" style="margin-top:14px"><div class="hd"><h2>أقرب حصة</h2><span class="muted">' + DAYS[nx.day] + ' · ' + arShort(nx.date) + '</span></div>' +
        '<div class="between"><div class="row"><div class="class-time" style="flex:0 0 auto;text-align:start"><b>' + esc(s.time_label) + '</b></div>' +
        '<div class="class-info"><b>' + esc(s.name) + '</b><span>' + esc(s.coach) + ' · ' + s.duration + ' دقيقة · ' + (left > 0 ? left + ' أماكن' : 'مكتملة') + '</span></div></div>' +
        '<button class="btn btn--sm' + (bk ? ' btn--danger' : '') + '" data-book="' + s.id + '" data-date="' + ds + '">' + (bk ? 'إلغاء' : (left > 0 ? 'احجز' : 'انتظار')) + '</button></div></div>';
    }

    html += '<p class="foot-note">نبض جيم · تطبيق النادي<br>كل البيانات بتاعتك محفوظة في حسابك</p>';
    $('#s-home').innerHTML = html;
  }

  function nextClass() {
    var now = new Date();
    for (var i = 0; i < 7; i++) {
      var d = (todayIdx() + i) % 7;
      var list = DB.classes.filter(function (c) { return c.day_index === d; });
      for (var j = 0; j < list.length; j++) {
        var c = list[j];
        if (i === 0) {
          var m = /(\d{1,2}):(\d{2})/.exec(c.time_label || '');
          if (m) {
            var hh = +m[1] % 12 + (/م/.test(c.time_label) ? 12 : 0);
            var when = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hh, +m[2]);
            if (when.getTime() < now.getTime()) continue;
          }
        }
        return { day: d, date: dateFor(d), cls: c };
      }
    }
    return null;
  }

  /* ---------- الحصص ---------- */
  function renderClasses() {
    var d = UI.day, dateIso = localIso(dateFor(d));
    var list = DB.classes.filter(function (c) { return c.day_index === d; });
    var bookedCount = DB.bookings.filter(function (b) { return b.status === 'booked'; }).length;

    var html = '<div class="hd"><h2>الحصص</h2><span class="muted">' + bookedCount + ' محجوزة</span></div>';
    html += '<div class="seg">' + DAYS.map(function (n, i) {
      return '<button class="' + (i === d ? 'on' : '') + '" data-day="' + i + '">' + n + '<i>' + arShort(dateFor(i)) + '</i></button>';
    }).join('') + '</div>';
    html += '<div class="day"><div class="day__hd"><h3>' + DAYS[d] + (d === todayIdx() ? ' · النهارده' : '') + '</h3><span>' + list.length + ' حصص</span></div>';
    if (!list.length) html += '<p class="muted">لا توجد حصص في هذا اليوم.</p>';
    list.forEach(function (s) {
      var bk = bookingFor(s.id, dateIso), av = availFor(s.id, dateIso);
      var left = Math.max(0, s.capacity - av.booked);
      var state = bk ? (bk.status === 'waitlist' ? 'wait' : 'booked') : (left > 0 ? 'open' : 'full');
      var chip = state === 'booked' ? '<span class="chip">محجوزة ✓</span>'
        : state === 'wait' ? '<span class="chip chip--amber">قائمة انتظار</span>'
        : state === 'full' ? '<span class="chip chip--red">مكتملة</span>'
        : '<span class="chip chip--grey">' + left + ' أماكن</span>';
      var label = state === 'booked' ? 'إلغاء' : state === 'wait' ? 'إلغاء الانتظار' : state === 'full' ? 'قائمة انتظار' : 'احجز';
      html += '<div class="slot' + (state === 'booked' ? ' booked' : '') + '">' +
        '<div class="slot__t">' + esc(s.time_label) + '</div>' +
        '<div class="slot__i"><b>' + esc(s.name) + '</b><span>' + esc(s.coach) + ' · ' + s.duration + ' دقيقة</span></div>' +
        '<div>' + chip + '</div>' +
        '<button class="btn btn--sm' + (state === 'booked' ? ' btn--danger' : (state === 'open' ? '' : ' btn--ghost')) + '" data-book="' + s.id + '" data-date="' + dateIso + '">' + label + '</button></div>';
    });
    html += '</div>';
    html += '<p class="foot-note">الحجز بيتسجل في حسابك ويظهر للجيم فورًا</p>';
    $('#s-classes').innerHTML = html;
  }

  /* ---------- الباقات ---------- */
  function renderPlans() {
    var cur = DB.profile.plan_id;
    var html = '<div class="hd"><h2>الباقات</h2><span class="muted">أسعار بالجنيه المصري</span></div>';
    DB.plans.forEach(function (p) {
      var active = cur === p.id && memberActive();
      var feats = Array.isArray(p.features) ? p.features : [];
      html += '<div class="plan' + (p.best ? ' best' : '') + '">' +
        (p.best ? '<span class="plan__badge">الأكثر اختيارًا</span>' : '') +
        '<div class="between"><h3>' + esc(p.name) + '</h3>' + (active ? '<span class="chip">باقتك الحالية</span>' : '') + '</div>' +
        '<div class="plan__price"><b>' + money(p.price) + '</b><span>ج.م ' + esc(p.per || '') + '</span></div>' +
        '<ul>' + feats.map(function (f) { return '<li class="' + (f[1] ? '' : 'no') + '">' + esc(f[0]) + '</li>'; }).join('') + '</ul>' +
        '<button class="btn' + (active ? ' btn--ghost' : '') + '" data-plan="' + esc(p.id) + '"' + (active ? ' disabled' : '') + '>' + (active ? 'مُفعّلة' : 'اشترك في الباقة') + '</button>' +
        '</div>';
    });
    html += '<p class="foot-note">الدفع في النادي — الاشتراك من هنا بيسجل طلبك وبيتفعل في حسابك</p>';
    $('#s-plans').innerHTML = html;
  }

  /* ---------- التمارين ---------- */
  function renderWorkout() {
    var d = UI.wd, w = workoutFor(d), dn = d === todayIdx() ? doneToday(d) : [];
    var total = w.exercises.length || 1;
    var pct = Math.round((dn.length / total) * 100);
    var R = 26, C = 2 * Math.PI * R;

    var html = '<div class="hd"><h2>التمارين</h2><span class="chip">' + (DB.profile.streak || 0) + ' يوم متتابع</span></div>';
    html += '<div class="card ring-card"><div class="ring">' +
      '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="' + R + '" stroke="#242832" stroke-width="6" fill="none"/>' +
      '<circle cx="32" cy="32" r="' + R + '" stroke="#C8FA4B" stroke-width="6" fill="none" stroke-linecap="round" stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + (C * (1 - pct / 100)).toFixed(1) + '" transform="rotate(-90 32 32)"/></svg>' +
      '<div class="ring__t"><b>' + pct + '%</b><span>مكتمل</span></div></div>' +
      '<div style="flex:1;min-width:0"><b style="display:block;font-family:var(--disp);color:var(--ink);font-size:15px">' + esc(w.focus) + '</b>' +
      '<span class="muted">' + dn.length + ' من ' + w.exercises.length + ' تمارين · ' + DAYS[d] + '</span>' +
      '<div class="bar" style="margin-top:10px"><i style="width:' + pct + '%"></i></div></div></div>';

    html += '<div class="seg">' + DAYS.map(function (n, i) {
      return '<button class="' + (i === d ? 'on' : '') + '" data-wd="' + i + '">' + n + '</button>';
    }).join('') + '</div>';

    if (d !== todayIdx()) {
      html += '<p class="foot-note">تعليم التمارين بيتاح لجدول النهارده بس — ارجع لتبويب النهارده.</p>';
    }
    w.exercises.forEach(function (e, i) {
      var isDone = dn.indexOf(i) > -1;
      html += '<div class="ex' + (isDone ? ' done' : '') + '" data-ex="' + i + '">' +
        '<span class="tickbox"><svg viewBox="0 0 24 24"><path d="M4 12.5 9.5 18 20 6.5"/></svg></span>' +
        '<div class="ex__n"><b>' + esc(e.n) + '</b><span>' + esc(e.note || '—') + '</span></div>' +
        '<span class="ex__sets">' + esc(e.s) + '</span></div>';
    });
    if (w.exercises.length && dn.length === w.exercises.length) {
      html += '<div class="done-banner">تمارين النهارده خلصت — سجّل قياساتك وانت ماشي</div>';
    }
    html += '<p class="foot-note">اضغط على أي تمرين لتعليمه كـ«تم» — بيتحفظ في حسابك</p>';
    $('#s-workout').innerHTML = html;
  }

  /* ---------- الكوتش ---------- */
  function chatKey() { return 'nabd_chat_' + (API.userId() || 'anon'); }
  function loadChat() {
    try { var s = JSON.parse(localStorage.getItem(chatKey()) || 'null'); if (Array.isArray(s) && s.length) return s; } catch (e) {}
    return [{ f: 'in', x: 'أهلاً ' + ((DB.profile && DB.profile.display_name) || 'يا بطل') + '، أنا كوتش هاني. جاهز نبدأ الأسبوع؟ ابعتلي أي سؤال عن التمرين أو التغذية.', t: '' }];
  }
  function saveChat(list) { try { localStorage.setItem(chatKey(), JSON.stringify(list.slice(-40))); } catch (e) {} }

  function renderCoach() {
    var chat = loadChat();
    var html = '<div class="hd"><h2>الكوتش هاني</h2><span class="chip">متصل الآن</span></div>';
    html += '<div class="coach-hd card"><span class="avatar" style="width:44px;height:44px;border-radius:14px;font-size:16px">ه</span>' +
      '<div style="flex:1"><b style="display:block;color:var(--ink);font-family:var(--disp);font-size:14.5px">كوتش هاني</b>' +
      '<span class="muted">مدرب قوة وتغذية · يرد عادة في ٥ دقائق</span></div>' +
      '<button class="btn btn--sm btn--ghost" data-call="1">مكالمة</button></div>';
    html += '<div class="chat" id="chat">';
    chat.forEach(function (m) { html += '<div class="msg msg--' + (m.f === 'in' ? 'in' : 'out') + '">' + esc(m.x) + '<time>' + esc(m.t || '') + '</time></div>'; });
    html += '</div>';
    html += '<div class="quick">' + ['عايز أعدّل جدول التمارين', 'إيه نظام التغذية؟', 'أحجز جلسة خاصة', 'شكرًا'].map(function (q) {
      return '<button data-q="' + esc(q) + '">' + esc(q) + '</button>';
    }).join('') + '</div>';
    html += '<div class="composer"><input id="chatIn" placeholder="اكتب رسالة للكوتش…" aria-label="رسالة"><button id="sendBtn" aria-label="إرسال">' +
      '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 20 18-8L3 4l4 8-4 8Z"/></svg></button></div>';
    $('#s-coach').innerHTML = html;
    var box = $('#chat'); if (box) box.scrollTop = box.scrollHeight;
  }

  /* ---------- حسابي ---------- */
  function qrSvg(seed) {
    var n = 21, cell = 6, s = '', r, c;
    function h(x) { x = Math.imul(x ^ 0x9e3779b9, 0x85ebca6b); x ^= x >>> 13; return (x >>> 0) / 4294967296; }
    for (r = 0; r < n; r++) { for (c = 0; c < n; c++) {
      var corner = (r < 7 && c < 7) || (r < 7 && c > n - 8) || (r > n - 8 && c < 7);
      var on = false;
      if (corner) { var rr = r < 7 ? r : r - (n - 7), cc = c < 7 ? c : c - (n - 7); on = (rr === 0 || rr === 6 || cc === 0 || cc === 6 || (rr > 1 && rr < 5 && cc > 1 && cc < 5)); }
      else { on = h(seed + r * 131 + c * 17) > 0.52; }
      if (on) s += '<rect x="' + c * cell + '" y="' + r * cell + '" width="' + cell + '" height="' + cell + '" fill="#0C0D10"/>';
    } }
    return '<svg viewBox="0 0 ' + (n * cell) + ' ' + (n * cell) + '" role="img" aria-label="كود تسجيل الحضور">' + s + '</svg>';
  }

  function renderAccount() {
    var p = DB.profile || {};
    var active = memberActive();
    var ms = DB.measurements.slice(0, 6);
    var thisMonth = DB.checkins.filter(function (c) { return String(c.at).slice(0, 7) === todayIso().slice(0, 7); }).length;
    var weightDelta = (ms.length > 1 && ms[0].weight && ms[ms.length - 1].weight) ? (ms[0].weight - ms[ms.length - 1].weight) : null;

    var html = '<div class="hd"><h2>حسابي</h2><button class="btn btn--sm btn--ghost" data-notif="1">التنبيهات' + (DB.notifs.length ? ' ' + DB.notifs.length : '') + '</button></div>';
    html += '<div class="card profile"><span class="avatar">' + esc((p.display_name || 'ع').slice(0, 1)) + '</span>' +
      '<div style="flex:1"><b>' + esc(p.display_name || '') + '</b><span>@' + esc(p.username || '') + ' · عضو من ' + (p.joined_at ? arDate(parseIso(p.joined_at)) : '—') + '</span></div>' +
      '<span class="chip' + (active ? '' : ' chip--grey') + '">' + (active ? esc(p.plan_name || 'نشط') : 'بدون باقة') + '</span></div>';

    html += '<div class="card" style="margin-top:12px"><div class="between"><h3 style="font-size:15px">تسجيل الحضور</h3><span class="chip chip--grey">امسح في الاستقبال</span></div>' +
      '<div class="qr">' + qrSvg(7) + '</div>' +
      '<p class="muted" style="text-align:center;font-size:12px">كود العضوية · @' + esc(p.username || '') + '</p>' +
      '<button class="btn btn--ghost" style="margin-top:10px" data-checkin="1">تسجيل حضور يدوي</button></div>';

    html += '<div class="card" style="margin-top:12px"><div class="between" style="margin-bottom:10px"><h3 style="font-size:15px">التقدّم</h3><span class="muted">آخر ' + Math.max(ms.length, 1) + ' قياس</span></div>';
    if (ms.length) {
      var max = Math.max.apply(null, ms.map(function (m) { return Number(m.weight) || 0; })) || 1;
      var min = Math.min.apply(null, ms.map(function (m) { return Number(m.weight) || 0; }));
      var span = Math.max(1, max - min);
      html += '<div class="chart">' + ms.slice().reverse().map(function (m) {
        var hgt = 30 + Math.round(((Number(m.weight) - min) / span) * 65);
        return '<div class="chart__c"><i style="height:' + hgt + '%"></i><span>' + arShort(parseIso(m.taken_on)) + '</span></div>';
      }).join('') + '</div>';
    } else {
      html += '<p class="muted">لسه مفيش قياسات — أضف أول قياس من تحت.</p>';
    }
    html += '<div class="stat-grid" style="margin-top:14px">' +
      '<div class="stat"><b>' + thisMonth + '</b><span>حضور الشهر</span></div>' +
      '<div class="stat"><b>' + (p.streak || 0) + '</b><span>يوم متتابع</span></div>' +
      '<div class="stat"><b>' + (weightDelta === null ? '—' : (weightDelta > 0 ? '+' : '') + weightDelta.toFixed(1)) + '</b><span>كجم تغيّر</span></div></div></div>';

    html += '<div class="card" style="margin-top:12px"><div class="between" style="margin-bottom:6px"><h3 style="font-size:15px">سجل القياسات</h3><button class="btn btn--sm btn--ghost" data-measure="1">أضف</button></div>';
    if (!ms.length) html += '<p class="muted">مفيش قياسات محفوظة.</p>';
    ms.forEach(function (m) {
      html += '<div class="pay"><div class="pay__i"><b>' + arShort(parseIso(m.taken_on)) + '</b><span>وزن · دهون</span></div><span class="pay__v">' + (m.weight || '—') + ' كجم · ' + (m.fat || '—') + '%</span></div>';
    });
    html += '</div>';

    html += '<div class="card" style="margin-top:12px"><div class="between" style="margin-bottom:6px"><h3 style="font-size:15px">سجل المدفوعات</h3><span class="muted">' + DB.payments.length + ' عمليات</span></div>';
    if (!DB.payments.length) html += '<p class="muted">مفيش مدفوعات لسه.</p>';
    DB.payments.forEach(function (x, i) {
      html += '<button class="pay pay--btn" data-inv="' + i + '"><div class="pay__i"><b>' + esc(x.title) + '</b><span>' + arDate(parseIso(x.paid_at)) + '</span></div><span class="pay__v">' + money(x.amount) + ' ج.م</span>' +
        '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#8A919C" stroke-width="2" stroke-linecap="round"><path d="m9 6 6 6-6 6"/></svg></button>';
    });
    html += '</div>';

    html += '<button class="btn btn--ghost" style="margin-top:14px" id="logoutBtn">تسجيل الخروج</button>';
    html += '<p class="foot-note">نبض جيم · تطبيق النادي<br>حسابك محفوظ على السيرفر — تقدر تدخل من أي موبايل</p>';
    $('#s-account').innerHTML = html;
  }

  /* ---------- sheets ---------- */
  function openSheet(html) { $('#sheetBody').innerHTML = '<div class="sheet__grab"></div>' + html; $('#sheet').classList.add('on'); }
  function closeSheet() { $('#sheet').classList.remove('on'); }

  function planSheet(id) {
    var p = DB.plans.filter(function (x) { return x.id === id; })[0]; if (!p) return;
    openSheet('<h3>تأكيد الاشتراك</h3><p class="muted">الباقة تتفعل فورًا من تاريخ اليوم وتتسجل في حسابك.</p>' +
      '<div class="sheet__sum"><div><span>الباقة</span><b>' + esc(p.name) + '</b></div>' +
      '<div><span>السعر</span><b>' + money(p.price) + ' ج.م</b></div>' +
      '<div><span>المدة</span><b>' + p.months + ' شهر</b></div>' +
      '<div style="border-top:1px solid var(--line);margin-top:6px;padding-top:8px"><span>الإجمالي</span><b>' + money(p.price) + ' ج.م</b></div></div>' +
      '<button class="btn" data-confirm-plan="' + esc(id) + '">تأكيد الاشتراك</button>' +
      '<button class="btn btn--ghost" style="margin-top:8px" data-close="1">إلغاء</button>');
  }

  function invoiceSheet(i) {
    var x = DB.payments[i]; if (!x) return;
    openSheet('<h3>فاتورة ' + esc(x.invoice_no || '#' + (1000 + i)) + '</h3><p class="muted">' + arDate(parseIso(x.paid_at)) + ' · مدفوعة</p>' +
      '<div class="sheet__sum"><div><span>البيان</span><b>' + esc(x.title) + '</b></div>' +
      '<div><span>طريقة الدفع</span><b>' + esc(x.method || 'في النادي') + '</b></div>' +
      '<div><span>العضو</span><b>' + esc((DB.profile.display_name || '') + ' · @' + (DB.profile.username || '')) + '</b></div>' +
      '<div style="border-top:1px solid var(--line);margin-top:6px;padding-top:8px"><span>الإجمالي</span><b>' + money(x.amount) + ' ج.م</b></div></div>' +
      '<button class="btn btn--ghost" data-close="1">إغلاق</button>');
  }

  function notifSheet() {
    var items = DB.notifs;
    openSheet('<h3>التنبيهات</h3>' + (items.length ? items.map(function (t, i) {
      var d = new Date(t.created_at);
      return '<div class="notif"><span class="notif__d' + (i < 2 ? ' on' : '') + '"></span><div><b>' + esc(t.title) + '</b><span>' + esc(t.body || '') + '</span><time>' + arShort(d) + '</time></div></div>';
    }).join('') : '<p class="muted">مفيش تنبيهات جديدة.</p>') +
      '<button class="btn btn--ghost" style="margin-top:14px" data-close="1">تم</button>');
  }

  function measureSheet() {
    openSheet('<h3>إضافة قياس</h3><p class="muted">القياس بيتحفظ في حسابك ويظهر في السجل.</p>' +
      '<div class="field2"><label>الوزن (كجم)</label><input id="mW" type="number" inputmode="decimal" placeholder="83.9"></div>' +
      '<div class="field2"><label>نسبة الدهون (%)</label><input id="mF" type="number" inputmode="decimal" placeholder="16.9"></div>' +
      '<div class="field2"><label>محيط الوسط (سم)</label><input id="mWaist" type="number" inputmode="decimal" placeholder="86"></div>' +
      '<button class="btn" style="margin-top:14px" data-save-measure="1">حفظ القياس</button>' +
      '<button class="btn btn--ghost" style="margin-top:8px" data-close="1">إلغاء</button>');
  }

  function forgotSheet() {
    openSheet('<h3>نسيت كلمة السر</h3><p class="muted">اكتب اسم المستخدم ورقم الموبايل اللي سجلت بيه. الطلب بيوصل للجيم وهم بيظبطوا لك كلمة سر جديدة.</p>' +
      '<div class="field2"><label>اسم المستخدم</label><input id="fgUser" autocapitalize="none" placeholder="ahmed_saeed"></div>' +
      '<div class="field2"><label>رقم الموبايل</label><input id="fgPhone" type="tel" inputmode="tel" placeholder="01xxxxxxxxx"></div>' +
      '<div class="err" id="fgErr"></div>' +
      '<button class="btn" style="margin-top:12px" data-send-reset="1">إرسال الطلب</button>' +
      '<button class="btn btn--ghost" style="margin-top:8px" data-close="1">إلغاء</button>');
  }

  /* ---------- actions ---------- */
  async function toggleBook(classId, dateIso) {
    if (UI.busy) return;
    UI.busy = true;
    try {
      var mine = bookingFor(classId, dateIso);
      if (mine) {
        await API.rest('bookings?member_id=eq.' + API.userId() + '&class_id=eq.' + classId + '&class_date=eq.' + dateIso, { method: 'DELETE' });
        toast('تم إلغاء الحجز');
      } else {
        var c = classById(classId), av = availFor(classId, dateIso);
        var full = av.booked >= (c ? c.capacity : 0);
        await API.rest('bookings', { method: 'POST', body: { member_id: API.userId(), class_id: classId, class_date: dateIso, status: full ? 'waitlist' : 'booked' }, headers: { Prefer: 'return=minimal' } });
        toast(full ? 'الحصة مكتملة — انت في قائمة الانتظار' : 'تم حجز الحصة ✓');
      }
      await Promise.all([loadWeek(), refreshAvail()]);
      renderClasses(); renderHome();
    } catch (e) {
      toast(errAr(e));
    } finally { UI.busy = false; }
  }

  async function subscribe(id) {
    if (UI.busy) return;
    UI.busy = true;
    try {
      var p = DB.plans.filter(function (x) { return x.id === id; })[0];
      var start = new Date();
      var end = new Date(start.getFullYear(), start.getMonth() + p.months, start.getDate());
      await API.rest('profiles?id=eq.' + API.userId(), { method: 'PATCH', body: { plan_id: p.id, plan_name: p.name, plan_start: localIso(start), plan_end: localIso(end) }, headers: { Prefer: 'return=minimal' } });
      await API.rest('payments', { method: 'POST', body: { member_id: API.userId(), title: 'باقة ' + p.name, amount: p.price, paid_at: localIso(start), method: 'في النادي', invoice_no: 'INV-' + String(Date.now()).slice(-6) }, headers: { Prefer: 'return=minimal' } });
      await loadCore();
      closeSheet();
      toast('تم تفعيل الباقة ✓');
      renderPlans(); renderHome();
    } catch (e) { toast(errAr(e)); }
    finally { UI.busy = false; }
  }

  async function toggleExercise(i) {
    if (UI.busy) return;
    var day = todayIdx();
    if (UI.wd !== day) { toast('تعليم التمارين لجدول النهارده بس'); return; }
    UI.busy = true;
    try {
      var done = doneToday(day).indexOf(i) > -1;
      if (done) {
        await API.rest('workout_progress?member_id=eq.' + API.userId() + '&day_index=eq.' + day + '&ex_index=eq.' + i + '&done_on=eq.' + todayIso(), { method: 'DELETE' });
      } else {
        await API.rest('workout_progress', { method: 'POST', body: { member_id: API.userId(), day_index: day, ex_index: i, done_on: todayIso() }, headers: { Prefer: 'resolution=merge-duplicates,return=minimal' } });
      }
      await loadProgress();
      renderWorkout(); renderHome();
    } catch (e) { toast(errAr(e)); }
    finally { UI.busy = false; }
  }

  async function saveMeasure() {
    var w = $('#mW'), f = $('#mF'), wa = $('#mWaist');
    if (!w.value && !f.value && !wa.value) { toast('اكتب قياس واحد على الأقل'); return; }
    try {
      await API.rest('measurements', { method: 'POST', body: { member_id: API.userId(), taken_on: todayIso(), weight: w.value ? +w.value : null, fat: f.value ? +f.value : null, waist: wa.value ? +wa.value : null }, headers: { Prefer: 'return=minimal' } });
      DB.measurements = await API.rest('measurements?select=*&member_id=eq.' + API.userId() + '&order=taken_on.desc&limit=12') || [];
      closeSheet(); toast('تم حفظ القياس ✓'); renderAccount();
    } catch (e) { toast(errAr(e)); }
  }

  async function checkin() {
    try {
      await API.rest('checkins', { method: 'POST', body: { member_id: API.userId() }, headers: { Prefer: 'return=minimal' } });
      DB.checkins = await API.rest('checkins?select=*&member_id=eq.' + API.userId() + '&order=at.desc&limit=60') || [];
      toast('تم تسجيل حضورك ✓'); renderAccount();
    } catch (e) { toast(errAr(e)); }
  }

  async function sendReset() {
    var u = $('#fgUser'), ph = $('#fgPhone'), err = $('#fgErr');
    err.textContent = '';
    if (!u.value.trim() || !ph.value.trim()) { err.textContent = 'اكتب اسم المستخدم ورقم الموبايل'; return; }
    try {
      await API.rpc('request_password_reset', { p_username: u.value.trim(), p_phone: ph.value.trim() });
      closeSheet(); toast('تم إرسال الطلب للجيم ✓');
    } catch (e) { err.textContent = errAr(e); }
  }

  function sendChat(text) {
    text = (text || '').trim(); if (!text) return;
    var chat = loadChat();
    var now = new Date(), t = (now.getHours() % 12 || 12) + ':' + String(now.getMinutes()).padStart(2, '0') + ' ' + (now.getHours() < 12 ? 'ص' : 'م');
    chat.push({ f: 'out', x: text, t: t }); saveChat(chat); renderCoach();
    var reply = 'تمام، وصلتني. هبعتلك التفاصيل حالًا.';
    for (var i = 0; i < COACH_REPLIES.length; i++) { if (COACH_REPLIES[i][0].test(text)) { reply = COACH_REPLIES[i][1]; break; } }
    setTimeout(function () { var c = loadChat(); c.push({ f: 'in', x: reply, t: t }); saveChat(c); if (UI.tab === 'coach') renderCoach(); }, 700);
  }

  /* ---------- routing ---------- */
  function go(tab) {
    UI.tab = tab;
    $$('.screen').forEach(function (el) { el.classList.toggle('on', el.dataset.screen === tab); });
    $$('.tab').forEach(function (b) { b.classList.toggle('on', b.dataset.tab === tab); });
    if (tab === 'home') renderHome();
    if (tab === 'classes') renderClasses();
    if (tab === 'plans') renderPlans();
    if (tab === 'workout') renderWorkout();
    if (tab === 'coach') renderCoach();
    if (tab === 'account') renderAccount();
    var m = $('#main'); if (m) m.scrollTop = 0;
  }

  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-tab],[data-go],[data-book],[data-day],[data-wd],[data-ex],[data-plan],[data-confirm-plan],[data-close],[data-inv],[data-notif],[data-measure],[data-save-measure],[data-q],[data-call],[data-checkin],[data-send-reset],[data-auth],#logoutBtn,#forgotBtn,#sendBtn,#bell,#avatarBtn');
    if (!t) return;
    var d = t.dataset || {};
    if (d.tab) { go(d.tab); return; }
    if (d.go) { go(d.go); return; }
    if (d.book) { toggleBook(d.book, d.date); return; }
    if (d.day !== undefined) { UI.day = +d.day; renderClasses(); return; }
    if (d.wd !== undefined) { UI.wd = +d.wd; renderWorkout(); return; }
    if (d.ex !== undefined) { toggleExercise(+d.ex); return; }
    if (d.plan) { planSheet(d.plan); return; }
    if (d.confirmPlan) { subscribe(d.confirmPlan); return; }
    if (d.close) { closeSheet(); return; }
    if (d.inv !== undefined) { invoiceSheet(+d.inv); return; }
    if (d.notif) { notifSheet(); return; }
    if (d.measure) { measureSheet(); return; }
    if (d.saveMeasure) { saveMeasure(); return; }
    if (d.checkin) { checkin(); return; }
    if (d.sendReset) { sendReset(); return; }
    if (d.q) { sendChat(d.q); return; }
    if (d.call) { toast('الكوتش مشغول الآن — هيبعتلك مكالمة بعد ١٠ دقايق'); return; }
    if (d.auth) { switchAuth(d.auth); return; }
    if (t.id === 'logoutBtn') { doLogout(); return; }
    if (t.id === 'forgotBtn') { forgotSheet(); return; }
    if (t.id === 'sendBtn') { var i = $('#chatIn'); if (i) { sendChat(i.value); i.value = ''; } return; }
    if (t.id === 'bell') { notifSheet(); return; }
    if (t.id === 'avatarBtn') { go('account'); return; }
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target.id === 'chatIn') { e.preventDefault(); sendChat(e.target.value); e.target.value = ''; }
  });
  document.addEventListener('click', function (e) {
    if (e.target.id === 'sheet' && !e.target.closest('.sheet__b')) closeSheet();
  });

  /* ---------- auth ---------- */
  function switchAuth(which) {
    $$('.auth__tabs button').forEach(function (b) { b.classList.toggle('on', b.dataset.auth === which); });
    $('#loginForm').hidden = which !== 'login';
    $('#signupForm').hidden = which !== 'signup';
    $('#lgErr').textContent = ''; $('#suErr').textContent = '';
  }

  function showAuth() {
    $('#auth').hidden = false; $('#app').hidden = true;
    switchAuth('login');
  }
  function showApp() {
    $('#auth').hidden = true; $('#app').hidden = false;
    UI.day = todayIdx(); UI.wd = todayIdx();
    go('home');
    var unread = DB.notifs.length > 0;
    var dot = $('#bellDot'); if (dot) dot.hidden = !unread;
  }

  async function bootApp() {
    var u = await API.me();
    if (!u) { showAuth(); return; }
    ME = u;
    try {
      await loadCore();
      if (!DB.profile) { showAuth(); toast('مفيش ملف عضو للحساب ده'); return; }
      showApp();
    } catch (e) {
      showAuth();
      toast(errAr(e));
    }
  }

  $('#loginForm').addEventListener('submit', async function (e) {
    e.preventDefault();
    var btn = $('#lgBtn'), err = $('#lgErr');
    var u = $('#lgUser').value.trim(), p = $('#lgPass').value;
    err.textContent = '';
    if (!u || !p) { err.textContent = 'اكتب اسم المستخدم وكلمة السر'; return; }
    btn.disabled = true; btn.textContent = 'بيدخل…';
    try {
      await API.login(u, p);
      await bootApp();
      if (!DB.profile) { err.textContent = 'مش قادر أقرا بيانات العضو — جرب تاني'; }
    } catch (ex) {
      err.textContent = errAr(ex);
    } finally { btn.disabled = false; btn.textContent = 'دخول'; }
  });

  $('#signupForm').addEventListener('submit', async function (e) {
    e.preventDefault();
    var btn = $('#suBtn'), err = $('#suErr');
    var name = $('#suName').value.trim(), u = $('#suUser').value.trim().toLowerCase(), ph = $('#suPhone').value.trim();
    var p1 = $('#suPass').value, p2 = $('#suPass2').value;
    err.textContent = '';
    if (name.length < 3) { err.textContent = 'اكتب اسمك بالكامل'; return; }
    if (!/^[a-z0-9_]{3,20}$/.test(u)) { err.textContent = 'اسم المستخدم: حروف إنجليزي وأرقام و _ من ٣ لـ ٢٠'; return; }
    if (!/^0?1[0-9]{8,10}$/.test(ph.replace(/[^0-9]/g, ''))) { err.textContent = 'رقم الموبايل مش صحيح'; return; }
    if (p1.length < 8) { err.textContent = 'كلمة السر ٨ حروف على الأقل'; return; }
    if (p1 !== p2) { err.textContent = 'كلمتين السر مش زي بعض'; return; }
    btn.disabled = true; btn.textContent = 'بيعمل الحساب…';
    try {
      await API.signup(u, name, ph, p1);
      await bootApp();
      if (!DB.profile) { err.textContent = 'الحساب اتعمل بس الملف لسه — جرب تدخل'; }
      else toast('أهلاً بيك في نبض جيم ✓');
    } catch (ex) {
      err.textContent = errAr(ex);
    } finally { btn.disabled = false; btn.textContent = 'إنشاء الحساب'; }
  });

  async function doLogout() {
    await API.logout();
    DB = { profile: null, plans: [], classes: [], bookings: [], avail: {}, workouts: [], progress: [], payments: [], measurements: [], notifs: [], checkins: [] };
    showAuth();
    toast('تم تسجيل الخروج');
  }

  bootApp();
})();
