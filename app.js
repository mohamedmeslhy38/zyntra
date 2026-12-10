/* ============================================================
   ENGMS — نظام إدارة السناتر
   واجهة واحدة، عربي RTL، موبايل الأول
   ============================================================ */
const SB_URL = 'https://umclstwygzlchkkwplng.supabase.co';
const SB_KEY = 'sb_publishable_LpTzYqHxTpFucfC9MB8X_Q_WPE7ZJEP';
const sb = supabase.createClient(SB_URL, SB_KEY, { auth: { persistSession: true, autoRefreshToken: true } });
const db = sb.schema('zyntra');

/* ---------- helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => Number(n || 0).toLocaleString('ar-EG', { maximumFractionDigits: 2 });
const todayISO = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const monthKey = (d = new Date()) => todayISO().slice(0, 7);
const AR_M = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
const periodLabel = p => { if (!p) return '—'; const [y, m] = p.split('-'); return AR_M[Number(m) - 1] + ' ' + y; };
const fmtDate = d => { if (!d) return '—'; const x = new Date(d + (String(d).length === 10 ? 'T00:00:00' : '')); return x.getDate() + ' ' + AR_M[x.getMonth()]; };
const daysBetween = (a, b) => Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 86400000);
const uid = () => Math.random().toString(36).slice(2, 9);
function normPhone(p) {
  if (!p) return '';
  let d = String(p).replace(/[^\d+]/g, '');
  if (d.startsWith('+')) d = d.slice(1);
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('20')) return d;
  if (d.startsWith('0')) return '20' + d.slice(1);
  return d;
}
function waLink(phone, text) {
  const p = normPhone(phone);
  if (!p) return '';
  return 'https://wa.me/' + p + (text ? '?text=' + encodeURIComponent(text) : '');
}
function fillTpl(tpl, vars) {
  let out = tpl || '';
  Object.entries(vars).forEach(([k, v]) => { out = out.split('{' + k + '}').join(v == null ? '' : String(v)); });
  return out;
}
function toast(msg, kind) {
  const el = document.createElement('div');
  el.className = 'toast ' + (kind || '');
  el.textContent = msg;
  $('#toast-root').appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transform = 'translateY(6px)'; el.style.transition = '.25s'; }, 2600);
  setTimeout(() => el.remove(), 3000);
}
function modal(html, opts = {}) {
  const root = $('#modal-root');
  root.innerHTML = '<div class="modal-bg"><div class="modal ' + (opts.wide ? 'wide' : '') + '">' + html + '</div></div>';
  root.querySelectorAll('[data-close]').forEach(b => b.onclick = closeModal);
  root.querySelector('.modal-bg').addEventListener('mousedown', e => { if (e.target.classList.contains('modal-bg')) closeModal(); });
  return root.querySelector('.modal');
}
function closeModal() { $('#modal-root').innerHTML = ''; }
function confirmBox(title, text) {
  return new Promise(res => {
    const m = modal('<div class="modal-head"><h3>' + esc(title) + '</h3><button class="x" data-close>×</button></div>' +
      '<div class="modal-body"><p class="muted" style="margin:0">' + esc(text) + '</p></div>' +
      '<div class="modal-foot"><button class="btn btn-danger" id="cfYes">تأكيد</button><button class="btn" data-close>إلغاء</button></div>');
    m.querySelector('#cfYes').onclick = () => { closeModal(); res(true); };
    m.querySelector('[data-close]').onclick = () => { closeModal(); res(false); };
  });
}
async function must(p) {
  const { data, error } = await p;
  if (error) throw error;
  return data;
}

/* ---------- icons ---------- */
const I = {
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/>',
  users: '<circle cx="9" cy="8" r="3.2"/><path d="M2.5 20c0-3.3 2.9-6 6.5-6s6.5 2.7 6.5 6"/><path d="M17 5.2a3 3 0 0 1 0 5.6"/><path d="M18.5 20c0-2.2-.7-4-1.9-5.2"/>',
  layers: '<path d="M12 3 3 8l9 5 9-5-9-5Z"/><path d="m3 13 9 5 9-5"/>',
  check: '<path d="M4 6h7v12H4z"/><path d="m14 9 2.5 2.5L21 7"/>',
  qr: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><path d="M14 14h3v3h-3zM20 14h1M14 20h1M18 18h3v3h-3"/>',
  wallet: '<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10h18"/><circle cx="17" cy="14.5" r="1.2"/>',
  down: '<path d="M12 4v12"/><path d="m7 12 5 5 5-5"/><path d="M4 20h16"/>',
  exam: '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4"/><path d="M9 12h7M9 16h5"/>',
  cash: '<circle cx="12" cy="12" r="9"/><path d="M12 7v10M9.5 9.5h4a1.8 1.8 0 0 1 0 3.6h-3a1.8 1.8 0 0 0 0 3.6h4"/>',
  chart: '<path d="M4 20V9M10 20V4M16 20v-7M22 20H2"/>',
  staff: '<circle cx="12" cy="8" r="3.5"/><path d="M5 21c0-3.9 3.1-7 7-7s7 3.1 7 7"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/>',
  store: '<path d="M3 9h18l-1.5-5H4.5L3 9Z"/><path d="M5 9v11h14V9"/><path d="M9 20v-6h6v6"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3.5" cy="6" r="1"/><circle cx="3.5" cy="12" r="1"/><circle cx="3.5" cy="18" r="1"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  wa: '<path d="M20 12a8 8 0 0 1-11.9 7L4 20l1-4.1A8 8 0 1 1 20 12Z"/><path d="M8.5 9.5c0 3 2 5 5 5"/>',
  print: '<path d="M7 8V3h10v5"/><rect x="4" y="8" width="16" height="8" rx="2"/><path d="M7 16h10v5H7z"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14"/>',
  edit: '<path d="M4 20h4l10-10-4-4L4 16v4Z"/><path d="m14 6 4 4"/>'
};
const ic = (n, cls) => '<svg class="' + (cls || '') + '" viewBox="0 0 24 24">' + (I[n] || '') + '</svg>';

/* ---------- state ---------- */
const S = { user: null, access: null, tenant: null, member: null, role: null, isSuper: false, refs: null, settings: null };
const can = area => {
  if (S.isSuper) return true;
  const r = S.role;
  if (r === 'admin') return true;
  if (r === 'assistant') return ['dashboard','students','groups','attendance','qr','payments','expenses','reports'].includes(area);
  if (r === 'teacher') return ['dashboard','students','groups','attendance','qr','exams','reports'].includes(area);
  if (r === 'student' || r === 'parent') return ['portal'].includes(area);
  return ['dashboard'].includes(area);
};
const isAdmin = () => S.role === 'admin' || S.isSuper;

/* ---------- data ---------- */
async function loadRefs(force) {
  if (S.refs && !force) return S.refs;
  const [groups, students, members, years, subjects, branches, rooms, enrollments, settings] = await Promise.all([
    must(db.from('groups').select('*').order('created_at')),
    must(db.from('students').select('*').order('created_at')),
    must(db.from('members').select('*').order('created_at')),
    must(db.from('years').select('*').order('sort_order')),
    must(db.from('subjects').select('*').order('name')),
    must(db.from('branches').select('*').order('name')),
    must(db.from('rooms').select('*').order('name')),
    must(db.from('enrollments').select('*').eq('active', true)),
    must(db.from('settings').select('*').limit(1))
  ]);
  S.refs = { groups, students, members, years, subjects, branches, rooms, enrollments };
  S.settings = settings[0] || null;
  return S.refs;
}
const byId = (arr, id) => (arr || []).find(x => x.id === id);
const gName = id => { const g = byId(S.refs?.groups, id); return g ? g.name : '—'; };
const sName = id => { const s = byId(S.refs?.students, id); return s ? s.name : '—'; };
const mName = id => { const m = byId(S.refs?.members, id); return m ? m.name : '—'; };
const yName = id => { const y = byId(S.refs?.years, id); return y ? y.name : ''; };
const studentsOfGroup = gid => (S.refs?.enrollments || []).filter(e => e.group_id === gid).map(e => byId(S.refs.students, e.student_id)).filter(Boolean);
const groupsOfStudent = sid => (S.refs?.enrollments || []).filter(e => e.student_id === sid).map(e => byId(S.refs.groups, e.group_id)).filter(Boolean);
const currency = () => S.settings?.currency || 'جنيه';
const DEV = { name: 'Eng. Mohamed Meselhy', phone: '01068664775', wa: '201068664775' };
const devWa = msg => 'https://wa.me/' + DEV.wa + '?text=' + encodeURIComponent(msg || 'أهلًا، محتاج مساعدة في نظام ENGMS');
function devLinks() {
  return `<a href="${devWa()}" target="_blank" rel="noopener">${ic('wa')} واتساب</a><span>·</span><a href="tel:${DEV.phone}" dir="ltr">${DEV.phone}</a><span>·</span><a href="#/contact">تواصل مع المطور</a>`;
}
function contactCard() {
  return `<div class="card card-pad">
    <div class="flex" style="gap:14px;align-items:center;margin-bottom:10px">
      <div class="avatar" style="width:52px;height:52px;font-size:20px;flex:0 0 auto">M</div>
      <div><div style="font-weight:800;font-size:17px">${DEV.name}</div><div class="small muted">مطوّر نظام ENGMS</div></div>
    </div>
    <p class="small" style="line-height:1.95;margin:0 0 12px">ENGMS نظام لإدارة السناتر التعليمية: طلاب ومجموعات، حضور بالـQR، مدفوعات وإيصالات ومصروفات وكاش فلو، امتحانات ودرجات، مرتبات، ورسائل واتساب لولي الأمر. عربي بالكامل، بيشتغل على الموبايل، وبيتثبت كتطبيق من المتصفح.</p>
    <div class="grid g2" style="gap:10px;margin:0 0 12px">
      <a class="btn btn-primary" href="${devWa()}" target="_blank" rel="noopener" style="justify-content:center">${ic('wa')} كلّمنا على واتساب</a>
      <a class="btn" href="tel:${DEV.phone}" dir="ltr" style="justify-content:center">${DEV.phone}</a>
    </div>
    <div class="small muted">للدعم الفني أو أي استفسار عن الاشتراك، كلّمنا على واتساب في أي وقت.</div>
    <div class="mt"><a class="btn btn-block" href="#/request" style="justify-content:center">اطلب اشتراك لسنترك</a></div>
  </div>`;
}
const SUPPORT_WA = '201068664775';
const supportLink = msg => 'https://wa.me/' + SUPPORT_WA + '?text=' + encodeURIComponent(msg || '');
const logoBox = size => S.settings?.logo_url
  ? '<img src="' + esc(S.settings.logo_url) + '" alt="" style="width:' + size + 'px;height:' + size + 'px;object-fit:contain;border-radius:11px;background:#fff;border:1px solid #e6eefc">'
  : '<img class="brand-mark-img" src="logo-mark.png" alt="ENGMS">';

async function log(action, detail) {
  try {
    await db.rpc('log_activity', { p_action: action, p_detail: detail || '' });
  } catch (e) { /* log best-effort */ }
}

/* ---------- auth ---------- */
function authScreen(mode, err) {
  const isLogin = mode !== 'signup';
  $('#app').innerHTML = `
  <div class="auth-wrap"><div class="auth-card">
    <div class="auth-logo"><img class="brand-mark-img" src="logo-mark.png" alt="ENGMS"><div><div class="brand-name">ENGMS</div><div class="brand-sub">نظام إدارة السناتر</div></div></div>
    <h1 class="auth-h">${isLogin ? 'تسجيل الدخول' : 'إنشاء حساب جديد'}</h1>
    <p class="auth-p">${isLogin ? 'ادخل ببريدك وكلمة السر الخاصة بالسنتر.' : 'لو معاك كود دعوة من السنتر، سجّل وادخل الكود.'}</p>
    ${err ? '<div class="err">' + esc(err) + '</div>' : ''}
    <form id="authForm">
      ${isLogin ? '' : '<label class="f"><span>الاسم</span><input class="input" name="name" required placeholder="اسمك"></label>'}
      <label class="f"><span>البريد الإلكتروني</span><input class="input" type="email" name="email" required dir="ltr" placeholder="you@example.com"></label>
      <label class="f"><span>كلمة السر</span><input class="input" type="password" name="password" required minlength="6" dir="ltr" placeholder="••••••••"></label>
      ${isLogin ? '' : '<label class="f"><span>كود الدعوة (اختياري لو ده أول تشغيل)</span><input class="input" name="code" dir="ltr" placeholder="مثال: A1B2C3D4"></label>'}
      <button class="btn btn-primary btn-block" type="submit">${isLogin ? 'دخول' : 'إنشاء الحساب'}</button>
    </form>
    <div class="auth-switch">${isLogin ? 'معندكش حساب؟ <a href="#" id="toSignup">إنشاء حساب</a>' : 'عندك حساب؟ <a href="#" id="toLogin">تسجيل الدخول</a>'}</div>
    <div class="auth-dev">${devLinks()}<span>·</span><a href="#/request">اطلب اشتراك</a></div>
  </div></div>`;
  $('#authForm').onsubmit = async e => {
    e.preventDefault();
    const f = new FormData(e.target);
    const email = f.get('email').trim(), password = f.get('password');
    const btn = e.target.querySelector('button'); btn.disabled = true; btn.textContent = '...';
    try {
      if (isLogin) {
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else {
        const { data, error } = await sb.auth.signUp({ email, password, options: { data: { name: f.get('name') } } });
        if (error) throw error;
        if (!data.session) throw new Error('الحساب اتعمل، بس محتاج تأكيد البريد. جرب تسجل دخول.');
        const code = (f.get('code') || '').trim();
        if (code) {
          try { await db.rpc('join_with_code', { p_code: code, p_name: f.get('name'), p_phone: '' }); }
          catch (e2) { toast('الكود مش صح: ' + (e2.message || ''), 'bad'); }
        }
      }
      await start();
    } catch (e) {
      authScreen(mode, e.message || 'حصل خطأ');
    }
  };
  $('#toSignup') && ($('#toSignup').onclick = e => { e.preventDefault(); authScreen('signup'); });
  $('#toLogin') && ($('#toLogin').onclick = e => { e.preventDefault(); authScreen('login'); });
}

async function start() {
  const { data: { session } } = await sb.auth.getSession();
  const pub = (location.hash.replace(/^#\/?/, '').split('?')[0]) || '';
  if (!session) {
    if (pub === 'request') return requestScreen();
    if (pub === 'contact') return publicContact();
    return authScreen('login');
  }
  S.user = session.user;
  let acc;
  try { acc = await must(db.rpc('my_access')); }
  catch (e) { $('#app').innerHTML = '<div class="boot"><div class="boot-txt">تعذر الاتصال بالسيرفر. ' + esc(e.message) + '</div></div>'; return; }
  S.access = acc; S.isSuper = !!acc.is_super; S.role = acc.role; S.member = acc.member; S.tenant = acc.tenant;
  if (!acc.initialized) return setupScreen();
  if (!S.tenant && !S.isSuper) return joinScreen();
  if (S.tenant) await loadRefs(true);
  if (S.role === 'student' || S.role === 'parent') return renderPortal();
  renderShell();
  route();
}

function setupScreen() {
  $('#app').innerHTML = `
  <div class="auth-wrap"><div class="auth-card">
    <div class="auth-logo"><img class="brand-mark-img" src="logo-mark.png" alt="ENGMS"><div><div class="brand-name">ENGMS</div><div class="brand-sub">التشغيل الأول</div></div></div>
    <h1 class="auth-h">جهّز سنترك</h1>
    <p class="auth-p">دي أول مرة للنظام. اكتب بيانات السنتر، وحسابك ده هيبقى صاحب النظام ومدير السنتر.</p>
    <form id="setupForm">
      <label class="f"><span>اسم السنتر</span><input class="input" name="center" required placeholder="سنتر ..."></label>
      <label class="f"><span>اسمك</span><input class="input" name="name" required value="${esc(S.user?.user_metadata?.name || '')}"></label>
      <label class="f"><span>رقم الموبايل</span><input class="input" name="phone" dir="ltr" placeholder="01xxxxxxxxx"></label>
      <label class="f"><span>كود التشغيل</span><input class="input" name="code" required dir="ltr" placeholder="XXXX-XXXXXXXX" autocomplete="off"><span class="small muted">الكود اللي وصلك من إدارة ENGMS. من غيره مفيش حد يقدر يبقى مالك النظام.</span></label>
      <button class="btn btn-primary btn-block" type="submit">إنشاء السنتر</button>
    </form>
  </div></div>`;
  $('#setupForm').onsubmit = async e => {
    e.preventDefault();
    const f = new FormData(e.target);
    const btn = e.target.querySelector('button'); btn.disabled = true;
    try {
      await must(db.rpc('bootstrap', { p_center: f.get('center'), p_name: f.get('name'), p_phone: f.get('phone'), p_code: (f.get('code') || '').trim() }));
      toast('تم إنشاء السنتر', 'ok');
      await start();
    } catch (err) {
      const msg = String(err.message || '');
      const say = msg.includes('bad_setup_code') ? 'كود التشغيل مش صح — راجع الكود اللي وصلك'
        : msg.includes('already_initialized') ? 'النظام متظبط بالفعل — اعمل تحديث للصفحة'
        : msg.includes('too_many_attempts') ? 'جرّبت كتير — استنى ساعة وجرب تاني'
        : msg.includes('not_signed_in') ? 'حسابك مش مسجل — اعمل خروج وادخل تاني'
        : /PGRST202|Could not find the function|schema cache/i.test(msg) ? 'الصفحة عندك قديمة — اعمل تحديث (اسحب لتحت) وجرب تاني'
        : (msg || 'حصل خطأ');
      toast(say, 'bad');
      btn.disabled = false;
    }
  };
}

function joinScreen() {
  $('#app').innerHTML = `
  <div class="auth-wrap"><div class="auth-card">
    <div class="auth-logo"><img class="brand-mark-img" src="logo-mark.png" alt="ENGMS"><div><div class="brand-name">ENGMS</div><div class="brand-sub">دخول عضو</div></div></div>
    <h1 class="auth-h">ادخل كود الدعوة</h1>
    <p class="auth-p">حسابك لسه مش تابع لسنتر. اطلب من مدير السنتر كود الدعوة واكتبه هنا.</p>
    <form id="joinForm">
      <label class="f"><span>كود الدعوة</span><input class="input" name="code" required dir="ltr"></label>
      <label class="f"><span>اسمك</span><input class="input" name="name" value="${esc(S.user?.user_metadata?.name || '')}"></label>
      <label class="f"><span>رقم الموبايل</span><input class="input" name="phone" dir="ltr"></label>
      <button class="btn btn-primary btn-block" type="submit">دخول</button>
    </form>
    <div class="auth-switch"><a href="#" id="out">تسجيل الخروج</a></div>
  </div></div>`;
  $('#joinForm').onsubmit = async e => {
    e.preventDefault();
    const f = new FormData(e.target);
    try {
      await must(db.rpc('join_with_code', { p_code: f.get('code'), p_name: f.get('name'), p_phone: f.get('phone') }));
      await start();
    } catch (err) { toast(err.message === 'bad_code' ? 'الكود مش صح' : (err.message || 'حصل خطأ'), 'bad'); }
  };
  $('#out').onclick = async e => { e.preventDefault(); await sb.auth.signOut(); location.reload(); };
}

function gateScreen() {
  const t = S.tenant || {};
  $('#app').innerHTML = `
  <div class="auth-wrap"><div class="auth-card center">
    <div class="auth-logo" style="justify-content:center"><img class="brand-mark-img" src="logo-mark.png" alt="ENGMS"></div>
    <h1 class="auth-h">${t.status === 'suspended' ? 'الاشتراك موقوف' : 'الاشتراك محتاج تجديد'}</h1>
    <p class="auth-p">${t.status === 'suspended' ? 'تم إيقاف اشتراك السنتر مؤقتًا. البيانات كلها محفوظة مكانها وهترجع زي ما هي بعد التجديد.' : 'انتهت مدة الاشتراك' + (t.sub_end ? ' يوم ' + fmtDate(t.sub_end) : '') + '. جدد الاشتراك والبيانات هتفضل زي ما هي.'}</p>
    <div class="card card-pad" style="text-align:right">
      <div class="flex"><span class="muted small">السنتر</span><span class="spacer"></span><b>${esc(t.name || '')}</b></div>
      <div class="flex mt-s"><span class="muted small">الباقة</span><span class="spacer"></span><b>${esc(t.plan || '—')}</b></div>
      <div class="flex mt-s"><span class="muted small">آخر يوم</span><span class="spacer"></span><b>${t.sub_end ? fmtDate(t.sub_end) : '—'}</b></div>
    </div>
    <a class="btn btn-primary btn-block mt" href="${supportLink('مرحبًا، عايز أجدد اشتراك سنتر ' + (t.name || '') + ' في ENGMS')}" target="_blank" rel="noopener">تجديد على واتساب</a>
    <p class="small muted mt">أو كلم إدارة ENGMS: <span dir="ltr">+${SUPPORT_WA}</span></p>
    <button class="btn btn-block mt" id="out2">تسجيل الخروج</button>
  </div></div>`;
  $('#out2').onclick = async () => { await sb.auth.signOut(); location.reload(); };
}

/* ============================================================
   Shell + router
   ============================================================ */
const NAV = [
  { k: 'dashboard', t: 'لوحة التحكم', i: 'home' },
  { k: 'students', t: 'الطلاب', i: 'users' },
  { k: 'groups', t: 'المجموعات', i: 'layers' },
  { k: 'attendance', t: 'الحضور', i: 'check' },
  { k: 'qr', t: 'مسح الكارت', i: 'qr' },
  { k: 'payments', t: 'المدفوعات', i: 'wallet' },
  { k: 'expenses', t: 'المصروفات', i: 'down' },
  { k: 'exams', t: 'الامتحانات', i: 'exam' },
  { k: 'salaries', t: 'المرتبات', i: 'cash' },
  { k: 'reports', t: 'التقارير', i: 'chart' },
  { k: 'staff', t: 'الفريق', i: 'staff' },
  { k: 'settings', t: 'الإعدادات', i: 'gear' },
  { k: 'plan', t: 'باقتي', i: 'store' },
  { k: 'activity', t: 'سجل العمليات', i: 'list' }
];
function renderShell() {
  const navHtml = NAV.filter(n => can(n.k)).map(n => `<a href="#/${n.k}" data-nav="${n.k}">${ic(n.i)}<span>${n.t}</span></a>`).join('');
  const superHtml = S.isSuper ? `<div class="nav-sep">إدارة النظام</div><a href="#/console" data-nav="console">${ic('store')}<span>لوحة المالك</span></a>` : '';
  const mobile = NAV.filter(n => can(n.k)).slice(0, 5);
  $('#app').innerHTML = `
  <div class="shell">
    <aside class="sidebar">
      <div class="brand">${logoBox(38)}<div><div class="brand-name">${esc(S.settings?.center_name || S.tenant?.name || 'ENGMS')}</div><div class="brand-sub">ENGMS · ${esc(S.tenant?.name || 'إدارة النظام')}</div></div></div>
      <nav class="nav">${navHtml}${superHtml}</nav>
      <div class="side-foot">
        <div class="side-user"><div class="avatar">${esc((S.member?.name || S.user?.email || '؟').slice(0, 1))}</div><div style="min-width:0"><b>${esc(S.member?.name || S.user?.email || '')}</b><span>${roleLabel(S.role)}</span></div></div>
        <button class="btn btn-ghost btn-block mt-s" id="logoutBtn" style="justify-content:flex-start">${ic('logout')} خروج</button>
      </div>
    </aside>
    <div class="main">
      <div class="topbar">
        <div><h1 id="pageTitle">لوحة التحكم</h1><div class="sub" id="pageSub">${esc(S.tenant?.name || '')}</div></div>
        <div class="top-actions">
          <a class="btn btn-sm" href="#/attendance" id="quickAtt">${ic('check')} حضور</a>
          <a class="btn btn-primary btn-sm" href="#/payments" id="quickPay">${ic('plus')} دفعة</a>
        </div>
      </div>
      <div class="content" id="view"></div>
      <div class="app-foot">
        <div>ENGMS · نظام إدارة السناتر</div>
        <div class="flex" style="gap:8px;align-items:center;flex-wrap:wrap">
          <span>تواصل مع المطور: <b>${DEV.name}</b> · <span dir="ltr">${DEV.phone}</span></span>
          <a class="btn btn-sm" href="${devWa()}" target="_blank" rel="noopener">${ic('wa')} واتساب</a>
          <a class="btn btn-sm" href="#/contact">تفاصيل</a>
        </div>
      </div>
    </div>
    <nav class="mobile-nav">${mobile.map(n => `<a href="#/${n.k}" data-nav="${n.k}">${ic(n.i)}<span>${n.t}</span></a>`).join('')}<a href="#/more" data-nav="more">${ic('list')}<span>المزيد</span></a></nav>
  </div>`;
  $('#logoutBtn').onclick = async () => { await sb.auth.signOut(); location.reload(); };
}
function roleLabel(r) {
  return ({ admin: 'مدير', assistant: 'مساعد', teacher: 'مدرس', student: 'طالب', parent: 'ولي أمر' })[r] || 'عضو';
}
function setNav(k) { $$('[data-nav]').forEach(a => a.classList.toggle('on', a.dataset.nav === k)); }

async function route() {
  const key = (location.hash.replace(/^#\/?/, '').split('?')[0]) || 'dashboard';
  const titles = { contact: 'تواصل مع المطور', console: 'لوحة المالك', dashboard: 'لوحة التحكم', students: 'الطلاب', groups: 'المجموعات', attendance: 'الحضور', qr: 'مسح الكارت', payments: 'المدفوعات', expenses: 'المصروفات', exams: 'الامتحانات', salaries: 'المرتبات', reports: 'التقارير', staff: 'الفريق', settings: 'الإعدادات', plan: 'باقتي', activity: 'سجل العمليات', tenants: 'السناتر', more: 'المزيد' };
  setNav(key);
  if ($('#pageTitle')) $('#pageTitle').textContent = titles[key] || 'ENGMS';
  if (S.tenant && S.tenant.plan !== 'owner' && (S.tenant.status === 'suspended' || (S.tenant.sub_end && daysBetween(S.tenant.sub_end, todayISO()) > 0))) {
    return gateScreen();
  }
  const view = $('#view');
  if (!view) return;
  if (key === 'more') return viewMore();
  if (key === 'contact') { if ($('#pageTitle')) $('#pageTitle').textContent = 'تواصل مع المطور'; return viewContact(); }
  if (!can(key) && key !== 'tenants' && key !== 'console') { view.innerHTML = '<div class="empty">مالكش صلاحية للصفحة دي</div>'; return; }
  view.innerHTML = '<div class="empty">جار التحميل…</div>';
  try {
    if (key === 'dashboard') await viewDashboard();
    else if (key === 'students') await viewStudents();
    else if (key === 'groups') await viewGroups();
    else if (key === 'attendance') await viewAttendance();
    else if (key === 'qr') await viewQr();
    else if (key === 'payments') await viewPayments();
    else if (key === 'expenses') await viewExpenses();
    else if (key === 'exams') await viewExams();
    else if (key === 'salaries') await viewSalaries();
    else if (key === 'reports') await viewReports();
    else if (key === 'staff') await viewStaff();
    else if (key === 'settings') await viewSettings();
    else if (key === 'plan') await viewPlan();
    else if (key === 'activity') await viewActivity();
    else if (key === 'tenants' || key === 'console') await viewConsole();
    else await viewDashboard();
  } catch (e) {
    console.error(e);
    view.innerHTML = '<div class="card card-pad"><b>حصل خطأ</b><div class="muted small mt-s">' + esc(e.message || String(e)) + '</div></div>';
  }
}
function viewMore() {
  const items = NAV.filter(n => can(n.k));
  $('#view').innerHTML = '<div class="grid g2">' + items.map(n => `<a class="card card-pad" href="#/${n.k}" style="display:flex;align-items:center;gap:12px;color:inherit"><div class="ico" style="width:38px;height:38px;border-radius:11px;background:#eef4ff;color:#2563eb;display:grid;place-items:center">${ic(n.i)}</div><b>${n.t}</b></a>`).join('') + (S.isSuper ? `<a class="card card-pad" href="#/tenants" style="display:flex;align-items:center;gap:12px;color:inherit"><b>السناتر</b></a>` : '') + `<a class="card card-pad" href="#/contact" style="display:flex;align-items:center;gap:12px;color:inherit"><b>تواصل مع المطور</b></a>` + '</div>';
}
function printHtml(html) {
  $('#print-root').innerHTML = html;
  window.print();
  setTimeout(() => { $('#print-root').innerHTML = ''; }, 800);
}
function qrSvg(text, cell) {
  try {
    const q = qrcode(0, 'M'); q.addData(text); q.make();
    return q.createSvgTag({ cellSize: cell || 3, margin: 1, scalable: true });
  } catch (e) { return ''; }
}

/* ---------- Excel (CSV) import / export ---------- */
function csvCell(v) {
  const t = v == null ? '' : String(v);
  return /[",\n\r]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
}
function csvDownload(name, header, rows) {
  const csv = '\uFEFF' + [header, ...rows].map(r => r.map(csvCell).join(',')).join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
function parseCsv(text) {
  const t = String(text).replace(/^\uFEFF/, '');
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) {
      if (c === '"') { if (t[i + 1] === '"') { cur += '"'; i++; } else q = false; }
      else cur += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cur); cur = ''; }
    else if (c === '\n') { row.push(cur); cur = ''; rows.push(row); row = []; }
    else if (c !== '\r') cur += c;
  }
  if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
  return rows.filter(r => r.some(x => String(x).trim() !== ''));
}
function pickCsv(cb) {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = '.csv,text/csv,text/plain';
  inp.onchange = () => {
    const f = inp.files && inp.files[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => cb(String(r.result));
    r.readAsText(f, 'utf-8');
  };
  inp.click();
}

/* ============================================================
   Excel (.xlsx) — تصدير واستيراد حقيقي بـSheetJS
   ============================================================ */
const XL = {
  ok() { return typeof XLSX !== 'undefined'; },
  cell(v) {
    if (v === null || v === undefined || v === '') return '';
    if (typeof v === 'number' || typeof v === 'boolean') return v;
    const t = String(v);
    if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return { t: 'd', v: new Date(t + 'T00:00:00Z'), z: 'yyyy-mm-dd' };
    if (/^-?\d+(\.\d+)?$/.test(t) && t.length <= 12) return Number(t);
    return t;
  },
  ws(header, rows) {
    const aoa = [header.slice(), ...(rows || []).map(r => r.map(v => XL.cell(v)))];
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!cols'] = header.map((h, i) => {
      let w = String(h).length + 5;
      for (let k = 1; k < aoa.length && k < 300; k++) {
        const c = aoa[k][i];
        const txt = (c && typeof c === 'object') ? String(c.v) : String(c == null ? '' : c);
        w = Math.max(w, txt.length + 2);
      }
      return { wch: Math.min(44, Math.max(10, w)) };
    });
    return ws;
  },
  book(sheets) {
    const wb = XLSX.utils.book_new();
    const used = {};
    (sheets || []).forEach(sh => {
      let nm = String(sh.name || 'ورقة').replace(/[\\\/\?\*\[\]:]/g, ' ').trim().slice(0, 28) || 'ورقة';
      if (used[nm]) { used[nm]++; nm = nm.slice(0, 26) + ' ' + used[nm]; } else used[nm] = 1;
      XLSX.utils.book_append_sheet(wb, XL.ws(sh.header, sh.rows || []), nm);
    });
    wb.Workbook = { Views: [{ RTL: true }] };
    return wb;
  },
  save(name, sheets) {
    if (!XL.ok()) return toast('أداة Excel لسه بتحمّل — جرّب تاني بعد لحظة', 'bad');
    try { XLSX.writeFile(XL.book(sheets), name); toast('تم تنزيل الملف', 'ok'); }
    catch (e) { console.error(e); toast('تعذّر إنشاء الملف', 'bad'); }
  }
};
function pickSheet(cb) {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = '.xlsx,.xls,.csv,text/csv';
  inp.onchange = () => {
    const f = inp.files && inp.files[0];
    if (!f) return;
    const nm = String(f.name || '').toLowerCase();
    const rd = new FileReader();
    if (nm.endsWith('.csv')) {
      rd.onload = () => { try { cb(parseCsv(String(rd.result))); } catch (e) { toast('الملف مش مقروء', 'bad'); } };
      rd.readAsText(f, 'utf-8');
    } else {
      rd.onload = () => {
        try {
          const wb = XLSX.read(new Uint8Array(rd.result), { type: 'array', cellDates: true });
          const ws = wb.Sheets[wb.SheetNames[0]];
          const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' });
          cb(aoa.filter(r => r.some(x => String(x == null ? '' : x).trim() !== '')));
        } catch (e) { console.error(e); toast('الملف مش مقروء — لازم يكون Excel أو CSV', 'bad'); }
      };
      rd.readAsArrayBuffer(f);
    }
  };
  inp.click();
}
function dateCell(v) {
  if (!v) return '';
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  const t = String(v).trim();
  let m = t.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (m) return m[3] + '-' + String(m[2]).padStart(2, '0') + '-' + String(m[1]).padStart(2, '0');
  if (/^\d{4}-\d{1,2}-\d{1,2}/.test(t)) { const x = t.slice(0, 10).split('-'); return x[0] + '-' + String(x[1]).padStart(2, '0') + '-' + String(x[2]).padStart(2, '0'); }
  return '';
}
function numCell(v) {
  const t = String(v == null ? '' : v).replace(/[^\d.\-]/g, '');
  const x = Number(t);
  return isFinite(x) ? x : NaN;
}
const H = {
  name: ['الاسم', 'name', 'الطالب'], code: ['الكود', 'code'],
  phone: ['الموبايل', 'الهاتف', 'phone'], parent_name: ['ولي الأمر', 'parent_name'],
  parent_phone: ['موبايل ولي الأمر', 'هاتف ولي الأمر', 'parent_phone'],
  year: ['الصف', 'year', 'السنة'], group: ['المجموعة', 'group', 'groups'], notes: ['ملاحظات', 'notes']
};
function colIndex(header) {
  const norm = header.map(h => String(h || '').trim().toLowerCase());
  const out = {};
  Object.keys(H).forEach(k => {
    out[k] = norm.findIndex(h => H[k].some(a => a.toLowerCase() === h));
  });
  return out;
}

/* ============================================================
   Dashboard
   ============================================================ */
async function viewDashboard() {
  const refs = await loadRefs();
  const mk = monthKey();
  const [pays, exps, sals, recent] = await Promise.all([
    must(db.from('payments').select('*').eq('period', mk)),
    must(db.from('expenses').select('*').gte('expense_date', mk + '-01')),
    must(db.from('salaries').select('*').eq('period', mk)),
    must(db.from('payments').select('*').order('created_at', { ascending: false }).limit(7))
  ]);
  const income = pays.reduce((a, p) => a + Number(p.paid || 0), 0);
  const due = pays.reduce((a, p) => a + Math.max(0, Number(p.amount || 0) - Number(p.discount || 0) - Number(p.paid || 0)), 0);
  const exp = exps.reduce((a, e) => a + Number(e.amount || 0), 0);
  const sal = sals.reduce((a, s) => a + Number(s.base || 0) + Number(s.bonus || 0) - Number(s.deduction || 0), 0);
  const teachers = refs.members.filter(m => m.role === 'teacher');
  const late = pays.filter(p => p.due_date && daysBetween(p.due_date, todayISO()) > 0 && (Number(p.paid || 0) < Number(p.amount || 0) - Number(p.discount || 0)));
  const net = income - exp - sal;

  $('#view').innerHTML = `
  <div class="hero mb">
    <div><h2>أهلًا ${esc((S.member?.name || '').split(' ')[0] || '')}</h2><p>${esc(S.tenant?.name || '')} · ${periodLabel(mk)}</p></div>
    <div class="hstat">
      <div><b>${money(income)}</b><span>تحصيل الشهر</span></div>
      <div><b>${money(due)}</b><span>متبقي على الطلبة</span></div>
      <div><b>${money(net)}</b><span>صافي الشهر</span></div>
    </div>
  </div>
  <div class="grid g4 mb">
    <div class="stat"><div class="ico">${ic('users')}</div><div><div class="k">الطلاب</div><div class="v">${refs.students.filter(s => s.active).length}</div></div></div>
    <div class="stat"><div class="ico">${ic('layers')}</div><div><div class="k">المجموعات</div><div class="v">${refs.groups.filter(g => g.active).length}</div></div></div>
    <div class="stat"><div class="ico">${ic('staff')}</div><div><div class="k">المدرسين</div><div class="v">${teachers.length}</div></div></div>
    <div class="stat ${late.length ? 'red' : 'green'}"><div class="ico">${ic('wallet')}</div><div><div class="k">متأخرين دفع</div><div class="v">${late.length}</div></div></div>
  </div>
  <div class="grid g3 mb">
    <div class="stat green"><div class="ico">${ic('cash')}</div><div><div class="k">إيراد ${periodLabel(mk)}</div><div class="v">${money(income)} <small>${currency()}</small></div></div></div>
    <div class="stat red"><div class="ico">${ic('down')}</div><div><div class="k">مصروفات الشهر</div><div class="v">${money(exp)} <small>${currency()}</small></div></div></div>
    <div class="stat amber"><div class="ico">${ic('staff')}</div><div><div class="k">مرتبات الشهر</div><div class="v">${money(sal)} <small>${currency()}</small></div></div></div>
  </div>
  <div class="grid g2">
    <div class="card">
      <div class="card-head"><h2>آخر المدفوعات</h2><a class="hint" href="#/payments">كل المدفوعات</a></div>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>الطالب</th><th>المبلغ</th><th>التاريخ</th></tr></thead><tbody>
      ${recent.length ? recent.map(p => `<tr><td><div class="t-name">${esc(sName(p.student_id))}</div><div class="t-sub">${esc(periodLabel(p.period))}</div></td><td>${money(p.paid)} ${currency()}</td><td class="muted small">${fmtDate((p.created_at || '').slice(0, 10))}</td></tr>`).join('') : '<tr><td colspan="3" class="empty">مفيش مدفوعات لسه</td></tr>'}
      </tbody></table></div>
    </div>
    <div class="card">
      <div class="card-head"><h2>طلاب محتاجين متابعة</h2><a class="hint" href="#/reports">التقارير</a></div>
      <div class="card-pad">
        ${late.length ? late.slice(0, 5).map(p => {
          const s = byId(refs.students, p.student_id);
          const rem = Number(p.amount || 0) - Number(p.discount || 0) - Number(p.paid || 0);
          const d = daysBetween(p.due_date, todayISO());
          return `<div class="flex" style="padding:7px 0;border-bottom:1px solid #f1f5fb"><div class="flex-1"><b>${esc(s?.name || '—')}</b><div class="t-sub">متأخر ${d} يوم</div></div><span class="badge bad">${money(rem)} ${currency()}</span>${s?.parent_phone ? `<a class="btn btn-sm" target="_blank" rel="noopener" href="${waLink(s.parent_phone, fillTpl(S.settings?.reminder_template, { student: s.name, remaining: money(rem), period: periodLabel(p.period), center_phone: S.settings?.phone || '' }))}">${ic('wa')}</a>` : ''}</div>`;
        }).join('') : '<div class="muted small">مفيش متأخرات. تمام 👌</div>'}
      </div>
    </div>
  </div>`;
}

/* ============================================================
   Students
   ============================================================ */
async function viewStudents() {
  const refs = await loadRefs();
  let q = '', gFilter = '';
  $('#view').innerHTML = `
  <div class="flex mb" style="flex-wrap:wrap">
    <div style="position:relative;flex:1;min-width:200px"><input class="input" id="sSearch" placeholder="ابحث بالاسم أو الكود أو رقم ولي الأمر" style="padding-right:38px"><span style="position:absolute;right:12px;top:10px;color:#94a3b8">${ic('search')}</span></div>
    <select class="input" id="gFilter" style="max-width:220px"><option value="">كل المجموعات</option>${refs.groups.map(g => `<option value="${g.id}">${esc(g.name)}</option>`).join('')}</select>
    ${isAdmin() ? `<button class="btn btn-primary" id="addSt">${ic('plus')} طالب جديد</button>` : ''}
    ${isAdmin() ? `<button class="btn" id="impSt">${ic('down')} استيراد Excel</button>` : ''}
    <button class="btn" id="expSt">${ic('down')} تصدير Excel</button>
    <button class="btn" id="cardsBtn">${ic('print')} كروت QR</button>
  </div>
  <div class="card"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>الطالب</th><th>الكود</th><th>الصف</th><th>المجموعات</th><th>ولي الأمر</th><th></th></tr></thead><tbody id="stBody"></tbody></table></div></div>`;

  function filtered() {
    return refs.students.filter(s => {
      if (gFilter && !groupsOfStudent(s.id).some(g => g.id === gFilter)) return false;
      if (!q) return true;
      const t = (s.name + ' ' + s.code + ' ' + (s.parent_phone || '') + ' ' + (s.phone || '')).toLowerCase();
      return t.includes(q.toLowerCase());
    });
  }
  function rows() {
    const list = filtered();
    $('#stBody').innerHTML = list.length ? list.map(s => {
      const gs = groupsOfStudent(s.id);
      return `<tr>
        <td><div class="t-name">${esc(s.name)}</div><div class="t-sub">${esc(s.phone || '')}</div></td>
        <td><span class="badge blue">${esc(s.code)}</span></td>
        <td class="small">${esc(yName(s.year_id))}</td>
        <td>${gs.length ? gs.map(g => `<span class="chip" style="cursor:default">${esc(g.name)}</span>`).join(' ') : '<span class="muted small">—</span>'}</td>
        <td class="small">${esc(s.parent_name || '')}<div class="t-sub" dir="ltr">${esc(s.parent_phone || '')}</div></td>
        <td style="white-space:nowrap">
          <button class="btn btn-sm" data-card="${s.id}">${ic('qr')}</button>
          ${isAdmin() ? `<button class="btn btn-sm" data-invite="${s.id}" title="كود بوابة الطالب">${ic('users')}</button>` : ''}
          ${isAdmin() ? `<button class="btn btn-sm" data-edit="${s.id}">${ic('edit')}</button>` : ''}
        </td></tr>`;
    }).join('') : '<tr><td colspan="6" class="empty">مفيش طلاب مطابقين</td></tr>';
  }
  $('#sSearch').oninput = e => { q = e.target.value; rows(); };
  $('#gFilter').onchange = e => { gFilter = e.target.value; rows(); };
  $('#addSt') && ($('#addSt').onclick = () => studentForm());
  $('#cardsBtn').onclick = () => printCards();
  $('#expSt').onclick = () => {
    const list = filtered();
    if (!list.length) return toast('مفيش طلاب للتصدير', 'bad');
    XL.save('students-' + todayISO() + '.xlsx', [{
      name: 'الطلاب',
      header: ['الاسم', 'الكود', 'الموبايل', 'ولي الأمر', 'موبايل ولي الأمر', 'الصف', 'المجموعات', 'الحالة', 'ملاحظات', 'تاريخ الإضافة'],
      rows: list.map(s => [s.name, s.code, s.phone || '', s.parent_name || '', s.parent_phone || '', yName(s.year_id), groupsOfStudent(s.id).map(g => g.name).join(' | '), s.active === false ? 'موقوف' : 'نشط', s.notes || '', s.created_at ? String(s.created_at).slice(0, 10) : ''])
    }]);
    toast('تم تصدير ' + list.length + ' طالب', 'ok');
  };
  $('#impSt') && ($('#impSt').onclick = () => pickSheet(rows => importStudents(rows)));
  function importStudents(rows) {
    rows = (rows || []).filter(r => r && r.some(x => String(x == null ? '' : x).trim() !== ''));
    if (rows.length < 2) return toast('الملف فاضي', 'bad');
    const ix = colIndex(rows[0]);
    if (ix.name < 0) return toast('لازم عمود "الاسم" في أول صف', 'bad');
    const data = rows.slice(1).map(r => {
      const get = k => (ix[k] >= 0 ? String(r[ix[k]] || '').trim() : '');
      const yname = get('year');
      const y = yname ? refs.years.find(x => String(x.name).trim() === yname) : null;
      return {
        name: get('name'), code: get('code') || ('S' + Math.floor(100000 + Math.random() * 899999)),
        phone: get('phone'), parent_name: get('parent_name'), parent_phone: get('parent_phone'),
        year_id: y ? y.id : null, notes: get('notes'), group: get('group'), tenant_id: S.tenant.id, active: true
      };
    }).filter(x => x.name);
    if (!data.length) return toast('مفيش صفوف فيها اسم', 'bad');
    const skipped = rows.length - 1 - data.length;
    const m = modal(`
      <div class="modal-head"><h3>استيراد ${data.length} طالب</h3><button class="x" data-close>×</button></div>
      <div class="modal-body">
        <p class="muted small" style="margin:0 0 10px">هيتضافوا للسنتر. لو فيه عمود "المجموعة" هيتسجلوا فيها أوتوماتيك.</p>
        ${skipped > 0 ? '<p class="small" style="color:#dc2626;margin:0 0 10px">' + skipped + ' صف اتجاهل لأن مفيش فيه اسم.</p>' : ''}
        <div class="tbl-wrap" style="max-height:220px;overflow:auto"><table class="tbl"><thead><tr><th>الاسم</th><th>الكود</th><th>الصف</th><th>المجموعة</th></tr></thead><tbody>
        ${data.slice(0, 40).map(x => `<tr><td>${esc(x.name)}</td><td class="small">${esc(x.code)}</td><td class="small">${esc(x.year_id ? yName(x.year_id) : '—')}</td><td class="small">${esc(x.group || '—')}</td></tr>`).join('')}
        </tbody></table></div>
        ${data.length > 40 ? '<p class="small muted mt-s">… و' + (data.length - 40) + ' كمان</p>' : ''}
      </div>
      <div class="modal-foot"><button class="btn btn-primary" id="impGo">استورد</button><button class="btn" data-close>إلغاء</button></div>`);
    m.querySelector('#impGo').onclick = async () => {
      const btn = m.querySelector('#impGo'); btn.disabled = true; btn.textContent = '...';
      try {
        const payload = data.map(({ group, ...rest }) => rest);
        const added = await must(db.from('students').insert(payload).select('id,name,code'));
        const byCode = {}; added.forEach(a => { byCode[a.code] = a.id; });
        const enr = [];
        data.forEach(x => {
          if (!x.group) return;
          const g = refs.groups.find(g0 => String(g0.name).trim() === x.group);
          const sid = byCode[x.code];
          if (g && sid) enr.push({ tenant_id: S.tenant.id, group_id: g.id, student_id: sid, active: true });
        });
        if (enr.length) { try { await must(db.from('enrollments').insert(enr)); } catch (e) { console.warn(e); } }
        await log('استيراد طلاب', added.length + ' طالب من ملف Excel');
        closeModal(); await loadRefs(true); rows();
        toast('تم استيراد ' + added.length + ' طالب', 'ok');
      } catch (e) {
        toast(e.message || 'حصل خطأ في الاستيراد', 'bad');
        btn.disabled = false; btn.textContent = 'استورد';
      }
    };
  }
  async function inviteCode(sid) {
    try {
      const code = await must(db.rpc('student_invite', { p_student: sid, p_role: 'parent' }));
      const st = byId(refs.students, sid);
      const m = modal(`
        <div class="modal-head"><h3>كود بوابة ${esc(st ? st.name : '')}</h3><button class="x" data-close>×</button></div>
        <div class="modal-body">
          <p class="muted small" style="margin:0 0 10px">ابعت الكود ده لولي الأمر. يسجل حساب على نفس اللينك، وبعدها يكتب الكود، وهيشوف حضور ومدفوعات ودرجات ابنه بس.</p>
          <div class="card card-pad center" style="font-size:26px;font-weight:800;letter-spacing:2px" dir="ltr">${esc(code)}</div>
        </div>
        <div class="modal-foot"><button class="btn btn-primary" id="cpCode">انسخ</button><button class="btn" data-close>تم</button></div>`);
      m.querySelector('#cpCode').onclick = () => { try { navigator.clipboard.writeText(code); toast('اتنسخ', 'ok'); } catch (e) { toast(code, 'ok'); } };
    } catch (e) { toast(e.message || 'حصل خطأ', 'bad'); }
  }
  $('#stBody').onclick = e => {
    const card = e.target.closest('[data-card]'), edit = e.target.closest('[data-edit]'), inv = e.target.closest('[data-invite]');
    if (card) { const s = byId(refs.students, card.dataset.card); printCards([s]); }
    if (inv) inviteCode(inv.dataset.invite);
    if (edit) studentForm(byId(refs.students, edit.dataset.edit));
  };
  rows();

  function printCards(list) {
    const arr = list || refs.students.filter(s => s.active);
    const html = '<div class="print-grid">' + arr.map(s => `
      <div class="card-print"><div class="qr">${qrSvg(s.code, 3)}</div>
      <div>${S.settings?.logo_url ? '<img src="' + esc(S.settings.logo_url) + '" alt="" style="height:28px;max-width:90px;object-fit:contain;display:block;margin-bottom:4px">' : ''}<div class="nm">${esc(s.name)}</div><div class="meta">${esc(S.settings?.center_name || S.tenant?.name || '')}</div><div class="meta">${esc(yName(s.year_id))}</div><div class="meta" style="font-weight:800;color:#2563eb">${esc(s.code)}</div></div></div>`).join('') + '</div>';
    printHtml(html);
  }

  async function studentForm(st) {
    const isNew = !st;
    st = st || { id: '', name: '', phone: '', parent_name: '', parent_phone: '', year_id: '', branch_id: '', notes: '', code: 'S' + Math.floor(100000 + Math.random() * 899999) };
    const mine = isNew ? [] : groupsOfStudent(st.id).map(g => g.id);
    const m = modal(`
      <div class="modal-head"><h3>${isNew ? 'طالب جديد' : 'تعديل بيانات الطالب'}</h3><button class="x" data-close>×</button></div>
      <div class="modal-body">
        <div class="row"><label class="f flex-1"><span>اسم الطالب</span><input class="input" id="fName" value="${esc(st.name)}"></label>
        <label class="f" style="width:150px"><span>الكود</span><input class="input" id="fCode" value="${esc(st.code)}" dir="ltr"></label></div>
        <div class="row"><label class="f flex-1"><span>موبايل الطالب</span><input class="input" id="fPhone" value="${esc(st.phone || '')}" dir="ltr"></label>
        <label class="f flex-1"><span>الصف الدراسي</span><select class="input" id="fYear"><option value="">—</option>${refs.years.map(y => `<option value="${y.id}" ${st.year_id === y.id ? 'selected' : ''}>${esc(y.name)}</option>`).join('')}</select></label></div>
        <div class="row"><label class="f flex-1"><span>اسم ولي الأمر</span><input class="input" id="fPName" value="${esc(st.parent_name || '')}"></label>
        <label class="f flex-1"><span>موبايل ولي الأمر</span><input class="input" id="fPPhone" value="${esc(st.parent_phone || '')}" dir="ltr" placeholder="01xxxxxxxxx"></label></div>
        <label class="f"><span>المجموعات</span><div style="display:flex;flex-wrap:wrap;gap:6px" id="fGroups">${refs.groups.map(g => `<label class="chip ${mine.includes(g.id) ? 'on' : ''}"><input type="checkbox" value="${g.id}" ${mine.includes(g.id) ? 'checked' : ''} style="display:none">${esc(g.name)}</label>`).join('') || '<span class="muted small">مفيش مجموعات لسه</span>'}</div></label>
        <label class="f"><span>ملاحظات</span><textarea class="input" id="fNotes">${esc(st.notes || '')}</textarea></label>
      </div>
      <div class="modal-foot"><button class="btn btn-primary" id="saveSt">حفظ</button><button class="btn" data-close>إلغاء</button>${isNew ? '' : '<span class="spacer"></span><button class="btn btn-danger" id="delSt">حذف</button>'}</div>`);
    m.querySelectorAll('#fGroups .chip').forEach(c => c.onclick = () => { const cb = c.querySelector('input'); cb.checked = !cb.checked; c.classList.toggle('on', cb.checked); });
    m.querySelector('#saveSt').onclick = async () => {
      const name = m.querySelector('#fName').value.trim();
      if (!name) return toast('اكتب اسم الطالب', 'bad');
      const payload = {
        tenant_id: S.tenant.id, name, code: m.querySelector('#fCode').value.trim() || ('S' + Date.now().toString().slice(-6)),
        phone: m.querySelector('#fPhone').value.trim(), parent_name: m.querySelector('#fPName').value.trim(),
        parent_phone: m.querySelector('#fPPhone').value.trim(), year_id: m.querySelector('#fYear').value || null,
        notes: m.querySelector('#fNotes').value.trim()
      };
      try {
        let sid = st.id;
        if (isNew) {
          const r = await must(db.from('students').insert(payload).select().single());
          sid = r.id;
        } else {
          await must(db.from('students').update(payload).eq('id', sid));
        }
        const wanted = [...m.querySelectorAll('#fGroups input:checked')].map(i => i.value);
        const current = (S.refs.enrollments || []).filter(e => e.student_id === sid).map(e => e.group_id);
        const toAdd = wanted.filter(g => !current.includes(g));
        const toDel = current.filter(g => !wanted.includes(g));
        if (toAdd.length) await must(db.from('enrollments').insert(toAdd.map(g => ({ tenant_id: S.tenant.id, group_id: g, student_id: sid }))));
        if (toDel.length) await must(db.from('enrollments').delete().eq('student_id', sid).in('group_id', toDel));
        closeModal(); await loadRefs(true); await viewStudents(); toast('تم الحفظ', 'ok');
        log(isNew ? 'إضافة طالب' : 'تعديل طالب', name);
      } catch (e) { toast(e.message || 'حصل خطأ', 'bad'); }
    };
    const del = m.querySelector('#delSt');
    if (del) del.onclick = async () => {
      if (!await confirmBox('حذف الطالب', 'هيتحذف الطالب وكل ارتباطاته (حضور/مدفوعات). متأكد؟')) return;
      try { await must(db.from('students').delete().eq('id', st.id)); closeModal(); await loadRefs(true); await viewStudents(); toast('تم الحذف', 'ok'); }
      catch (e) { toast(e.message, 'bad'); }
    };
  }
}

/* ============================================================
   Groups
   ============================================================ */
async function viewGroups() {
  const refs = await loadRefs();
  $('#view').innerHTML = `
  <div class="flex mb"><div class="spacer"></div>${isAdmin() ? `<button class="btn btn-primary" id="addG">${ic('plus')} مجموعة جديدة</button>` : ''}</div>
  <div class="grid g2" id="gList"></div>`;
  const list = refs.groups;
  $('#gList').innerHTML = list.length ? list.map(g => {
    const n = studentsOfGroup(g.id).length;
    const t = byId(refs.members, g.teacher_id);
    return `<div class="card card-pad">
      <div class="flex"><div class="flex-1"><b style="font-size:15.5px">${esc(g.name)}</b><div class="t-sub">${esc(byId(refs.subjects, g.subject_id)?.name || '')} · ${esc(yName(g.year_id))}</div></div>
      <span class="badge blue">${n} طالب</span></div>
      <div class="flex mt-s small muted" style="flex-wrap:wrap;gap:12px">
        <span>${esc(t?.name || 'بدون مدرس')}</span>
        <span>${esc((g.days || []).join(' · ') || 'بدون أيام')}</span>
        <span>${esc(g.time_from || '')}${g.time_to ? ' - ' + esc(g.time_to) : ''}</span>
        <span>${esc(byId(refs.rooms, g.room_id)?.name || '')}</span>
      </div>
      <div class="flex mt"><span class="badge">${money(g.monthly_fee)} ${currency()}/شهر</span><span class="spacer"></span>
      <a class="btn btn-sm" href="#/attendance?g=${g.id}">${ic('check')} حضور</a>
      ${isAdmin() ? `<button class="btn btn-sm" data-edit="${g.id}">${ic('edit')}</button>` : ''}</div>
    </div>`;
  }).join('') : '<div class="card card-pad empty">مفيش مجموعات لسه. ابدأ بإضافة مجموعة.</div>';

  $('#addG') && ($('#addG').onclick = () => groupForm());
  $('#gList').onclick = e => { const b = e.target.closest('[data-edit]'); if (b) groupForm(byId(refs.groups, b.dataset.edit)); };

  function groupForm(g) {
    const isNew = !g;
    g = g || { id: '', name: '', subject_id: '', year_id: '', teacher_id: '', room_id: '', branch_id: '', days: [], time_from: '', time_to: '', monthly_fee: 0, capacity: 0 };
    const DAYS = ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'];
    const m = modal(`
      <div class="modal-head"><h3>${isNew ? 'مجموعة جديدة' : 'تعديل المجموعة'}</h3><button class="x" data-close>×</button></div>
      <div class="modal-body">
        <label class="f"><span>اسم المجموعة</span><input class="input" id="gName" value="${esc(g.name)}" placeholder="مثال: بكالوريا برمجة - السبت"></label>
        <div class="row"><label class="f flex-1"><span>المادة</span><select class="input" id="gSub"><option value="">—</option>${refs.subjects.map(s => `<option value="${s.id}" ${g.subject_id === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>
        <label class="f flex-1"><span>الصف</span><select class="input" id="gYear"><option value="">—</option>${refs.years.map(y => `<option value="${y.id}" ${g.year_id === y.id ? 'selected' : ''}>${esc(y.name)}</option>`).join('')}</select></label></div>
        <div class="row"><label class="f flex-1"><span>المدرس</span><select class="input" id="gTeacher"><option value="">—</option>${refs.members.filter(x => x.role === 'teacher' || x.role === 'admin').map(x => `<option value="${x.id}" ${g.teacher_id === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>
        <label class="f flex-1"><span>القاعة</span><select class="input" id="gRoom"><option value="">—</option>${refs.rooms.map(r => `<option value="${r.id}" ${g.room_id === r.id ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</select></label></div>
        <label class="f"><span>الأيام</span><div style="display:flex;flex-wrap:wrap;gap:6px" id="gDays">${DAYS.map(d => `<label class="chip ${(g.days || []).includes(d) ? 'on' : ''}"><input type="checkbox" value="${d}" ${(g.days || []).includes(d) ? 'checked' : ''} style="display:none">${d}</label>`).join('')}</div></label>
        <div class="row"><label class="f flex-1"><span>من</span><input class="input" type="time" id="gFrom" value="${esc(g.time_from || '')}"></label>
        <label class="f flex-1"><span>إلى</span><input class="input" type="time" id="gTo" value="${esc(g.time_to || '')}"></label></div>
        <div class="row"><label class="f flex-1"><span>الاشتراك الشهري</span><input class="input" type="number" id="gFee" value="${Number(g.monthly_fee || 0)}"></label>
        <label class="f flex-1"><span>سعة المجموعة</span><input class="input" type="number" id="gCap" value="${Number(g.capacity || 0)}"></label></div>
      </div>
      <div class="modal-foot"><button class="btn btn-primary" id="saveG">حفظ</button><button class="btn" data-close>إلغاء</button>${isNew ? '' : '<span class="spacer"></span><button class="btn btn-danger" id="delG">حذف</button>'}</div>`);
    m.querySelectorAll('#gDays .chip').forEach(c => c.onclick = () => { const cb = c.querySelector('input'); cb.checked = !cb.checked; c.classList.toggle('on', cb.checked); });
    m.querySelector('#saveG').onclick = async () => {
      const payload = {
        tenant_id: S.tenant.id, name: m.querySelector('#gName').value.trim(),
        subject_id: m.querySelector('#gSub').value || null, year_id: m.querySelector('#gYear').value || null,
        teacher_id: m.querySelector('#gTeacher').value || null, room_id: m.querySelector('#gRoom').value || null,
        days: [...m.querySelectorAll('#gDays input:checked')].map(i => i.value),
        time_from: m.querySelector('#gFrom').value, time_to: m.querySelector('#gTo').value,
        monthly_fee: Number(m.querySelector('#gFee').value || 0), capacity: Number(m.querySelector('#gCap').value || 0)
      };
      if (!payload.name) return toast('اكتب اسم المجموعة', 'bad');
      try {
        if (isNew) await must(db.from('groups').insert(payload));
        else await must(db.from('groups').update(payload).eq('id', g.id));
        closeModal(); await loadRefs(true); await viewGroups(); toast('تم الحفظ', 'ok');
      } catch (e) { toast(e.message || 'حصل خطأ', 'bad'); }
    };
    const del = m.querySelector('#gDel');
    const delBtn = m.querySelector('#delG');
    if (delBtn) delBtn.onclick = async () => {
      if (!await confirmBox('حذف المجموعة', 'هتتحذف المجموعة وارتباطاتها. متأكد؟')) return;
      try { await must(db.from('groups').delete().eq('id', g.id)); closeModal(); await loadRefs(true); await viewGroups(); }
      catch (e) { toast(e.message, 'bad'); }
    };
  }
}

/* ============================================================
   Attendance
   ============================================================ */
let ATT = { group: '', date: todayISO(), marks: {} };
async function ensureSession(groupId, date) {
  const g = byId(S.refs.groups, groupId);
  const rows = await must(db.from('sessions').upsert({ tenant_id: S.tenant.id, group_id: groupId, session_date: date, time_from: g?.time_from || null, time_to: g?.time_to || null, room_id: g?.room_id || null }, { onConflict: 'group_id,session_date' }).select().single());
  return rows;
}
async function viewAttendance() {
  const refs = await loadRefs();
  const qg = (location.hash.split('?g=')[1] || '').split('&')[0];
  if (qg) ATT.group = qg;
  if (!ATT.group && refs.groups.length) ATT.group = refs.groups[0].id;
  $('#view').innerHTML = `
  <div class="card card-pad mb">
    <div class="row">
      <label class="f flex-1" style="margin:0"><span>المجموعة</span><select class="input" id="attGroup">${refs.groups.map(g => `<option value="${g.id}" ${g.id === ATT.group ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</select></label>
      <label class="f" style="margin:0;width:170px"><span>التاريخ</span><input class="input" type="date" id="attDate" value="${ATT.date}"></label>
      <button class="btn" id="allPresent">${ic('check')} الكل حاضر</button>
      <button class="btn" id="expAtt">${ic('down')} تصدير</button>
      <button class="btn btn-primary" id="saveAtt">حفظ الحضور</button>
    </div>
  </div>
  <div class="card"><div class="card-head"><h2 id="attTitle">الحضور</h2><span class="hint" id="attCount"></span></div><div id="attList"><div class="empty">جار التحميل…</div></div></div>
  <div id="waBox" class="mt"></div>`;
  $('#attGroup').onchange = e => { ATT.group = e.target.value; loadAtt(); };
  $('#attDate').onchange = e => { ATT.date = e.target.value; loadAtt(); };
  $('#allPresent').onclick = () => { $$('#attList .att-row').forEach(r => setMark(r.dataset.sid, 'present')); };
  $('#expAtt').onclick = () => {
    const g = byId(refs.groups, ATT.group);
    const studs = studentsOfGroup(ATT.group);
    if (!studs.length) return toast('مفيش طلاب في المجموعة', 'bad');
    const L = { present: 'حاضر', late: 'متأخر', absent: 'غايب' };
    XL.save('attendance-' + (g ? g.name : 'group') + '-' + ATT.date + '.xlsx', [{
      name: 'الحضور',
      header: ['الطالب', 'الكود', 'المجموعة', 'التاريخ', 'الحالة'],
      rows: studs.map(s => [s.name, s.code, g ? g.name : '', ATT.date, L[ATT.marks[s.id]] || 'لم يسجل'])
    }]);
    toast('تم التصدير', 'ok');
  };
  $('#saveAtt').onclick = saveAtt;
  await loadAtt();

  async function loadAtt() {
    if (!ATT.group) { $('#attList').innerHTML = '<div class="empty">مفيش مجموعات لسه</div>'; return; }
    const g = byId(refs.groups, ATT.group);
    $('#attTitle').textContent = 'حضور ' + (g?.name || '');
    const studs = studentsOfGroup(ATT.group);
    const sess = await must(db.from('sessions').select('*').eq('group_id', ATT.group).eq('session_date', ATT.date).limit(1));
    let marks = {};
    if (sess.length) {
      const rows = await must(db.from('attendance').select('*').eq('session_id', sess[0].id));
      rows.forEach(r => marks[r.student_id] = r.status);
    }
    ATT.marks = marks;
    $('#attCount').textContent = studs.length + ' طالب';
    $('#attList').innerHTML = studs.length ? studs.map(s => `
      <div class="att-row" data-sid="${s.id}">
        <div class="att-name"><b>${esc(s.name)}</b><span>${esc(s.code)}</span></div>
        <div class="att-btns">
          <button data-s="present" class="${marks[s.id] === 'present' ? 'on' : ''}">حاضر</button>
          <button data-s="late" class="${marks[s.id] === 'late' ? 'on' : ''}">متأخر</button>
          <button data-s="absent" class="${marks[s.id] === 'absent' ? 'on' : ''}">غايب</button>
        </div>
      </div>`).join('') : '<div class="empty">مفيش طلاب في المجموعة دي. ضيف طلاب من صفحة الطلاب.</div>';
    $$('#attList .att-btns button').forEach(b => b.onclick = e => {
      const row = e.target.closest('.att-row');
      setMark(row.dataset.sid, e.target.dataset.s);
    });
  }
  function setMark(sid, st) {
    ATT.marks[sid] = st;
    const row = $('#attList .att-row[data-sid="' + sid + '"]');
    if (!row) return;
    row.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.s === st));
  }
  async function saveAtt() {
    if (!ATT.group) return;
    const btn = $('#saveAtt'); btn.disabled = true;
    try {
      const sess = await ensureSession(ATT.group, ATT.date);
      const studs = studentsOfGroup(ATT.group);
      const rows = studs.filter(s => ATT.marks[s.id]).map(s => ({ tenant_id: S.tenant.id, session_id: sess.id, student_id: s.id, status: ATT.marks[s.id], marked_by: S.user.id }));
      if (rows.length) await must(db.from('attendance').upsert(rows, { onConflict: 'session_id,student_id' }));
      toast('تم حفظ الحضور', 'ok');
      await loadAtt();
      showWa();
    } catch (e) { toast(e.message || 'حصل خطأ', 'bad'); }
    btn.disabled = false;
  }
  function showWa() {
    const g = byId(refs.groups, ATT.group);
    const absent = studentsOfGroup(ATT.group).filter(s => ATT.marks[s.id] === 'absent');
    const late = studentsOfGroup(ATT.group).filter(s => ATT.marks[s.id] === 'late');
    const tplAbs = S.settings?.absence_template, tplLate = S.settings?.late_template;
    const mkRow = (s, kind) => {
      const msg = fillTpl(kind === 'absent' ? tplAbs : tplLate, { student: s.name, group: g?.name || '', date: fmtDate(ATT.date), center_phone: S.settings?.phone || '' });
      return `<div class="flex" style="padding:8px 0;border-bottom:1px solid #f1f5fb"><div class="flex-1"><b>${esc(s.name)}</b><div class="t-sub">${kind === 'absent' ? 'غايب' : 'متأخر'} · ${esc(s.parent_phone || 'مفيش رقم')}</div></div>${s.parent_phone ? `<a class="btn btn-sm btn-primary" target="_blank" rel="noopener" href="${waLink(s.parent_phone, msg)}">${ic('wa')} واتساب</a>` : ''}</div>`;
    };
    const html = (absent.length || late.length) ? `<div class="card"><div class="card-head"><h2>رسائل ولي الأمر</h2><span class="hint">اضغط لفتح واتساب برسالة جاهزة</span></div><div class="card-pad">${absent.map(s => mkRow(s, 'absent')).join('')}${late.map(s => mkRow(s, 'late')).join('')}</div></div>` : '';
    $('#waBox').innerHTML = html;
  }
}

/* ============================================================
   QR scan
   ============================================================ */
let SCAN = null;
function stopScan() { if (SCAN) { try { SCAN.stop().then(() => SCAN.clear()).catch(() => {}); } catch (e) {} SCAN = null; } }
async function viewQr() {
  const refs = await loadRefs();
  if (!ATT.group && refs.groups.length) ATT.group = refs.groups[0].id;
  $('#view').innerHTML = `
  <div class="card card-pad mb">
    <div class="row">
      <label class="f flex-1" style="margin:0"><span>المجموعة</span><select class="input" id="qrGroup">${refs.groups.map(g => `<option value="${g.id}" ${g.id === ATT.group ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</select></label>
      <label class="f" style="margin:0;width:170px"><span>التاريخ</span><input class="input" type="date" id="qrDate" value="${ATT.date}"></label>
      <button class="btn btn-primary" id="startScan">${ic('qr')} تشغيل الكاميرا</button>
      <button class="btn" id="stopScan">إيقاف</button>
    </div>
    <div class="small muted mt-s">وجّه كاميرا الموبايل على كارت الطالب. أول مسح يسجّل حاضر، ولو اتأخر عن ${S.settings?.late_after_minutes || 10} دقيقة من بداية الحصة يتسجّل متأخر.</div>
  </div>
  <div class="grid g2">
    <div class="card card-pad"><div id="reader" class="qr-reader"></div></div>
    <div class="card"><div class="card-head"><h2>اللي اتمسح</h2><span class="hint" id="scanCount">0</span></div><div id="scanList" class="card-pad"><div class="muted small">لسه مفيش مسح</div></div></div>
  </div>`;
  const scanned = [];
  $('#qrGroup').onchange = e => { ATT.group = e.target.value; };
  $('#qrDate').onchange = e => { ATT.date = e.target.value; };
  $('#stopScan').onclick = () => { stopScan(); toast('تم إيقاف الكاميرا'); };
  $('#startScan').onclick = async () => {
    stopScan();
    if (!window.Html5Qrcode) return toast('مكتبة الماسح مش متاحة، جرب تحديث الصفحة', 'bad');
    try {
      SCAN = new Html5Qrcode('reader');
      await SCAN.start({ facingMode: 'environment' }, { fps: 10, qrbox: { width: 240, height: 240 } }, async (code) => {
        if (scanned.some(x => x.code === code)) return;
        const st = (S.refs.students || []).find(s => String(s.code).trim() === String(code).trim());
        if (!st) { toast('كارت مش معروف', 'bad'); return; }
        const g = byId(S.refs.groups, ATT.group);
        const now = new Date();
        let status = 'present';
        if (g?.time_from) {
          const [h, m] = g.time_from.split(':').map(Number);
          const start = new Date(); start.setHours(h, m, 0, 0);
          if ((now - start) / 60000 > (S.settings?.late_after_minutes || 10)) status = 'late';
        }
        try {
          const sess = await ensureSession(ATT.group, ATT.date);
          await must(db.from('attendance').upsert({ tenant_id: S.tenant.id, session_id: sess.id, student_id: st.id, status, marked_by: S.user.id }, { onConflict: 'session_id,student_id' }));
          scanned.unshift({ code, name: st.name, status, at: now });
          renderScan();
          toast(st.name + ' — ' + (status === 'present' ? 'حاضر' : 'متأخر'), 'ok');
          if (navigator.vibrate) navigator.vibrate(60);
        } catch (e) { toast(e.message || 'حصل خطأ', 'bad'); }
      }, () => {});
    } catch (e) { toast('تعذر تشغيل الكاميرا: ' + (e.message || e), 'bad'); }
  };
  function renderScan() {
    $('#scanCount').textContent = scanned.length;
    $('#scanList').innerHTML = scanned.length ? scanned.map(x => `<div class="flex" style="padding:7px 0;border-bottom:1px solid #f1f5fb"><div class="flex-1"><b>${esc(x.name)}</b><div class="t-sub">${x.at.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}</div></div><span class="badge ${x.status === 'present' ? 'ok' : 'warn'}">${x.status === 'present' ? 'حاضر' : 'متأخر'}</span></div>`).join('') : '<div class="muted small">لسه مفيش مسح</div>';
  }
}

/* ============================================================
   Payments
   ============================================================ */
function payStatus(p) {
  const total = Number(p.amount || 0) - Number(p.discount || 0);
  const paid = Number(p.paid || 0);
  if (total > 0 && paid >= total) return { k: 'paid', t: 'مدفوع', c: 'ok' };
  if (paid > 0) return { k: 'partial', t: 'جزئي', c: 'warn' };
  if (p.due_date && daysBetween(p.due_date, todayISO()) > 0) return { k: 'late', t: 'متأخر', c: 'bad' };
  return { k: 'pending', t: 'مستحق', c: '' };
}
async function viewPayments() {
  const refs = await loadRefs();
  let period = monthKey(), statusF = '', q = '';
  $('#view').innerHTML = `
  <div class="flex mb" style="flex-wrap:wrap">
    <input class="input" type="month" id="pPeriod" value="${period}" style="max-width:180px">
    <select class="input" id="pStatus" style="max-width:170px"><option value="">كل الحالات</option><option value="pending">مستحق</option><option value="partial">جزئي</option><option value="late">متأخر</option><option value="paid">مدفوع</option></select>
    <input class="input" id="pSearch" placeholder="ابحث باسم الطالب" style="max-width:220px">
    <div class="spacer"></div>
    ${can('payments') ? `<button class="btn btn-primary" id="addPay">${ic('plus')} دفعة جديدة</button>` : ''}
    ${can('payments') ? `<button class="btn" id="impPay">${ic('down')} استيراد Excel</button>` : ''}
    <button class="btn" id="expPay">${ic('down')} تصدير Excel</button>
  </div>
  <div class="card"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>الطالب</th><th>الشهر</th><th>المطلوب</th><th>خصم</th><th>مدفوع</th><th>المتبقي</th><th>الحالة</th><th></th></tr></thead><tbody id="payBody"></tbody></table></div></div>
  <div class="grid g3 mt" id="payTotals"></div>`;
  $('#pPeriod').onchange = e => { period = e.target.value || monthKey(); load(); };
  $('#pStatus').onchange = e => { statusF = e.target.value; load(); };
  $('#pSearch').oninput = e => { q = e.target.value; load(); };
  $('#addPay').onclick = () => payForm();
  $('#expPay').onclick = () => {
    if (!payRows.length) return toast('مفيش دفعات في الشهر ده', 'bad');
    XL.save('payments-' + period + '.xlsx', [{
      name: 'المدفوعات',
      header: ['الطالب', 'الكود', 'المجموعة', 'الشهر', 'المطلوب', 'خصم', 'مدفوع', 'المتبقي', 'الحالة', 'طريقة الدفع', 'الإيصال', 'تاريخ الاستحقاق', 'تاريخ الدفع'],
      rows: payRows.map(p => {
        const st = payStatus(p);
        const rem = Math.max(0, Number(p.amount || 0) - Number(p.discount || 0) - Number(p.paid || 0));
        const s0 = byId(S.refs.students, p.student_id);
        return [s0 ? s0.name : '', s0 ? s0.code : '', gName(p.group_id), periodLabel(p.period), Number(p.amount || 0), Number(p.discount || 0), Number(p.paid || 0), rem, st.t, p.method === 'cash' ? 'كاش' : (p.method || ''), p.receipt_no || '', p.due_date || '', p.created_at ? String(p.created_at).slice(0, 10) : ''];
      })
    }]);
    toast('تم تصدير ' + payRows.length + ' دفعة', 'ok');
  };
  $('#impPay') && ($('#impPay').onclick = () => pickSheet(rows => importPayments(rows)));
  function importPayments(rows) {
    rows = (rows || []).filter(r => r && r.some(x => String(x == null ? '' : x).trim() !== ''));
    if (rows.length < 2) return toast('الملف فاضي', 'bad');
    const hdr = rows[0].map(h => String(h == null ? '' : h).trim().toLowerCase());
    const find = names => hdr.findIndex(h => names.some(a => h === a.toLowerCase()));
    const iName = find(['الطالب', 'اسم الطالب', 'name', 'student']);
    const iCode = find(['الكود', 'كود الطالب', 'code']);
    const iPeriod = find(['الشهر', 'period']);
    const iAmt = find(['المطلوب', 'المبلغ', 'amount']);
    const iDisc = find(['خصم', 'discount']);
    const iPaid = find(['مدفوع', 'المدفوع', 'paid']);
    const iMethod = find(['طريقة الدفع', 'method']);
    const iRec = find(['الإيصال', 'رقم الإيصال', 'receipt_no', 'receipt']);
    const iDue = find(['تاريخ الاستحقاق', 'الاستحقاق', 'due_date', 'due']);
    if (iName < 0 && iCode < 0) return toast('لازم عمود "الطالب" أو "الكود"', 'bad');
    if (iAmt < 0) return toast('لازم عمود "المطلوب"', 'bad');
    const studs = (S.refs && S.refs.students) || [];
    const good = [], bad = [];
    rows.slice(1).forEach((r, idx) => {
      const line = idx + 2;
      const g = i => (i >= 0 ? String(r[i] == null ? '' : r[i]).trim() : '');
      const nm = g(iName), code = g(iCode);
      let st = code ? studs.find(s => String(s.code).toLowerCase() === code.toLowerCase()) : null;
      if (!st && nm) st = studs.find(s => String(s.name).trim() === nm);
      if (!st) return bad.push([line, nm || code, 'الطالب مش موجود في السنتر']);
      const amount = numCell(g(iAmt));
      if (!isFinite(amount) || amount <= 0) return bad.push([line, nm || code, 'المبلغ مش رقم صحيح']);
      let period = g(iPeriod);
      const pm = period.match(/(\d{4})[-\/](\d{1,2})/);
      if (pm) period = pm[1] + '-' + String(pm[2]).padStart(2, '0');
      if (!/^\d{4}-\d{2}$/.test(period)) period = monthKey();
      good.push({
        tenant_id: S.tenant.id, student_id: st.id, group_id: null, period,
        amount, discount: isFinite(numCell(g(iDisc))) ? Math.max(0, numCell(g(iDisc))) : 0,
        paid: isFinite(numCell(g(iPaid))) ? Math.max(0, numCell(g(iPaid))) : 0,
        method: g(iMethod) || 'cash', receipt_no: g(iRec) || null,
        due_date: dateCell(g(iDue)) || null, created_by: S.user.id
      });
    });
    const m = modal(`
      <div class="modal-head"><h3>استيراد مدفوعات</h3><button class="x" data-close>×</button></div>
      <div class="modal-body">
        <div class="grid g2 mb">
          <div class="stat green"><div class="ico">${ic('check')}</div><div><div class="k">صفوف سليمة</div><div class="v">${good.length}</div></div></div>
          <div class="stat red"><div class="ico">${ic('down')}</div><div><div class="k">صفوف فيها مشكلة</div><div class="v">${bad.length}</div></div></div>
        </div>
        ${good.length ? `<div class="tbl-wrap" style="max-height:200px;overflow:auto"><table class="tbl"><thead><tr><th>الطالب</th><th>الشهر</th><th>المطلوب</th><th>مدفوع</th></tr></thead><tbody>${good.slice(0, 30).map(x => { const st = byId(studs, x.student_id); return `<tr><td>${esc(st ? st.name : '')}</td><td class="small">${esc(x.period)}</td><td>${money(x.amount)}</td><td>${money(x.paid)}</td></tr>`; }).join('')}</tbody></table></div>` : '<div class="empty">مفيش صفوف سليمة في الملف</div>'}
        ${good.length > 30 ? '<p class="small muted mt-s">… و' + (good.length - 30) + ' كمان</p>' : ''}
        ${bad.length ? `<div class="small" style="color:#dc2626;margin:12px 0 6px">الصفوف دي مش هتتستورد:</div><div class="tbl-wrap" style="max-height:150px;overflow:auto"><table class="tbl"><thead><tr><th>سطر</th><th>الطالب</th><th>المشكلة</th></tr></thead><tbody>${bad.map(b => `<tr><td>${b[0]}</td><td class="small">${esc(b[1] || '')}</td><td class="small" style="color:#dc2626">${esc(b[2])}</td></tr>`).join('')}</tbody></table></div>` : ''}
      </div>
      <div class="modal-foot">${good.length ? `<button class="btn btn-primary" id="impPayGo">استورد ${good.length} صف</button>` : ''}<button class="btn" data-close>إلغاء</button></div>`, { wide: true });
    if (!good.length) return;
    m.querySelector('#impPayGo').onclick = async () => {
      const btn = m.querySelector('#impPayGo'); btn.disabled = true; btn.textContent = '...';
      try {
        for (let i = 0; i < good.length; i += 200) await must(db.from('payments').insert(good.slice(i, i + 200)));
        await log('استيراد مدفوعات', good.length + ' دفعة من ملف Excel');
        closeModal(); await load();
        toast('تم استيراد ' + good.length + ' دفعة', 'ok');
      } catch (e) { toast(e.message || 'حصل خطأ', 'bad'); btn.disabled = false; btn.textContent = 'استورد'; }
    };
  }
  $('#payBody').onclick = e => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    const p = payRows.find(x => x.id === b.dataset.id);
    if (b.dataset.act === 'pay') payForm(p);
    if (b.dataset.act === 'receipt') receipt(p);
    if (b.dataset.act === 'del') delPay(p);
  };
  let payRows = [];
  async function load() {
    const rows = await must(db.from('payments').select('*').eq('period', period).order('created_at', { ascending: false }));
    payRows = rows.filter(p => {
      const st = payStatus(p).k;
      if (statusF && st !== statusF) return false;
      if (q && !sName(p.student_id).toLowerCase().includes(q.toLowerCase())) return false;
      return true;
    });
    $('#payBody').innerHTML = payRows.length ? payRows.map(p => {
      const st = payStatus(p);
      const rem = Math.max(0, Number(p.amount || 0) - Number(p.discount || 0) - Number(p.paid || 0));
      return `<tr>
        <td><div class="t-name">${esc(sName(p.student_id))}</div><div class="t-sub">${esc(gName(p.group_id))}</div></td>
        <td class="small">${esc(periodLabel(p.period))}</td>
        <td>${money(p.amount)}</td>
        <td>${Number(p.discount) ? money(p.discount) : '—'}</td>
        <td><b>${money(p.paid)}</b></td>
        <td>${rem ? '<span class="badge bad">' + money(rem) + '</span>' : '—'}</td>
        <td><span class="badge ${st.c}">${st.t}</span></td>
        <td style="white-space:nowrap">
          <button class="btn btn-sm" data-act="pay" data-id="${p.id}">تحصيل</button>
          <button class="btn btn-sm" data-act="receipt" data-id="${p.id}">${ic('print')}</button>
          ${isAdmin() ? `<button class="btn btn-sm btn-danger" data-act="del" data-id="${p.id}">${ic('trash')}</button>` : ''}
        </td></tr>`;
    }).join('') : '<tr><td colspan="8" class="empty">مفيش دفعات في الشهر ده</td></tr>';
    const total = payRows.reduce((a, p) => a + Number(p.amount || 0) - Number(p.discount || 0), 0);
    const paid = payRows.reduce((a, p) => a + Number(p.paid || 0), 0);
    $('#payTotals').innerHTML = `
      <div class="stat"><div class="ico">${ic('wallet')}</div><div><div class="k">المطلوب</div><div class="v">${money(total)}</div></div></div>
      <div class="stat green"><div class="ico">${ic('cash')}</div><div><div class="k">المتحصل</div><div class="v">${money(paid)}</div></div></div>
      <div class="stat red"><div class="ico">${ic('down')}</div><div><div class="k">المتبقي</div><div class="v">${money(total - paid)}</div></div></div>`;
  }
  function receipt(p) {
    const s = byId(refs.students, p.student_id);
    const html = `<div class="receipt">
      <div style="text-align:center;margin-bottom:10px">
        ${S.settings?.logo_url ? '<img src="' + esc(S.settings.logo_url) + '" alt="" style="height:52px;max-width:160px;object-fit:contain;margin-bottom:6px">' : ''}
        <div style="font-weight:800;font-size:18px">${esc(S.settings?.center_name || S.tenant?.name || '')}</div>
        <div style="font-size:12px;color:#64748b">${esc(S.settings?.phone || '')} ${esc(S.settings?.address || '')}</div></div>
      <div style="border-top:1px dashed #cbd5e1;border-bottom:1px dashed #cbd5e1;padding:8px 0;margin-bottom:10px;text-align:center;font-weight:800">إيصال دفع</div>
      <div style="display:flex;justify-content:space-between;margin:4px 0"><span>الطالب</span><b>${esc(s?.name || '')}</b></div>
      <div style="display:flex;justify-content:space-between;margin:4px 0"><span>المجموعة</span><b>${esc(gName(p.group_id))}</b></div>
      <div style="display:flex;justify-content:space-between;margin:4px 0"><span>عن شهر</span><b>${esc(periodLabel(p.period))}</b></div>
      <div style="display:flex;justify-content:space-between;margin:4px 0"><span>المطلوب</span><b>${money(p.amount)}</b></div>
      <div style="display:flex;justify-content:space-between;margin:4px 0"><span>خصم</span><b>${money(p.discount)}</b></div>
      <div style="display:flex;justify-content:space-between;margin:6px 0;font-size:16px"><span>المدفوع</span><b>${money(p.paid)} ${currency()}</b></div>
      <div style="display:flex;justify-content:space-between;margin:4px 0"><span>المتبقي</span><b>${money(Math.max(0, p.amount - p.discount - p.paid))}</b></div>
      <div style="display:flex;justify-content:space-between;margin:4px 0;color:#64748b;font-size:12px"><span>التاريخ</span><b>${fmtDate((p.created_at || '').slice(0, 10))}</b></div>
      <div style="text-align:center;margin-top:12px;font-size:11px;color:#94a3b8">شكرًا لتعاملكم معنا</div>
    </div>`;
    printHtml(html);
  }
  async function delPay(p) {
    if (!await confirmBox('حذف الدفعة', 'هتتحذف الدفعة نهائي. متأكد؟')) return;
    try { await must(db.from('payments').delete().eq('id', p.id)); await load(); toast('تم الحذف', 'ok'); } catch (e) { toast(e.message, 'bad'); }
  }
  function payForm(p) {
    const isNew = !p;
    p = p || { id: '', student_id: '', group_id: '', period: period, amount: 0, discount: 0, paid: 0, due_date: todayISO().slice(0, 8) + '10', method: 'cash' };
    const studs = refs.students;
    const m = modal(`
      <div class="modal-head"><h3>${isNew ? 'دفعة جديدة' : 'تحصيل / تعديل دفعة'}</h3><button class="x" data-close>×</button></div>
      <div class="modal-body">
        <label class="f"><span>الطالب</span><select class="input" id="pyStudent"><option value="">اختر الطالب</option>${studs.map(s => `<option value="${s.id}" ${p.student_id === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>
        <div class="row"><label class="f flex-1"><span>المجموعة</span><select class="input" id="pyGroup"><option value="">—</option>${refs.groups.map(g => `<option value="${g.id}" ${p.group_id === g.id ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</select></label>
        <label class="f" style="width:160px"><span>الشهر</span><input class="input" type="month" id="pyPeriod" value="${esc(p.period || period)}"></label></div>
        <div class="row"><label class="f flex-1"><span>المطلوب</span><input class="input" type="number" id="pyAmount" value="${Number(p.amount || 0)}"></label>
        <label class="f flex-1"><span>خصم</span><input class="input" type="number" id="pyDiscount" value="${Number(p.discount || 0)}"></label>
        <label class="f flex-1"><span>المدفوع</span><input class="input" type="number" id="pyPaid" value="${Number(p.paid || 0)}"></label></div>
        <div class="row"><label class="f flex-1"><span>آخر يوم للدفع</span><input class="input" type="date" id="pyDue" value="${esc(p.due_date || '')}"></label>
        <label class="f flex-1"><span>طريقة الدفع</span><select class="input" id="pyMethod"><option value="cash" ${p.method === 'cash' ? 'selected' : ''}>كاش</option><option value="vodafone" ${p.method === 'vodafone' ? 'selected' : ''}>فودافون كاش</option><option value="instapay" ${p.method === 'instapay' ? 'selected' : ''}>إنستاباي</option><option value="bank" ${p.method === 'bank' ? 'selected' : ''}>تحويل بنكي</option></select></label></div>
      </div>
      <div class="modal-foot"><button class="btn btn-primary" id="savePay">حفظ</button><button class="btn" data-close>إلغاء</button></div>`);
    m.querySelector('#pyStudent').onchange = e => {
      const sid = e.target.value;
      const gs = groupsOfStudent(sid);
      if (gs.length && !m.querySelector('#pyGroup').value) {
        m.querySelector('#pyGroup').value = gs[0].id;
        if (!Number(m.querySelector('#pyAmount').value)) m.querySelector('#pyAmount').value = Number(gs[0].monthly_fee || 0);
      }
    };
    m.querySelector('#savePay').onclick = async () => {
      const sid = m.querySelector('#pyStudent').value;
      if (!sid) return toast('اختر الطالب', 'bad');
      const payload = {
        tenant_id: S.tenant.id, student_id: sid, group_id: m.querySelector('#pyGroup').value || null,
        period: m.querySelector('#pyPeriod').value || period, amount: Number(m.querySelector('#pyAmount').value || 0),
        discount: Number(m.querySelector('#pyDiscount').value || 0), paid: Number(m.querySelector('#pyPaid').value || 0),
        due_date: m.querySelector('#pyDue').value || null, method: m.querySelector('#pyMethod').value,
        created_by: S.user.id
      };
      try {
        if (isNew) await must(db.from('payments').insert(payload));
        else await must(db.from('payments').update(payload).eq('id', p.id));
        closeModal(); await load(); toast('تم الحفظ', 'ok');
        log(isNew ? 'إضافة دفعة' : 'تعديل دفعة', sName(sid) + ' - ' + money(payload.paid));
      } catch (e) { toast(e.message || 'حصل خطأ', 'bad'); }
    };
  }
  await load();
}

/* ============================================================
   Expenses
   ============================================================ */
async function viewExpenses() {
  const refs = await loadRefs();
  const from = monthKey() + '-01', to = todayISO();
  let f = from, t = to;
  $('#view').innerHTML = `
  <div class="flex mb" style="flex-wrap:wrap">
    <input class="input" type="date" id="exFrom" value="${f}" style="max-width:170px">
    <input class="input" type="date" id="exTo" value="${t}" style="max-width:170px">
    <div class="spacer"></div>
    ${can('expenses') ? `<button class="btn btn-primary" id="addEx">${ic('plus')} مصروف</button>` : ''}
    ${can('expenses') ? `<button class="btn" id="impEx">${ic('down')} استيراد Excel</button>` : ''}
    <button class="btn" id="expEx">${ic('down')} تصدير Excel</button>
  </div>
  <div class="card"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>البند</th><th>التصنيف</th><th>المبلغ</th><th>التاريخ</th><th>ملاحظة</th><th></th></tr></thead><tbody id="exBody"></tbody></table></div></div>
  <div class="grid g2 mt" id="exTotal"></div>`;
  $('#exFrom').onchange = e => { f = e.target.value; load(); };
  $('#exTo').onchange = e => { t = e.target.value; load(); };
  $('#addEx').onclick = () => exForm();
  $('#expEx').onclick = () => {
    if (!lastEx.length) return toast('مفيش مصروفات في الفترة دي', 'bad');
    XL.save('expenses-' + f + '_' + t + '.xlsx', [{
      name: 'المصروفات',
      header: ['البند', 'التصنيف', 'المبلغ', 'التاريخ', 'ملاحظة'],
      rows: lastEx.map(x => [x.note || x.category, x.category, Number(x.amount || 0), x.expense_date, x.note || ''])
    }]);
  };
  $('#impEx') && ($('#impEx').onclick = () => pickSheet(rows => importExpenses(rows)));
  function importExpenses(rows) {
    rows = (rows || []).filter(r => r && r.some(x => String(x == null ? '' : x).trim() !== ''));
    if (rows.length < 2) return toast('الملف فاضي', 'bad');
    const hdr = rows[0].map(h => String(h == null ? '' : h).trim().toLowerCase());
    const find = names => hdr.findIndex(h => names.some(a => h === a.toLowerCase()));
    const iCat = find(['التصنيف', 'البند', 'category']);
    const iAmt = find(['المبلغ', 'amount']);
    const iDate = find(['التاريخ', 'date', 'expense_date']);
    const iNote = find(['ملاحظة', 'notes', 'note', 'البيان']);
    if (iAmt < 0) return toast('لازم عمود "المبلغ"', 'bad');
    const cats = ['إيجار', 'كهرباء ومياه', 'صيانة', 'طباعة ومستلزمات', 'مواصلات', 'تسويق', 'أخرى'];
    const good = [], bad = [];
    rows.slice(1).forEach((r, idx) => {
      const line = idx + 2;
      const g = i => (i >= 0 ? String(r[i] == null ? '' : r[i]).trim() : '');
      const amount = numCell(g(iAmt));
      if (!isFinite(amount) || amount <= 0) return bad.push([line, g(iNote) || g(iCat), 'المبلغ مش رقم صحيح']);
      const d = dateCell(g(iDate)) || todayISO();
      const cat = cats.includes(g(iCat)) ? g(iCat) : (g(iCat) || 'أخرى');
      good.push({ tenant_id: S.tenant.id, category: cat, amount, expense_date: d, note: g(iNote) || cat, created_by: S.user.id });
    });
    const m = modal(`
      <div class="modal-head"><h3>استيراد مصروفات</h3><button class="x" data-close>×</button></div>
      <div class="modal-body">
        <div class="grid g2 mb">
          <div class="stat green"><div class="ico">${ic('check')}</div><div><div class="k">صفوف سليمة</div><div class="v">${good.length}</div></div></div>
          <div class="stat red"><div class="ico">${ic('down')}</div><div><div class="k">صفوف فيها مشكلة</div><div class="v">${bad.length}</div></div></div>
        </div>
        ${good.length ? `<div class="tbl-wrap" style="max-height:200px;overflow:auto"><table class="tbl"><thead><tr><th>البند</th><th>التصنيف</th><th>المبلغ</th><th>التاريخ</th></tr></thead><tbody>${good.slice(0, 30).map(x => `<tr><td class="small">${esc(x.note)}</td><td class="small">${esc(x.category)}</td><td>${money(x.amount)}</td><td class="small">${esc(x.expense_date)}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">مفيش صفوف سليمة في الملف</div>'}
        ${bad.length ? `<div class="small" style="color:#dc2626;margin:12px 0 6px">الصفوف دي مش هتتستورد:</div><div class="tbl-wrap" style="max-height:150px;overflow:auto"><table class="tbl"><thead><tr><th>سطر</th><th>البند</th><th>المشكلة</th></tr></thead><tbody>${bad.map(b => `<tr><td>${b[0]}</td><td class="small">${esc(b[1] || '')}</td><td class="small" style="color:#dc2626">${esc(b[2])}</td></tr>`).join('')}</tbody></table></div>` : ''}
      </div>
      <div class="modal-foot">${good.length ? `<button class="btn btn-primary" id="impExGo">استورد ${good.length} صف</button>` : ''}<button class="btn" data-close>إلغاء</button></div>`, { wide: true });
    if (!good.length) return;
    m.querySelector('#impExGo').onclick = async () => {
      const btn = m.querySelector('#impExGo'); btn.disabled = true; btn.textContent = '...';
      try {
        for (let i = 0; i < good.length; i += 200) await must(db.from('expenses').insert(good.slice(i, i + 200)));
        await log('استيراد مصروفات', good.length + ' مصروف من ملف Excel');
        closeModal(); await load();
        toast('تم استيراد ' + good.length + ' مصروف', 'ok');
      } catch (e) { toast(e.message || 'حصل خطأ', 'bad'); btn.disabled = false; btn.textContent = 'استورد'; }
    };
  }
  $('#exBody').onclick = e => {
    const b = e.target.closest('button[data-del]');
    if (b) delEx(b.dataset.del);
  };
  let lastEx = [];
  async function load() {
    const rows = await must(db.from('expenses').select('*').gte('expense_date', f).lte('expense_date', t).order('expense_date', { ascending: false }));
    lastEx = rows;
    $('#exBody').innerHTML = rows.length ? rows.map(x => `<tr>
      <td class="t-name">${esc(x.note || x.category)}</td><td><span class="badge">${esc(x.category)}</span></td>
      <td><b>${money(x.amount)}</b></td><td class="small">${fmtDate(x.expense_date)}</td><td class="small muted">${esc(x.note || '')}</td>
      <td>${isAdmin() ? `<button class="btn btn-sm btn-danger" data-del="${x.id}">${ic('trash')}</button>` : ''}</td></tr>`).join('') : '<tr><td colspan="6" class="empty">مفيش مصروفات في الفترة دي</td></tr>';
    const total = rows.reduce((a, x) => a + Number(x.amount || 0), 0);
    const cats = {};
    rows.forEach(x => { cats[x.category] = (cats[x.category] || 0) + Number(x.amount || 0); });
    $('#exTotal').innerHTML = `<div class="stat red"><div class="ico">${ic('down')}</div><div><div class="k">إجمالي المصروفات</div><div class="v">${money(total)} <small>${currency()}</small></div></div></div>
      <div class="card card-pad"><div class="small muted mb">حسب التصنيف</div>${Object.entries(cats).map(([k, v]) => `<div class="flex" style="padding:4px 0"><span>${esc(k)}</span><span class="spacer"></span><b>${money(v)}</b></div>`).join('') || '<span class="muted small">—</span>'}</div>`;
  }
  function exForm() {
    const m = modal(`
      <div class="modal-head"><h3>مصروف جديد</h3><button class="x" data-close>×</button></div>
      <div class="modal-body">
        <div class="row"><label class="f flex-1"><span>التصنيف</span><select class="input" id="exCat"><option>إيجار</option><option>كهرباء ومياه</option><option>صيانة</option><option>طباعة ومستلزمات</option><option>مواصلات</option><option>تسويق</option><option>أخرى</option></select></label>
        <label class="f flex-1"><span>المبلغ</span><input class="input" type="number" id="exAmt" value="0"></label></div>
        <label class="f"><span>التاريخ</span><input class="input" type="date" id="exDate" value="${todayISO()}"></label>
        <label class="f"><span>ملاحظة</span><input class="input" id="exNote" placeholder="تفاصيل المصروف"></label>
      </div>
      <div class="modal-foot"><button class="btn btn-primary" id="saveEx">حفظ</button><button class="btn" data-close>إلغاء</button></div>`);
    m.querySelector('#saveEx').onclick = async () => {
      try {
        await must(db.from('expenses').insert({ tenant_id: S.tenant.id, category: m.querySelector('#exCat').value, amount: Number(m.querySelector('#exAmt').value || 0), expense_date: m.querySelector('#exDate').value, note: m.querySelector('#exNote').value, created_by: S.user.id }));
        closeModal(); await load(); toast('تم الحفظ', 'ok');
      } catch (e) { toast(e.message, 'bad'); }
    };
  }
  async function delEx(id) {
    if (!await confirmBox('حذف المصروف', 'متأكد؟')) return;
    try { await must(db.from('expenses').delete().eq('id', id)); await load(); } catch (e) { toast(e.message, 'bad'); }
  }
  await load();
}

/* ============================================================
   Exams
   ============================================================ */
function gradeOf(pct) {
  if (pct >= 90) return { t: 'ممتاز', c: 'ok' };
  if (pct >= 80) return { t: 'جيد جدًا', c: 'ok' };
  if (pct >= 65) return { t: 'جيد', c: 'blue' };
  if (pct >= 50) return { t: 'مقبول', c: 'warn' };
  return { t: 'ضعيف', c: 'bad' };
}
async function viewExams() {
  const refs = await loadRefs();
  $('#view').innerHTML = `
  <div class="flex mb"><div class="spacer"></div><button class="btn" id="expExam">${ic('down')} تصدير Excel</button>${can('exams') ? `<button class="btn btn-primary" id="addExam">${ic('plus')} امتحان جديد</button>` : ''}</div>
  <div class="card"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>الامتحان</th><th>المجموعة</th><th>التاريخ</th><th>من</th><th>الحالة</th><th></th></tr></thead><tbody id="exBody"></tbody></table></div></div>`;
  $('#addExam').onclick = () => examForm();
  $('#expExam').onclick = async () => {
    const exams = await must(db.from('exams').select('*').order('exam_date', { ascending: false }));
    if (!exams.length) return toast('مفيش امتحانات لسه', 'bad');
    const scores = await must(db.from('exam_scores').select('*').in('exam_id', exams.map(x => x.id)));
    XL.save('exams-' + todayISO() + '.xlsx', [
      { name: 'الامتحانات', header: ['الامتحان', 'المجموعة', 'التاريخ', 'الدرجة من', 'عدد الدرجات'], rows: exams.map(x => [x.title, gName(x.group_id), x.exam_date, Number(x.max_score || 0), scores.filter(s => s.exam_id === x.id && s.score != null).length]) },
      { name: 'الدرجات', header: ['الامتحان', 'المجموعة', 'التاريخ', 'الطالب', 'الكود', 'الدرجة', 'من', 'النسبة %'], rows: scores.map(sc0 => {
          const ex = exams.find(x => x.id === sc0.exam_id);
          const st = byId(refs.students, sc0.student_id);
          const mx = Number(ex ? ex.max_score : 0) || 0;
          return [ex ? ex.title : '', gName(ex ? ex.group_id : null), ex ? ex.exam_date : '', st ? st.name : '', st ? st.code : '', sc0.score == null ? '' : Number(sc0.score), mx, sc0.score == null || !mx ? '' : Math.round(Number(sc0.score) / mx * 100)];
        }) }
    ]);
  };
  $('#exBody').onclick = e => {
    const b = e.target.closest('button[data-open]');
    if (b) scoresForm(b.dataset.open);
  };
  async function load() {
    const exams = await must(db.from('exams').select('*').order('exam_date', { ascending: false }));
    let scores = [];
    if (exams.length) scores = await must(db.from('exam_scores').select('*').in('exam_id', exams.map(e => e.id)));
    $('#exBody').innerHTML = exams.length ? exams.map(x => {
      const sc = scores.filter(s => s.exam_id === x.id && s.score != null);
      const avg = sc.length ? sc.reduce((a, s) => a + Number(s.score), 0) / sc.length : 0;
      return `<tr>
        <td class="t-name">${esc(x.title)}</td><td class="small">${esc(gName(x.group_id))}</td>
        <td class="small">${fmtDate(x.exam_date)}</td><td class="small">${money(x.max_score)}</td>
        <td>${sc.length ? `<span class="badge blue">${sc.length} درجة · متوسط ${money(avg.toFixed(1))}</span>` : '<span class="badge">لسه مفيش درجات</span>'}</td>
        <td><button class="btn btn-sm btn-primary" data-open="${x.id}">${ic('edit')} الدرجات</button></td></tr>`;
    }).join('') : '<tr><td colspan="6" class="empty">مفيش امتحانات لسه</td></tr>';
  }
  function examForm() {
    const m = modal(`
      <div class="modal-head"><h3>امتحان جديد</h3><button class="x" data-close>×</button></div>
      <div class="modal-body">
        <label class="f"><span>اسم الامتحان</span><input class="input" id="eTitle" placeholder="مثال: امتحان الوحدة الأولى"></label>
        <div class="row"><label class="f flex-1"><span>المجموعة</span><select class="input" id="eGroup">${refs.groups.map(g => `<option value="${g.id}">${esc(g.name)}</option>`).join('')}</select></label>
        <label class="f" style="width:160px"><span>التاريخ</span><input class="input" type="date" id="eDate" value="${todayISO()}"></label>
        <label class="f" style="width:120px"><span>الدرجة من</span><input class="input" type="number" id="eMax" value="20"></label></div>
      </div>
      <div class="modal-foot"><button class="btn btn-primary" id="saveExam">حفظ</button><button class="btn" data-close>إلغاء</button></div>`);
    m.querySelector('#saveExam').onclick = async () => {
      try {
        await must(db.from('exams').insert({ tenant_id: S.tenant.id, title: m.querySelector('#eTitle').value.trim() || 'امتحان', group_id: m.querySelector('#eGroup').value || null, exam_date: m.querySelector('#eDate').value, max_score: Number(m.querySelector('#eMax').value || 20) }));
        closeModal(); await load(); toast('تم', 'ok');
      } catch (e) { toast(e.message, 'bad'); }
    };
  }
  async function scoresForm(examId) {
    const exam = (await must(db.from('exams').select('*').eq('id', examId).single()));
    const studs = studentsOfGroup(exam.group_id);
    const existing = await must(db.from('exam_scores').select('*').eq('exam_id', examId));
    const map = {}; existing.forEach(x => map[x.student_id] = x.score);
    const m = modal(`
      <div class="modal-head"><h3>درجات: ${esc(exam.title)}</h3><button class="x" data-close>×</button></div>
      <div class="modal-body">
        <div class="small muted mb">الدرجة من ${money(exam.max_score)} — اكتب الدرجة وده يطلع التقدير لوحده.</div>
        ${studs.length ? studs.map(s => `<div class="flex" style="padding:6px 0;border-bottom:1px solid #f1f5fb"><div class="flex-1"><b>${esc(s.name)}</b></div>
          <input class="input" style="width:90px" type="number" step="0.5" data-sid="${s.id}" value="${map[s.id] != null ? map[s.id] : ''}" placeholder="—">
          <span class="badge" data-grade="${s.id}">—</span></div>`).join('') : '<div class="empty">مفيش طلاب في المجموعة</div>'}
      </div>
      <div class="modal-foot"><button class="btn btn-primary" id="saveScores">حفظ الدرجات</button><button class="btn" data-close>إلغاء</button></div>`, { wide: true });
    const upd = el => {
      const v = el.value;
      const g = m.querySelector('[data-grade="' + el.dataset.sid + '"]');
      if (v === '') { g.textContent = '—'; g.className = 'badge'; return; }
      const gr = gradeOf(Number(v) / Number(exam.max_score) * 100);
      g.textContent = gr.t; g.className = 'badge ' + gr.c;
    };
    m.querySelectorAll('input[data-sid]').forEach(i => { i.oninput = () => upd(i); upd(i); });
    m.querySelector('#saveScores').onclick = async () => {
      const rows = [...m.querySelectorAll('input[data-sid]')].map(i => ({ tenant_id: S.tenant.id, exam_id: examId, student_id: i.dataset.sid, score: i.value === '' ? null : Number(i.value) }));
      try {
        await must(db.from('exam_scores').upsert(rows, { onConflict: 'exam_id,student_id' }));
        closeModal(); await load(); toast('تم حفظ الدرجات', 'ok');
      } catch (e) { toast(e.message, 'bad'); }
    };
  }
  await load();
}

/* ============================================================
   Salaries
   ============================================================ */
async function viewSalaries() {
  const refs = await loadRefs();
  let period = monthKey();
  $('#view').innerHTML = `
  <div class="flex mb"><input class="input" type="month" id="salPeriod" value="${period}" style="max-width:180px"><div class="spacer"></div>
  ${isAdmin() ? `<button class="btn" id="genSal">${ic('plus')} تجهيز مرتبات الشهر</button>` : ''}
  <button class="btn" id="expSal">${ic('down')} تصدير Excel</button></div>
  <div class="card"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>المدرس</th><th>النوع</th><th>الحصص</th><th>الأساسي</th><th>مكافأة</th><th>خصم</th><th>المدفوع</th><th>الحالة</th><th></th></tr></thead><tbody id="salBody"></tbody></table></div></div>`;
  $('#salPeriod').onchange = e => { period = e.target.value; load(); };
  $('#genSal').onclick = gen;
  $('#expSal').onclick = async () => {
    sc = await countSessions();
    const rows = await must(db.from('salaries').select('*').eq('period', period));
    const staff = refs.members.filter(m => m.role === 'teacher' || m.role === 'assistant' || m.role === 'admin');
    if (!staff.length) return toast('مفيش فريق لسه', 'bad');
    XL.save('salaries-' + period + '.xlsx', [{
      name: 'المرتبات',
      header: ['المدرس', 'الدور', 'النوع', 'الحصص', 'الأساسي', 'مكافأة', 'خصم', 'الصافي', 'المدفوع', 'الحالة'],
      rows: staff.map(m => {
        const r = rows.find(x => x.member_id === m.id);
        const base = r ? Number(r.base) : baseFor(m);
        const bonus = r ? Number(r.bonus) : 0, ded = r ? Number(r.deduction) : 0, paid = r ? Number(r.paid_amount) : 0;
        const net = base + bonus - ded;
        return [m.name, roleLabel(m.role), m.salary_type === 'per_session' ? 'بالحصة' : 'شهري', m.salary_type === 'per_session' ? (sc.cnt[m.id] || 0) : '', base, bonus, ded, net, paid, !r ? 'لسه' : (paid >= net && net > 0 ? 'اتصرف' : 'مستحق')];
      })
    }]);
  };
  let sc = { cnt: {} };
  const baseFor = m => m.salary_type === 'per_session'
    ? (sc.cnt[m.id] || 0) * Number(m.salary_amount || 0)
    : Number(m.salary_amount || 0);
  async function countSessions() {
    const from = period + '-01', to = period + '-31';
    const sess = await must(db.from('sessions').select('id,group_id,session_date').gte('session_date', from).lte('session_date', to));
    const cnt = {};
    sess.forEach(x => { const g = byId(refs.groups, x.group_id); if (g && g.teacher_id) cnt[g.teacher_id] = (cnt[g.teacher_id] || 0) + 1; });
    return { cnt, total: sess.length };
  }
  async function load() {
    const rows = await must(db.from('salaries').select('*').eq('period', period));
    sc = await countSessions();
    const staff = refs.members.filter(m => m.role === 'teacher' || m.role === 'assistant' || m.role === 'admin');
    $('#salBody').innerHTML = staff.length ? staff.map(m => {
      const r = rows.find(x => x.member_id === m.id);
      const base = r ? Number(r.base) : baseFor(m);
      const bonus = r ? Number(r.bonus) : 0, ded = r ? Number(r.deduction) : 0, paid = r ? Number(r.paid_amount) : 0;
      const net = base + bonus - ded;
      return `<tr>
        <td><div class="t-name">${esc(m.name)}</div><div class="t-sub">${roleLabel(m.role)}</div></td>
        <td class="small">${m.salary_type === 'per_session' ? 'بالحصة' : 'شهري'}</td>
        <td class="small">${m.salary_type === 'per_session' ? (sc.cnt[m.id] || 0) + ' حصة' : '—'}</td>
        <td>${money(base)}</td><td>${money(bonus)}</td><td>${money(ded)}</td><td><b>${money(paid)}</b></td>
        <td>${r ? (Number(r.paid_amount) >= net && net > 0 ? '<span class="badge ok">اتصرف</span>' : '<span class="badge warn">مستحق</span>') : '<span class="badge">لسه</span>'}</td>
        <td>${isAdmin() ? `<button class="btn btn-sm" data-edit="${m.id}">تعديل</button>` : ''}</td></tr>`;
    }).join('') : '<tr><td colspan="9" class="empty">مفيش فريق لسه</td></tr>';
    $$('#salBody [data-edit]').forEach(b => b.onclick = () => edit(b.dataset.edit));
  }
  async function gen() {
    sc = await countSessions();
    const staff = refs.members.filter(m => (m.role === 'teacher' || m.role === 'assistant' || m.role === 'admin') && baseFor(m) > 0);
    if (!staff.length) return toast('مفيش مرتبات محددة في صفحة الفريق', 'bad');
    try {
      await must(db.from('salaries').upsert(staff.map(m => ({ tenant_id: S.tenant.id, member_id: m.id, period, base: baseFor(m), bonus: 0, deduction: 0, paid_amount: 0, status: 'pending' })), { onConflict: 'member_id,period' }));
      await load(); toast('تم تجهيز المرتبات', 'ok');
    } catch (e) { toast(e.message, 'bad'); }
  }
  function edit(mid) {
    const m0 = byId(refs.members, mid);
    const m = modal(`
      <div class="modal-head"><h3>مرتب ${esc(m0.name)} — ${periodLabel(period)}</h3><button class="x" data-close>×</button></div>
      <div class="modal-body">
        <div class="row"><label class="f flex-1"><span>الأساسي</span><input class="input" type="number" id="sBase" value="${baseFor(m0)}"></label>
        <label class="f flex-1"><span>مكافأة</span><input class="input" type="number" id="sBonus" value="0"></label></div>
        <div class="row"><label class="f flex-1"><span>خصم</span><input class="input" type="number" id="sDed" value="0"></label>
        <label class="f flex-1"><span>المدفوع</span><input class="input" type="number" id="sPaid" value="0"></label></div>
      </div>
      <div class="modal-foot"><button class="btn btn-primary" id="sSave">حفظ</button><button class="btn" data-close>إلغاء</button></div>`);
    m.querySelector('#sSave').onclick = async () => {
      const base = Number(m.querySelector('#sBase').value || 0), bonus = Number(m.querySelector('#sBonus').value || 0), ded = Number(m.querySelector('#sDed').value || 0), paid = Number(m.querySelector('#sPaid').value || 0);
      const net = base + bonus - ded;
      try {
        await must(db.from('salaries').upsert({ tenant_id: S.tenant.id, member_id: mid, period, base, bonus, deduction: ded, paid_amount: paid, status: paid >= net && net > 0 ? 'paid' : 'pending', paid_at: paid >= net && net > 0 ? todayISO() : null }, { onConflict: 'member_id,period' }));
        closeModal(); await load(); toast('تم', 'ok');
      } catch (e) { toast(e.message, 'bad'); }
    };
  }
  await load();
}

/* ============================================================
   Reports
   ============================================================ */
async function viewReports() {
  const refs = await loadRefs();
  let tab = 'att', gFilter = '';
  $('#view').innerHTML = `
  <div class="seg mb" id="repTabs">
    <button data-t="att" class="on">الحضور والغياب</button>
    <button data-t="late">المتأخرين في الدفع</button>
    <button data-t="cash">الكاش فلو</button>
  </div>
  <div id="repBody"></div>`;
  $$('#repTabs button').forEach(b => b.onclick = () => {
    tab = b.dataset.t; $$('#repTabs button').forEach(x => x.classList.toggle('on', x === b)); draw();
  });
  async function draw() {
    if (tab === 'att') return attRep();
    if (tab === 'late') return lateRep();
    return cashRep();
  }
  async function attRep() {
    $('#repBody').innerHTML = '<div class="empty">جار التحميل…</div>';
    const sessions = await must(db.from('sessions').select('*'));
    const att = await must(db.from('attendance').select('*'));
    const studs = refs.students.filter(s => s.active);
    const byGroup = {};
    sessions.forEach(s => { byGroup[s.group_id] = (byGroup[s.group_id] || 0) + 1; });
    const rows = studs.map(s => {
      const gs = groupsOfStudent(s.id).map(g => g.id);
      const total = gs.reduce((a, g) => a + (byGroup[g] || 0), 0);
      const mine = att.filter(a => a.student_id === s.id);
      const present = mine.filter(a => a.status === 'present').length;
      const late = mine.filter(a => a.status === 'late').length;
      const absent = mine.filter(a => a.status === 'absent').length;
      const pct = total ? Math.round((present + late) / total * 100) : null;
      return { s, total, present, late, absent, pct };
    }).filter(r => !gFilter || groupsOfStudent(r.s.id).some(g => g.id === gFilter));
    rows.sort((a, b) => (a.pct ?? 100) - (b.pct ?? 100));
    $('#repBody').innerHTML = `
    <div class="flex mb"><select class="input" id="repG" style="max-width:240px"><option value="">كل المجموعات</option>${refs.groups.map(g => `<option value="${g.id}" ${gFilter === g.id ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</select><div class="spacer"></div><button class="btn" id="repExp">${ic('down')} تصدير Excel</button><span class="badge ${rows.filter(r => r.pct !== null && r.pct < 70).length ? 'bad' : 'ok'}">${rows.filter(r => r.pct !== null && r.pct < 70).length} طالب حضورهم أقل من 70%</span></div>
    <div class="card"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>الطالب</th><th>حصص</th><th>حضر</th><th>متأخر</th><th>غاب</th><th>النسبة</th><th></th></tr></thead><tbody>
    ${rows.length ? rows.map(r => `<tr>
      <td><div class="t-name">${esc(r.s.name)}</div><div class="t-sub">${esc(yName(r.s.year_id))}</div></td>
      <td>${r.total}</td><td>${r.present}</td><td>${r.late}</td><td>${r.absent}</td>
      <td>${r.pct === null ? '<span class="muted">—</span>' : `<span class="badge ${r.pct >= 85 ? 'ok' : r.pct >= 70 ? 'warn' : 'bad'}">${r.pct}%</span>`}</td>
      <td>${r.s.parent_phone && r.pct !== null && r.pct < 70 ? `<a class="btn btn-sm" target="_blank" rel="noopener" href="${waLink(r.s.parent_phone, fillTpl('حضرتك، نسبة حضور {student} في السنتر {pct}% وحابين نطمن عليكم. للتواصل: {center_phone}', { student: r.s.name, pct: r.pct, center_phone: S.settings?.phone || '' }))}">${ic('wa')}</a>` : ''}</td>
    </tr>`).join('') : '<tr><td colspan="7" class="empty">مفيش بيانات حضور لسه</td></tr>'}
    </tbody></table></div></div>`;
    $('#repG').onchange = e => { gFilter = e.target.value; attRep(); };
    $('#repExp').onclick = () => {
      XL.save('attendance-report-' + todayISO() + '.xlsx', [
        { name: 'تقرير الحضور', header: ['الطالب', 'الكود', 'الصف', 'حصص', 'حضر', 'متأخر', 'غاب', 'النسبة %'], rows: rows.map(r => [r.s.name, r.s.code, yName(r.s.year_id), r.total, r.present, r.late, r.absent, r.pct == null ? '' : r.pct]) },
        { name: 'الحصص', header: ['المجموعة', 'التاريخ'], rows: sessions.map(s0 => [gName(s0.group_id), s0.session_date]) }
      ]);
    };
  }
  async function lateRep() {
    $('#repBody').innerHTML = '<div class="empty">جار التحميل…</div>';
    const pays = await must(db.from('payments').select('*').order('due_date'));
    const late = pays.filter(p => {
      const rem = Number(p.amount || 0) - Number(p.discount || 0) - Number(p.paid || 0);
      return rem > 0 && p.due_date && daysBetween(p.due_date, todayISO()) > 0;
    }).map(p => ({ p, rem: Number(p.amount || 0) - Number(p.discount || 0) - Number(p.paid || 0), d: daysBetween(p.due_date, todayISO()) }));
    late.sort((a, b) => b.d - a.d);
    const total = late.reduce((a, x) => a + x.rem, 0);
    $('#repBody').innerHTML = `
    <div class="grid g3 mb">
      <div class="stat red"><div class="ico">${ic('wallet')}</div><div><div class="k">عدد المتأخرين</div><div class="v">${late.length}</div></div></div>
      <div class="stat red"><div class="ico">${ic('cash')}</div><div><div class="k">إجمالي المتأخرات</div><div class="v">${money(total)} <small>${currency()}</small></div></div></div>
      <div class="stat"><div class="ico">${ic('wa')}</div><div><div class="k">تذكير جماعي</div><div class="v"><button class="btn btn-sm btn-primary" id="remindAll">فتح كل الرسائل</button></div></div></div>
    </div>
    <div class="card"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>الطالب</th><th>الشهر</th><th>المتبقي</th><th>أيام التأخير</th><th></th></tr></thead><tbody>
    ${late.length ? late.map(x => {
      const s = byId(refs.students, x.p.student_id);
      const msg = fillTpl(S.settings?.reminder_template, { student: s?.name || '', remaining: money(x.rem), period: periodLabel(x.p.period), center_phone: S.settings?.phone || '' });
      return `<tr><td class="t-name">${esc(s?.name || '—')}</td><td class="small">${esc(periodLabel(x.p.period))}</td>
        <td><b>${money(x.rem)}</b></td><td><span class="badge bad">${x.d} يوم</span></td>
        <td>${s?.parent_phone ? `<a class="btn btn-sm" target="_blank" rel="noopener" href="${waLink(s.parent_phone, msg)}">${ic('wa')} تذكير</a>` : '<span class="muted small">مفيش رقم</span>'}</td></tr>`;
    }).join('') : '<tr><td colspan="5" class="empty">مفيش متأخرات 🎉</td></tr>'}
    </tbody></table></div></div>`;
    const btn = $('#remindAll');
    if (btn) btn.onclick = () => {
      const list = late.filter(x => byId(refs.students, x.p.student_id)?.parent_phone);
      if (!list.length) return toast('مفيش أرقام واتساب', 'bad');
      list.forEach((x, i) => {
        const s = byId(refs.students, x.p.student_id);
        const msg = fillTpl(S.settings?.reminder_template, { student: s.name, remaining: money(x.rem), period: periodLabel(x.p.period), center_phone: S.settings?.phone || '' });
        setTimeout(() => window.open(waLink(s.parent_phone, msg), '_blank'), i * 400);
      });
      toast('فاتح ' + list.length + ' رسالة واتساب', 'ok');
    };
  }
  async function cashRep() {
    $('#repBody').innerHTML = '<div class="empty">جار التحميل…</div>';
    const from = monthKey() + '-01', to = todayISO();
    $('#repBody').innerHTML = `
      <div class="flex mb"><input class="input" type="date" id="cFrom" value="${from}" style="max-width:170px"><input class="input" type="date" id="cTo" value="${to}" style="max-width:170px"><div class="spacer"></div><button class="btn" id="cPrint">${ic('print')} طباعة</button></div>
      <div id="cashBody"></div>`;
    async function calc(f, t) {
      const [pays, exps, sals] = await Promise.all([
        must(db.from('payments').select('*').gte('created_at', f + 'T00:00:00').lte('created_at', t + 'T23:59:59')),
        must(db.from('expenses').select('*').gte('expense_date', f).lte('expense_date', t)),
        must(db.from('salaries').select('*').eq('status', 'paid'))
      ]);
      const inc = pays.reduce((a, p) => a + Number(p.paid || 0), 0);
      const exp = exps.reduce((a, e) => a + Number(e.amount || 0), 0);
      const sal = sals.reduce((a, s) => a + Number(s.paid_amount || 0), 0);
      const days = {};
      pays.forEach(p => { const d = (p.created_at || '').slice(0, 10); if (!d) return; days[d] = days[d] || { inc: 0, exp: 0 }; days[d].inc += Number(p.paid || 0); });
      exps.forEach(e => { days[e.expense_date] = days[e.expense_date] || { inc: 0, exp: 0 }; days[e.expense_date].exp += Number(e.amount || 0); });
      $('#cashBody').innerHTML = `
      <div class="grid g4 mb">
        <div class="stat green"><div class="ico">${ic('cash')}</div><div><div class="k">الداخل</div><div class="v">${money(inc)}</div></div></div>
        <div class="stat red"><div class="ico">${ic('down')}</div><div><div class="k">المصروفات</div><div class="v">${money(exp)}</div></div></div>
        <div class="stat amber"><div class="ico">${ic('staff')}</div><div><div class="k">مرتبات مصروفة</div><div class="v">${money(sal)}</div></div></div>
        <div class="stat ${inc - exp - sal >= 0 ? 'green' : 'red'}"><div class="ico">${ic('chart')}</div><div><div class="k">الصافي</div><div class="v">${money(inc - exp - sal)}</div></div></div>
      </div>
      <div class="card"><div class="card-head"><h2>يوم بيوم</h2><span class="hint">${fmtDate(f)} — ${fmtDate(t)}</span></div><div class="tbl-wrap"><table class="tbl"><thead><tr><th>اليوم</th><th>داخل</th><th>مصروف</th><th>الصافي</th></tr></thead><tbody>
      ${Object.keys(days).sort().reverse().map(d => `<tr><td>${fmtDate(d)}</td><td>${money(days[d].inc)}</td><td>${money(days[d].exp)}</td><td><b>${money(days[d].inc - days[d].exp)}</b></td></tr>`).join('') || '<tr><td colspan="4" class="empty">مفيش حركة</td></tr>'}
      </tbody></table></div></div>`;
      $('#cPrint').onclick = () => printHtml('<h3 style="text-align:center">كاش فلو ' + esc(S.tenant?.name || '') + '</h3><div style="text-align:center;font-size:12px;color:#64748b">' + fmtDate(f) + ' — ' + fmtDate(t) + '</div><div style="margin-top:10px">داخل: ' + money(inc) + ' | مصروف: ' + money(exp) + ' | مرتبات: ' + money(sal) + ' | الصافي: ' + money(inc - exp - sal) + '</div>');
    }
    await calc(from, to);
    $('#cFrom').onchange = e => calc(e.target.value, $('#cTo').value);
    $('#cTo').onchange = e => calc($('#cFrom').value, e.target.value);
  }
  await draw();
}

/* ============================================================
   Staff
   ============================================================ */
async function viewStaff() {
  const refs = await loadRefs();
  $('#view').innerHTML = `
  <div class="flex mb"><div class="spacer"></div>${isAdmin() ? `<button class="btn btn-primary" id="addMem">${ic('plus')} عضو جديد</button>` : ''}</div>
  <div class="card mb"><div class="card-head"><h2>الفريق</h2><span class="hint">${refs.members.length} عضو</span></div>
  <div class="tbl-wrap"><table class="tbl"><thead><tr><th>الاسم</th><th>الدور</th><th>الموبايل</th><th>المرتب</th><th>الحساب</th><th></th></tr></thead><tbody id="memBody"></tbody></table></div></div>
  ${isAdmin() ? `<div class="card"><div class="card-head"><h2>أكواد الدعوة</h2><button class="btn btn-sm" id="newInv">${ic('plus')} كود جديد</button></div><div class="card-pad" id="invBody"></div></div>` : ''}`;
  $('#addMem') && ($('#addMem').onclick = () => memForm());
  $('#newInv') && ($('#newInv').onclick = async () => {
    try { const code = await must(db.rpc('new_invite', { p_role: 'assistant' })); toast('كود جديد: ' + code, 'ok'); loadInv(); }
    catch (e) { toast(e.message, 'bad'); }
  });
  $('#memBody').onclick = e => { const b = e.target.closest('[data-edit]'); if (b) memForm(byId(refs.members, b.dataset.edit)); };
  $('#memBody').innerHTML = refs.members.length ? refs.members.map(m => `<tr>
    <td><div class="t-name">${esc(m.name)}</div></td>
    <td><span class="badge ${m.role === 'admin' ? 'blue' : ''}">${roleLabel(m.role)}</span></td>
    <td class="small" dir="ltr">${esc(m.phone || '—')}</td>
    <td class="small">${money(m.salary_amount)} ${m.salary_type === 'per_session' ? '/حصة' : '/شهر'}</td>
    <td>${m.user_id ? '<span class="badge ok">مفعّل</span>' : '<span class="badge">لسه ما دخلش</span>'}</td>
    <td>${isAdmin() ? `<button class="btn btn-sm" data-edit="${m.id}">${ic('edit')}</button>` : ''}</td></tr>`).join('') : '<tr><td colspan="6" class="empty">مفيش فريق لسه</td></tr>';
  async function loadInv() {
    const inv = await must(db.from('invites').select('*').eq('active', true).order('created_at', { ascending: false }));
    $('#invBody').innerHTML = inv.length ? inv.map(i => `<div class="flex" style="padding:7px 0;border-bottom:1px solid #f1f5fb"><div class="flex-1"><b style="letter-spacing:1px">${esc(i.code)}</b><div class="t-sub">${roleLabel(i.role)}</div></div>
      <button class="btn btn-sm" data-copy="${esc(i.code)}">نسخ</button>
      <button class="btn btn-sm btn-danger" data-kill="${i.id}">إلغاء</button></div>`).join('') : '<div class="muted small">مفيش أكواد فعّالة</div>';
    $$('#invBody [data-copy]').forEach(b => b.onclick = () => { navigator.clipboard?.writeText(b.dataset.copy); toast('تم النسخ', 'ok'); });
    $$('#invBody [data-kill]').forEach(b => b.onclick = async () => { try { await db.rpc('revoke_invite', { p_id: b.dataset.kill }); loadInv(); } catch (e) { toast(e.message, 'bad'); } });
  }
  if (isAdmin()) await loadInv();
  function memForm(m0) {
    const isNew = !m0;
    m0 = m0 || { id: '', name: '', phone: '', role: 'teacher', salary_type: 'monthly', salary_amount: 0 };
    const m = modal(`
      <div class="modal-head"><h3>${isNew ? 'عضو جديد' : 'تعديل عضو'}</h3><button class="x" data-close>×</button></div>
      <div class="modal-body">
        <label class="f"><span>الاسم</span><input class="input" id="mName" value="${esc(m0.name)}"></label>
        <div class="row"><label class="f flex-1"><span>الموبايل</span><input class="input" id="mPhone" value="${esc(m0.phone || '')}" dir="ltr"></label>
        <label class="f flex-1"><span>الدور</span><select class="input" id="mRole">
          <option value="admin" ${m0.role === 'admin' ? 'selected' : ''}>مدير</option>
          <option value="teacher" ${m0.role === 'teacher' ? 'selected' : ''}>مدرس</option>
          <option value="assistant" ${m0.role === 'assistant' ? 'selected' : ''}>مساعد</option>
        </select></label></div>
        <div class="row"><label class="f flex-1"><span>نوع المرتب</span><select class="input" id="mSalType">
          <option value="monthly" ${m0.salary_type === 'monthly' ? 'selected' : ''}>شهري</option>
          <option value="per_session" ${m0.salary_type === 'per_session' ? 'selected' : ''}>بالحصة</option>
        </select></label>
        <label class="f flex-1"><span>قيمة المرتب</span><input class="input" type="number" id="mSal" value="${Number(m0.salary_amount || 0)}"></label></div>
        <div class="small muted">لو العضو هيدخل على النظام بنفسه: اعمل كود دعوة من القسم اللي تحت، وهو يسجل بيه.</div>
      </div>
      <div class="modal-foot"><button class="btn btn-primary" id="saveMem">حفظ</button><button class="btn" data-close>إلغاء</button>${isNew ? '' : '<span class="spacer"></span><button class="btn btn-danger" id="delMem">حذف</button>'}</div>`);
    m.querySelector('#saveMem').onclick = async () => {
      const payload = { tenant_id: S.tenant.id, name: m.querySelector('#mName').value.trim(), phone: m.querySelector('#mPhone').value.trim(), role: m.querySelector('#mRole').value, salary_type: m.querySelector('#mSalType').value, salary_amount: Number(m.querySelector('#mSal').value || 0) };
      if (!payload.name) return toast('اكتب الاسم', 'bad');
      try {
        if (isNew) await must(db.from('members').insert(payload));
        else await must(db.from('members').update(payload).eq('id', m0.id));
        closeModal(); await loadRefs(true); await viewStaff(); toast('تم', 'ok');
      } catch (e) { toast(e.message, 'bad'); }
    };
    const d = m.querySelector('#delMem');
    if (d) d.onclick = async () => {
      if (!await confirmBox('حذف العضو', 'متأكد؟')) return;
      try { await must(db.from('members').delete().eq('id', m0.id)); closeModal(); await loadRefs(true); await viewStaff(); }
      catch (e) { toast(e.message, 'bad'); }
    };
  }
}

/* ============================================================
   Settings
   ============================================================ */
async function viewSettings() {
  const refs = await loadRefs();
  const st = S.settings || {};
  $('#view').innerHTML = `
  <div class="grid g2">
    <div class="card"><div class="card-head"><h2>بيانات السنتر</h2></div><div class="card-pad">
      <label class="f"><span>اسم السنتر</span><input class="input" id="setName" value="${esc(st.center_name || S.tenant?.name || '')}"></label>
      <div class="f"><span>لوجو السنتر</span>
        <div class="flex" style="gap:12px;align-items:center;margin-top:6px">
          <div id="logoPrev" style="width:64px;height:64px;border-radius:14px;border:1px solid #e6eefc;background:#fff;display:grid;place-items:center;overflow:hidden">
            ${st.logo_url ? '<img src="' + esc(st.logo_url) + '" style="width:100%;height:100%;object-fit:contain">' : '<span class="muted small">بدون</span>'}
          </div>
          <div>
            <button class="btn btn-sm" id="logoPick">اختيار صورة</button>
            ${st.logo_url ? '<button class="btn btn-sm btn-danger" id="logoDel">شيل</button>' : ''}
            <div class="small muted" style="margin-top:4px">صورة مربعة أفضل. هتتصغّر أوتوماتيك وتظهر في الواجهة والإيصالات.</div>
          </div>
        </div>
      </div>
      <div class="row"><label class="f flex-1"><span>رقم الموبايل</span><input class="input" id="setPhone" value="${esc(st.phone || '')}" dir="ltr"></label>
      <label class="f flex-1"><span>العملة</span><input class="input" id="setCur" value="${esc(st.currency || 'EGP')}"></label></div>
      <label class="f"><span>العنوان</span><input class="input" id="setAddr" value="${esc(st.address || '')}"></label>
      <label class="f"><span>يعتبر متأخر بعد (دقيقة)</span><input class="input" type="number" id="setLate" value="${Number(st.late_after_minutes || 10)}"></label>
      <button class="btn btn-primary" id="saveSet">حفظ البيانات</button>
    </div></div>
    <div class="card"><div class="card-head"><h2>قوالب رسائل واتساب</h2><span class="hint">المتغيرات: {student} {group} {date} {center_phone} {remaining} {period}</span></div><div class="card-pad">
      <label class="f"><span>رسالة الغياب</span><textarea class="input" id="tplAbs">${esc(st.absence_template || '')}</textarea></label>
      <label class="f"><span>رسالة التأخير</span><textarea class="input" id="tplLate">${esc(st.late_template || '')}</textarea></label>
      <label class="f"><span>رسالة تذكير الدفع</span><textarea class="input" id="tplRem">${esc(st.reminder_template || '')}</textarea></label>
      <button class="btn btn-primary" id="saveTpl">حفظ القوالب</button>
    </div></div>
  </div>
  <div class="grid g2 mt">
    ${lookupCard('years', 'السنوات الدراسية', refs.years)}
    ${lookupCard('subjects', 'المواد', refs.subjects)}
    ${lookupCard('branches', 'الفروع', refs.branches)}
    ${lookupCard('rooms', 'القاعات', refs.rooms)}
  </div>`;
  function lookupCard(table, title, rows) {
    return `<div class="card"><div class="card-head"><h2>${title}</h2><button class="btn btn-sm" data-add="${table}">${ic('plus')}</button></div><div class="card-pad" id="lk-${table}">
      ${(rows || []).map(r => `<div class="flex" style="padding:6px 0;border-bottom:1px solid #f1f5fb"><span class="flex-1">${esc(r.name)}</span><button class="btn btn-sm btn-danger" data-del="${table}" data-id="${r.id}">${ic('trash')}</button></div>`).join('') || '<span class="muted small">فاضي</span>'}
    </div></div>`;
  }
  async function saveSettings(patch) {
    if (S.settings) await must(db.from('settings').update(patch).eq('tenant_id', S.tenant.id));
    else await must(db.from('settings').insert({ tenant_id: S.tenant.id, ...patch }));
    await loadRefs(true);
  }
  $('#logoPick').onclick = () => {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'image/*';
    inp.onchange = () => {
      const f = inp.files && inp.files[0];
      if (!f) return;
      const rd = new FileReader();
      rd.onload = () => {
        const img = new Image();
        img.onload = async () => {
          const max = 400;
          const r = Math.min(1, max / Math.max(img.width, img.height));
          const w = Math.max(1, Math.round(img.width * r)), h = Math.max(1, Math.round(img.height * r));
          const cv = document.createElement('canvas');
          cv.width = w; cv.height = h;
          const cx = cv.getContext('2d');
          cx.fillStyle = '#ffffff'; cx.fillRect(0, 0, w, h);
          cx.drawImage(img, 0, 0, w, h);
          const data = cv.toDataURL('image/jpeg', 0.86);
          try {
            await saveSettings({ logo_url: data });
            toast('تم حفظ اللوجو', 'ok');
            await viewSettings();
          } catch (e) { toast(e.message || 'حصل خطأ', 'bad'); }
        };
        img.src = String(rd.result);
      };
      rd.readAsDataURL(f);
    };
    inp.click();
  };
  $('#logoDel') && ($('#logoDel').onclick = async () => {
    try { await saveSettings({ logo_url: null }); toast('اتشال', 'ok'); await viewSettings(); } catch (e) { toast(e.message, 'bad'); }
  });
  $('#saveSet').onclick = async () => {
    const payload = { center_name: $('#setName').value.trim(), phone: $('#setPhone').value.trim(), currency: $('#setCur').value.trim() || 'EGP', address: $('#setAddr').value.trim(), late_after_minutes: Number($('#setLate').value || 10) };
    try {
      if (S.settings) await must(db.from('settings').update(payload).eq('tenant_id', S.tenant.id));
      else await must(db.from('settings').insert({ tenant_id: S.tenant.id, ...payload }));
      if (isAdmin() && S.tenant) await db.rpc('rename_tenant', { p_name: payload.center_name || S.tenant.name });
      await loadRefs(true); toast('تم الحفظ', 'ok');
    } catch (e) { toast(e.message, 'bad'); }
  };
  $('#saveTpl').onclick = async () => {
    const payload = { absence_template: $('#tplAbs').value, late_template: $('#tplLate').value, reminder_template: $('#tplRem').value };
    try {
      if (S.settings) await must(db.from('settings').update(payload).eq('tenant_id', S.tenant.id));
      else await must(db.from('settings').insert({ tenant_id: S.tenant.id, ...payload }));
      await loadRefs(true); toast('تم الحفظ', 'ok');
    } catch (e) { toast(e.message, 'bad'); }
  };
  $$('[data-add]').forEach(b => b.onclick = () => {
    const table = b.dataset.add;
    const m = modal(`<div class="modal-head"><h3>إضافة</h3><button class="x" data-close>×</button></div>
      <div class="modal-body"><label class="f"><span>الاسم</span><input class="input" id="lkName"></label></div>
      <div class="modal-foot"><button class="btn btn-primary" id="lkSave">حفظ</button><button class="btn" data-close>إلغاء</button></div>`);
    m.querySelector('#lkSave').onclick = async () => {
      const name = m.querySelector('#lkName').value.trim();
      if (!name) return;
      try { await must(db.from(table).insert({ tenant_id: S.tenant.id, name })); closeModal(); await loadRefs(true); await viewSettings(); }
      catch (e) { toast(e.message, 'bad'); }
    };
  });
  $$('[data-del]').forEach(b => b.onclick = async () => {
    try { await must(db.from(b.dataset.del).delete().eq('id', b.dataset.id)); await loadRefs(true); await viewSettings(); }
    catch (e) { toast(e.message, 'bad'); }
  });
}

/* ============================================================
   Activity
   ============================================================ */
async function viewActivity() {
  const rows = await must(db.from('activity').select('*').order('created_at', { ascending: false }).limit(120));
  $('#view').innerHTML = `<div class="card"><div class="card-head"><h2>سجل العمليات</h2><span class="hint">آخر ${rows.length} عملية</span></div>
  <div class="tbl-wrap"><table class="tbl"><thead><tr><th>الوقت</th><th>العملية</th><th>التفاصيل</th><th>بواسطة</th></tr></thead><tbody>
  ${rows.length ? rows.map(r => `<tr><td class="small muted">${new Date(r.created_at).toLocaleString('ar-EG', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</td><td><b>${esc(r.action)}</b></td><td class="small">${esc(r.detail || '')}</td><td class="small">${esc(r.actor_name || '')}</td></tr>`).join('') : '<tr><td colspan="4" class="empty">مفيش عمليات لسه</td></tr>'}
  </tbody></table></div></div>`;
}

/* ============================================================
   Super admin — tenants
   ============================================================ */
/* ============================================================
   لوحة المالك (Super Admin Console) — منفصلة تمامًا عن شاشات السنتر
   كل الداتا بتيجي من RPCs بتتحقق من الدور على السيرفر
   ============================================================ */
const CONSOLE = { tab: 'overview', q: '', sort: 'new', ov: null, tenants: [], codes: [], log: [], leads: [], validDays: 14 };
const PLAN_LABEL = { basic: 'أساسي', pro: 'متقدم', owner: 'مالك النظام' };
const MONTH_OPTS = [1, 2, 3, 6, 12, 24];

function monthsLabel(m) {
  m = Number(m || 0);
  if (!m) return '—';
  if (m === 1) return 'شهر';
  if (m === 2) return 'شهرين';
  if (m === 12) return 'سنة';
  if (m === 24) return 'سنتين';
  return m + ' شهور';
}
function addMonthsISO(months) {
  const d = new Date();
  d.setMonth(d.getMonth() + Number(months || 0));
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function addDaysISO(days) {
  const d = new Date();
  d.setDate(d.getDate() + Number(days || 0));
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function tenBadge(t) {
  const s = t.status;
  if (s === 'suspended') return '<span class="badge bad">موقوف</span>';
  if (s === 'pending') return '<span class="badge warn">بانتظار التفعيل</span>';
  if (s === 'trial') return '<span class="badge warn">تجريبي</span>';
  if (s === 'expired' || s === 'late') return '<span class="badge bad">منتهي</span>';
  if (t.sub_end && daysBetween(t.sub_end, todayISO()) > 0) return '<span class="badge bad">منتهي</span>';
  return '<span class="badge ok">نشط</span>';
}
function codeBadge(s) {
  const map = { available: ['ok', 'متاح'], used: ['', 'اتستخدم'], revoked: ['bad', 'ملغي'], expired: ['warn', 'منتهي'] };
  const x = map[s] || ['', s];
  return '<span class="badge ' + x[0] + '">' + x[1] + '</span>';
}
function copyText(txt) {
  const done = () => toast('تم نسخ الكود', 'ok');
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(txt).then(done).catch(() => fallbackCopy(txt, done));
  } else fallbackCopy(txt, done);
}
function fallbackCopy(txt, done) {
  const ta = document.createElement('textarea');
  ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0';
  document.body.appendChild(ta); ta.select();
  try { document.execCommand('copy'); done(); } catch (e) { toast('انسخ الكود يدوي: ' + txt, 'bad'); }
  ta.remove();
}
function codeMessage(c) {
  const owner = (c.owner_name || '').trim();
  const line1 = 'أهلًا' + (owner ? ' ' + owner : '') + '، ده كود تفعيل سنتر «' + (c.tenant_name || '') + '» على ENGMS.';
  const line2 = 'الكود: ' + c.code;
  const line3 = 'صالح للتفعيل لحد ' + fmtDate(c.expires_at) + ' · الاشتراك ' + monthsLabel(c.months) + ' من يوم التفعيل.';
  const line4 = 'افتح الرابط وسجّل حساب جديد واكتب الكود: ' + location.origin + location.pathname;
  return [line1, line2, line3, line4].join('\n');
}
function codeWa(c) {
  const phone = (c.phone || '').replace(/[^0-9]/g, '');
  return 'https://wa.me/' + (phone ? (phone.startsWith('20') ? phone : '20' + phone.replace(/^0/, '')) : '') + '?text=' + encodeURIComponent(codeMessage(c));
}

async function ownerBackup() {
  if (!XL.ok()) return toast('أداة Excel لسه بتحمّل — جرّب تاني بعد لحظة', 'bad');
  toast('بنجهّز النسخة الاحتياطية…', 'ok');
  try {
    const d = await must(db.rpc('admin_backup'));
    const tmap = {};
    (CONSOLE.tenants || []).forEach(t => { tmap[t.id] = t.name; });
    const sheets = [];
    const add = (name, arr, defs) => {
      if (!arr || !arr.length) return;
      sheets.push({
        name,
        header: defs.map(x => x[0]),
        rows: arr.map(o => defs.map(x => x[1] === 'tenant' ? (tmap[o.tenant_id] || '') : (o[x[1]] == null ? '' : o[x[1]])))
      });
    };
    add('السناتر', d.tenants, [['السنتر', 'name'], ['المالك', 'owner_name'], ['الموبايل', 'phone'], ['الخطة', 'plan'], ['الحالة', 'status'], ['الشهور', 'months'], ['بداية الاشتراك', 'sub_start'], ['نهاية الاشتراك', 'sub_end'], ['تاريخ التفعيل', 'activated_at'], ['قيمة الاشتراك', 'amount'], ['ملاحظات', 'notes'], ['تاريخ الإنشاء', 'created_at']]);
    add('الإعدادات', d.settings, [['السنتر', 'tenant'], ['اسم السنتر', 'center_name'], ['الموبايل', 'phone'], ['العملة', 'currency'], ['العنوان', 'address']]);
    add('الأعضاء', d.members, [['السنتر', 'tenant'], ['الاسم', 'name'], ['الدور', 'role'], ['الإيميل', 'email'], ['الموبايل', 'phone'], ['نشط', 'active'], ['تاريخ الإضافة', 'created_at']]);
    add('الطلاب', d.students, [['السنتر', 'tenant'], ['الاسم', 'name'], ['الكود', 'code'], ['الموبايل', 'phone'], ['ولي الأمر', 'parent_name'], ['موبايل ولي الأمر', 'parent_phone'], ['ملاحظات', 'notes'], ['نشط', 'active'], ['تاريخ الإضافة', 'created_at']]);
    add('المجموعات', d.groups, [['السنتر', 'tenant'], ['المجموعة', 'name'], ['ملاحظات', 'notes']]);
    add('التسجيلات', d.enrollments, [['السنتر', 'tenant'], ['المجموعة', 'group_id'], ['الطالب', 'student_id'], ['نشط', 'active']]);
    add('الحصص', d.sessions, [['السنتر', 'tenant'], ['المجموعة', 'group_id'], ['التاريخ', 'session_date'], ['من', 'time_from'], ['إلى', 'time_to'], ['ملاحظة', 'note']]);
    add('الحضور', d.attendance, [['السنتر', 'tenant'], ['الحصة', 'session_id'], ['الطالب', 'student_id'], ['الحالة', 'status'], ['وقت التسجيل', 'marked_at']]);
    add('المدفوعات', d.payments, [['السنتر', 'tenant'], ['الطالب', 'student_id'], ['المجموعة', 'group_id'], ['الشهر', 'period'], ['المطلوب', 'amount'], ['خصم', 'discount'], ['مدفوع', 'paid'], ['الاستحقاق', 'due_date'], ['طريقة الدفع', 'method'], ['الإيصال', 'receipt_no'], ['ملاحظة', 'note'], ['التاريخ', 'created_at']]);
    add('المصروفات', d.expenses, [['السنتر', 'tenant'], ['التصنيف', 'category'], ['المبلغ', 'amount'], ['التاريخ', 'expense_date'], ['ملاحظة', 'note']]);
    add('المرتبات', d.salaries, [['السنتر', 'tenant'], ['العضو', 'member_id'], ['الشهر', 'period'], ['الأساسي', 'base'], ['مكافأة', 'bonus'], ['خصم', 'deduction'], ['المدفوع', 'paid_amount'], ['الحالة', 'status'], ['تاريخ الصرف', 'paid_at']]);
    add('الامتحانات', d.exams, [['السنتر', 'tenant'], ['الامتحان', 'title'], ['المجموعة', 'group_id'], ['التاريخ', 'exam_date'], ['الدرجة من', 'max_score']]);
    add('الدرجات', d.exam_scores, [['السنتر', 'tenant'], ['الامتحان', 'exam_id'], ['الطالب', 'student_id'], ['الدرجة', 'score']]);
    add('أكواد التفعيل', d.invites, [['السنتر', 'tenant'], ['الكود', 'code'], ['الدور', 'role'], ['الحالة', 'status'], ['الشهور', 'months'], ['صلاحية الكود (يوم)', 'days_valid'], ['تاريخ الإنشاء', 'created_at'], ['ينتهي', 'expires_at'], ['اتستخدم', 'used_at'], ['اتستخدم بواسطة', 'used_by_email']]);
    add('سجل العمليات', d.activity, [['السنتر', 'tenant'], ['العضو', 'actor_id'], ['العملية', 'action'], ['التفاصيل', 'detail'], ['التاريخ', 'created_at']]);
    add('سجل المالك', d.admin_log, [['السنتر', 'tenant'], ['العملية', 'action'], ['التفاصيل', 'detail'], ['بواسطة', 'actor_email'], ['التاريخ', 'created_at']]);
    if (!sheets.length) return toast('مفيش بيانات تتصدّر لسه', 'bad');
    XL.save('engms-backup-' + todayISO() + '.xlsx', sheets);
    toast('النسخة جاهزة — ' + sheets.length + ' ورقة', 'ok');
  } catch (e) {
    console.error(e);
    toast(e.message === 'not_allowed' ? 'مش مسموح' : (e.message || 'حصل خطأ في النسخة'), 'bad');
  }
}

/* ============================================================
   طلبات الاشتراك (عام) + تواصل مع المطور
   ============================================================ */
function newLeads() { return (CONSOLE.leads || []).filter(l => l.status === 'new').length; }

function viewContact() {
  $('#view').innerHTML = `<div style="max-width:760px">${contactCard()}</div>`;
}

function publicContact() {
  $('#app').innerHTML = `
  <div class="auth-wrap"><div class="auth-card" style="max-width:520px">
    <div class="auth-logo"><img class="brand-mark-img" src="logo-mark.png" alt="ENGMS"><div><div class="brand-name">ENGMS</div><div class="brand-sub">تواصل مع المطور</div></div></div>
    ${contactCard()}
    <div class="auth-switch"><a href="#/">رجوع لتسجيل الدخول</a></div>
  </div></div>`;
}

function requestScreen() {
  $('#app').innerHTML = `
  <div class="auth-wrap"><div class="auth-card" style="max-width:540px">
    <div class="auth-logo"><img class="brand-mark-img" src="logo-mark.png" alt="ENGMS"><div><div class="brand-name">ENGMS</div><div class="brand-sub">اطلب اشتراك</div></div></div>
    <h1 class="auth-h">اطلب اشتراك لسنترك</h1>
    <p class="auth-p">اكتب بيانات سنترك، وهنكلمك على واتساب بالكود وخطوات التشغيل.</p>
    <form id="reqForm">
      <label class="f"><span>اسم السنتر</span><input class="input" name="center" required maxlength="120" placeholder="مثال: سنتر النخبة"></label>
      <label class="f"><span>اسم صاحب السنتر</span><input class="input" name="owner" required maxlength="80" placeholder="الاسم بالكامل"></label>
      <label class="f"><span>رقم الموبايل (واتساب)</span><input class="input" name="phone" dir="ltr" required placeholder="01xxxxxxxxx"></label>
      <div class="row">
        <label class="f flex-1"><span>عدد الطلاب المتوقع</span><input class="input" type="number" name="students" min="1" max="100000" placeholder="مثال: 120"></label>
        <label class="f flex-1"><span>المحافظة / المدينة</span><input class="input" name="city" maxlength="60" placeholder="مثال: المنصورة"></label>
      </div>
      <label class="f"><span>ملاحظات</span><textarea class="input" name="notes" maxlength="1000" placeholder="أي تفاصيل تحب تضيفها"></textarea></label>
      <button class="btn btn-primary btn-block" type="submit">ابعت الطلب</button>
    </form>
    <div class="auth-switch"><a href="#/">عندك حساب؟ سجّل الدخول</a></div>
    <div class="auth-dev">${devLinks()}</div>
  </div></div>`;
  $('#reqForm').onsubmit = async e => {
    e.preventDefault();
    const f = new FormData(e.target);
    const btn = e.target.querySelector('button'); btn.disabled = true; btn.textContent = '...';
    const center = String(f.get('center') || '').trim();
    try {
      await must(db.rpc('request_subscription', {
        p_center: center, p_owner: String(f.get('owner') || '').trim(), p_phone: String(f.get('phone') || '').trim(),
        p_students: Number(f.get('students') || 0), p_city: String(f.get('city') || '').trim(), p_notes: String(f.get('notes') || '').trim()
      }));
      $('#app').innerHTML = `
      <div class="auth-wrap"><div class="auth-card center" style="max-width:520px">
        <div class="auth-logo" style="justify-content:center"><img class="brand-mark-img" src="logo-mark.png" alt="ENGMS"></div>
        <h1 class="auth-h">وصلنا طلبك</h1>
        <p class="auth-p">هنراجع الطلب ونتواصل معاك على واتساب بالكود وخطوات التفعيل في أقرب وقت.</p>
        <a class="btn btn-primary btn-block" href="${devWa('أهلًا، بعت طلب اشتراك لسنتر ' + center + ' على ENGMS')}" target="_blank" rel="noopener">${ic('wa')} كلّمنا على واتساب</a>
        <div class="auth-switch"><a href="#/">رجوع لتسجيل الدخول</a></div>
        <div class="auth-dev">${devLinks()}</div>
      </div></div>`;
    } catch (err) {
      const msg = String(err.message || '');
      const say = msg.includes('too_many_requests') ? 'بعتّ طلبات كتير — استنى شوية وجرب تاني'
        : msg.includes('phone_required') ? 'رقم الموبايل مش صح'
        : msg.includes('center_required') ? 'اكتب اسم السنتر'
        : msg.includes('too_long') ? 'في خانة أطول من المسموح'
        : (msg || 'حصل خطأ — جرب تاني');
      toast(say, 'bad');
      btn.disabled = false; btn.textContent = 'ابعت الطلب';
    }
  };
}

function drawLeads() {
  const list = CONSOLE.leads || [];
  const ST = { new: ['جديد', 'bad'], replied: ['تم الرد', 'ok'], closed: ['مقفول', ''] };
  $('#cPanel').innerHTML = `
  <div class="flex mb" style="gap:8px;flex-wrap:wrap">
    <span class="small muted">${list.length} طلب · ${newLeads()} جديد</span>
    <div class="spacer"></div>
    <a class="btn btn-sm" href="#/request" target="_blank" rel="noopener">صفحة الطلب</a>
    <button class="btn btn-sm" id="ldRefresh">تحديث</button>
  </div>
  <div class="card"><div class="tbl-wrap"><table class="tbl"><thead><tr>
    <th>السنتر</th><th>صاحبه</th><th>طلاب متوقع</th><th>المكان</th><th>الحالة</th><th>التاريخ</th><th>الكود</th><th></th>
  </tr></thead><tbody>
  ${list.length ? list.map(l => {
    const b = ST[l.status] || [l.status || '', ''];
    return `<tr>
      <td><div class="t-name">${esc(l.center_name)}</div><div class="t-sub">${esc(l.notes || '')}</div></td>
      <td><div>${esc(l.owner_name || '—')}</div><div class="t-sub" dir="ltr">${esc(l.phone)}</div></td>
      <td class="small">${l.students_expected || '—'}</td>
      <td class="small">${esc(l.city || '—')}</td>
      <td><span class="badge ${b[1]}">${b[0]}</span>${l.replied_at ? '<div class="t-sub">' + fmtDate(String(l.replied_at).slice(0, 10)) + '</div>' : ''}</td>
      <td class="small">${fmtDate(String(l.created_at).slice(0, 10))}</td>
      <td class="small">${l.code ? '<span dir="ltr">' + esc(l.code) + '</span>' : '—'}</td>
      <td style="white-space:nowrap">
        ${l.tenant_id ? '' : `<button class="btn btn-sm btn-primary" data-mk="${l.id}">اعمل كود</button>`}
        ${l.code ? `<a class="btn btn-sm" target="_blank" rel="noopener" href="${codeWa({ code: l.code, tenant_name: l.center_name, owner_name: l.owner_name, phone: l.phone, months: l.code_months || 1, expires_at: l.code_expires })}">${ic('wa')} ابعت الكود</a>` : ''}
        ${l.status !== 'closed' ? `<button class="btn btn-sm" data-st="closed" data-id="${l.id}">قفل</button>` : `<button class="btn btn-sm" data-st="new" data-id="${l.id}">إرجاع</button>`}
      </td></tr>`;
  }).join('') : '<tr><td colspan="8" class="empty">مفيش طلبات لسه — الصفحة العامة: ' + esc(location.origin + location.pathname) + '#/request</td></tr>'}
  </tbody></table></div></div>`;
  $('#ldRefresh').onclick = () => viewConsole();
  $$('#cPanel [data-mk]').forEach(b => b.onclick = () => newSubscriber(list.find(x => x.id === b.dataset.mk)));
  $$('#cPanel [data-st]').forEach(b => b.onclick = async () => {
    try { await must(db.rpc('admin_lead_status', { p_id: b.dataset.id, p_status: b.dataset.st })); await viewConsole(); toast('اتحدّث', 'ok'); }
    catch (e) { toast(e.message, 'bad'); }
  });
}


async function viewConsole() {
  if (!S.isSuper) { $('#view').innerHTML = '<div class="empty">الصفحة دي لصاحب النظام بس</div>'; return; }
  $('#view').innerHTML = '<div class="empty">جار التحميل…</div>';
  try { await loadConsole(); } catch (e) { $('#view').innerHTML = '<div class="card card-pad"><b>حصل خطأ</b><div class="muted small mt-s">' + esc(e.message || String(e)) + '</div></div>'; return; }
  drawConsole();
}

async function loadConsole() {
  const [ov, tenants, codes, log, cfg, leads] = await Promise.all([
    must(db.rpc('admin_overview')),
    must(db.rpc('admin_tenants')),
    must(db.rpc('admin_codes', { p_tenant: null })),
    must(db.rpc('admin_log_list', { p_limit: 120 })),
    must(db.rpc('admin_config')),
    must(db.rpc('admin_leads')).catch(() => [])
  ]);
  CONSOLE.ov = ov || {};
  CONSOLE.tenants = tenants || [];
  CONSOLE.codes = codes || [];
  CONSOLE.log = log || [];
  CONSOLE.leads = leads || [];
  CONSOLE.validDays = Number((cfg && cfg.code_valid_days) || 14);
}

function drawConsole() {
  const o = CONSOLE.ov || {};
  $('#view').innerHTML = `
  <div class="flex mb" style="flex-wrap:wrap;gap:8px">
    <button class="btn btn-primary" id="cNew">${ic('plus')} مشترك جديد</button>
    <button class="btn" id="cCfg">${ic('gear')} إعدادات الأكواد</button>
    <button class="btn" id="cRefresh">${ic('check')} تحديث</button>
    <button class="btn" id="cBackup">${ic('down')} نسخة احتياطية Excel</button>
    <div class="spacer"></div>
    <span class="small muted">كود التفعيل صالح ${CONSOLE.validDays} يوم من إنشائه</span>
  </div>
  <div class="grid g4 mb">
    <div class="stat"><div class="ico">${ic('store')}</div><div><div class="k">السناتر</div><div class="v">${o.tenants || 0}</div></div></div>
    <div class="stat green"><div class="ico">${ic('check')}</div><div><div class="k">نشطة</div><div class="v">${o.active || 0}</div></div></div>
    <div class="stat amber"><div class="ico">${ic('staff')}</div><div><div class="k">بانتظار التفعيل</div><div class="v">${o.pending || 0}</div></div></div>
    <div class="stat red"><div class="ico">${ic('down')}</div><div><div class="k">منتهية</div><div class="v">${o.expired || 0}</div></div></div>
  </div>
  <div class="grid g4 mb">
    <div class="stat"><div class="ico">${ic('users')}</div><div><div class="k">إجمالي الطلاب</div><div class="v">${money(o.students || 0)}</div></div></div>
    <div class="stat green"><div class="ico">${ic('cash')}</div><div><div class="k">إجمالي التحصيل</div><div class="v">${money(o.collected || 0)} <small>جنيه</small></div></div></div>
    <div class="stat red"><div class="ico">${ic('wallet')}</div><div><div class="k">مستحق غير محصل</div><div class="v">${money(o.due || 0)} <small>جنيه</small></div></div></div>
    <div class="stat"><div class="ico">${ic('list')}</div><div><div class="k">أكواد متاحة</div><div class="v">${o.open_codes || 0}</div></div></div>
  </div>
  <div class="flex mb" style="gap:6px;flex-wrap:wrap">
    ${[['tenants', 'السناتر'], ['leads', 'الطلبات'], ['codes', 'الأكواد'], ['log', 'السجل'], ['overview', 'ملخص']].map(([k, t]) =>
      `<button class="btn btn-sm ${CONSOLE.tab === k ? 'btn-primary' : ''}" data-tab="${k}">${t}${k === 'leads' && newLeads() ? ' <span class="badge bad">' + newLeads() + '</span>' : ''}</button>`).join('')}
  </div>
  <div id="cPanel"></div>`;
  $('#cNew').onclick = newSubscriber;
  $('#cRefresh').onclick = () => viewConsole();
  $('#cCfg').onclick = configModal;
  $('#cBackup').onclick = ownerBackup;
  $$('#view [data-tab]').forEach(b => b.onclick = () => { CONSOLE.tab = b.dataset.tab; drawConsole(); });
  if (CONSOLE.tab === 'leads') drawLeads();
  else if (CONSOLE.tab === 'codes') drawCodes();
  else if (CONSOLE.tab === 'log') drawLog();
  else if (CONSOLE.tab === 'overview') drawSummary();
  else drawTenants();
}

function filteredTenants() {
  const q = CONSOLE.q.trim().toLowerCase();
  let list = CONSOLE.tenants.slice();
  if (q) list = list.filter(t => ((t.name || '') + ' ' + (t.owner_name || '') + ' ' + (t.phone || '')).toLowerCase().includes(q));
  if (CONSOLE.sort === 'end') list.sort((a, b) => String(a.sub_end || '9999').localeCompare(String(b.sub_end || '9999')));
  else if (CONSOLE.sort === 'name') list.sort((a, b) => String(a.name).localeCompare(String(b.name), 'ar'));
  else if (CONSOLE.sort === 'students') list.sort((a, b) => (b.students || 0) - (a.students || 0));
  return list;
}

function drawTenants() {
  const list = filteredTenants();
  $('#cPanel').innerHTML = `
  <div class="flex mb" style="gap:8px;flex-wrap:wrap">
    <input class="input" id="cQ" placeholder="ابحث باسم السنتر أو صاحبه أو الموبايل" value="${esc(CONSOLE.q)}" style="max-width:320px">
    <select class="input" id="cSort" style="max-width:200px">
      <option value="new" ${CONSOLE.sort === 'new' ? 'selected' : ''}>الأحدث</option>
      <option value="end" ${CONSOLE.sort === 'end' ? 'selected' : ''}>الأقرب انتهاءً</option>
      <option value="name" ${CONSOLE.sort === 'name' ? 'selected' : ''}>الاسم</option>
      <option value="students" ${CONSOLE.sort === 'students' ? 'selected' : ''}>عدد الطلاب</option>
    </select>
    <div class="spacer"></div><span class="small muted">${list.length} سنتر</span>
  </div>
  <div class="card"><div class="tbl-wrap"><table class="tbl"><thead><tr>
    <th>السنتر</th><th>الحالة</th><th>المدة</th><th>التفعيل</th><th>الانتهاء</th><th>متبقي</th><th>طلاب</th><th>محصل</th><th>آخر دخول</th><th></th>
  </tr></thead><tbody>
  ${list.length ? list.map(t => `<tr>
    <td><div class="t-name">${esc(t.name)}</div><div class="t-sub">${esc(t.owner_name || '—')} · ${esc(t.phone || '')}</div></td>
    <td>${tenBadge(t)}</td>
    <td class="small">${monthsLabel(t.months)}</td>
    <td class="small">${t.sub_start ? fmtDate(t.sub_start) : '—'}</td>
    <td class="small">${t.sub_end ? fmtDate(t.sub_end) : '—'}</td>
    <td class="small">${t.days_left == null ? '—' : (t.days_left >= 0 ? t.days_left + ' يوم' : 'متأخر ' + Math.abs(t.days_left) + ' يوم')}</td>
    <td>${t.students || 0}</td>
    <td class="small">${money(t.collected || 0)}</td>
    <td class="small muted">${t.last_login ? fmtDate(String(t.last_login).slice(0, 10)) : 'لسه'}</td>
    <td style="white-space:nowrap">
      <button class="btn btn-sm" data-view="${t.id}">إدارة</button>
      <button class="btn btn-sm" data-renew="${t.id}">تمديد</button>
    </td></tr>`).join('') : '<tr><td colspan="10" class="empty">مفيش سناتر لسه — اضغط «مشترك جديد»</td></tr>'}
  </tbody></table></div></div>`;
  const q = $('#cQ');
  q.oninput = () => { CONSOLE.q = q.value; const p = q.selectionStart; drawTenants(); const nq = $('#cQ'); nq.focus(); nq.setSelectionRange(p, p); };
  $('#cSort').onchange = e => { CONSOLE.sort = e.target.value; drawTenants(); };
  $$('#cPanel [data-view]').forEach(b => b.onclick = () => tenantDetail(b.dataset.view));
  $$('#cPanel [data-renew]').forEach(b => b.onclick = () => renewTenant(CONSOLE.tenants.find(t => t.id === b.dataset.renew)));
}

function drawCodes() {
  const list = CONSOLE.codes;
  $('#cPanel').innerHTML = `
  <div class="flex mb" style="gap:8px;flex-wrap:wrap"><div class="spacer"></div>
    <span class="small muted">${list.length} كود · المتاح ${list.filter(c => c.status === 'available').length}</span></div>
  <div class="card"><div class="tbl-wrap"><table class="tbl"><thead><tr>
    <th>الكود</th><th>السنتر</th><th>المدة</th><th>صالح لحد</th><th>الحالة</th><th>استُخدم</th><th></th>
  </tr></thead><tbody>
  ${list.length ? list.map(c => `<tr>
    <td><span dir="ltr" style="font-weight:800;letter-spacing:1px">${esc(c.code)}</span></td>
    <td><div class="t-name">${esc(c.tenant_name || '—')}</div><div class="t-sub">${esc(c.owner_name || '')} · ${esc(c.phone || '')}</div></td>
    <td class="small">${monthsLabel(c.months)}</td>
    <td class="small">${c.expires_at ? fmtDate(c.expires_at) : '—'}</td>
    <td>${codeBadge(c.status)}</td>
    <td class="small muted">${c.used_at ? fmtDate(String(c.used_at).slice(0, 10)) + (c.used_by_email ? ' · ' + esc(c.used_by_email) : '') : '—'}</td>
    <td style="white-space:nowrap">
      <button class="btn btn-sm" data-copy="${esc(c.code)}">نسخ</button>
      <a class="btn btn-sm" href="${codeWa(c)}" target="_blank" rel="noopener">واتساب</a>
      ${c.status === 'available' ? `<button class="btn btn-sm" data-ext="${c.id}">تمديد</button>
      <button class="btn btn-sm btn-danger" data-rev="${c.id}">إلغاء</button>` : ''}
      <button class="btn btn-sm" data-repl="${c.tenant_id}" data-months="${c.months || 1}">بديل</button>
      <button class="btn btn-sm" data-ten="${c.tenant_id}">السنتر</button>
    </td></tr>`).join('') : '<tr><td colspan="7" class="empty">مفيش أكواد</td></tr>'}
  </tbody></table></div></div>`;
  $$('#cPanel [data-copy]').forEach(b => b.onclick = () => copyText(b.dataset.copy));
  $$('#cPanel [data-ext]').forEach(b => b.onclick = () => extendCode(b.dataset.ext));
  $$('#cPanel [data-rev]').forEach(b => b.onclick = async () => {
    if (!await confirmBox('إلغاء الكود', 'الكود هيتلغي ومش هينفع يتفعّل. تحب نولّد بديل؟')) return;
    try { await must(db.rpc('admin_revoke_code', { p_id: b.dataset.rev })); toast('تم إلغاء الكود', 'ok'); await viewConsole(); } catch (e) { toast(e.message, 'bad'); }
  });
  $$('#cPanel [data-repl]').forEach(b => b.onclick = () => makeCode(b.dataset.repl, Number(b.dataset.months) || 1));
  $$('#cPanel [data-ten]').forEach(b => b.onclick = () => tenantDetail(b.dataset.ten));
}

function drawLog() {
  const list = CONSOLE.log;
  $('#cPanel').innerHTML = `<div class="card"><div class="tbl-wrap"><table class="tbl"><thead><tr>
    <th>الوقت</th><th>العملية</th><th>التفاصيل</th><th>السنتر</th><th>بواسطة</th>
  </tr></thead><tbody>
  ${list.length ? list.map(l => `<tr>
    <td class="small muted" dir="ltr">${esc(String(l.created_at || '').replace('T', ' ').slice(0, 16))}</td>
    <td class="small" style="font-weight:700">${esc(l.action)}</td>
    <td class="small">${esc(l.detail || '')}</td>
    <td class="small">${esc(l.tenant_name || '—')}</td>
    <td class="small muted">${esc(l.actor_email || '—')}</td>
  </tr>`).join('') : '<tr><td colspan="5" class="empty">مفيش عمليات مسجلة</td></tr>'}
  </tbody></table></div></div>`;
}

function drawSummary() {
  const o = CONSOLE.ov || {};
  const soon = CONSOLE.tenants.filter(t => t.sub_end && t.days_left != null && t.days_left >= 0 && t.days_left <= 14);
  $('#cPanel').innerHTML = `
  <div class="grid g3 mb">
    <div class="stat"><div class="ico">${ic('cash')}</div><div><div class="k">قيمة اشتراكات نشطة</div><div class="v">${money(o.subs_value || 0)}</div></div></div>
    <div class="stat amber"><div class="ico">${ic('staff')}</div><div><div class="k">هينتهي خلال ١٤ يوم</div><div class="v">${o.expiring_soon || 0}</div></div></div>
    <div class="stat"><div class="ico">${ic('list')}</div><div><div class="k">أكواد اتستخدمت</div><div class="v">${o.used_codes || 0}</div></div></div>
  </div>
  <div class="card">
    <div class="card-head"><h2>اشتراكات قربت تخلص</h2></div>
    <div class="card-pad">
      ${soon.length ? soon.map(t => `<div class="flex" style="padding:8px 0;border-bottom:1px solid #f1f5fb">
        <div class="flex-1"><b>${esc(t.name)}</b><div class="t-sub">${esc(t.owner_name || '')} · ${esc(t.phone || '')}</div></div>
        <span class="badge ${t.days_left <= 3 ? 'bad' : 'warn'}">فاضل ${t.days_left} يوم</span>
        <button class="btn btn-sm" data-renew2="${t.id}">تمديد</button></div>`).join('') : '<div class="muted small">مفيش اشتراكات قربت تخلص 👌</div>'}
    </div>
  </div>`;
  $$('#cPanel [data-renew2]').forEach(b => b.onclick = () => renewTenant(CONSOLE.tenants.find(t => t.id === b.dataset.renew2)));
}

/* ---------- modals ---------- */
function configModal() {
  const m = modal(`
    <div class="modal-head"><h3>إعدادات الأكواد</h3><button class="x" data-close>×</button></div>
    <div class="modal-body">
      <label class="f"><span>مدة صلاحية كود التفعيل (بالأيام)</span>
        <input class="input" type="number" id="cfgDays" min="1" max="365" value="${CONSOLE.validDays}"></label>
      <div class="small muted">الكود الجديد بيتولد بتاريخ صلاحية = النهاردة + المدة دي. لو عدّت، الكود يبقى منتهي ومش هيفعّل حاجة.</div>
    </div>
    <div class="modal-foot"><button class="btn btn-primary" id="cfgSave">حفظ</button><button class="btn" data-close>إلغاء</button></div>`);
  m.querySelector('#cfgSave').onclick = async () => {
    const v = m.querySelector('#cfgDays').value;
    try { await must(db.rpc('admin_set_config', { p_key: 'code_valid_days', p_value: String(v) })); closeModal(); toast('تم الحفظ', 'ok'); await viewConsole(); }
    catch (e) { toast(e.message, 'bad'); }
  };
}

function newSubscriber(lead) {
  const m = modal(`
    <div class="modal-head"><h3>${lead ? 'مشترك جديد من طلب: ' + esc(lead.center_name || '') : 'مشترك جديد'}</h3><button class="x" data-close>×</button></div>
    <div class="modal-body">
      ${lead ? '<p class="small muted" style="margin:0 0 10px">البيانات متعبّاة من الطلب — راجعها، اختار المدة، وولّد الكود.</p>' : ''}
      <label class="f"><span>اسم السنتر</span><input class="input" id="nsName" placeholder="مثال: سنتر النخبة" value="${esc(lead ? (lead.center_name || '') : '')}"></label>
      <div class="row">
        <label class="f flex-1"><span>اسم صاحبه</span><input class="input" id="nsOwner" placeholder="الاسم بالكامل" value="${esc(lead ? (lead.owner_name || '') : '')}"></label>
        <label class="f flex-1"><span>الموبايل (واتساب)</span><input class="input" id="nsPhone" dir="ltr" placeholder="01xxxxxxxxx" value="${esc(lead ? (lead.phone || '') : '')}"></label>
      </div>
      <div class="row">
        <label class="f flex-1"><span>الباقة</span><select class="input" id="nsPlan">
          <option value="basic">أساسي</option><option value="pro">متقدم</option></select></label>
        <label class="f flex-1"><span>مدة الاشتراك</span><select class="input" id="nsMonths">
          ${MONTH_OPTS.map(x => `<option value="${x}" ${x === 1 ? 'selected' : ''}>${monthsLabel(x)}</option>`).join('')}</select></label>
        <label class="f flex-1"><span>المبلغ</span><input class="input" type="number" id="nsAmount" value="0"></label>
      </div>
      <label class="f"><span>ملاحظات</span><input class="input" id="nsNotes" placeholder="اختياري" value="${esc(lead ? [lead.city, lead.students_expected ? lead.students_expected + ' طالب' : '', lead.notes].filter(Boolean).join(' · ') : '')}"></label>
      <div class="card card-pad" id="nsSummary" style="background:#f5f9ff;border-color:#dbe8ff"></div>
    </div>
    <div class="modal-foot"><button class="btn btn-primary" id="nsSave">حفظ وتوليد كود</button><button class="btn" data-close>إلغاء</button></div>`);
  const upd = () => {
    const months = Number(m.querySelector('#nsMonths').value);
    const end = addMonthsISO(months);
    m.querySelector('#nsSummary').innerHTML =
      `<div class="small" style="font-weight:700">لو اتفعّل النهاردة: الاشتراك لحد <span dir="ltr">${fmtDate(end)}</span> (${monthsLabel(months)})</div>
       <div class="small muted">كود التفعيل صالح لحد <span dir="ltr">${fmtDate(addDaysISO(CONSOLE.validDays))}</span> — والاشتراك يبدأ من يوم التفعيل مش من النهاردة.</div>`;
  };
  m.querySelector('#nsMonths').onchange = upd; upd();
  m.querySelector('#nsSave').onclick = async () => {
    const name = m.querySelector('#nsName').value.trim();
    if (!name) return toast('اكتب اسم السنتر', 'bad');
    const btn = m.querySelector('#nsSave'); btn.disabled = true;
    try {
      const r = await must(db.rpc('admin_save_tenant', {
        p_id: null, p_name: name,
        p_owner: m.querySelector('#nsOwner').value.trim(),
        p_phone: m.querySelector('#nsPhone').value.trim(),
        p_plan: m.querySelector('#nsPlan').value,
        p_months: Number(m.querySelector('#nsMonths').value),
        p_amount: Number(m.querySelector('#nsAmount').value || 0),
        p_status: 'pending',
        p_notes: m.querySelector('#nsNotes').value.trim()
      }));
      if (lead) {
        try { await must(db.rpc('admin_lead_link', { p_id: lead.id, p_tenant: r.tenant_id, p_code: r.code, p_months: r.months, p_expires: addDaysISO(CONSOLE.validDays) })); }
        catch (e) { console.warn(e); }
      }
      await viewConsole();
      codeCard({ code: r.code, tenant_name: name, owner_name: m.querySelector('#nsOwner').value.trim(), phone: m.querySelector('#nsPhone').value.trim(), months: r.months, expires_at: addDaysISO(CONSOLE.validDays) });
    } catch (e) { toast(e.message, 'bad'); btn.disabled = false; }
  };
}

function codeCard(c) {
  const m = modal(`
    <div class="modal-head"><h3>كود تفعيل «${esc(c.tenant_name || '')}»</h3><button class="x" data-close>×</button></div>
    <div class="modal-body">
      <div class="card card-pad" style="background:#eef4ff;border-color:#c7dbff;text-align:center">
        <div class="small" style="font-weight:800">كود التفعيل</div>
        <div dir="ltr" style="font-size:26px;font-weight:800;letter-spacing:2px;margin:6px 0">${esc(c.code)}</div>
        <div class="small muted">${monthsLabel(c.months)} · صالح لحد ${fmtDate(c.expires_at)}</div>
      </div>
      <div class="small muted">الكود بيتفعّل مرة واحدة بس، والاشتراك يبدأ من يوم التفعيل.</div>
    </div>
    <div class="modal-foot">
      <button class="btn btn-primary" id="ccCopy">نسخ</button>
      <a class="btn" id="ccWa" href="${codeWa(c)}" target="_blank" rel="noopener">${ic('wa')} ابعت واتساب</a>
      <button class="btn" data-close>تم</button>
    </div>`);
  m.querySelector('#ccCopy').onclick = () => copyText(c.code);
}

function renewTenant(t) {
  if (!t) return;
  const m = modal(`
    <div class="modal-head"><h3>تمديد «${esc(t.name)}»</h3><button class="x" data-close>×</button></div>
    <div class="modal-body">
      <div class="small muted">الانتهاء الحالي: ${t.sub_end ? fmtDate(t.sub_end) : 'لسه مش متفعل'}</div>
      <label class="f"><span>المدة</span><select class="input" id="rnMonths">
        ${MONTH_OPTS.map(x => `<option value="${x}" ${x === 1 ? 'selected' : ''}>${monthsLabel(x)}</option>`).join('')}</select></label>
      <label class="f"><span>المبلغ المدفوع</span><input class="input" type="number" id="rnAmount" value="${Number(t.amount || 0)}"></label>
      <div class="small" id="rnPreview"></div>
    </div>
    <div class="modal-foot"><button class="btn btn-primary" id="rnSave">تمديد</button><button class="btn" data-close>إلغاء</button></div>`);
  const upd = () => {
    const months = Number(m.querySelector('#rnMonths').value);
    const base = t.sub_end && daysBetween(t.sub_end, todayISO()) <= 0 ? t.sub_end : todayISO();
    m.querySelector('#rnPreview').innerHTML = 'هينتهي في <b dir="ltr">' + fmtDate(addMonthsISOFrom(base, months)) + '</b>';
  };
  m.querySelector('#rnMonths').onchange = upd; upd();
  m.querySelector('#rnSave').onclick = async () => {
    try {
      await must(db.rpc('admin_renew', { p_tenant: t.id, p_months: Number(m.querySelector('#rnMonths').value), p_amount: Number(m.querySelector('#rnAmount').value || 0) }));
      closeModal(); toast('تم التمديد', 'ok'); await viewConsole();
    } catch (e) { toast(e.message, 'bad'); }
  };
}
function addMonthsISOFrom(baseISO, months) {
  const d = new Date(baseISO + 'T00:00:00');
  d.setMonth(d.getMonth() + Number(months || 0));
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

async function makeCode(tenantId, months) {
  const m = modal(`
    <div class="modal-head"><h3>كود جديد</h3><button class="x" data-close>×</button></div>
    <div class="modal-body">
      <label class="f"><span>مدة الاشتراك</span><select class="input" id="mcMonths">
        ${MONTH_OPTS.map(x => `<option value="${x}" ${Number(months) === x ? 'selected' : ''}>${monthsLabel(x)}</option>`).join('')}</select></label>
      <div class="small muted">الكود صالح للتفعيل ${CONSOLE.validDays} يوم، والاشتراك يبدأ من يوم التفعيل.</div>
    </div>
    <div class="modal-foot"><button class="btn btn-primary" id="mcGo">توليد</button><button class="btn" data-close>إلغاء</button></div>`);
  m.querySelector('#mcGo').onclick = async () => {
    try {
      const r = await must(db.rpc('admin_new_code', { p_tenant: tenantId, p_months: Number(m.querySelector('#mcMonths').value), p_days: null }));
      const t = CONSOLE.tenants.find(x => x.id === tenantId) || {};
      await viewConsole();
      codeCard({ code: r.code, tenant_name: t.name, owner_name: t.owner_name, phone: t.phone, months: r.months, expires_at: addDaysISO(CONSOLE.validDays) });
    } catch (e) { toast(e.message, 'bad'); }
  };
}

async function extendCode(codeId) {
  const m = modal(`
    <div class="modal-head"><h3>تمديد صلاحية الكود</h3><button class="x" data-close>×</button></div>
    <div class="modal-body">
      <label class="f"><span>زيادة (أيام)</span><select class="input" id="ecDays">
        ${[7, 14, 30, 60, 90].map(d => `<option value="${d}" ${d === 14 ? 'selected' : ''}>${d} يوم</option>`).join('')}</select></label>
    </div>
    <div class="modal-foot"><button class="btn btn-primary" id="ecGo">تمديد</button><button class="btn" data-close>إلغاء</button></div>`);
  m.querySelector('#ecGo').onclick = async () => {
    try { await must(db.rpc('admin_extend_code', { p_id: codeId, p_days: Number(m.querySelector('#ecDays').value) })); closeModal(); toast('تم التمديد', 'ok'); await viewConsole(); }
    catch (e) { toast(e.message, 'bad'); }
  };
}

async function tenantDetail(id) {
  let d;
  try { d = await must(db.rpc('admin_tenant', { p_id: id })); } catch (e) { return toast(e.message, 'bad'); }
  const t = d.tenant || {};
  const st = d.stats || {};
  const m = modal(`
    <div class="modal-head"><h3>${esc(t.name || '')}</h3><button class="x" data-close>×</button></div>
    <div class="modal-body">
      <div class="grid g3 mb">
        <div class="stat"><div><div class="k">الطلاب</div><div class="v">${st.students || 0}</div></div></div>
        <div class="stat"><div><div class="k">المحصل</div><div class="v">${money(st.collected || 0)}</div></div></div>
        <div class="stat"><div><div class="k">المستحق</div><div class="v">${money(st.due || 0)}</div></div></div>
      </div>
      <div class="small mb">${tenBadge(t)} · ${monthsLabel(t.months)} · من ${t.sub_start ? fmtDate(t.sub_start) : '—'} لحد ${t.sub_end ? fmtDate(t.sub_end) : '—'}</div>
      <div class="row">
        <label class="f flex-1"><span>اسم السنتر</span><input class="input" id="dtName" value="${esc(t.name || '')}"></label>
        <label class="f flex-1"><span>صاحبه</span><input class="input" id="dtOwner" value="${esc(t.owner_name || '')}"></label>
      </div>
      <div class="row">
        <label class="f flex-1"><span>الموبايل</span><input class="input" id="dtPhone" dir="ltr" value="${esc(t.phone || '')}"></label>
        <label class="f flex-1"><span>الباقة</span><select class="input" id="dtPlan">
          ${['basic', 'pro', 'owner'].map(p => `<option value="${p}" ${t.plan === p ? 'selected' : ''}>${PLAN_LABEL[p]}</option>`).join('')}</select></label>
        <label class="f flex-1"><span>المبلغ</span><input class="input" type="number" id="dtAmount" value="${Number(t.amount || 0)}"></label>
      </div>
      <div class="flex mb" style="gap:6px;flex-wrap:wrap">
        <button class="btn btn-sm" id="dtRenew">تمديد</button>
        <button class="btn btn-sm" id="dtCode">كود جديد</button>
        <button class="btn btn-sm ${t.status === 'suspended' ? '' : 'btn-danger'}" id="dtToggle">${t.status === 'suspended' ? 'فتح السنتر' : 'إيقاف السنتر'}</button>
      </div>
      <div class="small" style="font-weight:800;margin-top:6px">الأكواد</div>
      <div class="tbl-wrap mb"><table class="tbl"><tbody>
        ${(d.codes || []).length ? d.codes.map(c => `<tr><td dir="ltr" class="small" style="font-weight:800">${esc(c.code)}</td>
          <td class="small">${monthsLabel(c.months)}</td><td>${codeBadge(c.display_status || c.status)}</td>
          <td class="small muted">${c.used_at ? fmtDate(String(c.used_at).slice(0, 10)) + ' · ' + esc(c.used_by_email || '') : (c.expires_at ? 'لحد ' + fmtDate(c.expires_at) : '')}</td></tr>`).join('') : '<tr><td class="empty">مفيش أكواد</td></tr>'}
      </tbody></table></div>
      <div class="small" style="font-weight:800">آخر العمليات</div>
      <div class="small muted">${(d.log || []).length ? d.log.map(l => esc(l.action) + ' · ' + esc(l.detail || '') + ' · ' + fmtDate(String(l.created_at).slice(0, 10))).join('<br>') : 'مفيش'}</div>
    </div>
    <div class="modal-foot"><button class="btn btn-primary" id="dtSave">حفظ</button><button class="btn" data-close>إغلاق</button></div>`, { wide: true });
  m.querySelector('#dtSave').onclick = async () => {
    try {
      await must(db.rpc('admin_save_tenant', {
        p_id: t.id, p_name: m.querySelector('#dtName').value.trim(),
        p_owner: m.querySelector('#dtOwner').value.trim(), p_phone: m.querySelector('#dtPhone').value.trim(),
        p_plan: m.querySelector('#dtPlan').value, p_months: t.months || 1,
        p_amount: Number(m.querySelector('#dtAmount').value || 0), p_status: t.status, p_notes: t.notes || null
      }));
      closeModal(); toast('تم الحفظ', 'ok'); await viewConsole();
    } catch (e) { toast(e.message, 'bad'); }
  };
  m.querySelector('#dtRenew').onclick = () => { closeModal(); renewTenant(t); };
  m.querySelector('#dtCode').onclick = () => { closeModal(); makeCode(t.id, t.months || 1); };
  m.querySelector('#dtToggle').onclick = async () => {
    try {
      await must(db.rpc('admin_set_status', { p_tenant: t.id, p_status: t.status === 'suspended' ? 'active' : 'suspended' }));
      closeModal(); toast('تم التحديث', 'ok'); await viewConsole();
    } catch (e) { toast(e.message, 'bad'); }
  };
}

/* ============================================================
   boot
   ============================================================ */
/* ============================================================
   My plan (center owner)
   ============================================================ */
async function viewPlan() {
  const t = S.tenant || {};
  const isOwnerPlan = t.plan === 'owner';
  const end = t.sub_end || t.trial_ends || null;
  const left = end ? daysBetween(todayISO(), end) : null;
  const overdue = end ? daysBetween(end, todayISO()) > 0 : false;
  const st = t.status === 'suspended' ? { t: 'موقوف', c: 'bad' }
    : (overdue ? { t: 'متأخر', c: 'bad' }
    : (t.status === 'trial' ? { t: 'تجريبي', c: 'warn' } : { t: 'نشط', c: 'ok' }));
  const planName = ({ owner: 'باقة المالك', trial: 'تجريبي', basic: 'أساسية', pro: 'متقدمة', yearly: 'سنوية' })[t.plan] || t.plan || '—';
  $('#view').innerHTML = `
  <div class="grid g2">
    <div class="card card-pad">
      <div class="flex" style="align-items:center;gap:12px">
        ${logoBox(52)}
        <div><b style="font-size:17px">${esc(S.settings?.center_name || t.name || '')}</b><div class="t-sub">${esc(planName)}</div></div>
        <div class="spacer"></div>
        <span class="badge ${st.c}">${st.t}</span>
      </div>
      <div class="mt">
        <div class="p-line"><span class="muted small">الباقة</span><b>${esc(planName)}</b></div>
        <div class="p-line"><span class="muted small">حالة الاشتراك</span><b>${st.t}</b></div>
        <div class="p-line"><span class="muted small">آخر يوم</span><b>${end ? fmtDate(end) : (isOwnerPlan ? 'بدون انتهاء' : '—')}</b></div>
        <div class="p-line"><span class="muted small">المتبقي</span><b>${end ? (overdue ? 'انتهى من ' + Math.abs(left) + ' يوم' : left + ' يوم') : '—'}</b></div>
        <div class="p-line"><span class="muted small">قيمة الاشتراك</span><b>${money(t.amount)} ${esc(currency())}</b></div>
      </div>
      <a class="btn btn-primary btn-block mt" target="_blank" rel="noopener"
         href="${supportLink('مرحبًا، عايز أجدد اشتراك سنتر ' + (t.name || '') + ' في ENGMS')}">تجديد على واتساب</a>
    </div>
    <div class="card card-pad">
      <b>إيه اللي في النظام؟</b>
      <div class="mt-s">
        ${['طلاب وكروت QR وحضور بالكاميرا', 'مجموعات وحصص ومدرسين ومساعدين', 'مدفوعات وإيصالات ومصروفات وكاش فلو', 'متأخرين في الدفع ورسايل واتساب جاهزة', 'امتحانات ودرجات ومرتبات (شهري أو بالحصة)', 'بوابة للطالب وولي الأمر + تقارير'].map(x => `<div class="p-line"><span>${x}</span><span class="badge ok">✓</span></div>`).join('')}
      </div>
      <p class="small muted mt">البيانات بتتنسخ احتياطي كل يوم على السيرفر. للدعم الفني كلمنا على واتساب <span dir="ltr">+${SUPPORT_WA}</span>.</p>
    </div>
  </div>`;
}

/* ============================================================
   Student / parent portal
   ============================================================ */
const PT = { tab: 'overview', stu: null, enr: [], groups: [], sessions: [], att: [], pays: [], scores: [], exams: [], loaded: false };

async function renderPortal() {
  $('#app').innerHTML = `
  <div class="portal">
    <div class="p-head">
      <div class="brand">${logoBox(38)}<div><div class="brand-name">${esc(S.settings?.center_name || S.tenant?.name || 'ENGMS')}</div><div class="brand-sub">بوابة ${S.role === 'parent' ? 'ولي الأمر' : 'الطالب'}</div></div></div>
      <div class="spacer"></div>
      <button class="btn btn-sm" id="pOut">${ic('logout')} خروج</button>
    </div>
    <div class="p-tabs" id="pTabs">
      <button data-t="overview" class="on">نظرة عامة</button>
      <button data-t="att">الحضور</button>
      <button data-t="pay">المدفوعات</button>
      <button data-t="scores">الدرجات</button>
    </div>
    <div id="pBody"><div class="empty">جار التحميل…</div></div>
  </div>`;
  $('#pOut').onclick = async () => { await sb.auth.signOut(); location.reload(); };
  $$('#pTabs button').forEach(b => b.onclick = () => {
    PT.tab = b.dataset.t;
    $$('#pTabs button').forEach(x => x.classList.toggle('on', x === b));
    drawPortal();
  });
  try { await loadPortal(); } catch (e) {
    $('#pBody').innerHTML = '<div class="card card-pad"><b>حصل خطأ في تحميل البيانات</b><div class="muted small mt-s">' + esc(e.message || String(e)) + '</div></div>';
    return;
  }
  drawPortal();
}

async function loadPortal() {
  const mine = await must(db.from('students').select('*').limit(1));
  PT.stu = mine[0] || null;
  if (!PT.stu) return;
  const sid = PT.stu.id;
  const [enr, att, pays, scores] = await Promise.all([
    must(db.from('enrollments').select('*').eq('student_id', sid)),
    must(db.from('attendance').select('*').eq('student_id', sid)),
    must(db.from('payments').select('*').eq('student_id', sid).order('created_at', { ascending: false })),
    must(db.from('exam_scores').select('*').eq('student_id', sid))
  ]);
  PT.enr = enr; PT.att = att; PT.pays = pays; PT.scores = scores;
  const gids = enr.map(e => e.group_id);
  PT.groups = gids.length ? await must(db.from('groups').select('*').in('id', gids)) : [];
  PT.sessions = gids.length ? await must(db.from('sessions').select('*').in('group_id', gids).order('session_date', { ascending: false }).limit(80)) : [];
  const eids = Array.from(new Set(scores.map(x => x.exam_id)));
  PT.exams = eids.length ? await must(db.from('exams').select('*').in('id', eids)) : [];
  PT.loaded = true;
}

function drawPortal() {
  const body = $('#pBody');
  if (!PT.stu) {
    body.innerHTML = '<div class="card card-pad center"><b>حسابك مش مربوط بطالب</b><div class="muted small mt-s">اطلب من إدارة السنتر كود بوابة جديد واكتبه من صفحة الدخول.</div></div>';
    return;
  }
  const st = PT.stu;
  const attMap = {}; PT.att.forEach(a => { attMap[a.session_id] = a.status; });
  const present = PT.att.filter(a => a.status === 'present').length;
  const late = PT.att.filter(a => a.status === 'late').length;
  const absent = PT.att.filter(a => a.status === 'absent').length;
  const marked = present + late + absent;
  const pct = marked ? Math.round(((present + late) / marked) * 100) : null;
  const due = PT.pays.reduce((t, p) => t + Math.max(0, Number(p.amount || 0) - Number(p.discount || 0) - Number(p.paid || 0)), 0);

  if (PT.tab === 'overview') {
    body.innerHTML = `
    <div class="card card-pad mb">
      <div class="p-who"><div class="p-av">${esc((st.name || '؟').slice(0, 1))}</div>
        <div><b style="font-size:17px">${esc(st.name)}</b><div class="t-sub" dir="ltr">${esc(st.code)}</div></div></div>
      <div class="grid g2 mt">
        <div class="p-stat"><span>الحضور</span><b>${pct === null ? '—' : pct + '%'}</b><small>${present + late} من ${marked} حصة</small></div>
        <div class="p-stat"><span>المستحق</span><b>${money(due)} ${esc(currency())}</b><small>${PT.pays.filter(p => Number(p.paid || 0) < Number(p.amount || 0) - Number(p.discount || 0)).length} دفعة مفتوحة</small></div>
      </div>
    </div>
    <div class="card card-pad mb">
      <div class="flex"><b>مجموعاتي</b><span class="spacer"></span><span class="muted small">${PT.groups.length}</span></div>
      <div class="mt-s">${PT.groups.length ? PT.groups.map(g => `<div class="p-line"><b>${esc(g.name)}</b><span class="t-sub" dir="ltr">${esc(g.time_from || '')}${g.time_to ? ' - ' + esc(g.time_to) : ''}</span></div>`).join('') : '<div class="muted small">لسه مش مسجل في مجموعة</div>'}</div>
    </div>
    <div class="card card-pad">
      <div class="flex"><b>آخر الدرجات</b><span class="spacer"></span><a class="btn btn-sm" href="#" id="goScores">الكل</a></div>
      <div class="mt-s">${PT.scores.length ? PT.scores.slice(0, 3).map(sc0 => {
        const ex = PT.exams.find(e => e.id === sc0.exam_id) || {};
        return `<div class="p-line"><b>${esc(ex.title || 'امتحان')}</b><span class="badge blue" dir="ltr">${money(sc0.score)} / ${money(ex.max_score)}</span></div>`;
      }).join('') : '<div class="muted small">لسه مفيش درجات</div>'}</div>
    </div>`;
    const gs = $('#goScores'); if (gs) gs.onclick = e => { e.preventDefault(); PT.tab = 'scores'; $$('#pTabs button').forEach(x => x.classList.toggle('on', x.dataset.t === 'scores')); drawPortal(); };
    return;
  }

  if (PT.tab === 'att') {
    const rows = PT.sessions.map(s => {
      const stat = attMap[s.id];
      const g = PT.groups.find(x => x.id === s.group_id) || {};
      return `<tr><td>${fmtDate(s.session_date)}</td><td class="small">${esc(g.name || '')}</td>
        <td>${stat ? `<span class="badge ${stat === 'present' ? 'ok' : (stat === 'late' ? 'warn' : 'bad')}">${stat === 'present' ? 'حاضر' : (stat === 'late' ? 'متأخر' : 'غايب')}</span>` : '<span class="muted small">—</span>'}</td></tr>`;
    }).join('');
    body.innerHTML = `
    <div class="grid g3 mb">
      <div class="p-stat"><span>حاضر</span><b>${present}</b></div>
      <div class="p-stat"><span>متأخر</span><b>${late}</b></div>
      <div class="p-stat"><span>غايب</span><b>${absent}</b></div>
    </div>
    <div class="card"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>الحصة</th><th>المجموعة</th><th>الحالة</th></tr></thead>
    <tbody>${rows || '<tr><td colspan="3" class="empty">لسه مفيش حصص</td></tr>'}</tbody></table></div></div>`;
    return;
  }

  if (PT.tab === 'pay') {
    body.innerHTML = `
    <div class="card"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>الشهر</th><th>المطلوب</th><th>مدفوع</th><th>المتبقي</th><th>الحالة</th></tr></thead><tbody>
    ${PT.pays.length ? PT.pays.map(p => {
      const rem = Math.max(0, Number(p.amount || 0) - Number(p.discount || 0) - Number(p.paid || 0));
      const s0 = payStatus(p);
      return `<tr><td class="small">${esc(periodLabel(p.period))}</td><td>${money(p.amount)}</td><td>${money(p.paid)}</td><td><b>${money(rem)}</b></td><td><span class="badge ${s0.c}">${s0.t}</span></td></tr>`;
    }).join('') : '<tr><td colspan="5" class="empty">لسه مفيش مدفوعات</td></tr>'}
    </tbody></table></div></div>`;
    return;
  }

  if (PT.tab === 'scores') {
    const rows = PT.scores.map(sc0 => {
      const ex = PT.exams.find(e => e.id === sc0.exam_id) || {};
      const pctS = ex.max_score ? Math.round((Number(sc0.score || 0) / Number(ex.max_score)) * 100) : null;
      return `<tr><td><div class="t-name">${esc(ex.title || 'امتحان')}</div><div class="t-sub">${ex.exam_date ? fmtDate(ex.exam_date) : ''}</div></td>
        <td><b>${money(sc0.score)}</b></td><td class="small">${money(ex.max_score)}</td>
        <td>${pctS === null ? '—' : `<span class="badge ${pctS >= 50 ? 'ok' : 'bad'}">${pctS}%</span>`}</td></tr>`;
    }).join('');
    body.innerHTML = `<div class="card"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>الامتحان</th><th>الدرجة</th><th>من</th><th>النسبة</th></tr></thead><tbody>
      ${rows || '<tr><td colspan="4" class="empty">لسه مفيش درجات</td></tr>'}</tbody></table></div></div>`;
    return;
  }
}

window.addEventListener('hashchange', async () => {
  stopScan();
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return start();
  route();
});
document.addEventListener('visibilitychange', () => { if (document.hidden) stopScan(); });
start();
