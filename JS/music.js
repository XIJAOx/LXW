/* ================= 音乐 ================= */
const MUSIC_KEY = 'ciyuan_music_v1';

let musicState = loadMusicState();
let musicAudio = null;
let musicCurrentId = '';
let musicIsPlaying = false;

const MUSIC_PLAY_SVG = `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>`;
const MUSIC_PAUSE_SVG = `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>`;
const MUSIC_PREV_SVG = `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 5h2v14H6zM18 5v14l-9-7z"/></svg>`;
const MUSIC_NEXT_SVG = `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M16 5h2v14h-2zM6 5l9 7-9 7z"/></svg>`;

function loadMusicState(){
  try{
    const raw = localStorage.getItem(MUSIC_KEY);
    if (raw){
      const obj = JSON.parse(raw);
      return {
        musicU: typeof obj.musicU === 'string' ? obj.musicU : '',
        tracks: Array.isArray(obj.tracks)
          ? obj.tracks
              .filter(t => t && t.id && t.url)
              .map(t => ({
                id: String(t.id),
                title: String(t.title || '未知歌曲'),
                artist: String(t.artist || '未知'),
                url: String(t.url),
                originalUrl: String(t.originalUrl || t.url),
                type: t.type === 'iframe' ? 'iframe' : (t.type === 'netease' ? 'netease' : 'audio'),
                neteaseId: t.neteaseId ? String(t.neteaseId) : ''
              }))
          : []
      };
    }
  }catch(e){}
  return { musicU: '', tracks: [] };
}

function saveMusicState(){
  try{
    localStorage.setItem(MUSIC_KEY, JSON.stringify(musicState));
    return true;
  }catch(e){
    toast('保存失败：本地存储不足');
    return false;
  }
}

function genMusicId(){
  return 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
}

function ensureMusicAudio(){
  if (musicAudio) return musicAudio;

  musicAudio = new Audio();
  musicAudio.preload = 'metadata';

  musicAudio.addEventListener('ended', () => {
    const idx = musicState.tracks.findIndex(t => t.id === musicCurrentId);
    if (idx >= 0 && idx < musicState.tracks.length - 1){
      playMusicTrack(musicState.tracks[idx + 1].id);
    }else{
      musicIsPlaying = false;
      updateMusicPlayerUI();
      updateMusicListUI();
    }
  });

  musicAudio.addEventListener('play', () => {
    musicIsPlaying = true;
    updateMusicPlayerUI();
    updateMusicListUI();
  });

  musicAudio.addEventListener('pause', () => {
    musicIsPlaying = false;
    updateMusicPlayerUI();
    updateMusicListUI();
  });

  musicAudio.addEventListener('timeupdate', () => {
    updateMusicProgressUI();
  });

  musicAudio.addEventListener('error', () => {
    toast('音频加载失败，请换一个链接');
    musicIsPlaying = false;
    updateMusicPlayerUI();
  });

  return musicAudio;
}

function extractUrlFromText(text){
  const m = String(text || '').match(/https?:\/\/[^\s]+/i);
  return m ? m[0] : String(text || '').trim();
}

function parseMusicInput(raw){
  const text = String(raw || '').trim();
  if (!text) return null;

  const url = extractUrlFromText(text);

  const songMatch = url.match(/music\.163\.com\/(?:#\/)?(?:m\/)?song\?(?:[^#]*&)?id=(\d+)/i);
  if (songMatch){
    const id = songMatch[1];
    return {
      id: genMusicId(),
      title: '网易云歌曲 ' + id,
      artist: '网易云音乐',
      url: `https://music.163.com/song/media/outer/url?id=${id}.mp3`,
      originalUrl: url,
      type: 'netease',
      neteaseId: id
    };
  }

  const plMatch = url.match(/music\.163\.com\/(?:#\/)?(?:m\/)?playlist\?(?:[^#]*&)?id=(\d+)/i);
  if (plMatch){
    const id = plMatch[1];
    return {
      id: genMusicId(),
      title: '网易云歌单 ' + id,
      artist: '网易云音乐',
      url: `https://music.163.com/outchain/player?type=1&id=${id}&auto=1&height=66`,
      originalUrl: url,
      type: 'iframe',
      neteaseId: id
    };
  }

  if (/\.(mp3|m4a|ogg|wav|aac|flac)(\?.*)?$/i.test(url)){
    let name = url.split('/').pop().split('?')[0];
    try{ name = decodeURIComponent(name); }catch(e){}
    return {
      id: genMusicId(),
      title: name || '外链音乐',
      artist: '外链音乐',
      url,
      originalUrl: url,
      type: 'audio'
    };
  }

  if (/^https?:\/\//i.test(url)){
    return {
      id: genMusicId(),
      title: '外链音乐',
      artist: '网页链接',
      url,
      originalUrl: url,
      type: 'audio'
    };
  }

  return null;
}

function formatMusicTime(sec){
  if (!Number.isFinite(sec) || sec < 0) sec = 0;
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function updateMusicProgressUI(){
  const audio = musicAudio;
  const range = document.getElementById('musicProgress');
  const cur = document.getElementById('musicCurTime');
  const dur = document.getElementById('musicDurTime');
  if (!audio || !range) return;

  const d = audio.duration || 0;
  const c = audio.currentTime || 0;
  range.value = d > 0 ? Math.round((c / d) * 1000) : 0;

  if (cur) cur.textContent = formatMusicTime(c);
  if (dur) dur.textContent = formatMusicTime(d);
}

function updateMusicPlayerUI(){
  const btn = document.getElementById('musicPlayBtn');
  if (btn){
    btn.innerHTML = musicIsPlaying ? MUSIC_PAUSE_SVG : MUSIC_PLAY_SVG;
  }
}

function playMusicTrack(id){
  const track = musicState.tracks.find(t => t.id === id);
  if (!track) return;

  musicCurrentId = id;

  if (track.type === 'iframe'){
    if (musicAudio) musicAudio.pause();
    musicIsPlaying = true;
    renderMusicPlayerArea();
    updateMusicListUI();
    return;
  }

  const audio = ensureMusicAudio();
  audio.src = track.url;
  audio.play()
    .then(() => {
      musicIsPlaying = true;
      updateMusicPlayerUI();
      updateMusicListUI();
    })
    .catch(() => {
      musicIsPlaying = false;
      updateMusicPlayerUI();
      updateMusicListUI();
      toast('播放失败，请检查链接是否可播放');
    });

  renderMusicPlayerArea();
  updateMusicListUI();
}

function pauseMusic(){
  if (musicAudio) musicAudio.pause();
  musicIsPlaying = false;
  updateMusicPlayerUI();
  updateMusicListUI();
}

function playPrevMusic(){
  const idx = musicState.tracks.findIndex(t => t.id === musicCurrentId);
  if (idx > 0) playMusicTrack(musicState.tracks[idx - 1].id);
}

function playNextMusic(){
  const idx = musicState.tracks.findIndex(t => t.id === musicCurrentId);
  if (idx >= 0 && idx < musicState.tracks.length - 1){
    playMusicTrack(musicState.tracks[idx + 1].id);
  }
}

function removeMusicTrack(id){
  const idx = musicState.tracks.findIndex(t => t.id === id);
  if (idx < 0) return;

  musicState.tracks.splice(idx, 1);

  if (musicCurrentId === id){
    if (musicAudio){
      musicAudio.pause();
      musicAudio.removeAttribute('src');
    }
    musicCurrentId = '';
    musicIsPlaying = false;
  }

  if (!saveMusicState()) return;

  renderMusicPlayerArea();
  updateMusicListUI();
  toast('已删除');
}

function renderMusicPlayerArea(){
  const area = document.getElementById('musicPlayerArea');
  if (!area) return;

  const track = musicState.tracks.find(t => t.id === musicCurrentId);

  const tipEl = document.getElementById('musicTogetherTip');
  if (tipEl){
    tipEl.textContent = track
      ? `正在一起听：${track.title}${track.artist ? ' - ' + track.artist : ''}`
      : '还没有播放歌曲';
  }

  if (!track){
    area.innerHTML = `<div class="music-empty">还没有正在播放的歌曲</div>`;
    return;
  }

  if (track.type === 'iframe'){
    area.innerHTML = `
      <div class="music-now">
        <div class="music-cover">${ICONS.music}</div>
        <div class="music-now-meta">
          <div class="music-now-title">${esc(track.title)}</div>
          <div class="music-now-artist">${esc(track.artist)}</div>
        </div>
      </div>
      <div class="music-iframe-wrap">
        <iframe src="${esc(track.url)}" allow="autoplay"></iframe>
      </div>
    `;
    return;
  }

  area.innerHTML = `
    <div class="music-now">
      <div class="music-cover">${ICONS.music}</div>
      <div class="music-now-meta">
        <div class="music-now-title">${esc(track.title)}</div>
        <div class="music-now-artist">${esc(track.artist)}</div>
      </div>
    </div>

    <div class="music-audio-wrap">
      <input type="range" id="musicProgress" min="0" max="1000" step="1" value="0" />
      <div style="display:flex;justify-content:space-between;font-size:11px;color:#94a3b8">
        <span id="musicCurTime">00:00</span>
        <span id="musicDurTime">00:00</span>
      </div>
    </div>

    <div class="music-controls">
      <button class="music-ctrl-btn" id="musicPrevBtn" aria-label="上一首">${MUSIC_PREV_SVG}</button>
      <button class="music-ctrl-btn main" id="musicPlayBtn" aria-label="播放/暂停">${musicIsPlaying ? MUSIC_PAUSE_SVG : MUSIC_PLAY_SVG}</button>
      <button class="music-ctrl-btn" id="musicNextBtn" aria-label="下一首">${MUSIC_NEXT_SVG}</button>
    </div>
  `;

  const playBtn = document.getElementById('musicPlayBtn');
  if (playBtn){
    playBtn.addEventListener('click', () => {
      if (musicIsPlaying){
        pauseMusic();
      }else{
        if (musicCurrentId) playMusicTrack(musicCurrentId);
        else if (musicState.tracks.length) playMusicTrack(musicState.tracks[0].id);
      }
    });
  }

  const prevBtn = document.getElementById('musicPrevBtn');
  if (prevBtn) prevBtn.addEventListener('click', playPrevMusic);

  const nextBtn = document.getElementById('musicNextBtn');
  if (nextBtn) nextBtn.addEventListener('click', playNextMusic);

  const progress = document.getElementById('musicProgress');
  if (progress){
    progress.addEventListener('input', () => {
      if (!musicAudio) return;
      const d = musicAudio.duration || 0;
      if (d > 0){
        musicAudio.currentTime = (Number(progress.value) / 1000) * d;
      }
    });
  }

  updateMusicProgressUI();
}

function updateMusicListUI(){
  const listEl = document.getElementById('musicList');
  if (!listEl) return;

  if (!musicState.tracks.length){
    listEl.innerHTML = `<div class="music-empty">还没有音乐，点击右上角 ＋ 添加链接</div>`;
    return;
  }

  listEl.innerHTML = musicState.tracks.map((t, i) => `
    <div class="music-item ${t.id === musicCurrentId ? 'playing' : ''}" data-id="${esc(t.id)}">
      <div class="music-item-index">${i + 1}</div>
      <div class="music-item-info">
        <div class="music-item-title">${esc(t.title)}</div>
        <div class="music-item-artist">${esc(t.artist)}</div>
      </div>
      <button class="music-item-del" data-del="${esc(t.id)}" aria-label="删除">×</button>
    </div>
  `).join('');

  listEl.querySelectorAll('.music-item').forEach(item => {
    item.addEventListener('click', e => {
      if (e.target.closest('.music-item-del')) return;
      const id = item.dataset.id;
      if (id === musicCurrentId && musicIsPlaying){
        pauseMusic();
      }else{
        playMusicTrack(id);
      }
    });
  });

  listEl.querySelectorAll('.music-item-del').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      removeMusicTrack(btn.dataset.del);
    });
  });
}

function openAddMusicSheet(){
  const html = `
    <div class="sheet-label">音乐链接（可多行，每行一个）</div>
    <textarea class="beauty-textarea" id="musicLinkInput" style="min-height:96px" placeholder="网易云歌曲链接 / 歌单链接 / mp3 直链"></textarea>
    <div class="sheet-label">显示名称（可选，仅单行时生效）</div>
    <input type="text" id="musicTitleInput" maxlength="40" placeholder="不填则自动识别" />
    <div class="sheet-actions">
      <button class="btn-cancel" id="musicAddCancel">取消</button>
      <button class="btn-primary" id="musicAddOk">添加</button>
    </div>
  `;

  openSheet({
    title: '添加音乐',
    html,
    onInit: (sheet, close) => {
      sheet.querySelector('#musicAddCancel').addEventListener('click', close);

      sheet.querySelector('#musicAddOk').addEventListener('click', () => {
        const raw = sheet.querySelector('#musicLinkInput').value;
        const titleOverride = sheet.querySelector('#musicTitleInput').value.trim();
        const lines = raw.split(/\r?\n/).map(s => s.trim()).filter(Boolean);

        if (!lines.length){
          toast('请输入音乐链接');
          return;
        }

        let added = 0;
        lines.forEach(line => {
          const track = parseMusicInput(line);
          if (!track) return;
          if (titleOverride && lines.length === 1) track.title = titleOverride;
          musicState.tracks.push(track);
          added++;
        });

        if (!added){
          toast('没有识别到有效的音乐链接');
          return;
        }

        if (!saveMusicState()) return;

        close();
        toast('已添加 ' + added + ' 首音乐');
        updateMusicListUI();
        renderMusicPlayerArea();
      });
    }
  });
}

/* ================= 从歌单加载 ================= */
function parsePlaylistId(input){
  const text = String(input || '').trim();
  if (!text) return '';
  if (/^\d+$/.test(text)) return text;

  const m = text.match(/playlist\?(?:[^#]*&)?id=(\d+)/i)
    || text.match(/playlist\/(\d+)/i);
  return m ? m[1] : '';
}

function trackFromMeting(item){
  const url = item.url || '';
  let neteaseId = '';
  const m = url.match(/id=(\d+)/) || String(item.id || '').match(/(\d+)/);
  if (m) neteaseId = m[1];

  return {
    id: genMusicId(),
    title: item.name || item.title || '未知歌曲',
    artist: item.artist || item.author || '未知歌手',
    url: url || (neteaseId ? `https://music.163.com/song/media/outer/url?id=${neteaseId}.mp3` : ''),
    originalUrl: url,
    type: 'audio',
    neteaseId
  };
}

function trackFromNetease(track){
  const id = String(track.id || '');
  const artists = (track.artists || track.ar || []).map(a => a.name).filter(Boolean).join(' / ');

  return {
    id: genMusicId(),
    title: track.name || '未知歌曲',
    artist: artists || '未知歌手',
    url: `https://music.163.com/song/media/outer/url?id=${id}.mp3`,
    originalUrl: `https://music.163.com/song?id=${id}`,
    type: 'audio',
    neteaseId: id
  };
}

async function fetchPlaylistByMeting(playlistId){
  const urls = [
    `https://api.i-meto.com/meting/api?server=netease&type=playlist&id=${playlistId}`,
    `https://api.injahow.cn/meting/?type=playlist&id=${playlistId}`
  ];

  for (const u of urls){
    try{
      const res = await fetch(u);
      if (!res.ok) continue;
      const data = await res.json();
      if (Array.isArray(data) && data.length) return data;
    }catch(e){}
  }
  return null;
}

async function fetchPlaylistByNeteaseApi(playlistId){
  const urls = [
    `https://music.163.com/api/playlist/detail?id=${playlistId}`,
    `https://music.163.com/api/v6/playlist/detail?id=${playlistId}&n=1000`
  ];

  for (const u of urls){
    try{
      const res = await fetch(u);
      if (!res.ok) continue;
      const data = await res.json();
      const tracks =
        (data.result && data.result.tracks) ||
        (data.playlist && data.playlist.tracks) ||
        [];
      if (Array.isArray(tracks) && tracks.length) return tracks;
    }catch(e){}
  }
  return null;
}

function isMusicTrackExists(track){
  return musicState.tracks.some(t => {
    if (track.neteaseId && t.neteaseId === track.neteaseId) return true;
    if (track.url && t.url === track.url) return true;
    return false;
  });
}

async function loadPlaylistTracks(input){
  const playlistId = parsePlaylistId(input);
  if (!playlistId){
    throw new Error('未识别到歌单 ID，请粘贴网易云歌单链接或纯数字歌单 ID');
  }

  let tracks = null;

  const meting = await fetchPlaylistByMeting(playlistId);
  if (meting && meting.length){
    tracks = meting.map(trackFromMeting).filter(t => t.url);
  }

  if (!tracks || !tracks.length){
    const netease = await fetchPlaylistByNeteaseApi(playlistId);
    if (netease && netease.length){
      tracks = netease.map(trackFromNetease).filter(t => t.url);
    }
  }

  if (!tracks || !tracks.length){
    throw new Error('加载歌单失败：可能是私密歌单、接口限制或网络问题');
  }

  let added = 0;
  let skipped = 0;

  tracks.forEach(t => {
    if (isMusicTrackExists(t)){
      skipped++;
      return;
    }
    musicState.tracks.push(t);
    added++;
  });

  if (added && !saveMusicState()){
    throw new Error('保存失败：本地存储不足');
  }

  return { added, skipped, total: tracks.length };
}

/* ================= 音乐页面 ================= */
function openMusicPage(){
  appView.innerHTML = `
    <header class="app-bar">
      <button class="back-btn" id="backBtn" aria-label="返回">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M15 5l-7 7 7 7"/>
        </svg>
      </button>
      <div class="app-bar-title">音乐</div>
      <button class="bar-add-btn" id="addMusicBtn" aria-label="添加音乐">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" stroke-width="2" stroke-linecap="round">
          <path d="M12 5v14M5 12h14"/>
        </svg>
      </button>
    </header>
    <div class="app-body" id="appBody"></div>
  `;

  const body = document.getElementById('appBody');
  body.innerHTML = `
    <div class="music-page">
      <div class="music-card">
        <div class="music-card-title">音乐账号</div>
        <div class="music-card-sub">输入网易云 music_u 值保存登录状态</div>
        <div class="music-login-row">
          <input type="password" id="musicUInput" placeholder="粘贴 music_u 值" value="${esc(musicState.musicU)}" />
          <button type="button" id="musicUSaveBtn">保存</button>
        </div>
        <div class="music-login-status ${musicState.musicU ? 'on' : ''}" id="musicUStatus">
          ${musicState.musicU ? '已保存 music_u（本地登录）' : '未登录'}
        </div>

        <div class="music-card-sub" style="margin-top:12px">
          从歌单加载歌曲（粘贴网易云歌单链接或歌单 ID，仅支持公开歌单）
        </div>
        <div class="music-login-row">
          <input type="text" id="musicPlaylistInput" placeholder="歌单链接 / 歌单 ID" />
          <button type="button" id="musicPlaylistLoadBtn">加载歌单</button>
        </div>
        <div class="music-login-status" id="musicPlaylistStatus">未加载</div>
      </div>

      <div class="music-card music-player-card" id="musicPlayerArea"></div>

      <div class="music-card">
        <div class="music-card-title">我的音乐</div>
        <div class="music-list" id="musicList"></div>
      </div>

      <div class="music-card">
        <div class="music-card-title">一起听</div>
        <div class="music-together-row">
          <div class="avatar"><img src="${DEFAULT_AVATAR}" alt=""></div>
          <div>
            <div class="mt-name">${esc(contacts[0] ? contacts[0].name : '角色')}</div>
            <div class="music-card-sub">邀请对方一起听歌</div>
          </div>
        </div>
        <div class="music-together-tip" id="musicTogetherTip">还没有播放歌曲</div>
      </div>
    </div>
  `;

  document.getElementById('backBtn').addEventListener('click', () => {
    appView.classList.remove('open');
    setTimeout(() => { appView.innerHTML = ''; }, 380);
  });

  document.getElementById('addMusicBtn').addEventListener('click', openAddMusicSheet);

  document.getElementById('musicUSaveBtn').addEventListener('click', () => {
    const v = document.getElementById('musicUInput').value.trim();
    musicState.musicU = v;
    if (!saveMusicState()) return;

    const st = document.getElementById('musicUStatus');
    st.textContent = v ? '已保存 music_u（本地登录）' : '未登录';
    st.classList.toggle('on', !!v);
    toast(v ? 'music_u 已保存' : '已清除 music_u');
  });

  const plBtn = document.getElementById('musicPlaylistLoadBtn');
  plBtn.addEventListener('click', async () => {
    const input = document.getElementById('musicPlaylistInput').value.trim();
    const statusEl = document.getElementById('musicPlaylistStatus');

    if (!input){
      toast('请输入歌单链接或歌单 ID');
      return;
    }

    plBtn.disabled = true;
    plBtn.textContent = '加载中...';
    statusEl.textContent = '正在加载歌单...';
    statusEl.classList.remove('on');

    try{
      const res = await loadPlaylistTracks(input);
      statusEl.textContent = `已加载 ${res.added} 首${res.skipped ? `，跳过 ${res.skipped} 首已存在` : ''}`;
      statusEl.classList.add('on');
      toast(`歌单加载完成，新增 ${res.added} 首`);
      updateMusicListUI();
      renderMusicPlayerArea();
    }catch(err){
      statusEl.textContent = err.message || '加载失败';
      toast(err.message || '加载失败');
    }finally{
      plBtn.disabled = false;
      plBtn.textContent = '加载歌单';
    }
  });

  renderMusicPlayerArea();
  updateMusicListUI();
}
