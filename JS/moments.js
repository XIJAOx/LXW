/* ================= 朋友圈数据 ================= */
const MOMENTS_KEY = 'ciyuan_moments_v1';
const MOMENTS_BG_KEY = 'ciyuan_moments_bg_v1';

let moments = loadMoments();
let momentsBg = loadMomentsBg();

function loadMoments(){
  try{
    const raw = localStorage.getItem(MOMENTS_KEY);
    if (raw){
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)){
        return arr
          .filter(m => m && typeof m === 'object' && m.id && m.text)
          .map(m => ({
            id: String(m.id),
            author: m.author === 'me' ? 'me' : String(m.author || ''),
            text: String(m.text),
            time: Number(m.time) || Date.now(),
            comments: Array.isArray(m.comments)
              ? m.comments
                  .filter(c => c && typeof c === 'object' && c.text)
                  .map(c => ({
                    id: String(c.id || ('mc' + Math.random().toString(36).slice(2))),
                    author: c.author === 'me' ? 'me' : String(c.author || ''),
                    text: String(c.text),
                    time: Number(c.time) || Date.now()
                  }))
              : []
          }));
      }
    }
  }catch(e){}
  return [];
}

function saveMoments(){
  try{
    localStorage.setItem(MOMENTS_KEY, JSON.stringify(moments));
    return true;
  }catch(e){
    toast('保存失败：本地存储不足');
    return false;
  }
}

function loadMomentsBg(){
  try{
    const raw = localStorage.getItem(MOMENTS_BG_KEY);
    if (raw && typeof raw === 'string') return raw;
  }catch(e){}
  return '';
}

function saveMomentsBg(){
  try{
    localStorage.setItem(MOMENTS_BG_KEY, momentsBg);
    return true;
  }catch(e){
    toast('保存失败：本地存储不足');
    return false;
  }
}

function formatMomentTime(ts){
  const d = new Date(Number(ts) || Date.now());
  const now = new Date();
  const diff = now.getTime() - d.getTime();
  if (diff >= 0 && diff < 60 * 1000) return '刚刚';
  if (diff >= 0 && diff < 60 * 60 * 1000) return Math.floor(diff / 60000) + '分钟前';
  if (diff >= 0 && diff < 24 * 60 * 60 * 1000) return Math.floor(diff / 3600000) + '小时前';
  return `${d.getMonth() + 1}月${d.getDate()}日 ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
}

function deleteMoment(id){
  const prev = moments.slice();
  moments = moments.filter(m => m.id !== id);
  if (!saveMoments()){
    moments = prev;
    return false;
  }
  return true;
}

/* ================= 角色朋友圈逻辑 ================= */
const ROLE_MOMENT_TEXTS = [
  '今天的风很适合听歌。',
  '刚刚想到你了。',
  '跨次元的信号收到了。',
  '分享一点今天的小心情。',
  '你在做什么呢？',
  '今天也要开心哦。'
];

const ROLE_COMMENT_TEXTS = [
  '我也这么觉得。',
  '嗯，我在听。',
  '然后呢？',
  '今天也要一起加油。',
  '看到这条动态，心情变好了。',
  '跨次元也要保持联系呀。',
  '+1'
];

function pickRandom(arr){
  if (!arr || !arr.length) return '';
  return arr[Math.floor(Math.random() * arr.length)];
}

function getRoleCommentDelayMs(role){
  const s = normalizeSettings(role.settings);
  const min = s.commentMin;
  const max = s.commentMax;

  if (max <= 0){
    return 1000 + Math.random() * 1500;
  }

  const delayMin = Math.min(min, max);
  const delayMax = Math.max(min, max);
  return (delayMin + Math.random() * (delayMax - delayMin)) * 60 * 1000;
}

function getRoleMomentDelayMs(role){
  const s = normalizeSettings(role.settings);
  const min = s.momentMin;
  const max = s.momentMax;

  if (max <= 0){
    return 1500 + Math.random() * 1500;
  }

  const delayMin = Math.min(min, max);
  const delayMax = Math.max(min, max);
  return (delayMin + Math.random() * (delayMax - delayMin)) * 3600 * 1000;
}

function addRoleCommentToMoment(momentId, roleId, text, forceRender){
  const moment = moments.find(m => m.id === momentId);
  if (!moment) return false;

  const role = contacts.find(c => c.id === roleId);
  if (!role) return false;

  const comment = {
    id: 'mc' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
    author: role.id,
    text: text || pickRandom(ROLE_COMMENT_TEXTS),
    time: Date.now()
  };

  moment.comments = Array.isArray(moment.comments) ? moment.comments : [];
  moment.comments.push(comment);

  if (!saveMoments()) return false;

  if (forceRender !== false && appView.querySelector('.moments-page')){
    openMomentsPage({ skipAutoRole: true });
  }
  return true;
}

function triggerRoleCommentsOnMoment(momentId, commenterIds){
  const validIds = (commenterIds || []).filter(id => contacts.some(c => c.id === id));
  if (!validIds.length) return;

  validIds.forEach((roleId, index) => {
    const role = contacts.find(c => c.id === roleId);
    if (!role) return;

    const baseDelay = getRoleCommentDelayMs(role);
    const delay = baseDelay + index * 800 + Math.random() * 600;

    setTimeout(() => {
      const stillExists = moments.some(m => m.id === momentId);
      if (!stillExists) return;
      addRoleCommentToMoment(momentId, roleId, pickRandom(ROLE_COMMENT_TEXTS), true);
    }, delay);
  });
}

function triggerRoleOwnMoment(isAuto, forcedRoleId){
  if (!contacts.length){
    if (!isAuto) toast('请先在聊天页添加角色');
    return;
  }

  const role = forcedRoleId
    ? contacts.find(c => c.id === forcedRoleId)
    : pickRandom(contacts);

  if (!role) return;

  const text = pickRandom(ROLE_MOMENT_TEXTS);

  const moment = {
    id: 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
    author: role.id,
    text,
    time: Date.now(),
    comments: []
  };

  moments.unshift(moment);
  if (!saveMoments()){
    moments.shift();
    return;
  }

  if (!isAuto) toast('角色「' + role.name + '」发了一条朋友圈');

  if (appView.querySelector('.moments-page')){
    openMomentsPage({ skipAutoRole: true });
  }

  const otherRoles = contacts.filter(c => c.id !== role.id).map(c => c.id);
  if (otherRoles.length){
    triggerRoleCommentsOnMoment(moment.id, otherRoles);
  }
}

let momentAutoTimer = null;

function scheduleAutoRoleMoment(){
  if (momentAutoTimer){
    clearTimeout(momentAutoTimer);
    momentAutoTimer = null;
  }
  if (!contacts.length) return;

  const role = pickRandom(contacts);
  const delay = getRoleMomentDelayMs(role);

  momentAutoTimer = setTimeout(() => {
    if (!appView.querySelector('.moments-page')) return;

    triggerRoleOwnMoment(true, role.id);
    scheduleAutoRoleMoment();
  }, delay);
}

/* ================= 发朋友圈 / 背景 ================= */
function openUserMomentSheet(){
  const html = `
    <div class="sheet-label">朋友圈内容</div>
    <textarea class="beauty-textarea" id="userMomentText" placeholder="分享你的心情..."></textarea>
    <div class="sheet-actions">
      <button class="btn-cancel" id="userMomentCancel">取消</button>
      <button class="btn-primary" id="userMomentOk">发布</button>
    </div>
  `;

  openSheet({
    title: '发朋友圈',
    html,
    onInit: (sheet, close) => {
      const ta = sheet.querySelector('#userMomentText');
      sheet.querySelector('#userMomentCancel').addEventListener('click', close);

      sheet.querySelector('#userMomentOk').addEventListener('click', () => {
        const text = ta.value.trim();
        if (!text){
          toast('请输入内容');
          return;
        }

        const moment = {
          id: 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
          author: 'me',
          text,
          time: Date.now(),
          comments: []
        };

        moments.unshift(moment);
        if (!saveMoments()){
          moments.shift();
          return;
        }

        toast('已发布');
        close();
        openMomentsPage({ skipAutoRole: true });

        if (contacts.length){
          triggerRoleCommentsOnMoment(moment.id, contacts.map(c => c.id));
        }
      });
    }
  });
}

function openMomentsBgSheet(){
  const previewStyle = momentsBg
    ? `background-image:url('${momentsBg}');background-size:cover;background-position:center;`
    : 'background:linear-gradient(135deg,#667eea,#764ba2);';

  const html = `
    <div class="sheet-label">当前背景</div>
    <div class="avatar-big" id="momentsBgPreview" style="width:100%;height:150px;border-radius:12px;${previewStyle}"></div>
    <div style="margin-top:12px;display:flex;gap:10px;flex-wrap:wrap">
      <span class="upload-btn-wrap">
        <span class="upload-btn">选择图片</span>
        <input type="file" id="momentsBgFile" accept="image/*" class="file-hit" />
      </span>
      <button class="mini-btn" id="momentsBgClear" type="button">恢复默认</button>
    </div>
    <div class="sheet-actions">
      <button class="btn-primary" id="momentsBgOk">完成</button>
    </div>
  `;

  openSheet({
    title: '朋友圈背景',
    html,
    onInit: (sheet, close) => {
      const fileInput = sheet.querySelector('#momentsBgFile');
      const preview = sheet.querySelector('#momentsBgPreview');

      fileInput.addEventListener('change', async () => {
        const f = fileInput.files && fileInput.files[0];
        if (!f) return;
        try{
          const data = await fileToWallpaper(f);
          momentsBg = data;
          if (!saveMomentsBg()) return;
          preview.style.background = `url('${data}') center/cover no-repeat`;
          toast('背景已更新');
        }catch(err){
          toast(err.message || '图片处理失败');
        }
        fileInput.value = '';
      });

      sheet.querySelector('#momentsBgClear').addEventListener('click', () => {
        momentsBg = '';
        saveMomentsBg();
        preview.style.background = 'linear-gradient(135deg,#667eea,#764ba2)';
        toast('已恢复默认背景');
      });

      sheet.querySelector('#momentsBgOk').addEventListener('click', () => {
        close();
        openMomentsPage({ skipAutoRole: true });
      });
    }
  });
}

/* ================= 朋友圈页面 ================= */
function openMomentsPage(opts){
  opts = opts || {};

  if (momentAutoTimer){
    clearTimeout(momentAutoTimer);
    momentAutoTimer = null;
  }

  const headerStyle = momentsBg
    ? `background-image:url('${momentsBg}');background-size:cover;background-position:center;`
    : '';

  appView.innerHTML = `
    <header class="app-bar">
      <button class="back-btn" id="backBtn" aria-label="返回">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M15 5l-7 7 7 7"/>
        </svg>
      </button>
      <div class="app-bar-title">朋友圈</div>
      <button class="bar-add-btn" id="addMomentBtn" aria-label="发朋友圈">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
          <path d="M12 5v14M5 12h14"/>
        </svg>
      </button>
    </header>
    <div class="app-body" id="appBody" style="padding:0"></div>
  `;

  const body = document.getElementById('appBody');

  const visible = moments
    .filter(m => m.author === 'me' || contacts.some(c => c.id === m.author))
    .slice()
    .sort((a, b) => b.time - a.time);

  const listHtml = visible.length
    ? visible.map(m => {
        const isMe = m.author === 'me';
        const author = isMe ? myProfile : contacts.find(c => c.id === m.author);
        if (!author) return '';

        const name = isMe ? (myProfile.name || '我') : (author.name || '角色');
        const avatar = isMe
          ? (myProfile.avatar || MY_AVATAR)
          : (author.avatar || DEFAULT_AVATAR);

        const comments = (m.comments || []).filter(c =>
          c.author === 'me' || contacts.some(x => x.id === c.author)
        );

        const commentsHtml = comments.length ? `
          <div class="moment-comments">
            ${comments.map(c => {
              const cIsMe = c.author === 'me';
              const cAuthor = cIsMe ? myProfile : contacts.find(x => x.id === c.author);
              if (!cAuthor) return '';
              const cName = cIsMe ? (myProfile.name || '我') : (cAuthor.name || '角色');
              return `<div class="moment-comment-row"><span class="moment-comment-name">${esc(cName)}：</span>${esc(c.text)}</div>`;
            }).join('')}
          </div>
        ` : '';

        return `
          <div class="moment-item">
            <div class="moment-avatar"><img src="${avatar}" alt=""></div>
            <div class="moment-main">
              <div class="moment-name">${esc(name)}</div>
              <div class="moment-text">${esc(m.text)}</div>
              ${commentsHtml}
              <div class="moment-footer">
                <span>${esc(formatMomentTime(m.time))}</span>
                <div class="moment-actions">
                  <button class="mini-btn danger moment-del-btn" data-id="${esc(m.id)}">删除</button>
                </div>
              </div>
            </div>
          </div>
        `;
      }).join('')
    : '<div class="empty-hint">还没有朋友圈动态，点击右上角 ＋ 发布吧。</div>';

  body.innerHTML = `
    <div class="moments-page">
      <div class="moments-header" style="${headerStyle}">
        <div class="moments-cover"></div>
        <button class="moments-bg-btn" id="momentsBgBtn">更换背景</button>
        <div class="moments-me">
          <div class="moments-me-name">${esc(myProfile.name || '我')}</div>
          <div class="moments-me-avatar">
            <img src="${myProfile.avatar || MY_AVATAR}" alt="">
          </div>
        </div>
      </div>

      <div class="moments-list">
        ${listHtml}
      </div>
    </div>
  `;

  const backBtn = document.getElementById('backBtn');
  if (backBtn){
    backBtn.addEventListener('click', () => {
      if (momentAutoTimer){
        clearTimeout(momentAutoTimer);
        momentAutoTimer = null;
      }
      appView.classList.remove('open');
      setTimeout(() => { appView.innerHTML = ''; }, 380);
    });
  }

  document.getElementById('momentsBgBtn').addEventListener('click', openMomentsBgSheet);

  const addMomentBtn = document.getElementById('addMomentBtn');
  if (addMomentBtn){
    addMomentBtn.addEventListener('click', openUserMomentSheet);
  }

  body.querySelectorAll('.moment-del-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.id;
      if (deleteMoment(id)){
        toast('已删除');
        openMomentsPage({ skipAutoRole: true });
      }
    });
  });

  scheduleAutoRoleMoment();
}
