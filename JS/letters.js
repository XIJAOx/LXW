/* ================= 信件 ================= */
const LETTER_APP_TITLE = '信件';

if (typeof ICONS !== 'undefined' && !ICONS.letter){
  ICONS.letter = `<svg viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
    <rect x="3" y="5.5" width="18" height="13" rx="2.5"/>
    <path d="M3.5 7l8.5 6.2L20.5 7"/>
  </svg>`;
}

const LETTERS_KEY = 'ciyuan_letters_v1';

const ROLE_LETTER_POOL = [
  {
    title: '见字如面',
    text: '展信佳。\n\n今天这边的风很轻，突然就想给你写一封信。\n\n跨次元虽然很远，但每次看到你的消息，都觉得离你很近。\n\n希望今天的你也一切顺利。'
  },
  {
    title: '来自跨次元的信',
    text: '嗨，是我。\n\n刚刚在字卡里翻到一句话，觉得很适合你，就抄下来寄给你了。\n\n不用急着回信，记得按时吃饭，别太晚睡。'
  },
  {
    title: '今日份的小心情',
    text: '今天发生了一点小事，第一时间就想告诉你。\n\n把这份心情折进信纸里寄给你，希望你拆开的时候能笑一下。\n\n下次也继续给我写信吧。'
  },
  {
    title: '想对你说的话',
    text: '有些话在聊天框里打出来觉得太轻，写在信里好像刚刚好。\n\n谢谢你一直记得我。\n\n看到这封信的时候，也请好好照顾自己。'
  }
];

const ROLE_REPLY_LINES = [
  '收到你的信啦，我认真地读了好几遍。',
  '谢谢你的来信，拆开的时候心情一下子变好了。',
  '你的字句我都记下了，今天也会带着这份心意好好过。',
  '原来被惦记是这种感觉，我会好好收着这封信的。'
];

let letters = loadLetters();
let currentLetterFilter = 'all';
let letterDeliverTimer = null;

function loadLetters(){
  try{
    const raw = localStorage.getItem(LETTERS_KEY);
    if (raw){
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)){
        return arr
          .filter(x => x && typeof x === 'object' && x.id && x.text)
          .map(x => ({
            id: String(x.id),
            from: x.from === 'me' ? 'me' : String(x.from || ''),
            to: x.to === 'me' ? 'me' : String(x.to || ''),
            title: String(x.title || '无题'),
            text: String(x.text || ''),
            time: Number(x.time) || Date.now(),
            deliverAt: x.deliverAt ? Number(x.deliverAt) : null,
            read: !!x.read,
            replyTo: x.replyTo ? String(x.replyTo) : null
          }));
      }
    }
  }catch(e){}
  return [];
}

function saveLetters(){
  try{
    localStorage.setItem(LETTERS_KEY, JSON.stringify(letters));
    return true;
  }catch(e){
    toast('保存失败：本地存储不足');
    return false;
  }
}

function isLetterDelivered(l){
  if (!l) return false;
  if (!l.deliverAt) return true;
  return l.deliverAt <= Date.now();
}

function letterTimeLabel(ts){
  const d = new Date(Number(ts) || Date.now());
  const now = new Date();
  const sameYear = d.getFullYear() === now.getFullYear();
  const m = d.getMonth() + 1;
  const day = d.getDate();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return sameYear
    ? `${m}月${day}日 ${hh}:${mm}`
    : `${d.getFullYear()}年${m}月${day}日 ${hh}:${mm}`;
}

function getLetterContact(id){
  if (!id || id === 'me') return null;
  return contacts.find(c => c.id === id) || null;
}

function getLetterContactName(id){
  if (id === 'me') return myProfile.name || '我';
  const c = getLetterContact(id);
  return c ? c.name : '未知角色';
}

function getLetterAvatar(id){
  if (id === 'me') return myProfile.avatar || MY_AVATAR;
  const c = getLetterContact(id);
  return c && c.avatar ? c.avatar : DEFAULT_AVATAR;
}

function getRoleCardReplies(contact){
  if (typeof scopeCards === 'undefined' || !scopeCards) return [];
  const all = (scopeCards['all'] || []).flatMap(c => c.replies || []);
  const own = contact && contact.id
    ? ((scopeCards[contact.id] || []).flatMap(c => c.replies || []))
    : [];
  return all.concat(own).filter(x => typeof x === 'string' && x.trim());
}

function pickRandomLetter(arr){
  if (!arr || !arr.length) return '';
  return arr[Math.floor(Math.random() * arr.length)];
}

function buildRoleLetterText(contact){
  const preset = pickRandomLetter(ROLE_LETTER_POOL);
  const cards = getRoleCardReplies(contact);
  if (cards.length && Math.random() < 0.6){
    return `${preset.text}\n\n——\n\n另外想对你说：\n${pickRandomLetter(cards)}`;
  }
  return preset.text;
}

function buildLetterReplyText(contact, userText){
  const text = String(userText || '').trim();
  const cards = getRoleCardReplies(contact);
  const head = pickRandomLetter(ROLE_REPLY_LINES);
  const snippet = text.replace(/\s+/g, ' ').slice(0, 24);
  const quoteLine = snippet
    ? `\n\n看到你在信里写「${snippet}${text.length > 24 ? '…' : ''}」，我反复看了好几遍。`
    : '';

  if (cards.length && Math.random() < 0.6){
    return `${head}${quoteLine}\n\n${pickRandomLetter(cards)}`;
  }

  const extra = pickRandomLetter([
    '跨次元的信虽然慢，但每一封我都会好好收着。',
    '下次也把今天的心情写给我吧。',
    '希望你今天也有被好好对待。',
    '等你的下一封信。'
  ]);

  return `${head}${quoteLine}\n\n${extra}`;
}

function clearLetterDeliverTimer(){
  if (letterDeliverTimer){
    clearTimeout(letterDeliverTimer);
    letterDeliverTimer = null;
  }
}

function scheduleNextLetterDelivery(onDelivered){
  clearLetterDeliverTimer();
  const now = Date.now();
  let next = null;

  letters.forEach(l => {
    if (l.deliverAt && l.deliverAt > now && (!next || l.deliverAt < next.deliverAt)){
      next = l;
    }
  });

  if (!next) return;

  const wait = Math.max(300, next.deliverAt - now + 80);
  letterDeliverTimer = setTimeout(() => {
    letterDeliverTimer = null;
    if (onDelivered) onDelivered();
  }, wait);
}

function triggerRoleLetter(forcedRoleId){
  if (!contacts.length){
    toast('请先在聊天页添加角色');
    return false;
  }

  const role = forcedRoleId
    ? contacts.find(c => c.id === forcedRoleId)
    : contacts[Math.floor(Math.random() * contacts.length)];

  if (!role) return false;

  const preset = pickRandomLetter(ROLE_LETTER_POOL);
  const letter = {
    id: 'l' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
    from: role.id,
    to: 'me',
    title: preset.title || '来自TA的信',
    text: buildRoleLetterText(role),
    time: Date.now(),
    deliverAt: null,
    read: false,
    replyTo: null
  };

  letters.unshift(letter);
  if (!saveLetters()){
    letters.shift();
    return false;
  }

  toast('收到来自「' + role.name + '」的来信');
  return true;
}

/* ================= 写一封信 ================= */
function openLetterCompose(opts){
  opts = opts || {};

  if (!contacts.length){
    toast('请先在聊天页添加角色');
    return;
  }

  let selectedId = opts.toId && contacts.some(c => c.id === opts.toId)
    ? opts.toId
    : contacts[0].id;

  const contactButtons = contacts.map(c => {
    const on = c.id === selectedId ? ' on' : '';
    return `<button type="button" class="letter-to-btn${on}" data-id="${esc(c.id)}">${esc(c.name)}</button>`;
  }).join('');

  const html = `
    <div class="sheet-label">收件人</div>
    <div class="letter-to-list" id="letterToList">${contactButtons}</div>

    <div class="sheet-label">信件标题（可选）</div>
    <input type="text" id="letterTitle" maxlength="30" value="${esc(opts.title || '')}" placeholder="例如：写给${esc(getLetterContactName(selectedId))}的信" />

    <div class="sheet-label">信件内容</div>
    <textarea class="beauty-textarea letter-compose-text" id="letterText" placeholder="写下想对TA说的话..."></textarea>

    <div class="sheet-actions">
      <button class="btn-cancel" id="letterCancel">取消</button>
      <button class="btn-primary" id="letterSend">寄出</button>
    </div>
  `;

  openSheet({
    title: opts.sheetTitle || '写一封信',
    html,
    onInit: (sheet, close) => {
      const list = sheet.querySelector('#letterToList');
      const titleInput = sheet.querySelector('#letterTitle');
      const textInput = sheet.querySelector('#letterText');

      list.querySelectorAll('.letter-to-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          selectedId = btn.dataset.id;
          list.querySelectorAll('.letter-to-btn').forEach(b => {
            b.classList.toggle('on', b === btn);
          });
        });
      });

      sheet.querySelector('#letterCancel').addEventListener('click', close);

      sheet.querySelector('#letterSend').addEventListener('click', () => {
        const contact = getLetterContact(selectedId);
        if (!contact){
          toast('请选择收件人');
          return;
        }

        const text = textInput.value.trim();
        if (!text){
          toast('请输入信件内容');
          return;
        }

        const title = titleInput.value.trim() || ('写给' + contact.name + '的信');
        const now = Date.now();

        const userLetter = {
          id: 'l' + now.toString(36) + Math.random().toString(36).slice(2, 5),
          from: 'me',
          to: contact.id,
          title,
          text,
          time: now,
          deliverAt: null,
          read: true,
          replyTo: null
        };

        const delayMs = 2200 + Math.random() * 2200;
        const replyTime = now + delayMs;

        const replyLetter = {
          id: 'l' + replyTime.toString(36) + Math.random().toString(36).slice(2, 5),
          from: contact.id,
          to: 'me',
          title: '回信：' + title,
          text: buildLetterReplyText(contact, text),
          time: replyTime,
          deliverAt: replyTime,
          read: false,
          replyTo: userLetter.id
        };

        letters.unshift(userLetter);
        letters.unshift(replyLetter);

        if (!saveLetters()){
          letters = letters.filter(l => l.id !== userLetter.id && l.id !== replyLetter.id);
          return;
        }

        toast('信件已寄出');
        close();

        if (opts.onSent){
          opts.onSent(userLetter);
        } else if (appView.querySelector('.letters-page')){
          openLettersPage();
        } else {
          openLetterDetail(userLetter.id);
        }
      });
    }
  });
}

/* ================= 信件列表 ================= */
function visibleLettersForFilter(){
  return letters
    .filter(l => {
      if (!isLetterDelivered(l)) return false;

      const fromOk = l.from === 'me' || !!getLetterContact(l.from);
      const toOk = l.to === 'me' || !!getLetterContact(l.to);
      if (!fromOk || !toOk) return false;

      if (currentLetterFilter === 'all') return true;
      return l.from === currentLetterFilter || l.to === currentLetterFilter;
    })
    .slice()
    .sort((a, b) => (b.time || 0) - (a.time || 0));
}

function hasPendingReply(userLetterId){
  return letters.some(l => l.replyTo === userLetterId && !isLetterDelivered(l));
}

function openLettersPage(){
  clearLetterDeliverTimer();

  const scopeList = [{ id:'all', name:'全部' }].concat(
    contacts.map(c => ({ id:c.id, name:c.name }))
  );

  if (currentLetterFilter !== 'all' && !contacts.some(c => c.id === currentLetterFilter)){
    currentLetterFilter = 'all';
  }

  const scopeTabs = scopeList.map(s => {
    const on = s.id === currentLetterFilter ? ' on' : '';
    return `<button class="card-scope-tab${on}" data-scope="${esc(s.id)}">${esc(s.name)}</button>`;
  }).join('');

  const list = visibleLettersForFilter();

  const listHtml = list.length
    ? list.map(l => {
        const isOut = l.from === 'me';
        const targetId = isOut ? l.to : l.from;
        const targetName = getLetterContactName(targetId);
        const avatar = getLetterAvatar(targetId);
        const unread = !isOut && !l.read;
        const pending = isOut && hasPendingReply(l.id);
        const replied = isOut && letters.some(x => x.replyTo === l.id && isLetterDelivered(x));
        const statusText = isOut
          ? (pending ? '等待回信…' : (replied ? '已收到回信' : '已寄出'))
          : (unread ? '未读' : '已读');

        const preview = String(l.text || '').replace(/\s+/g, ' ').slice(0, 42);

        return `
          <div class="letter-item${unread ? ' unread' : ''}" data-id="${esc(l.id)}">
            <div class="letter-avatar"><img src="${avatar}" alt=""></div>
            <div class="letter-info">
              <div class="letter-top">
                <span class="letter-direction">${isOut ? '寄给' : '来自'} ${esc(targetName)}</span>
                <span class="letter-status">${esc(statusText)}</span>
              </div>
              <div class="letter-title">
                ${unread ? '<i class="letter-dot"></i>' : ''}
                <span>${esc(l.title)}</span>
              </div>
              <div class="letter-preview">${esc(preview)}${l.text.length > 42 ? '…' : ''}</div>
              <div class="letter-time">${esc(letterTimeLabel(l.time))}</div>
            </div>
          </div>
        `;
      }).join('')
    : '<div class="empty-hint">还没有信件，写一封或让角色寄一封吧。</div>';

  appView.innerHTML = `
    <header class="app-bar">
      <button class="back-btn" id="backBtn" aria-label="返回">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M15 5l-7 7 7 7"/>
        </svg>
      </button>
      <div class="app-bar-title">${esc(LETTER_APP_TITLE)}</div>
      <button class="bar-add-btn" id="addLetterBtn" aria-label="写信">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" stroke-width="2" stroke-linecap="round">
          <path d="M12 5v14M5 12h14"/>
        </svg>
      </button>
    </header>
    <div class="app-body" id="appBody"></div>
  `;

  const body = document.getElementById('appBody');
  body.innerHTML = `
    <div class="letters-page">
      <div class="card-scope-bar">${scopeTabs}</div>
      <div class="letter-list">${listHtml}</div>
      <div class="letter-actions-row">
        <button class="mini-btn" id="letterComposeBtn">＋ 写一封信</button>
        <button class="mini-btn" id="letterSimulateBtn">让角色寄一封信</button>
      </div>
    </div>
  `;

  document.getElementById('backBtn').addEventListener('click', () => {
    clearLetterDeliverTimer();
    appView.classList.remove('open');
    setTimeout(() => { appView.innerHTML = ''; }, 380);
  });

  document.getElementById('addLetterBtn').addEventListener('click', () => {
    openLetterCompose({ onSent: () => openLettersPage() });
  });

  body.querySelectorAll('.card-scope-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      currentLetterFilter = btn.dataset.scope;
      openLettersPage();
    });
  });

  body.querySelectorAll('.letter-item').forEach(item => {
    item.addEventListener('click', () => {
      openLetterDetail(item.dataset.id);
    });
  });

  const composeBtn = body.querySelector('#letterComposeBtn');
  if (composeBtn){
    composeBtn.addEventListener('click', () => {
      openLetterCompose({ onSent: () => openLettersPage() });
    });
  }

  const simBtn = body.querySelector('#letterSimulateBtn');
  if (simBtn){
    simBtn.addEventListener('click', () => {
      if (triggerRoleLetter()){
        openLettersPage();
      }
    });
  }

  scheduleNextLetterDelivery(() => {
    if (appView.querySelector('.letters-page')){
      const pendingDelivered = letters.find(
        l => l.from !== 'me' && l.deliverAt && l.deliverAt <= Date.now()
      );
      if (pendingDelivered){
        toast('收到来自「' + getLetterContactName(pendingDelivered.from) + '」的回信');
      }
      openLettersPage();
    }
  });
}

/* ================= 信件详情 ================= */
function openLetterDetail(letterId){
  clearLetterDeliverTimer();

  const letter = letters.find(l => l.id === letterId);
  if (!letter){
    toast('信件不存在');
    openLettersPage();
    return;
  }

  const isOut = letter.from === 'me';
  const targetId = isOut ? letter.to : letter.from;
  const targetName = getLetterContactName(targetId);
  const avatar = getLetterAvatar(targetId);

  if (!isOut && !letter.read){
    letter.read = true;
    saveLetters();
  }

  const reply = !isOut
    ? null
    : letters.find(l => l.replyTo === letter.id && isLetterDelivered(l));

  const pendingReply = !isOut
    ? false
    : letters.some(l => l.replyTo === letter.id && !isLetterDelivered(l));

  const replyBlock = reply
    ? `
      <div class="letter-reply-wrap">
        <div class="letter-reply-head">来自「${esc(getLetterContactName(reply.from))}」的回信</div>
        <div class="letter-paper">
          <div class="letter-paper-meta">
            <span>${esc(reply.title)}</span>
            <span>${esc(letterTimeLabel(reply.time))}</span>
          </div>
          <div class="letter-paper-body">${esc(reply.text)}</div>
          <div class="letter-paper-sign">—— ${esc(getLetterContactName(reply.from))}</div>
        </div>
      </div>
    `
    : (pendingReply
        ? `<div class="letter-pending-hint">信件已跨越次元，等待回信中…</div>`
        : '');

  appView.innerHTML = `
    <header class="app-bar">
      <button class="back-btn" id="backBtn" aria-label="返回">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M15 5l-7 7 7 7"/>
        </svg>
      </button>
      <div class="app-bar-title">${isOut ? '寄出的信' : '收到的信'}</div>
      <div style="width:66px"></div>
    </header>
    <div class="app-body" id="appBody"></div>
  `;

  const body = document.getElementById('appBody');

  body.innerHTML = `
    <div class="letters-page letter-detail-page">
      <div class="letter-detail-top">
        <div class="letter-avatar large"><img src="${avatar}" alt=""></div>
        <div class="letter-detail-meta">
          <div class="letter-detail-title">${isOut ? '致 ' + esc(targetName) : '来自 ' + esc(targetName)}</div>
          <div class="letter-detail-sub">${esc(letterTimeLabel(letter.time))}</div>
        </div>
        ${!isOut ? `<span class="letter-stamp">${esc((targetName || 'L').slice(0, 1))}</span>` : ''}
      </div>

      <div class="letter-paper">
        <div class="letter-paper-title">${esc(letter.title)}</div>
        <div class="letter-paper-body">${esc(letter.text)}</div>
        <div class="letter-paper-sign">—— ${esc(isOut ? (myProfile.name || '我') : targetName)}</div>
      </div>

      ${replyBlock}

      <div class="letter-detail-actions">
        ${!isOut ? `<button class="cs-btn cs-btn-primary" id="letterReplyBtn">回信</button>` : ''}
        <button class="cs-btn cs-btn-danger" id="letterDeleteBtn">删除</button>
      </div>
    </div>
  `;

  document.getElementById('backBtn').addEventListener('click', () => {
    clearLetterDeliverTimer();
    openLettersPage();
  });

  const replyBtn = document.getElementById('letterReplyBtn');
  if (replyBtn){
    replyBtn.addEventListener('click', () => {
      openLetterCompose({
        toId: targetId,
        title: letter.title.startsWith('回信：') ? letter.title : ('回复：' + letter.title),
        sheetTitle: '回信',
        onSent: () => openLettersPage()
      });
    });
  }

  document.getElementById('letterDeleteBtn').addEventListener('click', () => {
    const html = `
      <div class="cs-sub" style="text-align:center;margin-bottom:4px">
        确定要删除这封信吗？${isOut ? '关联的回信也会一起删除。' : ''}
      </div>
      <div class="sheet-actions">
        <button class="btn-cancel" id="delLetterCancel">取消</button>
        <button class="btn-primary" id="delLetterOk" style="background:#dc2626">删除</button>
      </div>
    `;

    openSheet({
      title: '删除信件',
      html,
      onInit: (sheet, close) => {
        sheet.querySelector('#delLetterCancel').addEventListener('click', close);
        sheet.querySelector('#delLetterOk').addEventListener('click', () => {
          const prev = letters.slice();
          letters = letters.filter(l => l.id !== letter.id && l.replyTo !== letter.id);

          if (!saveLetters()){
            letters = prev;
            return;
          }

          close();
          toast('信件已删除');
          openLettersPage();
        });
      }
    });
  });

  if (pendingReply){
    scheduleNextLetterDelivery(() => {
      if (appView.querySelector('.letter-detail-page')){
        toast('收到回信');
        openLetterDetail(letter.id);
      }
    });
  }
}
