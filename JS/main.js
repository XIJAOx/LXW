/* ================= 应用定义 ================= */
const APPS = [
  { id:'square',   name:'广场',   icon:ICONS.square,   bg:'linear-gradient(135deg,#ffd36e,#f59e0b)', dock:false },
  { id:'music',    name:'音乐',   icon:ICONS.music,    bg:'linear-gradient(135deg,#ff8a8a,#ef4444)', dock:false },
  { id:'moments',  name:'朋友圈', icon:ICONS.moments,  bg:'linear-gradient(135deg,#6ee7a8,#22c55e)', dock:false },
  { id:'letters',  name:LETTER_APP_TITLE, icon:ICONS.letter, bg:'linear-gradient(135deg,#93c5fd,#3b82f6)', dock:false },
  { id:'chat',     name:'聊天',   icon:ICONS.chat,     bg:'linear-gradient(135deg,#4ade80,#16a34a)', dock:true },
  { id:'cards',    name:'字卡',   icon:ICONS.cards,    bg:'linear-gradient(135deg,#f9a8d4,#db2777)', dock:true },
  { id:'settings', name:'设置',   icon:ICONS.settings, bg:'linear-gradient(135deg,#cbd5e1,#64748b)', dock:true },
];

let editMode = false;

function makeIcon(app){
  const el = document.createElement('div');
  el.className = 'app-icon';
  el.dataset.id = app.id;

  el.innerHTML = `
    <div class="icon" style="background:${app.bg}">
      ${app.icon}
      <div class="remove-btn">−</div>
    </div>
    <div class="name">${app.name}</div>
  `;

  el.addEventListener('pointerdown', onIconPointerDown);

  el.querySelector('.remove-btn').addEventListener('pointerdown', e => {
    e.stopPropagation();
    e.preventDefault();
    el.remove();
    toast('已移除「' + app.name + '」');
  });

  return el;
}

function renderHome(){
  appGrid.innerHTML = '';
  dock.innerHTML = '';

  APPS.forEach(app => {
    const el = makeIcon(app);
    (app.dock ? dock : appGrid).appendChild(el);
  });
}

/* ================= 长按 / 拖动 ================= */
let pressTarget = null;
let pressStart = { x:0, y:0 };
let pressTimer = null;

let dragEl = null;
let ghostEl = null;
let dragOffset = { x:0, y:0 };
let lastSwap = 0;

function onIconPointerDown(e){
  if (e.button && e.button !== 0) return;
  if (e.target.closest('.remove-btn')) return;
  e.preventDefault();

  pressTarget = e.currentTarget;
  pressStart = { x:e.clientX, y:e.clientY };

  if (editMode) {
    startDrag(e, pressTarget);
  } else {
    pressTimer = setTimeout(() => {
      pressTimer = null;
      enterEditMode();
      startDrag(e, pressTarget);
    }, 500);
  }
}

function enterEditMode(){
  if (editMode) return;
  editMode = true;
  document.querySelectorAll('.app-icon').forEach(el => {
    el.classList.add('editing');
  });
}

function exitEditMode(){
  if (!editMode) return;
  editMode = false;
  document.querySelectorAll('.app-icon').forEach(el => {
    el.classList.remove('editing');
  });
}

function startDrag(e, el){
  if (dragEl) return;
  dragEl = el;

  const rect = el.getBoundingClientRect();

  ghostEl = el.cloneNode(true);
  ghostEl.className = 'ghost';
  ghostEl.style.width = rect.width + 'px';
  ghostEl.style.height = rect.height + 'px';
  ghostEl.style.left = rect.left + 'px';
  ghostEl.style.top = rect.top + 'px';
  document.body.appendChild(ghostEl);

  dragOffset = {
    x: e.clientX - rect.left,
    y: e.clientY - rect.top
  };

  el.classList.add('dragging');
}

function moveGhost(e){
  if (!ghostEl) return;

  ghostEl.style.left = (e.clientX - dragOffset.x) + 'px';
  ghostEl.style.top = (e.clientY - dragOffset.y) + 'px';

  const now = Date.now();
  if (now - lastSwap < 160) return;

  const parent = dragEl.parentNode;
  const siblings = [...parent.children].filter(el => {
    return el.classList.contains('app-icon') && el !== dragEl;
  });

  let best = null;
  let bestD = Infinity;

  for (const el of siblings) {
    const r = el.getBoundingClientRect();
    const d = Math.hypot(
      r.left + r.width / 2 - e.clientX,
      r.top + r.height / 2 - e.clientY
    );
    if (d < bestD) {
      bestD = d;
      best = el;
    }
  }

  if (best && bestD < 65) {
    swapNodes(dragEl, best);
    lastSwap = now;
  }
}

function swapNodes(a, b){
  const p = a.parentNode;
  const marker = document.createComment('');
  p.insertBefore(marker, a);
  p.insertBefore(a, b);
  p.insertBefore(b, marker);
  p.removeChild(marker);
}

function endDrag(){
  if (ghostEl) {
    ghostEl.remove();
    ghostEl = null;
  }
  if (dragEl) {
    dragEl.classList.remove('dragging');
    dragEl = null;
  }
}

window.addEventListener('pointermove', e => {
  if (dragEl && ghostEl) {
    moveGhost(e);
    return;
  }

  if (pressTimer) {
    const d = Math.hypot(e.clientX - pressStart.x, e.clientY - pressStart.y);
    if (d > 10) {
      clearTimeout(pressTimer);
      pressTimer = null;
    }
  }
});

window.addEventListener('pointerup', e => {
  if (pressTimer) {
    clearTimeout(pressTimer);
    pressTimer = null;
  }

  if (dragEl) {
    endDrag();
    pressTarget = null;
    return;
  }

  if (!pressTarget) return;

  const moved = Math.hypot(e.clientX - pressStart.x, e.clientY - pressStart.y) > 10;

  if (!moved && !editMode) {
    openApp(pressTarget.dataset.id);
  }

  pressTarget = null;
});

window.addEventListener('pointercancel', () => {
  if (pressTimer) {
    clearTimeout(pressTimer);
    pressTimer = null;
  }
  if (dragEl) endDrag();
  pressTarget = null;
});

homeScreen.addEventListener('pointerdown', e => {
  if (editMode && !e.target.closest('.app-icon')) {
    exitEditMode();
  }
});

/* ================= 应用路由 ================= */
function openApp(id){
  if (!id) return;

  clearActiveMsgTimer();

  appView.classList.add('open', 'flip');
  setTimeout(() => appView.classList.remove('flip'), 220);

  const closeBtn = `<button class="back-btn" id="backBtn" aria-label="返回">
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M15 5l-7 7 7 7"/>
    </svg>
  </button>`;

  if (id === 'chat'){
    appView.innerHTML = `
      <header class="app-bar">
        ${closeBtn}
        <div class="app-bar-title">聊天</div>
        <button class="bar-add-btn" id="addContactBtn" aria-label="添加角色">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" stroke-width="2" stroke-linecap="round">
            <path d="M12 5v14M5 12h14"/>
          </svg>
        </button>
      </header>
      <div class="app-body" id="appBody"></div>
    `;

    renderChatList(document.getElementById('appBody'));

    document.getElementById('addContactBtn').addEventListener('click', () => {
      openContactEditor(null, () => openApp('chat'));
    });
  }

  else if (id === 'square'){
    appView.innerHTML = `
      <header class="app-bar">
        ${closeBtn}
        <div class="app-bar-title">广场</div>
        <div style="width:66px"></div>
      </header>
      <div class="app-body" id="appBody"></div>
    `;
  }

  else if (id === 'cards'){
    appView.innerHTML = `
      <header class="app-bar">
        ${closeBtn}
        <div class="app-bar-title">字卡</div>
        <div style="width:66px"></div>
      </header>
      <div class="app-body" id="appBody"></div>
    `;

    renderCardList(document.getElementById('appBody'), 'word');
  }

  else if (id === 'moments'){
    openMomentsPage();
    return;
  }

  else if (id === 'letters'){
    openLettersPage();
    return;
  }

  else if (id === 'music'){
    appView.innerHTML = `
      <header class="app-bar">
        ${closeBtn}
        <div class="app-bar-title">音乐</div>
        <div style="width:66px"></div>
      </header>
      <div class="app-body" id="appBody"></div>
    `;

    const body = document.getElementById('appBody');
    body.innerHTML = `
      <div class="music-login">
        <div class="ml-title">音乐账号</div>
        <div class="ml-sub">原型演示，不需要真正登录</div>
        <input type="text" placeholder="手机号 / 邮箱" />
        <input type="password" placeholder="密码" />
        <button type="button">登录</button>
      </div>
      <div class="music-together">
        <div class="mt-title">一起听</div>
        <div class="mt-role">
          <div class="avatar"><img src="${DEFAULT_AVATAR}" alt=""></div>
          <div>
            <div class="mt-name">角色</div>
            <div class="mt-hint">邀请对方一起听歌（原型演示）</div>
          </div>
        </div>
      </div>
    `;
  }

  else if (id === 'settings'){
    appView.innerHTML = `
      <header class="app-bar">
        ${closeBtn}
        <div class="app-bar-title">设置</div>
        <div style="width:66px"></div>
      </header>
      <div class="app-body" id="appBody"></div>
    `;

    const body = document.getElementById('appBody');
    body.innerHTML = `
      <div class="set-group">
        <div class="set-row" id="setTheme">
          <span>外观主题</span>
          <span class="set-val" id="setThemeVal">跟随系统</span>
        </div>
        <div class="set-row" id="setPassword">
          <span>锁屏密码</span>
          <span class="set-val">修改</span>
        </div>
        <div class="set-row" id="setWallpaper">
          <span>壁纸与锁屏</span>
          <span class="set-val">修改</span>
        </div>
        <div class="set-row" id="setNotify">
          <span>消息通知</span>
          <span class="set-val">修改</span>
        </div>
        <div class="set-row" id="setData">
          <span>数据</span>
          <span class="set-val">导出 / 导入 / 重置</span>
        </div>
      </div>
    `;

    const themeVal = document.getElementById('setThemeVal');
    function syncThemeVal(){
      const m = sys.theme || 'system';
      themeVal.textContent = m === 'dark' ? '深色' : m === 'light' ? '浅色' : '跟随系统';
    }
    syncThemeVal();

    document.getElementById('setTheme').addEventListener('click', () => {
      const html = `
        <div class="cs-segment" id="themeSegment" style="width:100%">
          <button type="button" data-val="system" style="flex:1">跟随系统</button>
          <button type="button" data-val="light" style="flex:1">浅色</button>
          <button type="button" data-val="dark" style="flex:1">深色</button>
        </div>
        <div class="sheet-actions">
          <button class="btn-primary" id="themeOk">完成</button>
        </div>
      `;

      openSheet({
        title: '外观主题',
        html,
        onInit: (sheet, close) => {
          const seg = sheet.querySelector('#themeSegment');
          seg.querySelectorAll('button').forEach(b => {
            b.classList.toggle('on', b.dataset.val === (sys.theme || 'system'));
          });

          seg.addEventListener('click', e => {
            const btn = e.target.closest('button');
            if (!btn) return;
            sys.theme = btn.dataset.val;
            saveSys();
            applyTheme();
            seg.querySelectorAll('button').forEach(b => {
              b.classList.toggle('on', b === btn);
            });
            syncThemeVal();
            toast('主题已切换');
          });

          sheet.querySelector('#themeOk').addEventListener('click', close);
        }
      });
    });

    document.getElementById('setPassword').addEventListener('click', openChangePassword);
    document.getElementById('setWallpaper').addEventListener('click', openWallpaperSettings);
    document.getElementById('setNotify').addEventListener('click', openNotifySettings);
    document.getElementById('setData').addEventListener('click', openDataSettings);
  }

  const backBtn = document.getElementById('backBtn');
  if (backBtn){
    backBtn.addEventListener('click', () => {
      appView.classList.remove('open');
      setTimeout(() => { appView.innerHTML = ''; }, 380);
    });
  }
}

/* ================= 数据管理 ================= */
function getCiyuanDataKeys(){
  const keys = [];
  for (let i = 0; i < localStorage.length; i++){
    const k = localStorage.key(i);
    if (k && k.startsWith('ciyuan_')) keys.push(k);
  }
  return keys;
}

function exportAllCiyuanData(){
  const data = {};
  getCiyuanDataKeys().forEach(k => {
    data[k] = localStorage.getItem(k);
  });
  return {
    app: 'LOVE',
    version: 1,
    exportedAt: new Date().toISOString(),
    data
  };
}

function clearAllCiyuanData(){
  getCiyuanDataKeys().forEach(k => localStorage.removeItem(k));
}

function importAllCiyuanData(obj){
  if (!obj || typeof obj !== 'object'){
    throw new Error('数据格式不正确');
  }
  const src = (obj.data && typeof obj.data === 'object') ? obj.data : obj;
  const keys = Object.keys(src).filter(k => typeof k === 'string' && k.startsWith('ciyuan_'));
  if (!keys.length){
    throw new Error('没有找到可导入的数据');
  }
  clearAllCiyuanData();
  keys.forEach(k => {
    const v = typeof src[k] === 'string' ? src[k] : JSON.stringify(src[k]);
    localStorage.setItem(k, v);
  });
  return keys.length;
}

function copyPlainText(text){
  return new Promise(resolve => {
    try{
      if (navigator.clipboard && navigator.clipboard.writeText){
        navigator.clipboard.writeText(text).then(() => resolve(true)).catch(() => resolve(false));
        return;
      }
    }catch(e){}
    resolve(false);
  });
}

function downloadTextFile(filename, text, mime){
  try{
    const blob = new Blob([text], { type: mime || 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      a.remove();
      URL.revokeObjectURL(url);
    }, 600);
    return true;
  }catch(e){
    return false;
  }
}

function openDataSettings(){
  appView.innerHTML = `
    <header class="app-bar">
      <button class="back-btn" id="backBtn" aria-label="返回">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M15 5l-7 7 7 7"/>
        </svg>
      </button>
      <div class="app-bar-title">数据</div>
      <div style="width:66px"></div>
    </header>
    <div class="app-body" id="appBody"></div>
  `;

  const body = document.getElementById('appBody');

  body.innerHTML = `
    <div class="set-group">
      <div class="set-row" id="dataExport" style="cursor:pointer">
        <span>导出数据</span>
        <span class="set-val">备份</span>
      </div>
      <div class="set-row" id="dataImport" style="cursor:pointer">
        <span>导入数据</span>
        <span class="set-val">恢复</span>
      </div>
      <div class="set-row" id="dataReset" style="cursor:pointer">
        <span>重置数据</span>
        <span class="set-val" style="color:#dc2626">清空</span>
      </div>
    </div>

    <input type="file" id="dataImportFile" accept=".json,application/json" class="file-hit" style="display:none" />

    <div class="sheet-label" style="margin-top:14px">说明</div>
    <div class="cs-sub" style="line-height:1.8;padding:0 2px">
      导出：把角色、聊天记录、字卡、朋友圈、信件、设置和壁纸等全部保存为一个 JSON 文件。<br>
      导入：用之前导出的 JSON 覆盖当前全部数据，请先做好备份。<br>
      重置：清空全部本地数据，恢复到初始状态，操作后不可恢复。
    </div>
  `;

  document.getElementById('backBtn').addEventListener('click', () => {
    openApp('settings');
  });

  /* 导出 */
  document.getElementById('dataExport').addEventListener('click', () => {
    const payload = exportAllCiyuanData();
    const json = JSON.stringify(payload, null, 2);
    const now = new Date();
    const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}_${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`;
    const filename = `love-data-${stamp}.json`;

    const html = `
      <div class="cs-sub" style="margin-bottom:8px;line-height:1.7">
        下面是导出的全部数据，可复制保存，或直接下载 JSON 文件。
      </div>
      <textarea class="beauty-textarea" id="dataExportText" readonly style="min-height:180px">${esc(json)}</textarea>
      <div class="sheet-actions">
        <button class="btn-cancel" id="dataExportCopy">复制</button>
        <button class="btn-primary" id="dataExportDownload">保存文件</button>
      </div>
    `;

    openSheet({
      title: '导出数据',
      html,
      onInit: (sheet, close) => {
        const ta = sheet.querySelector('#dataExportText');

        sheet.querySelector('#dataExportCopy').addEventListener('click', async () => {
          const ok = await copyPlainText(json);
          if (ok){
            toast('已复制到剪贴板');
          }else{
            ta.focus();
            ta.select();
            toast('已选中文本，请手动复制');
          }
        });

        sheet.querySelector('#dataExportDownload').addEventListener('click', () => {
          const ok = downloadTextFile(filename, json, 'application/json;charset=utf-8');
          if (ok){
            toast('已生成导出文件');
            close();
          }else{
            ta.focus();
            ta.select();
            toast('下载失败，请手动复制文本');
          }
        });
      }
    });
  });

  /* 导入 */
  const fileInput = document.getElementById('dataImportFile');

  document.getElementById('dataImport').addEventListener('click', () => {
    fileInput.value = '';
    fileInput.click();
  });

  fileInput.addEventListener('change', () => {
    const f = fileInput.files && fileInput.files[0];
    if (!f) return;

    const reader = new FileReader();
    reader.onerror = () => toast('读取文件失败');
    reader.onload = () => {
      try{
        const raw = String(reader.result || '').trim();
        if (!raw) throw new Error('文件内容为空');
        const obj = JSON.parse(raw);
        const count = importAllCiyuanData(obj);
        toast('已导入 ' + count + ' 项数据，即将刷新');
        setTimeout(() => location.reload(), 600);
      }catch(err){
        toast('导入失败：' + (err && err.message ? err.message : '文件格式不正确'));
      }
    };
    reader.readAsText(f);
  });

  /* 重置 */
  document.getElementById('dataReset').addEventListener('click', () => {
    const html = `
      <div class="cs-sub" style="text-align:center;margin-bottom:4px;line-height:1.7">
        确定要重置全部数据吗？<br>所有角色、聊天记录、字卡、朋友圈、信件、设置和壁纸都会被清空，且无法恢复。
      </div>
      <div class="sheet-actions">
        <button class="btn-cancel" id="dataResetCancel">取消</button>
        <button class="btn-primary" id="dataResetOk" style="background:#dc2626">重置</button>
      </div>
    `;

    openSheet({
      title: '重置数据',
      html,
      onInit: (sheet, close) => {
        sheet.querySelector('#dataResetCancel').addEventListener('click', close);
        sheet.querySelector('#dataResetOk').addEventListener('click', () => {
          clearAllCiyuanData();
          close();
          toast('已重置，即将刷新');
          setTimeout(() => location.reload(), 500);
        });
      }
    });
  });
}

renderHome();
