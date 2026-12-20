/* ================= 系统设置 ================= */
const SYS_KEY = 'ciyuan_system_v1';

function loadSys(){
  let d = {
    password:'061123',
    theme:'system',
    homeWallpaper:'',
    lockWallpaper:'',
    keepAlive:false,
    notify:false
  };
  try{
    const raw = localStorage.getItem(SYS_KEY);
    if (raw){
      const o = JSON.parse(raw);
      if (o && typeof o === 'object'){
        d = { ...d, ...o };
        if (typeof d.password !== 'string' || !/^\d{6}$/.test(d.password)) d.password = '061123';
        if (d.theme !== 'system' && d.theme !== 'light' && d.theme !== 'dark') d.theme = 'system';
        d.homeWallpaper = typeof d.homeWallpaper === 'string' ? d.homeWallpaper : '';
        d.lockWallpaper = typeof d.lockWallpaper === 'string' ? d.lockWallpaper : '';
        d.keepAlive = !!d.keepAlive;
        d.notify = !!d.notify;
        if (!d.keepAlive) d.notify = false;
      }
    }
  }catch(e){}
  return d;
}

let sys = loadSys();
let PASSWORD = sys.password;

function saveSys(){
  try{
    localStorage.setItem(SYS_KEY, JSON.stringify(sys));
    return true;
  }catch(e){
    toast('保存失败：本地存储不足');
    return false;
  }
}

/* ================= 基础 ================= */
const lockScreen = document.getElementById('lockScreen');
const passcodeScreen = document.getElementById('passcodeScreen');
const homeScreen = document.getElementById('homeScreen');
const appGrid = document.getElementById('appGrid');
const dock = document.getElementById('dock');
const appView = document.getElementById('appView');
const dots = document.getElementById('dots');
const keypad = document.getElementById('keypad');
const screenEl = document.getElementById('screen');

let code = '';

/* ================= 主题 ================= */
function applyTheme(){
  const mode = sys.theme || 'system';
  const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  const isDark = mode === 'dark' || (mode === 'system' && prefersDark);
  document.documentElement.classList.toggle('theme-dark', !!isDark);

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme){
    metaTheme.setAttribute('content', isDark ? '#0b1220' : '#f2f4f8');
  }
}

try{
  if (window.matchMedia){
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => { if ((sys.theme || 'system') === 'system') applyTheme(); };
    if (mq.addEventListener) mq.addEventListener('change', onChange);
    else if (mq.addListener) mq.addListener(onChange);
  }
}catch(e){}

/* ================= 壁纸 ================= */
function applyWallpaper(){
  const home = document.getElementById('homeScreen');
  const lock = document.getElementById('lockScreen');
  if (!home || !lock) return;

  if (sys.homeWallpaper){
    home.style.backgroundImage = `url("${sys.homeWallpaper}")`;
    home.style.backgroundSize = 'cover';
    home.style.backgroundPosition = 'center';
  } else {
    home.style.backgroundImage = '';
    home.style.backgroundSize = '';
    home.style.backgroundPosition = '';
  }

  if (sys.lockWallpaper){
    lock.style.backgroundImage =
      `linear-gradient(rgba(255,255,255,.28), rgba(255,255,255,.28)), url("${sys.lockWallpaper}")`;
    lock.style.backgroundSize = 'cover';
    lock.style.backgroundPosition = 'center';
  } else {
    lock.style.backgroundImage = '';
    lock.style.backgroundSize = '';
    lock.style.backgroundPosition = '';
  }
}

applyTheme();
applyWallpaper();

/* ================= 时间 ================= */
function tick(){
  const d = new Date();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const t = `${hh}:${mm}`;

  const lockTimeEl = document.getElementById('lockTime');
  if (lockTimeEl) lockTimeEl.textContent = t;

  const statusTimeEl = document.getElementById('statusTime');
  if (statusTimeEl) statusTimeEl.textContent = t;

  const week = ['星期日','星期一','星期二','星期三','星期四','星期五','星期六'][d.getDay()];
  const lockDateEl = document.getElementById('lockDate');
  if (lockDateEl) lockDateEl.textContent = `${d.getMonth() + 1}月${d.getDate()}日 ${week}`;
}
tick();
setInterval(tick, 1000);

/* ================= 锁屏上滑 ================= */
let lockDrag = null;

lockScreen.addEventListener('pointerdown', e => {
  if (lockScreen.classList.contains('hidden')) return;
  lockDrag = { y:e.clientY, delta:0 };
  lockScreen.style.transition = 'none';
});

window.addEventListener('pointermove', e => {
  if (!lockDrag) return;
  const d = e.clientY - lockDrag.y;
  lockDrag.delta = Math.min(0, d);
  lockScreen.style.transform = `translateY(${lockDrag.delta}px)`;
});

window.addEventListener('pointerup', () => {
  if (!lockDrag) return;
  const d = lockDrag.delta;
  lockDrag = null;
  lockScreen.style.transition = '';

  if (d < -90) {
    showPasscode();
  } else {
    lockScreen.style.transform = '';
  }
});

window.addEventListener('pointercancel', () => {
  if (!lockDrag) return;
  lockDrag = null;
  lockScreen.style.transition = '';
  lockScreen.style.transform = '';
});

function showPasscode(){
  passcodeScreen.classList.add('show');
  lockScreen.style.transition = '';
  lockScreen.style.transform = 'translateY(-100%)';
}

/* ================= 密码输入 ================= */
function renderDots(){
  [...dots.children].forEach((d, i) => {
    d.classList.toggle('on', i < code.length);
  });
}

keypad.addEventListener('pointerdown', e => {
  const k = e.target.closest('.key');
  if (!k || !k.dataset.k) return;
  e.preventDefault();

  if (k.dataset.k === 'del') {
    code = code.slice(0, -1);
    renderDots();
    return;
  }

  if (code.length >= 6) return;
  code += k.dataset.k;
  renderDots();

  if (code.length === 6) {
    setTimeout(checkCode, 150);
  }
});

function checkCode(){
  if (code === PASSWORD) {
    unlock();
  } else {
    passcodeScreen.classList.add('shake');
    setTimeout(() => {
      passcodeScreen.classList.remove('shake');
      code = '';
      renderDots();
    }, 420);
  }
}

function unlock(){
  code = '';
  renderDots();

  passcodeScreen.classList.remove('show');
  lockScreen.classList.add('hidden');
  lockScreen.style.transform = '';
  homeScreen.classList.add('show');
}

/* ================= 纯色矢量图标 ================= */
const ICONS = {
  square: `<svg viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
    <path d="M3.5 20.5h17"/>
    <path d="M5.5 20.5V11L12 6.5l6.5 4.5v9.5"/>
    <path d="M9.75 20.5v-5.5h4.5v5.5"/>
  </svg>`,

  music: `<svg viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
    <path d="M9 17.5V5.5l10-2v12"/>
    <circle cx="6.5" cy="17.5" r="2.5"/>
    <circle cx="16.5" cy="15.5" r="2.5"/>
  </svg>`,

  moments: `<svg viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
    <rect x="3.5" y="5" width="17" height="14" rx="2.5"/>
    <circle cx="8.5" cy="10" r="1.5"/>
    <path d="M4.5 17.5l5-4.2 3.5 3 3-2.5 4.5 3.7"/>
  </svg>`,

  role: `<svg viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="12" cy="12" r="8"/>
    <circle cx="9" cy="10.5" r="1.05" fill="#ffffff" stroke="none"/>
    <circle cx="15" cy="10.5" r="1.05" fill="#ffffff" stroke="none"/>
    <path d="M8.8 14.5c.9 1.1 2 1.7 3.2 1.7s2.3-.6 3.2-1.7"/>
  </svg>`,

  chat: `<svg viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
    <path d="M20.5 11.5c0 3.9-3.8 7-8.5 7-1.1 0-2.2-.2-3.2-.5L4 20l1.4-3.2c-1.2-1.3-1.9-3.2-1.9-5.3 0-3.9 3.8-7 8.5-7s8.5 3.1 8.5 7z"/>
    <circle cx="8.5" cy="11.5" r="1" fill="#ffffff" stroke="none"/>
    <circle cx="12" cy="11.5" r="1" fill="#ffffff" stroke="none"/>
    <circle cx="15.5" cy="11.5" r="1" fill="#ffffff" stroke="none"/>
  </svg>`,

  cards: `<svg viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
    <rect x="8" y="4" width="11.5" height="14.5" rx="2.2"/>
    <path d="M5.2 7.2v10.2a2.1 2.1 0 0 0 2.1 2.1h8.4"/>
  </svg>`,

  settings: `<svg viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="12" cy="12" r="3.2"/>
    <path d="M12 3.2v2.3M12 18.5v2.3M3.2 12h2.3M18.5 12h2.3M5.8 5.8l1.6 1.6M16.6 16.6l1.6 1.6M5.8 18.2l1.6-1.6M16.6 7.4l1.6-1.6"/>
  </svg>`,

  moon: `<svg viewBox="0 0 24 24" fill="#ffffff">
    <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z"/>
  </svg>`,

  cat: `<svg viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
    <path d="M5 10.5 4.2 5l4 2.6a8 8 0 0 1 7.6 0L19.8 5 19 10.5v3.2a7 7 0 0 1-14 0z"/>
    <circle cx="9.5" cy="11.8" r="1" fill="#ffffff" stroke="none"/>
    <circle cx="14.5" cy="11.8" r="1" fill="#ffffff" stroke="none"/>
    <path d="M10.8 14.8c.4.4.8.6 1.2.6s.8-.2 1.2-.6"/>
  </svg>`
};

/* ================= Toast ================= */
function toast(msg){
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  screenEl.appendChild(t);

  requestAnimationFrame(() => t.classList.add('show'));

  setTimeout(() => {
    t.classList.remove('show');
    setTimeout(() => t.remove(), 300);
  }, 1500);
}

/* ================= 通用工具 ================= */
function esc(s){
  return String(s == null ? '' : s).replace(/[&<>"']/g, m => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  }[m]));
}

/* ================= 默认头像 ================= */
const DEFAULT_AVATAR = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">' +
    '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0" stop-color="#c7d2fe"/><stop offset="1" stop-color="#818cf8"/>' +
    '</linearGradient></defs>' +
    '<rect width="100" height="100" fill="url(#g)"/>' +
    '<circle cx="50" cy="38" r="17" fill="#ffffff" opacity="0.92"/>' +
    '<path d="M16 96c3-22 17-34 34-34s31 12 34 34z" fill="#ffffff" opacity="0.92"/>' +
  '</svg>'
);

const MY_AVATAR = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">' +
    '<rect width="100" height="100" fill="#5b9bd5"/>' +
    '<circle cx="50" cy="38" r="18" fill="#ffffff" opacity="0.92"/>' +
    '<path d="M14 98c3-23 18-36 36-36s33 13 36 36z" fill="#ffffff" opacity="0.92"/>' +
  '</svg>'
);

function avatarHtml(c){
  const src = (c && c.avatar) ? c.avatar : DEFAULT_AVATAR;
  return `<div class="avatar"><img src="${src}" alt=""></div>`;
}

/* ================= 我方全局资料 ================= */
const MY_PROFILE_KEY = 'ciyuan_my_profile_v1';

let myProfile = loadMyProfile();

function loadMyProfile(){
  try{
    const raw = localStorage.getItem(MY_PROFILE_KEY);
    if (raw){
      const obj = JSON.parse(raw);
      return {
        name: obj.name || '我',
        avatar: obj.avatar || MY_AVATAR
      };
    }
  }catch(e){}
  return {
    name: '我',
    avatar: MY_AVATAR
  };
}

function saveMyProfile(){
  try{
    localStorage.setItem(MY_PROFILE_KEY, JSON.stringify(myProfile));
    return true;
  }catch(e){
    toast('保存失败：本地存储不足');
    return false;
  }
}

/* ================= 美化皮肤存储 ================= */
const BEAUTY_KEY = 'ciyuan_beauty_skins_v1';

let beautySkins = loadBeautySkins();

function loadBeautySkins(){
  try{
    const raw = localStorage.getItem(BEAUTY_KEY);
    if (raw){
      const obj = JSON.parse(raw);
      if (obj && typeof obj === 'object'){
        return {
          chat: Array.isArray(obj.chat) ? obj.chat : [],
          bubble: Array.isArray(obj.bubble) ? obj.bubble : [],
          moments: Array.isArray(obj.moments) ? obj.moments : []
        };
      }
    }
  }catch(e){}
  return { chat: [], bubble: [], moments: [] };
}

function saveBeautySkins(){
  try{
    localStorage.setItem(BEAUTY_KEY, JSON.stringify(beautySkins));
    return true;
  }catch(e){
    toast('保存失败：本地存储不足');
    return false;
  }
}

let beautyStyleEls = {};

function applyBeautyCss(scopeKey, rootSelector, css){
  if (!beautyStyleEls[scopeKey]){
    const style = document.createElement('style');
    style.dataset.beauty = scopeKey;
    document.head.appendChild(style);
    beautyStyleEls[scopeKey] = style;
  }

  if (!css){
    beautyStyleEls[scopeKey].textContent = '';
    return;
  }

  const scoped = scopeCss(css, rootSelector);
  beautyStyleEls[scopeKey].textContent = scoped;
}

function scopeCss(css, rootSelector){
  if (!css) return '';

  const clean = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const result = [];
  const re = /([^{}]+)\{([^{}]*)\}/g;
  let m;

  while ((m = re.exec(clean))){
    const selectors = m[1].split(',').map(s => s.trim()).filter(Boolean);
    const body = m[2].trim();
    if (!body) continue;

    selectors.forEach(sel => {
      if (sel === ':root' || sel.startsWith('@')){
        result.push(`${sel}{${body}}`);
        return;
      }
      const target = sel.startsWith('&')
        ? sel.replace('&', rootSelector)
        : `${rootSelector} ${sel}`;
      result.push(`${target}{${body}}`);
    });
  }

  return result.join('\n');
}

function applyBeautyForContact(contact){
  const s = normalizeSettings(contact.settings);
  const beauty = s.beauty || { chat:null, bubble:null, moments:null };

  const chatCss = beauty.chat && beauty.chat.css ? beauty.chat.css : '';
  applyBeautyCss('chat', '.wx-chat', chatCss);

  const bubbleCss = beauty.bubble && beauty.bubble.css ? beauty.bubble.css : '';
  applyBeautyCss('bubble', '.wx-chat', bubbleCss);

  if (beautyStyleEls.moments){
    beautyStyleEls.moments.textContent = '';
  }
}

/* ================= 聊天设置默认值 ================= */
function normalizeSettings(s){
  s = s || {};

  let bubbleSize = s.bubbleSize;
  let fontSize = s.fontSize;

  if (typeof bubbleSize === 'string'){
    bubbleSize = bubbleSize === 'small' ? 180 : bubbleSize === 'large' ? 290 : 240;
  }
  if (typeof fontSize === 'string'){
    fontSize = fontSize === 'small' ? 13 : fontSize === 'large' ? 17 : 15;
  }

  bubbleSize = Number(bubbleSize);
  fontSize = Number(fontSize);

  if (!Number.isFinite(bubbleSize)) bubbleSize = 240;
  if (!Number.isFinite(fontSize)) fontSize = 15;

  bubbleSize = Math.min(300, Math.max(120, Math.round(bubbleSize)));
  fontSize = Math.min(22, Math.max(12, Math.round(fontSize)));

  let bubbleRadius = Number(s.bubbleRadius);
  if (!Number.isFinite(bubbleRadius)) bubbleRadius = 6;
  bubbleRadius = Math.min(30, Math.max(0, Math.round(bubbleRadius)));

  let avatarSize = Number(s.avatarSize);
  let avatarRadius = Number(s.avatarRadius);

  if (!Number.isFinite(avatarSize)) avatarSize = 35;
  if (!Number.isFinite(avatarRadius)) avatarRadius = 24;

  avatarSize = Math.min(51, Math.max(25, Math.round(avatarSize)));
  avatarRadius = Math.min(50, Math.max(0, Math.round(avatarRadius)));

  const sendMode = s.sendMode === 'enter' ? 'enter' : 'button';

  const ad = s.avatarDisplay || {};
  const avatarDisplay = {
    hideAll: !!ad.hideAll,
    onlyFirstAll: !!ad.onlyFirstAll,
    onlyLastAll: !!ad.onlyLastAll
  };

  if (avatarDisplay.hideAll){
    avatarDisplay.onlyFirstAll = false;
    avatarDisplay.onlyLastAll = false;
  } else if (avatarDisplay.onlyFirstAll){
    avatarDisplay.onlyLastAll = false;
  }

  const b = s.beauty || {};
  const beauty = {
    chat: b.chat || null,
    bubble: b.bubble || null,
    moments: b.moments || null
  };

  const myName = typeof s.myName === 'string' ? s.myName.trim() : '';
  const myAvatar = typeof s.myAvatar === 'string' ? s.myAvatar : '';
  const blockedByMe = !!s.blockedByMe;
  const blockedByRole = !!s.blockedByRole;

  let replyMin = Number(s.replyMin);
  let replyMax = Number(s.replyMax);

  if (!Number.isFinite(replyMin)) replyMin = 1;
  if (!Number.isFinite(replyMax)) replyMax = 16;

  replyMin = Math.round(replyMin);
  replyMax = Math.round(replyMax);

  replyMin = Math.max(1, replyMin);
  replyMax = Math.max(1, replyMax);

  if (replyMin > replyMax){
    const t = replyMin;
    replyMin = replyMax;
    replyMax = t;
  }

  let activeMin = Number(s.activeMin);
  let activeMax = Number(s.activeMax);

  if (!Number.isFinite(activeMin)) activeMin = 1;
  if (!Number.isFinite(activeMax)) activeMax = 16;

  activeMin = Math.round(activeMin);
  activeMax = Math.round(activeMax);

  activeMin = Math.max(1, activeMin);
  activeMax = Math.max(1, activeMax);

  if (activeMin > activeMax){
    const t = activeMin;
    activeMin = activeMax;
    activeMax = t;
  }

  let momentMin = Number(s.momentMin);
  let momentMax = Number(s.momentMax);

  if (!Number.isFinite(momentMin)) momentMin = 1;
  if (!Number.isFinite(momentMax)) momentMax = 16;

  momentMin = Math.round(momentMin);
  momentMax = Math.round(momentMax);

  momentMin = Math.max(1, momentMin);
  momentMax = Math.max(1, momentMax);

  if (momentMin > momentMax){
    const t = momentMin;
    momentMin = momentMax;
    momentMax = t;
  }

  let commentMin = Number(s.commentMin);
  let commentMax = Number(s.commentMax);

  if (!Number.isFinite(commentMin)) commentMin = 1;
  if (!Number.isFinite(commentMax)) commentMax = 16;

  commentMin = Math.round(commentMin);
  commentMax = Math.round(commentMax);

  commentMin = Math.max(1, commentMin);
  commentMax = Math.max(1, commentMax);

  if (commentMin > commentMax){
    const t = commentMin;
    commentMin = commentMax;
    commentMax = t;
  }

  return {
    bubbleSize,
    bubbleRadius,
    fontSize,
    readReceipt: !!s.readReceipt,
    showTimestamp: !!s.showTimestamp,
    sendMode,
    avatarSize,
    avatarRadius,
    avatarDisplay,
    beauty,
    myName,
    myAvatar,
    blockedByMe,
    blockedByRole,
    replyMin,
    replyMax,
    activeMin,
    activeMax,
    momentMin,
    momentMax,
    commentMin,
    commentMax
  };
}

function getMyProfileForContact(contact){
  const s = normalizeSettings(contact && contact.settings);
  return {
    name: s.myName || '我',
    avatar: s.myAvatar || MY_AVATAR
  };
}

function getAvatarDisplaySummary(ad){
  if (!ad) return '全部显示';
  if (ad.hideAll) return '已关闭头像显示';
  if (ad.onlyFirstAll) return '只显示第一条消息头像';
  if (ad.onlyLastAll) return '只显示最后一条消息头像';
  return '全部显示';
}

/* ================= 图片处理 ================= */
function fileToAvatar(file){
  return new Promise((resolve, reject) => {
    if (!file){ reject(new Error('没有选择图片')); return; }
    if (!file.type || !file.type.startsWith('image/')){ reject(new Error('请选择图片文件')); return; }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('读取图片失败'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('图片无效'));
      img.onload = () => {
        const MAX = 160;
        let w = img.naturalWidth || img.width;
        let h = img.naturalHeight || img.height;
        if (!w || !h){ reject(new Error('图片尺寸异常')); return; }
        const scale = Math.min(1, MAX / Math.max(w, h));
        w = Math.max(1, Math.round(w * scale));
        h = Math.max(1, Math.round(h * scale));

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);

        try{ resolve(canvas.toDataURL('image/jpeg', 0.72)); }
        catch(err){ reject(new Error('图片处理失败')); }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function fileToWallpaper(file){
  return new Promise((resolve, reject) => {
    if (!file){ reject(new Error('没有选择图片')); return; }
    if (!file.type || !file.type.startsWith('image/')){ reject(new Error('请选择图片文件')); return; }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('读取图片失败'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('图片无效'));
      img.onload = () => {
        const MAX = 420;
        let w = img.naturalWidth || img.width;
        let h = img.naturalHeight || img.height;
        if (!w || !h){ reject(new Error('图片尺寸异常')); return; }
        const scale = Math.min(1, MAX / Math.max(w, h));
        w = Math.max(1, Math.round(w * scale));
        h = Math.max(1, Math.round(h * scale));

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);

        try{ resolve(canvas.toDataURL('image/jpeg', 0.7)); }
        catch(err){ reject(new Error('图片处理失败')); }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

/* ================= 角色数据 ================= */
const CONTACTS_KEY = 'ciyuan_contacts_v2';

let contacts = loadContacts();

function loadContacts(){
  try{
    const raw = localStorage.getItem(CONTACTS_KEY) || localStorage.getItem('ciyuan_contacts_v1');
    if (raw){
      const arr = JSON.parse(raw);
      if (Array.isArray(arr) && arr.length){
        return arr.map(c => ({
          id: c.id || ('c' + Math.random().toString(36).slice(2)),
          name: c.name || '角色',
          avatar: c.avatar || '',
          desc: c.desc || '跨次元字卡 · 角色',
          settings: normalizeSettings(c.settings)
        }));
      }
    }
  }catch(e){}
  return [
    { id:'role', name:'角色', avatar:'', desc:'跨次元字卡 · 默认角色', settings: normalizeSettings(null) }
  ];
}

function saveContacts(){
  try{
    localStorage.removeItem('ciyuan_contacts_v1');
    localStorage.setItem(CONTACTS_KEY, JSON.stringify(contacts));
    return true;
  }catch(e){
    const isQuota =
      e &&
      (
        e.name === 'QuotaExceededError' ||
        e.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
        e.code === 22 ||
        e.code === 1014
      );

    if (isQuota){
      toast('保存失败：本地存储不足，请减少角色或换更小头像');
    }else{
      toast('保存失败：' + (e && e.message ? e.message : '无法写入本地存储'));
    }
    return false;
  }
}

function findContact(id){
  return contacts.find(c => c.id === id);
}

/* ================= 聊天记录 ================= */
const chatHistories = {};

function getHistory(id){
  if (!chatHistories[id]){
    chatHistories[id] = [];
  }
  return chatHistories[id];
}

/* ================= 弹层 ================= */
function openSheet({ title, html, onInit }){
  const mask = document.createElement('div');
  mask.className = 'sheet-mask';
  mask.innerHTML = `
    <div class="sheet">
      <div class="sheet-title">${title}</div>
      ${html}
    </div>
  `;
  screenEl.appendChild(mask);

  requestAnimationFrame(() => mask.classList.add('show'));

  const close = () => {
    mask.classList.remove('show');
    setTimeout(() => mask.remove(), 280);
  };

  mask.addEventListener('pointerdown', e => {
    if (e.target === mask) close();
  });

  if (onInit) onInit(mask.querySelector('.sheet'), close);

  return close;
}

/* ================= 修改昵称弹层 ================= */
function editNickname(current, label, title, onSave){
  const html = `
    <div class="sheet-label">${esc(label)}</div>
    <input type="text" id="nickInput" maxlength="12" value="${esc(current)}" placeholder="请输入昵称" />
    <div class="sheet-actions">
      <button class="btn-cancel" id="nickCancel">取消</button>
      <button class="btn-primary" id="nickOk">保存</button>
    </div>
  `;

  openSheet({
    title,
    html,
    onInit: (sheet, close) => {
      const input = sheet.querySelector('#nickInput');
      setTimeout(() => {
        input.focus();
        input.select();
      }, 60);

      sheet.querySelector('#nickCancel').addEventListener('click', close);

      function submit(){
        const v = input.value.trim();
        if (!v){
          toast('昵称不能为空');
          return;
        }
        if (onSave(v)) close();
      }

      sheet.querySelector('#nickOk').addEventListener('click', submit);

      input.addEventListener('keydown', e => {
        if (e.key === 'Enter'){
          e.preventDefault();
          submit();
        }
      });
    }
  });
}

/* ================= 修改锁屏密码 ================= */
function openChangePassword(){
  const html = `
    <div class="sheet-label">当前密码</div>
    <input type="password" inputmode="numeric" id="pwdOld" maxlength="6" placeholder="请输入当前 6 位密码" />
    <div class="sheet-label">新密码</div>
    <input type="password" inputmode="numeric" id="pwdNew" maxlength="6" placeholder="请输入新的 6 位密码" />
    <div class="sheet-label">确认新密码</div>
    <input type="password" inputmode="numeric" id="pwdNew2" maxlength="6" placeholder="再次输入新密码" />
    <div class="sheet-actions">
      <button class="btn-cancel" id="pwdCancel">取消</button>
      <button class="btn-primary" id="pwdOk">保存</button>
    </div>
  `;

  openSheet({
    title: '修改锁屏密码',
    html,
    onInit: (sheet, close) => {
      const oldI = sheet.querySelector('#pwdOld');
      const newI = sheet.querySelector('#pwdNew');
      const new2I = sheet.querySelector('#pwdNew2');

      sheet.querySelector('#pwdCancel').addEventListener('click', close);

      sheet.querySelector('#pwdOk').addEventListener('click', () => {
        const o = oldI.value.trim();
        const n = newI.value.trim();
        const n2 = new2I.value.trim();

        if (o !== PASSWORD){ toast('当前密码不正确'); return; }
        if (!/^\d{6}$/.test(n)){ toast('新密码需为 6 位数字'); return; }
        if (n !== n2){ toast('两次输入的新密码不一致'); return; }

        sys.password = n;
        if (!saveSys()) return;
        PASSWORD = n;

        toast('密码已修改');
        close();
        if (appView.classList.contains('open')) openApp('settings');
      });
    }
  });
}

/* ================= 壁纸与锁屏 ================= */
function openWallpaperSettings(){
  const homePreview = sys.homeWallpaper
    ? `<img src="${sys.homeWallpaper}" alt="">`
    : '';
  const lockPreview = sys.lockWallpaper
    ? `<img src="${sys.lockWallpaper}" alt="">`
    : '';

  const html = `
    <div class="sheet-label">主屏幕壁纸</div>
    <div class="avatar-edit">
      <div class="avatar-big" id="homeWallPreview" style="border-radius:12px;background:linear-gradient(135deg,#c7d2fe,#818cf8)">
        ${homePreview}
      </div>
      <div class="avatar-edit-right">
        <span class="upload-btn-wrap">
          <span class="upload-btn">选择图片</span>
          <input type="file" id="homeWallFile" accept="image/*" class="file-hit" />
        </span>
        <button class="mini-btn" id="homeWallClear" type="button">恢复默认</button>
      </div>
    </div>

    <div class="sheet-label">锁屏壁纸</div>
    <div class="avatar-edit">
      <div class="avatar-big" id="lockWallPreview" style="border-radius:12px;background:linear-gradient(135deg,#e2e8f0,#94a3b8)">
        ${lockPreview}
      </div>
      <div class="avatar-edit-right">
        <span class="upload-btn-wrap">
          <span class="upload-btn">选择图片</span>
          <input type="file" id="lockWallFile" accept="image/*" class="file-hit" />
        </span>
        <button class="mini-btn" id="lockWallClear" type="button">恢复默认</button>
      </div>
    </div>

    <div class="sheet-actions">
      <button class="btn-primary" id="wallOk">完成</button>
    </div>
  `;

  openSheet({
    title: '壁纸与锁屏',
    html,
    onInit: (sheet, close) => {
      function bind(inputId, previewId, clearId, key){
        const input = sheet.querySelector('#' + inputId);
        const preview = sheet.querySelector('#' + previewId);
        const clear = sheet.querySelector('#' + clearId);

        input.addEventListener('change', async () => {
          const f = input.files && input.files[0];
          if (!f) return;
          try{
            const data = await fileToWallpaper(f);
            sys[key] = data;
            if (!saveSys()) return;
            preview.innerHTML = `<img src="${data}" alt="">`;
            applyWallpaper();
            toast('壁纸已更新');
          }catch(err){
            toast(err.message || '图片处理失败');
          }
          input.value = '';
        });

        clear.addEventListener('click', () => {
          sys[key] = '';
          saveSys();
          preview.innerHTML = '';
          applyWallpaper();
          toast('已恢复默认');
        });
      }

      bind('homeWallFile', 'homeWallPreview', 'homeWallClear', 'homeWallpaper');
      bind('lockWallFile', 'lockWallPreview', 'lockWallClear', 'lockWallpaper');

      sheet.querySelector('#wallOk').addEventListener('click', () => {
        close();
        if (appView.classList.contains('open')) openApp('settings');
      });
    }
  });
}

/* ================= 添加角色 ================= */
function openContactEditor(existing, onDone){
  const isNew = !existing;
  let avatarData = existing ? (existing.avatar || '') : '';

  const previewSrc = avatarData || DEFAULT_AVATAR;

  const html = `
    <div class="sheet-label">角色头像</div>
    <div class="avatar-edit">
      <div class="avatar-big" id="avatarPreview"><img src="${previewSrc}" alt=""></div>
      <div class="avatar-edit-right">
        <span class="upload-btn-wrap">
          <span class="upload-btn">上传图片</span>
          <input type="file" id="avatarFile" accept="image/*" class="file-hit" />
        </span>
        <div class="avatar-hint">从相册选择或拍照，<br>会自动裁剪压缩为头像</div>
      </div>
    </div>

    <div class="sheet-label">角色昵称</div>
    <input type="text" id="cName" maxlength="12" placeholder="例如：梦角" value="${existing ? esc(existing.name) : ''}" />

    <div class="sheet-label">一句简介（可选）</div>
    <input type="text" id="cDesc" maxlength="30" placeholder="例如：跨次元陪伴角色" value="${existing ? esc(existing.desc || '') : ''}" />

    <div class="sheet-actions">
      <button class="btn-cancel" id="sheetCancel">取消</button>
      <button class="btn-primary" id="sheetOk">${isNew ? '添加' : '保存'}</button>
    </div>
  `;

  openSheet({
    title: isNew ? '添加角色' : '编辑角色',
    html,
    onInit: (sheet, close) => {
      const fileInput = sheet.querySelector('#avatarFile');
      const previewImg = sheet.querySelector('#avatarPreview img');

      fileInput.addEventListener('change', async () => {
        const f = fileInput.files && fileInput.files[0];
        if (!f) return;
        try{
          const data = await fileToAvatar(f);
          avatarData = data;
          previewImg.src = data;
          toast('头像已更新');
        }catch(err){
          toast(err.message || '图片处理失败');
        }
        fileInput.value = '';
      });

      sheet.querySelector('#sheetCancel').addEventListener('click', close);

      sheet.querySelector('#sheetOk').addEventListener('click', () => {
        const name = sheet.querySelector('#cName').value.trim();
        const desc = sheet.querySelector('#cDesc').value.trim();

        if (!name){
          toast('请输入角色昵称');
          return;
        }
        if (contacts.some(c => c.name === name && c !== existing)){
          toast('已有同名角色');
          return;
        }

        if (isNew){
          const newContact = {
            id: 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
            name,
            avatar: avatarData,
            desc: desc || '跨次元字卡 · 新角色',
            settings: normalizeSettings(null)
          };
          contacts.push(newContact);
          ensureScope(newContact.id);

          if (!saveContacts()){
            contacts = contacts.filter(c => c !== newContact);
            delete scopeCards[newContact.id];
            delete scopeGroups[newContact.id];
            toast('添加失败：存储空间不足，请换更小头像');
            return;
          }

          toast('已添加「' + name + '」');
        } else {
          const oldName = existing.name;
          const oldDesc = existing.desc;
          const oldAvatar = existing.avatar || '';

          existing.name = name;
          if (avatarData) existing.avatar = avatarData;
          if (desc) existing.desc = desc;
          if (!existing.settings) existing.settings = normalizeSettings(null);

          if (!saveContacts()){
            existing.name = oldName;
            existing.desc = oldDesc;
            existing.avatar = oldAvatar;
            toast('保存失败：存储空间不足');
            return;
          }

          toast('已保存');
        }

        close();
        if (onDone) onDone();
      });
    }
  });
}
