const model = require('./utils/cat-model');
const store = require('./utils/cat-store');
const cloudRank = require('./utils/cloud-rank');

const sys = wx.getSystemInfoSync();
const W = sys.windowWidth;
const H = sys.windowHeight;
const DPR = sys.pixelRatio || 1;

const canvas = wx.createCanvas();
canvas.width = Math.round(W * DPR);
canvas.height = Math.round(H * DPR);
const ctx = canvas.getContext('2d');
ctx.scale(DPR, DPR);

const C = {
  bgTop: '#FFF8EE',
  bgBottom: '#FFE9D2',
  card: '#FFFFFF',
  border: '#F2DEC6',
  orange: '#F59B4C',
  orangeDark: '#E2782E',
  brown: '#5A3E2B',
  muted: '#A0836B',
  cream: '#FFF3E2',
  pink: '#F48498',
  blue: '#67C3D9',
  purple: '#A69BE8',
  green: '#7BC47F',
  shadow: 'rgba(122, 82, 45, 0.10)'
};

const LOADED = store.load();
let state = LOADED.data;
let view = 'home';
let toast = null;
let hitAreas = [];
let particles = [];
let rankData = [];
let rankSource = 'local';
let rankLoading = false;
let rankNote = '';
let startTime = Date.now();

const LOCAL_RANK_KEY = 'cat_cafe_local_rank_v1';

function settleStart() {
  const res = model.settleOffline(state, Date.now());
  state = res.state;
  store.save(state);
  if (res.report) {
    const r = res.report;
    let text = `小橘想你啦~ 离开了 ${r.minutes} 分钟`;
    if (r.coinsEarned > 0) text += `，攒下 ${r.coinsEarned} 条小鱼干 🐟`;
    if (r.sleeping) text += '，睡得香香的';
    wx.showModal({ title: '欢迎回来', content: text, showCancel: false, confirmText: '陪陪它' });
  }
}
settleStart();

function roundRect(x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function card(x, y, w, h, r) {
  ctx.save();
  ctx.shadowColor = C.shadow;
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 4;
  roundRect(x, y, w, h, r || 18);
  ctx.fillStyle = C.card;
  ctx.fill();
  ctx.restore();
  roundRect(x, y, w, h, r || 18);
  ctx.strokeStyle = C.border;
  ctx.lineWidth = 1;
  ctx.stroke();
}

function text(str, x, y, size, color, align, bold) {
  ctx.save();
  ctx.font = `${bold ? 'bold ' : ''}${size}px "PingFang SC", "Microsoft YaHei", sans-serif`;
  ctx.fillStyle = color || C.brown;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
  ctx.restore();
}

function drawBar(x, y, w, label, value, color, emoji) {
  text((emoji || '') + ' ' + label, x, y, 12, C.muted, 'left');
  text(Math.round(value) + '%', x + w, y, 12, C.muted, 'right');
  const by = y + 13;
  roundRect(x, by, w, 7, 4);
  ctx.fillStyle = '#F3E9DC';
  ctx.fill();
  if (value > 0) {
    roundRect(x, by, Math.max(7, w * value / 100), 7, 4);
    ctx.fillStyle = color;
    ctx.fill();
  }
}

function drawButton(id, x, y, w, h, label, emoji, bg, color, disabled) {
  hitAreas.push({ id, x, y, w, h });
  ctx.save();
  ctx.shadowColor = 'rgba(210, 130, 60, 0.18)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 3;
  roundRect(x, y, w, h, 14);
  ctx.fillStyle = disabled ? '#E8DFD4' : (bg || C.card);
  ctx.fill();
  ctx.restore();
  roundRect(x, y, w, h, 14);
  ctx.strokeStyle = disabled ? '#DDD2C6' : C.border;
  ctx.lineWidth = 1;
  ctx.stroke();
  text(emoji, x + w / 2, y + h * 0.34, Math.min(22, h * 0.36), C.brown, 'center');
  text(label, x + w / 2, y + h * 0.73, 12, color || C.brown, 'center', true);
}

function drawPill(id, x, y, w, h, label, bg, color, active) {
  hitAreas.push({ id, x, y, w, h });
  roundRect(x, y, w, h, h / 2);
  ctx.fillStyle = active ? (bg || C.orange) : C.card;
  ctx.fill();
  ctx.strokeStyle = active ? (bg || C.orange) : C.border;
  ctx.lineWidth = 1;
  ctx.stroke();
  text(label, x + w / 2, y + h / 2, 12, active ? '#FFFFFF' : (color || C.brown), 'center', true);
}

function drawCat(cx, cy, scale, t) {
  const bob = Math.sin(t * 2.2) * 3;
  const tail = Math.sin(t * 3.0) * 10;
  const face = model.getFace(state);
  ctx.save();
  ctx.translate(cx, cy + bob);
  ctx.scale(scale, scale);

  // shadow
  ctx.beginPath();
  ctx.ellipse(0, 78, 68, 12, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(160, 110, 60, 0.12)';
  ctx.fill();

  // tail
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#E89043';
  ctx.lineWidth = 15;
  ctx.beginPath();
  ctx.moveTo(48, 46);
  ctx.quadraticCurveTo(92 + tail * 0.4, 30, 82 + tail, -12);
  ctx.stroke();
  ctx.strokeStyle = '#F6B16A';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(48, 46);
  ctx.quadraticCurveTo(92 + tail * 0.4, 30, 82 + tail, -12);
  ctx.stroke();
  ctx.restore();

  // body
  ctx.beginPath();
  ctx.ellipse(0, 40, 56, 44, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#F6A85B';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, 48, 34, 30, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#FFE4BE';
  ctx.fill();

  // paws
  ctx.fillStyle = '#FFF0D8';
  ctx.beginPath();
  ctx.ellipse(-28, 72, 16, 10, 0, 0, Math.PI * 2);
  ctx.ellipse(28, 72, 16, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // ears
  ctx.fillStyle = '#F6A85B';
  ctx.beginPath();
  ctx.moveTo(-44, -26);
  ctx.lineTo(-50, -64);
  ctx.lineTo(-14, -44);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(44, -26);
  ctx.lineTo(50, -64);
  ctx.lineTo(14, -44);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#F7B8B2';
  ctx.beginPath();
  ctx.moveTo(-40, -32);
  ctx.lineTo(-44, -55);
  ctx.lineTo(-22, -42);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(40, -32);
  ctx.lineTo(44, -55);
  ctx.lineTo(22, -42);
  ctx.closePath();
  ctx.fill();

  // head
  ctx.beginPath();
  ctx.ellipse(0, -12, 52, 46, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#F8B36A';
  ctx.fill();

  // forehead stripes
  ctx.strokeStyle = '#E28A3C';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 12, -52);
    ctx.lineTo(i * 10, -38);
    ctx.stroke();
  }

  // cheeks
  ctx.fillStyle = 'rgba(244, 132, 152, 0.35)';
  ctx.beginPath();
  ctx.ellipse(-32, 2, 10, 6, 0, 0, Math.PI * 2);
  ctx.ellipse(32, 2, 10, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // eyes
  ctx.strokeStyle = '#4E3524';
  ctx.fillStyle = '#4E3524';
  ctx.lineWidth = 3.2;
  if (face === 'sleepy') {
    ctx.beginPath();
    ctx.arc(-19, -8, 8, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(19, -8, 8, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  } else if (face === 'happy') {
    ctx.beginPath();
    ctx.arc(-19, -4, 8, 1.15 * Math.PI, 1.85 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(19, -4, 8, 1.15 * Math.PI, 1.85 * Math.PI);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.ellipse(-19, -10, 5, face === 'sad' ? 6 : 7, 0, 0, Math.PI * 2);
    ctx.ellipse(19, -10, 5, face === 'sad' ? 6 : 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(-21, -13, 2, 0, Math.PI * 2);
    ctx.arc(17, -13, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  // nose + mouth
  ctx.fillStyle = '#E88A94';
  ctx.beginPath();
  ctx.moveTo(-5, 2);
  ctx.lineTo(5, 2);
  ctx.lineTo(0, 8);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#6C4A34';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 8);
  ctx.quadraticCurveTo(-6, 16, -12, 11);
  ctx.moveTo(0, 8);
  ctx.quadraticCurveTo(6, 16, 12, 11);
  ctx.stroke();

  // whiskers
  ctx.strokeStyle = '#C49A74';
  ctx.lineWidth = 1.6;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(-34, 4 + i * 6);
    ctx.lineTo(-56, 0 + i * 9);
    ctx.moveTo(34, 4 + i * 6);
    ctx.lineTo(56, 0 + i * 9);
    ctx.stroke();
  }

  // accessories
  const acc = state.accessory || 'none';
  if (acc === 'bow') {
    ctx.fillStyle = '#F47896';
    ctx.beginPath();
    ctx.ellipse(-24, -48, 12, 8, -0.3, 0, Math.PI * 2);
    ctx.ellipse(-4, -48, 12, 8, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFD0DC';
    ctx.beginPath();
    ctx.arc(-14, -48, 5, 0, Math.PI * 2);
    ctx.fill();
  } else if (acc === 'crown') {
    ctx.fillStyle = '#F6C445';
    ctx.beginPath();
    ctx.moveTo(-22, -52);
    ctx.lineTo(-26, -76);
    ctx.lineTo(-11, -62);
    ctx.lineTo(0, -80);
    ctx.lineTo(11, -62);
    ctx.lineTo(26, -76);
    ctx.lineTo(22, -52);
    ctx.closePath();
    ctx.fill();
  } else if (acc === 'bell') {
    ctx.fillStyle = '#E84B4B';
    ctx.fillRect(-32, 20, 64, 6);
    ctx.fillStyle = '#F6C445';
    ctx.beginPath();
    ctx.arc(0, 32, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8A5A20';
    ctx.beginPath();
    ctx.arc(0, 34, 2, 0, Math.PI * 2);
    ctx.fill();
  } else if (acc === 'scarf') {
    ctx.fillStyle = '#6AB9CF';
    roundRect(-36, 20, 72, 14, 6);
    ctx.fill();
    roundRect(16, 30, 14, 34, 5);
    ctx.fill();
  }

  // sleeping zzz
  if (face === 'sleepy') {
    text('z', 46, -52 - (t * 12 % 22), 16, C.purple, 'center', true);
    text('Z', 64, -66 - ((t * 12 + 11) % 22), 20, C.purple, 'center', true);
  }

  ctx.restore();
}

function drawHeader() {
  const pad = 14;
  card(pad, 10, W - pad * 2, 46, 15);
  text('🐾 喵喵小屋', pad + 14, 33, 17, C.brown, 'left', true);
}

function drawStatusCard(y) {
  const pad = 14;
  const w = W - pad * 2;
  card(pad, y, w, 118, 16);
  const lv = model.computeLevel(state.affinity);
  text(`Lv.${lv.level} ${lv.title}`, pad + 14, y + 19, 14, C.orangeDark, 'left', true);
  text('🐟 ' + state.coins, W - pad - 84, y + 19, 13, C.orangeDark, 'right', true);
  drawPill('checkin', W - pad - 72, y + 6, 60, 26, '签到', C.orange, C.orangeDark, false);

  const barX = pad + 14;
  const barW = w - 28;
  text(`亲密度 ${state.affinity}${lv.nextMin ? ' / ' + lv.nextMin : ' · MAX'}`, barX, y + 40, 11, C.muted, 'left');
  roundRect(barX, y + 51, barW, 6, 3);
  ctx.fillStyle = '#F3E9DC';
  ctx.fill();
  roundRect(barX, y + 51, Math.max(6, barW * lv.progress), 6, 3);
  ctx.fillStyle = C.orange;
  ctx.fill();

  const colW = (barW - 12) / 2;
  drawBar(barX, y + 70, colW, '饱食', state.hunger, C.orange, '🍚');
  drawBar(barX + colW + 12, y + 70, colW, '心情', state.mood, C.pink, '💛');
  drawBar(barX, y + 96, colW, '清洁', state.clean, C.blue, '🫧');
  drawBar(barX + colW + 12, y + 96, colW, '精力', state.energy, C.purple, '⚡');
}

function drawHome(stageY, stageH, actionY) {
  const pad = 14;
  const w = W - pad * 2;
  card(pad, stageY, w, stageH, 18);

  // bubble
  const mood = model.getMoodText(state);
  roundRect(pad + 24, stageY + 12, w - 48, 32, 16);
  ctx.fillStyle = C.cream;
  ctx.fill();
  text(mood, W / 2, stageY + 28, 12, '#A36B45', 'center');

  const scale = Math.min((w - 40) / 210, (stageH - 70) / 190);
  hitAreas.push({ id: 'pet', x: W / 2 - 70 * scale, y: stageY + stageH / 2 - 70 * scale, w: 140 * scale, h: 140 * scale });
  drawCat(W / 2, stageY + 56 + (stageH - 76) * 0.48, Math.max(0.65, scale), (Date.now() - startTime) / 1000);

  // actions
  const actions = [
    { id: 'feed', label: '喂食', emoji: '🐟' },
    { id: 'play', label: '逗猫', emoji: '🧶' },
    { id: 'bath', label: '洗澡', emoji: '🛁' },
    { id: 'pet', label: '摸摸', emoji: '🤲' },
    { id: 'sleep', label: state.sleeping ? '起床' : '睡觉', emoji: '🌙' }
  ];
  const gap = 7;
  const bw = (w - gap * 4) / 5;
  actions.forEach(function (a, i) {
    const disabled = (a.id === 'feed' && state.coins < 2) || (a.id === 'play' && state.energy < 10);
    drawButton(a.id, pad + i * (bw + gap), actionY, bw, 62, a.label, a.emoji,
      a.id === 'feed' ? '#FFF0DC' : C.card, C.brown, disabled);
  });
}

function drawShop(y) {
  const pad = 14;
  const w = W - pad * 2;
  const h = H - y - 76;
  card(pad, y, w, h, 18);
  text('🎀 装扮小铺', pad + 16, y + 24, 16, C.brown, 'left', true);
  text('小鱼干 🐟 ' + state.coins, W - pad - 16, y + 24, 13, C.orangeDark, 'right', true);

  const items = model.ACCESSORIES;
  const gap = 10;
  const cw = (w - 32 - gap) / 2;
  const ch = 84;
  items.forEach(function (item, i) {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = pad + 16 + col * (cw + gap);
    const iy = y + 46 + row * (ch + gap);
    const owned = state.owned.indexOf(item.id) >= 0;
    const wearing = state.accessory === item.id;
    hitAreas.push({ id: 'buy:' + item.id, x, y: iy, w: cw, h: ch });
    roundRect(x, iy, cw, ch, 14);
    ctx.fillStyle = wearing ? '#FFF1DE' : '#FFFBF5';
    ctx.fill();
    ctx.strokeStyle = wearing ? C.orange : C.border;
    ctx.lineWidth = wearing ? 2 : 1;
    ctx.stroke();
    text(item.emoji, x + 26, iy + 30, 26, C.brown, 'center');
    text(item.name, x + 50, iy + 26, 13, C.brown, 'left', true);
    text(wearing ? '佩戴中' : (owned ? '点击佩戴' : `🐟 ${item.price}`),
      x + 50, iy + 50, 12, wearing || owned ? C.orangeDark : C.muted, 'left');
  });
}

function loadLocalRank() {
  try {
    const raw = wx.getStorageSync(LOCAL_RANK_KEY);
    return Array.isArray(raw) ? raw : [];
  } catch (e) {
    return [];
  }
}

function saveLocalRank(myRow) {
  const list = loadLocalRank().filter(function (r) { return !r.isMe; });
  list.push(Object.assign({}, myRow, { isMe: true }));
  list.sort(function (a, b) { return (b.affinity || 0) - (a.affinity || 0); });
  const top = list.slice(0, 20);
  try { wx.setStorageSync(LOCAL_RANK_KEY, top); } catch (e) {}
  return top;
}

function myRankRow() {
  const lv = model.computeLevel(state.affinity);
  return {
    nickname: state.nickname || '神秘铲屎官',
    level: lv.level,
    title: lv.title,
    affinity: state.affinity,
    coins: state.coins,
    updated_at: Date.now(),
    isMe: true
  };
}

function refreshLocalView() {
  rankData = saveLocalRank(myRankRow());
  rankSource = 'local';
}

function drawRank(y) {
  const pad = 14;
  const w = W - pad * 2;
  const h = H - y - 76;
  card(pad, y, w, h, 18);
  text('🏆 亲密度排行榜', pad + 16, y + 24, 16, C.brown, 'left', true);
  drawPill('nickname', W - pad - 88, y + 10, 72, 28, '改昵称', C.cream, C.orangeDark, false);

  drawPill('sync', pad + 16, y + 46, 96, 28, rankLoading ? '同步中…' : '同步成绩', C.orange, C.orangeDark, false);
  text(rankSource === 'cloud' ? '🌥 云端榜' : '📱 本地榜', W - pad - 16, y + 60, 12, C.muted, 'right');

  let ly = y + 86;
  if (rankNote) {
    text(rankNote, W / 2, ly, 11, '#B57A52', 'center');
    ly += 20;
  }
  const rowH = 40;
  rankData.slice(0, 10).forEach(function (row, i) {
    if (ly + rowH > y + h - 10) return;
    roundRect(pad + 14, ly, w - 28, rowH - 4, 10);
    ctx.fillStyle = row.isMe ? '#FFF1DE' : (i % 2 === 0 ? '#FFFBF5' : '#FFFFFF');
    ctx.fill();
    const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : (i + 1);
    text(medal, pad + 30, ly + (rowH - 4) / 2, 13, C.brown, 'center', true);
    text(row.nickname || '神秘铲屎官', pad + 48, ly + (rowH - 4) / 2, 13, C.brown, 'left', !!row.isMe);
    text(`Lv.${row.level || 1}`, W - pad - 86, ly + (rowH - 4) / 2, 11, C.muted, 'right');
    text('💛 ' + (row.affinity || 0), W - pad - 24, ly + (rowH - 4) / 2, 13, C.orangeDark, 'right', true);
    ly += rowH;
  });
}

function drawTabs() {
  const pad = 14;
  const h = 46;
  const y = H - h - 14;
  const tabs = [
    { id: 'tab:home', label: '🏠 小屋', key: 'home' },
    { id: 'tab:shop', label: '🎀 装扮', key: 'shop' },
    { id: 'tab:rank', label: '🏆 排行', key: 'rank' }
  ];
  const gap = 8;
  const bw = (W - pad * 2 - gap * 2) / 3;
  tabs.forEach(function (t, i) {
    drawPill(t.id, pad + i * (bw + gap), y, bw, h, t.label, C.orange, C.orangeDark, view === t.key);
  });
}

function showToast(msg) {
  toast = { msg, until: Date.now() + 2200 };
}

function drawToast() {
  if (!toast || Date.now() > toast.until) { toast = null; return; }
  ctx.save();
  ctx.font = '13px "PingFang SC", "Microsoft YaHei", sans-serif';
  const tw = Math.min(W - 40, ctx.measureText(toast.msg).width + 32);
  const th = 38;
  const x = (W - tw) / 2;
  const y = H - 130;
  roundRect(x, y, tw, th, 19);
  ctx.fillStyle = 'rgba(74, 52, 36, 0.90)';
  ctx.fill();
  ctx.restore();
  text(toast.msg, W / 2, y + th / 2, 13, '#FFFFFF', 'center', true);
}

function spawnParticles(x, y, emoji) {
  for (let i = 0; i < 4; i++) {
    particles.push({
      x: x + (Math.random() - 0.5) * 60,
      y: y + (Math.random() - 0.5) * 30,
      vx: (Math.random() - 0.5) * 0.7,
      vy: -0.8 - Math.random() * 0.8,
      life: 1,
      emoji
    });
  }
}

function drawParticles() {
  particles = particles.filter(function (p) { return p.life > 0; });
  particles.forEach(function (p) {
    p.x += p.vx;
    p.y += p.vy;
    p.life -= 0.016;
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life);
    text(p.emoji, p.x, p.y, 18, C.brown, 'center');
    ctx.restore();
  });
}

function render() {
  hitAreas = [];
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, C.bgTop);
  grad.addColorStop(1, C.bgBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  drawHeader();
  const statusY = 64;
  drawStatusCard(statusY);
  const stageY = statusY + 126;
  const tabsY = H - 60;
  const actionY = tabsY - 74;
  const stageH = Math.max(160, actionY - stageY - 10);

  if (view === 'home') drawHome(stageY, stageH, actionY);
  else if (view === 'shop') drawShop(statusY + 126);
  else drawRank(statusY + 126);

  drawTabs();
  drawParticles();
  drawToast();
  requestAnimationFrame(render);
}

function doAction(action) {
  const res = model.applyAction(state, action, Date.now());
  if (!res.ok) { showToast(res.message); return; }
  state = res.state;
  store.save(state);
  showToast(res.message);
  const emojis = { feed: '🐟', play: '🧶', bath: '🫧', pet: '💛', sleep: '💤', checkin: '🎁' };
  spawnParticles(W / 2, H / 2, emojis[action] || '✨');
  if (view === 'rank') refreshLocalView();
}

function buyAccessory(id) {
  const res = model.buyAccessory(state, id);
  showToast(res.message);
  if (res.ok) { state = res.state; store.save(state); }
}

function editNickname() {
  wx.showModal({
    title: '排行榜昵称',
    editable: true,
    placeholderText: '给自己起个名字',
    content: state.nickname || '',
    success: function (res) {
      if (res.confirm && typeof res.content === 'string') {
        const name = res.content.trim().slice(0, 12);
        state.nickname = name;
        store.save(state);
        refreshLocalView();
        showToast(name ? '昵称已更新：' + name : '已清空昵称');
      }
    }
  });
}

function syncRank() {
  if (rankLoading) return;
  rankLoading = true;
  rankNote = '';
  cloudRank.submitScore(myRankRow()).then(function (res) {
    rankLoading = false;
    if (res && res.ok) {
      return cloudRank.fetchRank(20).then(function (fetched) {
        if (fetched && fetched.data && fetched.data.length) {
          const myId = cloudRank.getClientId();
          rankData = fetched.data.map(function (r) {
            return Object.assign({}, r, { isMe: r.client_id === myId });
          });
          rankSource = 'cloud';
          rankNote = '';
          showToast('云端排行榜同步成功');
        } else {
          refreshLocalView();
          rankNote = '云端暂无记录，显示本地成绩';
        }
      });
    }
    refreshLocalView();
    rankNote = (res && res.error ? res.error + '，' : '') + '已记录到本地榜';
    showToast('云端暂不可用，已保存到本地榜');
  }).catch(function () {
    rankLoading = false;
    refreshLocalView();
    rankNote = '云端未就绪，已记录到本地榜';
  });
}

function handleTap(x, y) {
  for (let i = hitAreas.length - 1; i >= 0; i--) {
    const a = hitAreas[i];
    if (x >= a.x && x <= a.x + a.w && y >= a.y && y <= a.y + a.h) {
      const id = a.id;
      if (id.indexOf('tab:') === 0) {
        view = id.slice(4);
        if (view === 'rank') {
          refreshLocalView();
          if (cloudRank.isReady()) syncRank();
        }
      } else if (id.indexOf('buy:') === 0) {
        buyAccessory(id.slice(4));
      } else if (id === 'nickname') {
        editNickname();
      } else if (id === 'sync') {
        syncRank();
      } else {
        doAction(id);
      }
      return;
    }
  }
}

wx.onTouchStart(function (res) {
  const t = (res.touches && res.touches[0]) || (res.changedTouches && res.changedTouches[0]);
  if (!t) return;
  handleTap(t.clientX, t.clientY);
});

// 每分钟轻微结算与自动保存
setInterval(function () {
  const res = model.settleOffline(state, Date.now());
  state = res.state;
  store.save(state);
}, 60000);

wx.onHide(function () { store.save(state); });

refreshLocalView();
render();
