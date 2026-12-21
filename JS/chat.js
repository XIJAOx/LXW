/* ================= 主动消息定时器 ================= */
let activeMsgTimer = null;
const ROLE_RANDOM_BLOCK_RATE = 0.05;

function clearActiveMsgTimer(){
  if (activeMsgTimer){
    clearTimeout(activeMsgTimer);
    activeMsgTimer = null;
  }
}

/* ================= 通知横幅 ================= */
let notifyBannerEl = null;
let notifyHideTimer = null;
let notifyCurrentContact = null;

function ensureNotifyBanner(){
  if (notifyBannerEl) return notifyBannerEl;

  const el = document.createElement('div');
  el.className = 'notify-banner';
  el.innerHTML = `
    <div class="notify-banner-avatar"><img src="" alt=""></div>
    <div class="notify-banner-body">
      <div class="notify-banner-title"></div>
      <div class="notify-banner-text"></div>
    </div>
    <div class="notify-banner-time">现在</div>
  `;
  screenEl.appendChild(el);

  el.addEventListener('click', () => {
    hideNotifyBanner();
    if (notifyCurrentContact){
      const c = findContact(notifyCurrentContact.id) || notifyCurrentContact;
      openConversation(c);
    }
  });

  notifyBannerEl = el;
  return el;
}

function showNotifyBanner(contact, text){
  const el = ensureNotifyBanner();
  notifyCurrentContact = contact;

  const avatar = contact.avatar || DEFAULT_AVATAR;
  el.querySelector('.notify-banner-avatar img').src = avatar;
  el.querySelector('.notify-banner-title').textContent = contact.name || '角色';
  el.querySelector('.notify-banner-text').textContent = text;

  el.classList.add('show');

  if (notifyHideTimer) clearTimeout(notifyHideTimer);
  notifyHideTimer = setTimeout(() => {
    hideNotifyBanner();
  }, 3500);
}

function hideNotifyBanner(){
  if (notifyHideTimer){
    clearTimeout(notifyHideTimer);
    notifyHideTimer = null;
  }
  if (notifyBannerEl){
    notifyBannerEl.classList.remove('show');
  }
}

function sendTestNotification(){
  if (!sys.keepAlive){
    toast('请先开启后台保活');
    return;
  }
  if (!sys.notify){
    toast('请先开启消息通知');
    return;
  }
  if (!contacts.length){
    toast('还没有角色');
    return;
  }

  const c = contacts[0];
  const cs = normalizeSettings(c.settings);
  if (cs.blockedByMe){
    toast('你已拉黑该角色，无法接收通知');
    return;
  }

  const text = '这是一条测试消息';
  const now = Date.now();

  const h = getHistory(c.id);
  h.push({ who:'them', text, time: now });

  showNotifyBanner(c, text);

  const chatTitle = appView.querySelector('.wx-nav-title');
  if (chatTitle && chatTitle.textContent === c.name && appView.querySelector('.wx-chat')){
    openConversation(c);
  }

  toast('已模拟角色发送一条消息');
}

function openNotifySettings(){
  const html = `
    <div class="cs-row">
      <div>
        <div class="cs-label">后台保活</div>
        <div class="cs-sub">保持应用在后台运行，才能接收通知</div>
      </div>
      <label class="cs-switch">
        <input type="checkbox" id="keepAliveSwitch" ${sys.keepAlive ? 'checked' : ''} />
        <span class="cs-slider"></span>
      </label>
    </div>
    <div class="cs-row" id="notifyRow">
      <div>
        <div class="cs-label">消息通知</div>
        <div class="cs-sub">开启后，新消息会提醒</div>
      </div>
      <label class="cs-switch">
        <input type="checkbox" id="notifySwitch" ${sys.notify ? 'checked' : ''} ${sys.keepAlive ? '' : 'disabled'} />
        <span class="cs-slider"></span>
      </label>
    </div>
    <div class="cs-row cs-row-column">
      <button type="button" class="cs-btn cs-btn-primary" id="notifyTestBtn">发送测试通知</button>
      <div class="cs-sub">测试会模拟角色给你发一条消息，并弹出通知横幅</div>
    </div>
    <div class="sheet-actions">
      <button class="btn-primary" id="notifyOk">完成</button>
    </div>
  `;

  openSheet({
    title: '消息通知',
    html,
    onInit: (sheet, close) => {
      const ka = sheet.querySelector('#keepAliveSwitch');
      const nf = sheet.querySelector('#notifySwitch');
      const row = sheet.querySelector('#notifyRow');
      const testBtn = sheet.querySelector('#notifyTestBtn');

      function sync(){
        nf.disabled = !sys.keepAlive;
        row.style.opacity = sys.keepAlive ? '1' : '0.5';
        testBtn.style.opacity = (sys.keepAlive && sys.notify) ? '1' : '0.55';
        if (!sys.keepAlive && sys.notify){
          sys.notify = false;
          nf.checked = false;
        }
      }
      sync();

      ka.addEventListener('change', () => {
        sys.keepAlive = ka.checked;
        if (sys.keepAlive){
          toast('后台保活已开启');
        } else {
          sys.notify = false;
          nf.checked = false;
          toast('后台保活已关闭，通知同步关闭');
        }
        saveSys();
        sync();
      });

      nf.addEventListener('change', () => {
        if (!sys.keepAlive){
          nf.checked = false;
          toast('请先开启后台保活');
          return;
        }
        sys.notify = nf.checked;
        saveSys();
        sync();
        toast(sys.notify ? '消息通知已开启' : '消息通知已关闭');
      });

      testBtn.addEventListener('click', () => {
        if (!sys.keepAlive){
          toast('请先开启后台保活');
          return;
        }
        if (!sys.notify){
          toast('请先开启消息通知');
          return;
        }
        sendTestNotification();
      });

      sheet.querySelector('#notifyOk').addEventListener('click', () => {
        close();
        if (appView.classList.contains('open')) openApp('settings');
      });
    }
  });
}

/* ================= 聊天列表 ================= */
function chatRowHtml(c){
  const s = normalizeSettings(c.settings);
  const h = getHistory(c.id);
  const last = h.length ? h[h.length - 1].text : '开始聊天吧';
  return `
    <div class="chat-item" data-id="${c.id}"
         style="--av-size:${s.avatarSize}px;--av-radius:${s.avatarRadius}%">
      ${avatarHtml(c)}
      <div class="chat-info">
        <div class="chat-name">${esc(c.name)}</div>
        <div class="chat-preview">${esc(last)}</div>
      </div>
      <div class="chat-time">刚刚</div>
    </div>
  `;
}

function renderChatList(body){
  body.innerHTML = contacts.length
    ? contacts.map(chatRowHtml).join('')
    : '<div class="empty-hint">还没有角色，点击右上角 ＋ 添加一个吧。</div>';

  body.querySelectorAll('.chat-item').forEach(item => {
    item.addEventListener('click', () => {
      const c = findContact(item.dataset.id);
      if (c) openConversation(c);
    });
  });
}

/* ================= 聊天时间格式 ================= */
function formatChatTime(ts){
  const d = new Date(Number(ts) || Date.now());
  const now = new Date();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const sameDay = d.getFullYear() === now.getFullYear()
    && d.getMonth() === now.getMonth()
    && d.getDate() === now.getDate();
  if (sameDay) return `${hh}:${mm}`;
  return `${d.getMonth() + 1}月${d.getDate()}日 ${hh}:${mm}`;
}

/* ================= 微信风格聊天页 ================= */
function openConversation(contact){
  clearActiveMsgTimer();

  const fresh = findContact(contact.id) || contact;
  const history = getHistory(fresh.id);
  const settings = normalizeSettings(fresh.settings);
  const otherAvatar = fresh.avatar || DEFAULT_AVATAR;
  const myAvatarSrc = settings.myAvatar || MY_AVATAR;
  const isEnterMode = settings.sendMode === 'enter';

  appView.innerHTML = `
    <div class="wx-chat"
         style="--wx-bubble-max:${settings.bubbleSize}px;
                --wx-bubble-radius:${settings.bubbleRadius}px;
                --wx-bubble-font:${settings.fontSize}px;
                --wx-av-size:${settings.avatarSize}px;
                --wx-av-radius:${settings.avatarRadius}%;">
      <header class="wx-nav chat-header">
        <div class="wx-nav-inner">
          <button class="wx-nav-btn wx-back" id="wxBack" aria-label="返回聊天列表">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#111827" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M15 5l-7 7 7 7"/>
            </svg>
          </button>
          <div class="wx-nav-title">${esc(fresh.name)}</div>
          <button class="wx-nav-btn wx-more" id="wxMore" aria-label="聊天设置">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="#111827">
              <circle cx="5" cy="12" r="1.7"/>
              <circle cx="12" cy="12" r="1.7"/>
              <circle cx="19" cy="12" r="1.7"/>
            </svg>
          </button>
        </div>
      </header>

      <div class="wx-messages chat-messages" id="wxMessages"></div>

      <footer class="wx-inputbar chat-footer">
        <button class="wx-tool-btn" id="wxVoiceBtn" aria-label="语音">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#111827" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <rect x="9" y="3" width="6" height="11" rx="3"/>
            <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0"/>
            <path d="M12 18v3"/>
          </svg>
        </button>

        <div class="wx-input-wrap">
          <input id="wxInput" type="text" autocomplete="off" />
        </div>

        <button class="wx-tool-btn" id="wxEmojiBtn" aria-label="表情">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#111827" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="9"/>
            <circle cx="9" cy="10" r="1" fill="#111827" stroke="none"/>
            <circle cx="15" cy="10" r="1" fill="#111827" stroke="none"/>
            <path d="M8.5 14.5c.9 1.2 2.1 1.8 3.5 1.8s2.6-.6 3.5-1.8"/>
          </svg>
        </button>

        ${isEnterMode ? '' : '<button class="wx-send-btn" id="wxSendBtn" disabled>发送</button>'}
      </footer>
    </div>
  `;

  applyBeautyForContact(fresh);

  const messagesEl = document.getElementById('wxMessages');
  const inputEl = document.getElementById('wxInput');
  const sendBtn = document.getElementById('wxSendBtn');

  if (settings.blockedByRole){
    inputEl.disabled = true;
    inputEl.placeholder = '对方已将你拉黑，无法发送消息';
  }

  function scrollBottom(){
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function renderEmptyIfNeeded(){
    if (!messagesEl.querySelector('.wx-msg-row')){
      messagesEl.innerHTML = '<div class="wx-empty">开始聊天吧</div>';
    }
  }

  function computeAvatarVisibility(){
    const ad = settings.avatarDisplay || {};
    const n = history.length;
    const vis = new Array(n).fill(true);
    if (!n) return vis;

    if (ad.hideAll) return vis.fill(false);
    if (!ad.onlyFirstAll && !ad.onlyLastAll) return vis;

    let firstMe = -1, lastMe = -1, firstThem = -1, lastThem = -1;

    for (let i = 0; i < n; i++){
      if (history[i].who === 'me'){
        if (firstMe === -1) firstMe = i;
        lastMe = i;
      } else {
        if (firstThem === -1) firstThem = i;
        lastThem = i;
      }
    }

    for (let i = 0; i < n; i++){
      const who = history[i].who;
      if (ad.onlyFirstAll){
        vis[i] = (who === 'me') ? (i === firstMe) : (i === firstThem);
      } else {
        vis[i] = (who === 'me') ? (i === lastMe) : (i === lastThem);
      }
    }

    return vis;
  }

  function refreshMessageAvatars(){
    const rows = messagesEl.querySelectorAll('.wx-msg-row');
    const vis = computeAvatarVisibility();

    rows.forEach((row, idx) => {
      const av = row.querySelector('.wx-avatar');
      if (!av) return;
      const show = vis[idx] !== false;
      av.classList.toggle('is-hidden', !show);
    });
  }

  function appendMsg(text, who, time, rejected){
    const empty = messagesEl.querySelector('.wx-empty');
    if (empty) empty.remove();

    if (settings.showTimestamp){
      const timeEl = document.createElement('div');
      timeEl.className = 'wx-time';
      timeEl.textContent = formatChatTime(time || Date.now());
      messagesEl.appendChild(timeEl);
    }

    const row = document.createElement('div');
    row.className = 'wx-msg-row msg-row ' + (who === 'me' ? 'me mine' : 'them other');

    const avatar = document.createElement('img');
    avatar.className = 'wx-avatar msg-avatar';
    avatar.src = who === 'me' ? myAvatarSrc : otherAvatar;
    avatar.alt = '';

    const bubble = document.createElement('div');
    bubble.className = 'wx-bubble msg-bubble ' + who + (who === 'me' ? ' tail-right' : ' tail-left');
    bubble.textContent = text;

    if (who === 'me'){
      const content = document.createElement('div');
      content.className = 'wx-msg-content';
      content.appendChild(bubble);

      if (settings.readReceipt && !rejected){
        const read = document.createElement('div');
        read.className = 'wx-read';
        read.textContent = '已读';
        content.appendChild(read);
      }

      row.appendChild(content);

      if (rejected){
        const rejectIcon = document.createElement('span');
        rejectIcon.className = 'wx-reject-icon';
        rejectIcon.textContent = '!';
        row.appendChild(rejectIcon);
      }

      row.appendChild(avatar);
    } else {
      row.appendChild(avatar);
      row.appendChild(bubble);
    }

    messagesEl.appendChild(row);

    if (who === 'me' && rejected){
      const tip = document.createElement('div');
      tip.className = 'wx-system-tip';
      tip.textContent = '消息已发出，但被对方拒收了。';
      messagesEl.appendChild(tip);
    }

    refreshMessageAvatars();
    scrollBottom();
  }

  if (history.length){
    history.forEach(m => appendMsg(m.text, m.who, m.time, !!m.rejected));
  } else {
    renderEmptyIfNeeded();
  }

  function scheduleActiveMsg(){
    clearActiveMsgTimer();

    const cur = normalizeSettings(fresh.settings);
    // 只有用户拉黑角色时，角色不能主动发消息
    if (cur.blockedByMe) return;
    if (!settings || settings.activeMax <= 0) return;

    const min = settings.activeMin;
    const max = settings.activeMax;
    if (min > max) return;

    const delayMin = Math.min(min, max);
    const delayMax = Math.max(min, max);
    const delayMs = (delayMin + Math.random() * (delayMax - delayMin)) * 60 * 1000;

    activeMsgTimer = setTimeout(() => {
      if (!messagesEl.isConnected) return;

      const nowSettings = normalizeSettings(fresh.settings);
      // 用户拉黑角色后不再主动发消息；角色拉黑用户时角色仍可发消息
      if (nowSettings.blockedByMe) return;

      const text = getCharacterReply(fresh);
      const now = Date.now();
      history.push({ who:'them', text, time: now });
      appendMsg(text, 'them', now);

      scheduleActiveMsg();
    }, delayMs);
  }

  function updateSendState(){
    const cur = normalizeSettings(fresh.settings);

    if (cur.blockedByRole){
      inputEl.disabled = true;
      inputEl.placeholder = '对方已将你拉黑，无法发送消息';
      if (sendBtn){
        sendBtn.disabled = true;
        sendBtn.classList.remove('active');
      }
      return;
    }

    inputEl.disabled = false;
    if (inputEl.placeholder === '对方已将你拉黑，无法发送消息'){
      inputEl.placeholder = '';
    }

    if (!sendBtn) return;
    const has = inputEl.value.trim().length > 0;
    sendBtn.disabled = !has;
    sendBtn.classList.toggle('active', has);
  }

  function send(){
    const curBefore = normalizeSettings(fresh.settings);
    if (curBefore.blockedByRole){
      toast('对方已将你拉黑，无法发送消息');
      return;
    }

    const text = inputEl.value.trim();
    if (!text) return;

    const now = Date.now();

    // 随机触发：角色拉黑用户
    if (history.length >= 2 && Math.random() < ROLE_RANDOM_BLOCK_RATE){
      fresh.settings = normalizeSettings(fresh.settings);
      fresh.settings.blockedByRole = true;
      settings.blockedByRole = true;
      saveContacts();

      history.push({ who:'me', text, time: now, rejected: true });
      appendMsg(text, 'me', now, true);
      inputEl.value = '';
      updateSendState();
      scheduleActiveMsg();
      toast('对方已将你拉黑');
      return;
    }

    history.push({ who:'me', text, time: now });
    appendMsg(text, 'me', now);
    inputEl.value = '';
    updateSendState();
    inputEl.focus();

    clearActiveMsgTimer();

    const minMs = (settings.replyMin || 0) * 1000;
    const maxMs = (settings.replyMax || 0) * 1000;
    const delay = Math.round(minMs + Math.random() * (maxMs - minMs));

    setTimeout(() => {
      const cur = normalizeSettings(fresh.settings);
      // 用户拉黑角色：角色不回复
      if (cur.blockedByMe) return;

      const r = getCharacterReply(fresh);
      const rt = Date.now();
      history.push({ who:'them', text:r, time: rt });
      appendMsg(r, 'them', rt);
      scheduleActiveMsg();
    }, delay);
  }

  document.getElementById('wxBack').addEventListener('click', () => {
    openApp('chat');
  });

  document.getElementById('wxMore').addEventListener('click', () => {
    openChatSettings(findContact(fresh.id) || fresh);
  });

  document.getElementById('wxVoiceBtn').addEventListener('click', () => {
    toast('语音输入（原型演示）');
  });

  document.getElementById('wxEmojiBtn').addEventListener('click', () => {
    toast('表情面板（原型演示）');
  });

  inputEl.addEventListener('input', updateSendState);

  if (sendBtn){
    sendBtn.addEventListener('click', send);
  }

  inputEl.addEventListener('keydown', e => {
    if (e.key === 'Enter' && isEnterMode){
      e.preventDefault();
      send();
    }
  });

  updateSendState();
  requestAnimationFrame(scrollBottom);

  scheduleActiveMsg();
}

/* ================= 角色设置页 ================= */
function openRoleSettings(contact){
  const fresh = findContact(contact.id) || contact;
  const settings = normalizeSettings(fresh.settings);

  appView.innerHTML = `
    <div class="chat-settings">
      <header class="wx-nav">
        <div class="wx-nav-inner">
          <button class="wx-nav-btn wx-back" id="rsBack" aria-label="返回聊天设置">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#111827" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M15 5l-7 7 7 7"/>
            </svg>
          </button>
          <div class="wx-nav-title">角色设置</div>
          <div class="wx-nav-btn"></div>
        </div>
      </header>

      <div class="cs-body">
        <div class="cs-card">
          <div class="cs-row cs-row-column">
            <div class="cs-row-head">
              <div>
                <div class="cs-label">角色回复时间</div>
                <div class="cs-sub">设置角色回复的最短和最长时间（秒）</div>
              </div>
            </div>
            <div class="cs-reply-row">
              <div class="cs-reply-field">
                <span class="cs-reply-label">最短</span>
                <input class="cs-number-input" id="csReplyMin" type="number" inputmode="numeric" min="1" step="1" value="${settings.replyMin}" />
                <span class="cs-reply-unit">秒</span>
              </div>
              <div class="cs-reply-field">
                <span class="cs-reply-label">最长</span>
                <input class="cs-number-input" id="csReplyMax" type="number" inputmode="numeric" min="1" step="1" value="${settings.replyMax}" />
                <span class="cs-reply-unit">秒</span>
              </div>
            </div>
          </div>

          <div class="cs-row cs-row-column">
            <div class="cs-row-head">
              <div>
                <div class="cs-label">角色主动发消息时间</div>
                <div class="cs-sub">设置角色主动发消息的最短和最长时间（分钟）</div>
              </div>
            </div>
            <div class="cs-reply-row">
              <div class="cs-reply-field">
                <span class="cs-reply-label">最短</span>
                <input class="cs-number-input" id="csActiveMin" type="number" inputmode="numeric" min="1" step="1" value="${settings.activeMin}" />
                <span class="cs-reply-unit">分钟</span>
              </div>
              <div class="cs-reply-field">
                <span class="cs-reply-label">最长</span>
                <input class="cs-number-input" id="csActiveMax" type="number" inputmode="numeric" min="1" step="1" value="${settings.activeMax}" />
                <span class="cs-reply-unit">分钟</span>
              </div>
            </div>
          </div>

          <div class="cs-row cs-row-column">
            <div class="cs-row-head">
              <div>
                <div class="cs-label">主动发朋友圈时间</div>
                <div class="cs-sub">设置角色主动发朋友圈的最短和最长时间（小时）</div>
              </div>
            </div>
            <div class="cs-reply-row">
              <div class="cs-reply-field">
                <span class="cs-reply-label">最短</span>
                <input class="cs-number-input" id="csMomentMin" type="number" inputmode="numeric" min="1" step="1" value="${settings.momentMin}" />
                <span class="cs-reply-unit">小时</span>
              </div>
              <div class="cs-reply-field">
                <span class="cs-reply-label">最长</span>
                <input class="cs-number-input" id="csMomentMax" type="number" inputmode="numeric" min="1" step="1" value="${settings.momentMax}" />
                <span class="cs-reply-unit">小时</span>
              </div>
            </div>
          </div>

          <div class="cs-row cs-row-column">
            <div class="cs-row-head">
              <div>
                <div class="cs-label">朋友圈评论时间</div>
                <div class="cs-sub">设置角色评论朋友圈的最短和最长时间（分钟）</div>
              </div>
            </div>
            <div class="cs-reply-row">
              <div class="cs-reply-field">
                <span class="cs-reply-label">最短</span>
                <input class="cs-number-input" id="csCommentMin" type="number" inputmode="numeric" min="1" step="1" value="${settings.commentMin}" />
                <span class="cs-reply-unit">分钟</span>
              </div>
              <div class="cs-reply-field">
                <span class="cs-reply-label">最长</span>
                <input class="cs-number-input" id="csCommentMax" type="number" inputmode="numeric" min="1" step="1" value="${settings.commentMax}" />
                <span class="cs-reply-unit">分钟</span>
              </div>
            </div>
          </div>
        </div>

        <button class="cs-btn cs-btn-primary" id="rsSaveBack">保存并返回</button>
      </div>
    </div>
  `;

  const replyMinInput = document.getElementById('csReplyMin');
  const replyMaxInput = document.getElementById('csReplyMax');
  const activeMinInput = document.getElementById('csActiveMin');
  const activeMaxInput = document.getElementById('csActiveMax');
  const momentMinInput = document.getElementById('csMomentMin');
  const momentMaxInput = document.getElementById('csMomentMax');
  const commentMinInput = document.getElementById('csCommentMin');
  const commentMaxInput = document.getElementById('csCommentMax');

  function commitReplyTime(){
    fresh.settings = normalizeSettings(fresh.settings);

    let min = replyMinInput.value === '' ? fresh.settings.replyMin : Number(replyMinInput.value);
    let max = replyMaxInput.value === '' ? fresh.settings.replyMax : Number(replyMaxInput.value);

    if (!Number.isFinite(min)) min = fresh.settings.replyMin;
    if (!Number.isFinite(max)) max = fresh.settings.replyMax;

    min = Math.round(min);
    max = Math.round(max);
    min = Math.max(1, min);
    max = Math.max(1, max);

    if (min > max){
      const t = min;
      min = max;
      max = t;
    }

    const oldMin = fresh.settings.replyMin;
    const oldMax = fresh.settings.replyMax;

    fresh.settings.replyMin = min;
    fresh.settings.replyMax = max;

    if (!saveContacts()){
      fresh.settings.replyMin = oldMin;
      fresh.settings.replyMax = oldMax;
    }

    replyMinInput.value = min;
    replyMaxInput.value = max;
  }

  function commitActiveTime(){
    fresh.settings = normalizeSettings(fresh.settings);

    let min = activeMinInput.value === '' ? fresh.settings.activeMin : Number(activeMinInput.value);
    let max = activeMaxInput.value === '' ? fresh.settings.activeMax : Number(activeMaxInput.value);

    if (!Number.isFinite(min)) min = fresh.settings.activeMin;
    if (!Number.isFinite(max)) max = fresh.settings.activeMax;

    min = Math.round(min);
    max = Math.round(max);
    min = Math.max(1, min);
    max = Math.max(1, max);

    if (min > max){
      const t = min;
      min = max;
      max = t;
    }

    const oldMin = fresh.settings.activeMin;
    const oldMax = fresh.settings.activeMax;

    fresh.settings.activeMin = min;
    fresh.settings.activeMax = max;

    if (!saveContacts()){
      fresh.settings.activeMin = oldMin;
      fresh.settings.activeMax = oldMax;
    }

    activeMinInput.value = min;
    activeMaxInput.value = max;
  }

  function commitMomentTime(){
    fresh.settings = normalizeSettings(fresh.settings);

    let min = momentMinInput.value === '' ? fresh.settings.momentMin : Number(momentMinInput.value);
    let max = momentMaxInput.value === '' ? fresh.settings.momentMax : Number(momentMaxInput.value);

    if (!Number.isFinite(min)) min = fresh.settings.momentMin;
    if (!Number.isFinite(max)) max = fresh.settings.momentMax;

    min = Math.round(min);
    max = Math.round(max);
    min = Math.max(1, min);
    max = Math.max(1, max);

    if (min > max){
      const t = min;
      min = max;
      max = t;
    }

    const oldMin = fresh.settings.momentMin;
    const oldMax = fresh.settings.momentMax;

    fresh.settings.momentMin = min;
    fresh.settings.momentMax = max;

    if (!saveContacts()){
      fresh.settings.momentMin = oldMin;
      fresh.settings.momentMax = oldMax;
    }

    momentMinInput.value = min;
    momentMaxInput.value = max;
  }

  function commitCommentTime(){
    fresh.settings = normalizeSettings(fresh.settings);

    let min = commentMinInput.value === '' ? fresh.settings.commentMin : Number(commentMinInput.value);
    let max = commentMaxInput.value === '' ? fresh.settings.commentMax : Number(commentMaxInput.value);

    if (!Number.isFinite(min)) min = fresh.settings.commentMin;
    if (!Number.isFinite(max)) max = fresh.settings.commentMax;

    min = Math.round(min);
    max = Math.round(max);
    min = Math.max(1, min);
    max = Math.max(1, max);

    if (min > max){
      const t = min;
      min = max;
      max = t;
    }

    const oldMin = fresh.settings.commentMin;
    const oldMax = fresh.settings.commentMax;

    fresh.settings.commentMin = min;
    fresh.settings.commentMax = max;

    if (!saveContacts()){
      fresh.settings.commentMin = oldMin;
      fresh.settings.commentMax = oldMax;
    }

    commentMinInput.value = min;
    commentMaxInput.value = max;
  }

  replyMinInput.addEventListener('change', commitReplyTime);
  replyMaxInput.addEventListener('change', commitReplyTime);
  activeMinInput.addEventListener('change', commitActiveTime);
  activeMaxInput.addEventListener('change', commitActiveTime);
  momentMinInput.addEventListener('change', commitMomentTime);
  momentMaxInput.addEventListener('change', commitMomentTime);
  commentMinInput.addEventListener('change', commitCommentTime);
  commentMaxInput.addEventListener('change', commitCommentTime);

  function backToChatSettings(){
    commitReplyTime();
    commitActiveTime();
    commitMomentTime();
    commitCommentTime();
    fresh.settings = normalizeSettings(fresh.settings);
    saveContacts();
    openChatSettings(findContact(fresh.id) || fresh);
  }

  document.getElementById('rsBack').addEventListener('click', backToChatSettings);
  document.getElementById('rsSaveBack').addEventListener('click', backToChatSettings);
}

/* ================= 聊天设置页 ================= */
function openChatSettings(contact){
  const fresh = findContact(contact.id) || contact;
  const settings = normalizeSettings(fresh.settings);
  const themAvatarSrc = fresh.avatar || DEFAULT_AVATAR;
  const contactMy = getMyProfileForContact(fresh);
  const myAvatarSrc = contactMy.avatar;

  appView.innerHTML = `
    <div class="chat-settings">
      <header class="wx-nav">
        <div class="wx-nav-inner">
          <button class="wx-nav-btn wx-back" id="csBack" aria-label="返回聊天">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#111827" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M15 5l-7 7 7 7"/>
            </svg>
          </button>
          <div class="wx-nav-title">聊天设置</div>
          <div class="wx-nav-btn"></div>
        </div>
      </header>

      <div class="cs-body">
        <div class="profile-card">
          <div class="profile-row">
            <div class="profile-avatar" id="csThemAvatar">
              <img src="${themAvatarSrc}" alt="">
            </div>
            <div class="profile-meta">
              <div class="nick-label">对方昵称</div>
              <div class="nick-val" id="csThemName">${esc(fresh.name)}</div>
            </div>
            <span class="avatar-btn-wrap">
              <span class="mod-avatar-btn">修改头像</span>
              <input type="file" id="csAvatarFile" accept="image/*" class="file-hit" />
            </span>
          </div>

          <div class="profile-row">
            <div class="profile-avatar" id="csMyAvatar">
              <img src="${myAvatarSrc}" alt="">
            </div>
            <div class="profile-meta">
              <div class="nick-label">我方昵称</div>
              <div class="nick-val" id="csMyName">${esc(contactMy.name)}</div>
            </div>
            <span class="avatar-btn-wrap">
              <span class="mod-avatar-btn">修改头像</span>
              <input type="file" id="csMyAvatarFile" accept="image/*" class="file-hit" />
            </span>
          </div>
        </div>

        <div class="cs-card">
          <div class="cs-row" id="csAvatarDisplayEntry" style="cursor:pointer">
            <div>
              <div class="cs-label">头像设置</div>
              <div class="cs-sub" id="csAvatarDisplaySummary">${esc(getAvatarDisplaySummary(settings.avatarDisplay))} · ${settings.avatarSize}px · ${settings.avatarRadius}%</div>
            </div>
            <span class="cs-entry-arrow">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M9 6l6 6-6 6"/>
              </svg>
            </span>
          </div>

          <div class="cs-row" id="csBubbleSettingsEntry" style="cursor:pointer">
            <div>
              <div class="cs-label">气泡设置</div>
              <div class="cs-sub" id="csBubbleSummary">大小 ${settings.bubbleSize}px · 圆角 ${settings.bubbleRadius}px</div>
            </div>
            <span class="cs-entry-arrow">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M9 6l6 6-6 6"/>
              </svg>
            </span>
          </div>

          <div class="cs-row" id="csRoleSettingsEntry" style="cursor:pointer">
            <div>
              <div class="cs-label">角色设置</div>
              <div class="cs-sub" id="csRoleSettingsSummary">回复 ${settings.replyMin}-${settings.replyMax} 秒 · 主动 ${settings.activeMin}-${settings.activeMax} 分钟</div>
            </div>
            <span class="cs-entry-arrow">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M9 6l6 6-6 6"/>
              </svg>
            </span>
          </div>

          <div class="cs-row" id="csBeautyEntry" style="cursor:pointer">
            <div>
              <div class="cs-label">美化</div>
              <div class="cs-sub" id="csBeautySummary">自定义聊天与气泡样式</div>
            </div>
            <span class="cs-entry-arrow">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M9 6l6 6-6 6"/>
              </svg>
            </span>
          </div>
        </div>

        <div class="cs-card">
          <div class="cs-row cs-row-column">
            <div class="cs-row-head">
              <div>
                <div class="cs-label">文字大小</div>
                <div class="cs-sub">调整聊天文字的大小</div>
              </div>
              <span class="cs-range-val" id="csFontVal">${settings.fontSize}px</span>
            </div>
            <input class="cs-range" id="csFontRange" type="range"
                   min="12" max="22" step="1" value="${settings.fontSize}" />
          </div>

          <div class="cs-row">
            <div>
              <div class="cs-label">发送方式</div>
              <div class="cs-sub">选择保留发送按钮，还是按回车键发送</div>
            </div>
            <div class="cs-segment" id="csSendMode">
              <button type="button" data-val="button" class="${settings.sendMode === 'button' ? 'on' : ''}">发送按钮</button>
              <button type="button" data-val="enter" class="${settings.sendMode === 'enter' ? 'on' : ''}">回车键</button>
            </div>
          </div>

          <div class="cs-row">
            <div>
              <div class="cs-label">时间戳</div>
              <div class="cs-sub">开启后，每条消息上方显示发送时间</div>
            </div>
            <label class="cs-switch">
              <input type="checkbox" id="csTimestamp" ${settings.showTimestamp ? 'checked' : ''} />
              <span class="cs-slider"></span>
            </label>
          </div>

          <div class="cs-row">
            <div>
              <div class="cs-label">已读回执</div>
              <div class="cs-sub">开启后，自己发送的消息下方显示“已读”</div>
            </div>
            <label class="cs-switch">
              <input type="checkbox" id="csRead" ${settings.readReceipt ? 'checked' : ''} />
              <span class="cs-slider"></span>
            </label>
          </div>
        </div>

        <div class="cs-card">
          <div class="cs-row">
            <div>
              <div class="cs-label">拉黑对方</div>
              <div class="cs-sub">开启后对方无法给你发送消息</div>
            </div>
            <label class="cs-switch">
              <input type="checkbox" id="csBlockMe" ${settings.blockedByMe ? 'checked' : ''} />
              <span class="cs-slider"></span>
            </label>
          </div>

          <div class="cs-row" id="csBlockByRoleRow" style="${settings.blockedByRole ? '' : 'display:none'}">
            <div>
              <div class="cs-label">对方已将你拉黑</div>
              <div class="cs-sub">你暂时无法给TA发送消息</div>
            </div>
            <button class="mini-btn" id="csUnblockByRole" type="button">解除拉黑</button>
          </div>
        </div>

        <button class="cs-btn cs-btn-danger" id="csClear">清空聊天记录</button>
        <div style="height:12px"></div>
        <button class="cs-btn cs-btn-danger" id="csDeleteRole">删除</button>
      </div>
    </div>
  `;

  const themAvatarEl = document.getElementById('csThemAvatar');
  const myAvatarEl = document.getElementById('csMyAvatar');
  const themAvatarImg = themAvatarEl.querySelector('img');
  const myAvatarImg = myAvatarEl.querySelector('img');

  const themFileInput = document.getElementById('csAvatarFile');
  const myFileInput = document.getElementById('csMyAvatarFile');

  const themNameEl = document.getElementById('csThemName');
  const myNameEl = document.getElementById('csMyName');

  const readInput = document.getElementById('csRead');
  const timestampInput = document.getElementById('csTimestamp');
  const fontRange = document.getElementById('csFontRange');
  const fontVal = document.getElementById('csFontVal');
  const sendModeSeg = document.getElementById('csSendMode');

  const blockMeInput = document.getElementById('csBlockMe');
  const blockByRoleRow = document.getElementById('csBlockByRoleRow');
  const unblockByRoleBtn = document.getElementById('csUnblockByRole');

  function syncAvatarPreview(){
    fresh.settings = normalizeSettings(fresh.settings);
    [themAvatarEl, myAvatarEl].forEach(el => {
      if (!el) return;
      el.style.width = fresh.settings.avatarSize + 'px';
      el.style.height = fresh.settings.avatarSize + 'px';
      el.style.borderRadius = fresh.settings.avatarRadius + '%';
    });
  }

  syncAvatarPreview();

  themNameEl.addEventListener('click', () => {
    editNickname(fresh.name, '对方昵称', '修改对方昵称', v => {
      if (contacts.some(c => c.name === v && c.id !== fresh.id)){
        toast('已有同名角色');
        return false;
      }
      const old = fresh.name;
      fresh.name = v;
      if (!saveContacts()){
        fresh.name = old;
        return false;
      }
      themNameEl.textContent = v;
      return true;
    });
  });

  myNameEl.addEventListener('click', () => {
    const curMy = getMyProfileForContact(fresh);
    editNickname(curMy.name, '我方昵称', '修改我方昵称', v => {
      fresh.settings = normalizeSettings(fresh.settings);
      const old = fresh.settings.myName;
      fresh.settings.myName = v;
      if (!saveContacts()){
        fresh.settings.myName = old;
        return false;
      }
      myNameEl.textContent = v;
      return true;
    });
  });

  themFileInput.addEventListener('change', async () => {
    const f = themFileInput.files && themFileInput.files[0];
    if (!f) return;
    try{
      const data = await fileToAvatar(f);
      const prev = fresh.avatar || '';
      fresh.avatar = data;
      themAvatarImg.src = data;

      if (!saveContacts()){
        fresh.avatar = prev;
        themAvatarImg.src = prev || DEFAULT_AVATAR;
        toast('头像保存失败：存储空间不足');
      }else{
        toast('对方头像已更新');
      }
    }catch(err){
      toast(err.message || '图片处理失败');
    }
    themFileInput.value = '';
  });

  myFileInput.addEventListener('change', async () => {
    const f = myFileInput.files && myFileInput.files[0];
    if (!f) return;
    try{
      const data = await fileToAvatar(f);
      fresh.settings = normalizeSettings(fresh.settings);
      const prev = fresh.settings.myAvatar || '';
      fresh.settings.myAvatar = data;
      myAvatarImg.src = data;

      if (!saveContacts()){
        fresh.settings.myAvatar = prev;
        myAvatarImg.src = prev || MY_AVATAR;
        toast('头像保存失败：存储空间不足');
      }else{
        toast('我方头像已更新（仅当前角色）');
      }
    }catch(err){
      toast(err.message || '图片处理失败');
    }
    myFileInput.value = '';
  });

  document.getElementById('csAvatarDisplayEntry').addEventListener('click', () => {
    openAvatarDisplaySettings(findContact(fresh.id) || fresh);
  });

  document.getElementById('csBubbleSettingsEntry').addEventListener('click', () => {
    openBubbleSettings(findContact(fresh.id) || fresh);
  });

  document.getElementById('csRoleSettingsEntry').addEventListener('click', () => {
    openRoleSettings(findContact(fresh.id) || fresh);
  });

  document.getElementById('csBeautyEntry').addEventListener('click', () => {
    openBeautySettings(findContact(fresh.id) || fresh);
  });

  fontRange.addEventListener('input', () => {
    fresh.settings = normalizeSettings(fresh.settings);
    fresh.settings.fontSize = Number(fontRange.value);
    fontVal.textContent = fresh.settings.fontSize + 'px';
  });

  fontRange.addEventListener('change', () => {
    saveContacts();
  });

  sendModeSeg.addEventListener('click', e => {
    const btn = e.target.closest('button');
    if (!btn) return;
    const val = btn.dataset.val;
    if (val !== 'button' && val !== 'enter') return;

    fresh.settings = normalizeSettings(fresh.settings);
    const old = fresh.settings.sendMode;
    fresh.settings.sendMode = val;

    if (!saveContacts()){
      fresh.settings.sendMode = old;
      return;
    }

    sendModeSeg.querySelectorAll('button').forEach(b => {
      b.classList.toggle('on', b === btn);
    });
  });

  timestampInput.addEventListener('change', () => {
    fresh.settings = normalizeSettings(fresh.settings);
    const old = fresh.settings.showTimestamp;
    fresh.settings.showTimestamp = timestampInput.checked;

    if (!saveContacts()){
      fresh.settings.showTimestamp = old;
      timestampInput.checked = old;
      return;
    }

    toast(timestampInput.checked ? '已开启时间戳' : '已关闭时间戳');
  });

  readInput.addEventListener('change', () => {
    fresh.settings = normalizeSettings(fresh.settings);
    const old = fresh.settings.readReceipt;
    fresh.settings.readReceipt = readInput.checked;

    if (!saveContacts()){
      fresh.settings.readReceipt = old;
      readInput.checked = old;
      return;
    }

    toast(readInput.checked ? '已开启已读回执' : '已关闭已读回执');
  });

  blockMeInput.addEventListener('change', () => {
    fresh.settings = normalizeSettings(fresh.settings);
    const old = fresh.settings.blockedByMe;
    fresh.settings.blockedByMe = blockMeInput.checked;

    if (!saveContacts()){
      fresh.settings.blockedByMe = old;
      blockMeInput.checked = old;
      return;
    }

    toast(blockMeInput.checked ? '已拉黑对方，对方无法给你发消息' : '已解除拉黑');
  });

  if (unblockByRoleBtn){
    unblockByRoleBtn.addEventListener('click', () => {
      fresh.settings = normalizeSettings(fresh.settings);
      fresh.settings.blockedByRole = false;
      saveContacts();
      blockByRoleRow.style.display = 'none';
      toast('已解除对方拉黑');
    });
  }

  function applyAll(){
    fresh.settings = normalizeSettings(fresh.settings);
    saveContacts();
  }

  function backToChat(){
    applyAll();
    openConversation(findContact(fresh.id) || fresh);
  }

  document.getElementById('csBack').addEventListener('click', backToChat);

  document.getElementById('csClear').addEventListener('click', () => {
    const html = `
      <div class="cs-sub" style="text-align:center;margin-bottom:4px">
        确定要清空与「${esc(fresh.name)}」的全部聊天记录吗？
      </div>
      <div class="sheet-actions">
        <button class="btn-cancel" id="clearCancel">取消</button>
        <button class="btn-primary" id="clearOk" style="background:#dc2626">清空</button>
      </div>
    `;
    openSheet({
      title: '清空聊天记录',
      html,
      onInit: (sheet, close) => {
        sheet.querySelector('#clearCancel').addEventListener('click', close);
        sheet.querySelector('#clearOk').addEventListener('click', () => {
          chatHistories[fresh.id] = [];
          toast('聊天记录已清空');
          close();
          backToChat();
        });
      }
    });
  });

  document.getElementById('csDeleteRole').addEventListener('click', () => {
    const html = `
      <div class="cs-sub" style="text-align:center;margin-bottom:4px">
        确定要删除角色「${esc(fresh.name)}」吗？删除后无法恢复。
      </div>
      <div class="sheet-actions">
        <button class="btn-cancel" id="delRoleCancel">取消</button>
        <button class="btn-primary" id="delRoleOk" style="background:#dc2626">删除</button>
      </div>
    `;
    openSheet({
      title: '删除角色',
      html,
      onInit: (sheet, close) => {
        sheet.querySelector('#delRoleCancel').addEventListener('click', close);
        sheet.querySelector('#delRoleOk').addEventListener('click', () => {
          const id = fresh.id;
          const prevContacts = contacts.slice();
          contacts = contacts.filter(c => c.id !== id);
          if (!saveContacts()){
            contacts = prevContacts;
            return;
          }
          delete chatHistories[id];
          if (typeof scopeCards !== 'undefined' && scopeCards){
            delete scopeCards[id];
          }
          if (typeof scopeGroups !== 'undefined' && scopeGroups){
            delete scopeGroups[id];
          }
          if (typeof currentCardScope !== 'undefined' && currentCardScope === id){
            currentCardScope = 'all';
            currentCardGroup = '全部';
          }
          if (typeof saveScopeCards === 'function') saveScopeCards();
          if (typeof saveScopeGroups === 'function') saveScopeGroups();

          close();
          toast('已删除角色「' + fresh.name + '」');
          openApp('chat');
        });
      }
    });
  });
}

/* ================= 头像设置（大小/弧度/显示规则） ================= */
function openAvatarDisplaySettings(contact){
  const fresh = findContact(contact.id) || contact;
  const s = normalizeSettings(fresh.settings);
  const ad = s.avatarDisplay;

  const html = `
    <div class="cs-card" style="margin-bottom:0">
      <div class="cs-row cs-row-column">
        <div class="cs-row-head">
          <div>
            <div class="cs-label">头像大小</div>
            <div class="cs-sub">左右滑动调整头像的显示尺寸</div>
          </div>
          <span class="cs-range-val" id="adAvatarSizeVal">${s.avatarSize}px</span>
        </div>
        <input class="cs-range" id="adAvatarSizeRange" type="range"
               min="25" max="51" step="1" value="${s.avatarSize}" />
      </div>

      <div class="cs-row cs-row-column">
        <div class="cs-row-head">
          <div>
            <div class="cs-label">头像弧度</div>
            <div class="cs-sub">左右滑动调整圆角，0 为直角，50 为圆形</div>
          </div>
          <span class="cs-range-val" id="adAvatarRadiusVal">${s.avatarRadius}%</span>
        </div>
        <input class="cs-range" id="adAvatarRadiusRange" type="range"
               min="0" max="50" step="1" value="${s.avatarRadius}" />
      </div>

      <div class="cs-row">
        <div>
          <div class="cs-label">全部隐藏</div>
          <div class="cs-sub">不显示任何头像</div>
        </div>
        <label class="cs-switch">
          <input type="checkbox" id="adHideAll" ${ad.hideAll ? 'checked' : ''} />
          <span class="cs-slider"></span>
        </label>
      </div>
      <div class="cs-row">
        <div>
          <div class="cs-label">只显示第一条消息头像</div>
          <div class="cs-sub">双方各自只显示第一条</div>
        </div>
        <label class="cs-switch">
          <input type="checkbox" id="adFirst" ${ad.onlyFirstAll ? 'checked' : ''} />
          <span class="cs-slider"></span>
        </label>
      </div>
      <div class="cs-row">
        <div>
          <div class="cs-label">只显示最后一条消息头像</div>
          <div class="cs-sub">双方各自只显示最后一条</div>
        </div>
        <label class="cs-switch">
          <input type="checkbox" id="adLast" ${ad.onlyLastAll ? 'checked' : ''} />
          <span class="cs-slider"></span>
        </label>
      </div>
    </div>
    <div class="sheet-actions">
      <button class="btn-primary" id="adOk">完成</button>
    </div>
  `;

  openSheet({
    title: '头像设置',
    html,
    onInit: (sheet, close) => {
      const sizeRange = sheet.querySelector('#adAvatarSizeRange');
      const sizeVal = sheet.querySelector('#adAvatarSizeVal');
      const radiusRange = sheet.querySelector('#adAvatarRadiusRange');
      const radiusVal = sheet.querySelector('#adAvatarRadiusVal');

      const hideAll = sheet.querySelector('#adHideAll');
      const first = sheet.querySelector('#adFirst');
      const last = sheet.querySelector('#adLast');

      function syncSwitch(){
        first.disabled = hideAll.checked;
        last.disabled = hideAll.checked;
        if (hideAll.checked){
          first.checked = false;
          last.checked = false;
        }
      }
      syncSwitch();

      hideAll.addEventListener('change', () => {
        if (hideAll.checked){
          first.checked = false;
          last.checked = false;
        }
        syncSwitch();
      });

      first.addEventListener('change', () => {
        if (first.checked) last.checked = false;
      });

      last.addEventListener('change', () => {
        if (last.checked) first.checked = false;
      });

      sizeRange.addEventListener('input', () => {
        fresh.settings = normalizeSettings(fresh.settings);
        fresh.settings.avatarSize = Number(sizeRange.value);
        sizeVal.textContent = fresh.settings.avatarSize + 'px';
      });
      sizeRange.addEventListener('change', () => {
        saveContacts();
      });

      radiusRange.addEventListener('input', () => {
        fresh.settings = normalizeSettings(fresh.settings);
        fresh.settings.avatarRadius = Number(radiusRange.value);
        radiusVal.textContent = fresh.settings.avatarRadius + '%';
      });
      radiusRange.addEventListener('change', () => {
        saveContacts();
      });

      sheet.querySelector('#adOk').addEventListener('click', () => {
        fresh.settings = normalizeSettings(fresh.settings);
        fresh.settings.avatarSize = Number(sizeRange.value);
        fresh.settings.avatarRadius = Number(radiusRange.value);
        fresh.settings.avatarDisplay = {
          hideAll: hideAll.checked,
          onlyFirstAll: first.checked,
          onlyLastAll: last.checked
        };
        saveContacts();

        close();
        openChatSettings(findContact(fresh.id) || fresh);
        toast('头像设置已保存');
      });
    }
  });
}

/* ================= 气泡设置（大小/圆角） ================= */
function openBubbleSettings(contact){
  const fresh = findContact(contact.id) || contact;
  const s = normalizeSettings(fresh.settings);

  const html = `
    <div class="cs-card" style="margin-bottom:0">
      <div class="cs-row cs-row-column">
        <div class="cs-row-head">
          <div>
            <div class="cs-label">气泡大小</div>
            <div class="cs-sub">调整气泡的最大宽度</div>
          </div>
          <span class="cs-range-val" id="bsBubbleVal">${s.bubbleSize}px</span>
        </div>
        <input class="cs-range" id="bsBubbleRange" type="range"
               min="120" max="300" step="5" value="${s.bubbleSize}" />
      </div>

      <div class="cs-row cs-row-column">
        <div class="cs-row-head">
          <div>
            <div class="cs-label">气泡圆角</div>
            <div class="cs-sub">左右滑动调整气泡的圆角大小</div>
          </div>
          <span class="cs-range-val" id="bsBubbleRadiusVal">${s.bubbleRadius}px</span>
        </div>
        <input class="cs-range" id="bsBubbleRadiusRange" type="range"
               min="0" max="30" step="1" value="${s.bubbleRadius}" />
      </div>
    </div>
    <div class="sheet-actions">
      <button class="btn-primary" id="bsOk">完成</button>
    </div>
  `;

  openSheet({
    title: '气泡设置',
    html,
    onInit: (sheet, close) => {
      const sizeRange = sheet.querySelector('#bsBubbleRange');
      const sizeVal = sheet.querySelector('#bsBubbleVal');
      const radiusRange = sheet.querySelector('#bsBubbleRadiusRange');
      const radiusVal = sheet.querySelector('#bsBubbleRadiusVal');

      sizeRange.addEventListener('input', () => {
        fresh.settings = normalizeSettings(fresh.settings);
        fresh.settings.bubbleSize = Number(sizeRange.value);
        sizeVal.textContent = fresh.settings.bubbleSize + 'px';
      });
      sizeRange.addEventListener('change', () => {
        saveContacts();
      });

      radiusRange.addEventListener('input', () => {
        fresh.settings = normalizeSettings(fresh.settings);
        fresh.settings.bubbleRadius = Number(radiusRange.value);
        radiusVal.textContent = fresh.settings.bubbleRadius + 'px';
      });
      radiusRange.addEventListener('change', () => {
        saveContacts();
      });

      sheet.querySelector('#bsOk').addEventListener('click', () => {
        fresh.settings = normalizeSettings(fresh.settings);
        fresh.settings.bubbleSize = Number(sizeRange.value);
        fresh.settings.bubbleRadius = Number(radiusRange.value);
        saveContacts();

        close();
        openChatSettings(findContact(fresh.id) || fresh);
        toast('气泡设置已保存');
      });
    }
  });
}

/* ================= 美化设置 ================= */
function openBeautySettings(contact){
  const fresh = findContact(contact.id) || contact;

  appView.innerHTML = `
    <div class="chat-settings">
      <header class="wx-nav">
        <div class="wx-nav-inner">
          <button class="wx-nav-btn wx-back" id="bsBack" aria-label="返回聊天设置">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#111827" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M15 5l-7 7 7 7"/>
            </svg>
          </button>
          <div class="wx-nav-title">美化</div>
          <div class="wx-nav-btn"></div>
        </div>
      </header>

      <div class="beauty-tabs" id="beautyTabs">
        <div class="beauty-tab on" data-tab="chat">聊天界面</div>
        <div class="beauty-tab" data-tab="bubble">气泡样式</div>
      </div>

      <div class="beauty-panel" id="beautyPanel"></div>
    </div>
  `;

  const panel = document.getElementById('beautyPanel');
  const tabs = document.getElementById('beautyTabs');

  function renderPanel(tab){
    if (tab !== 'chat' && tab !== 'bubble') tab = 'chat';

    const cur = normalizeSettings(fresh.settings);
    const skins = beautySkins[tab] || [];
    const active = cur.beauty && cur.beauty[tab] ? cur.beauty[tab].css : '';

    const labelMap = {
      chat: '聊天界面 CSS',
      bubble: '气泡样式 CSS'
    };

    const previewMap = {
      chat: `
        <div class="beauty-preview">
          <div class="beauty-preview-row">
            <div class="beauty-preview-avatar"></div>
            <div class="beauty-preview-bubble">这是对方的示例消息</div>
          </div>
          <div class="beauty-preview-row me">
            <div class="beauty-preview-avatar"></div>
            <div class="beauty-preview-bubble">这是自己的示例消息</div>
          </div>
        </div>
      `,
      bubble: `
        <div class="beauty-preview">
          <div class="beauty-preview-row">
            <div class="beauty-preview-avatar"></div>
            <div class="beauty-preview-bubble">这是对方的示例消息</div>
          </div>
          <div class="beauty-preview-row me">
            <div class="beauty-preview-avatar"></div>
            <div class="beauty-preview-bubble">这是自己的示例消息</div>
          </div>
        </div>
      `
    };

    panel.innerHTML = `
      <div class="beauty-card">
        <div class="beauty-title">${labelMap[tab]}</div>
        <div class="beauty-desc">
          使用 CSS 自定义样式，作用范围限定在当前角色的相应页面。<br>
          <code>rootSelector</code> 会分别映射到 <code>.wx-chat</code>。
        </div>
        <textarea class="beauty-textarea" id="beautyCss" placeholder="例如：&#10;.wx-bubble.them { background:#f0f8ff; }">${esc(active)}</textarea>
        <button class="beauty-save-btn" id="beautySaveBtn">保存并应用</button>
        <div class="beauty-preset-title">已保存的样式</div>
        <div id="beautyPresetList"></div>
      </div>
      ${previewMap[tab]}
    `;

    const presetList = panel.querySelector('#beautyPresetList');

    if (!skins.length){
      presetList.innerHTML = '<div class="beauty-empty">还没有保存过样式。</div>';
    }else{
      presetList.innerHTML = skins.map((p, i) => `
        <div class="beauty-preset ${p.css === active ? 'active' : ''}" data-idx="${i}">
          <div class="beauty-preset-text">${esc(p.name || p.css)}</div>
          <div class="beauty-preset-actions">
            <button class="bp-apply" data-act="apply" data-idx="${i}">应用</button>
            <button class="bp-del" data-act="del" data-idx="${i}">删除</button>
          </div>
        </div>
      `).join('');
    }

    panel.querySelector('#beautySaveBtn').addEventListener('click', () => {
      const css = panel.querySelector('#beautyCss').value.trim();
      fresh.settings = normalizeSettings(fresh.settings);
      fresh.settings.beauty = fresh.settings.beauty || { chat:null, bubble:null, moments:null };
      fresh.settings.beauty[tab] = css ? { css, name: css.slice(0, 20) } : null;
      saveContacts();
      applyBeautyForContact(fresh);
      toast('样式已应用');
      renderPanel(tab);
    });

    presetList.querySelectorAll('button').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.idx);
        const act = btn.dataset.act;
        if (!Number.isFinite(idx)) return;

        if (act === 'apply'){
          const css = beautySkins[tab][idx].css;
          panel.querySelector('#beautyCss').value = css;
          fresh.settings = normalizeSettings(fresh.settings);
          fresh.settings.beauty = fresh.settings.beauty || { chat:null, bubble:null, moments:null };
          fresh.settings.beauty[tab] = { css, name: beautySkins[tab][idx].name };
          saveContacts();
          applyBeautyForContact(fresh);
          toast('样式已应用');
          renderPanel(tab);
        }else if (act === 'del'){
          beautySkins[tab].splice(idx, 1);
          saveBeautySkins();
          renderPanel(tab);
          toast('已删除样式');
        }
      });
    });
  }

  renderPanel('chat');

  tabs.addEventListener('click', e => {
    const tab = e.target.closest('.beauty-tab');
    if (!tab) return;
    const name = tab.dataset.tab;
    if (name !== 'chat' && name !== 'bubble') return;
    tabs.querySelectorAll('.beauty-tab').forEach(t => {
      t.classList.toggle('on', t === tab);
    });
    renderPanel(name);
  });

  document.getElementById('bsBack').addEventListener('click', () => {
    openChatSettings(findContact(fresh.id) || fresh);
  });
}
