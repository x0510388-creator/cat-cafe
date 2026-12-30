const LEVELS = [
  { level: 1, min: 0, title: '初来乍到' },
  { level: 2, min: 80, title: '熟悉小屋' },
  { level: 3, min: 200, title: '黏人小猫' },
  { level: 4, min: 380, title: '撒娇高手' },
  { level: 5, min: 620, title: '小屋明星' },
  { level: 6, min: 940, title: '喵界大厨' },
  { level: 7, min: 1360, title: '治愈担当' },
  { level: 8, min: 1900, title: '猫界贵族' },
  { level: 9, min: 2600, title: '小屋之主' },
  { level: 10, min: 3500, title: '传说喵皇' }
];

const ACCESSORIES = [
  { id: 'none', name: '原味', price: 0, emoji: '🐾' },
  { id: 'bow', name: '蝴蝶结', price: 12, emoji: '🎀' },
  { id: 'bell', name: '小铃铛', price: 20, emoji: '🔔' },
  { id: 'scarf', name: '暖围巾', price: 30, emoji: '🧣' },
  { id: 'crown', name: '小皇冠', price: 55, emoji: '👑' }
];

const MAX_LEVEL = LEVELS[LEVELS.length - 1].level;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function todayKey(now) {
  const d = new Date(now);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function computeLevel(affinity) {
  let current = LEVELS[0];
  for (let i = 0; i < LEVELS.length; i++) {
    if (affinity >= LEVELS[i].min) current = LEVELS[i];
  }
  const next = LEVELS[current.level] || null;
  return {
    level: current.level,
    title: current.title,
    min: current.min,
    nextMin: next ? next.min : null,
    nextTitle: next ? next.title : '已满级',
    progress: next
      ? clamp((affinity - current.min) / (next.min - current.min), 0, 1)
      : 1
  };
}

function createInitialState(now) {
  const ts = now || Date.now();
  return {
    version: 1,
    nickname: '',
    hunger: 75,
    mood: 80,
    clean: 85,
    energy: 90,
    affinity: 0,
    coins: 15,
    accessory: 'none',
    owned: ['none'],
    sleeping: false,
    lastTick: ts,
    lastCheckin: '',
    lastPet: 0,
    totalActions: 0,
    createdAt: ts
  };
}

function settleOffline(state, now) {
  const ts = now || Date.now();
  const minutes = Math.max(0, Math.floor((ts - (state.lastTick || ts)) / 60000));
  if (minutes <= 0 && !state.sleeping) {
    return { state, report: null };
  }

  let hunger = state.hunger;
  let mood = state.mood;
  let clean = state.clean;
  let energy = state.energy;
  let coins = state.coins;

  if (state.sleeping) {
    energy = clamp(energy + Math.ceil(minutes * 1.2), 0, 100);
  } else {
    hunger = clamp(hunger - Math.floor(minutes / 10), 0, 100);
    clean = clamp(clean - Math.floor(minutes / 15), 0, 100);
    mood = clamp(mood - Math.floor(minutes / 20), 0, 100);
    energy = clamp(energy + Math.floor(minutes / 6), 0, 100);
    const earned = Math.min(10, Math.floor(minutes / 30));
    coins += earned;
  }

  const next = Object.assign({}, state, {
    hunger,
    mood,
    clean,
    energy,
    coins,
    lastTick: ts
  });

  const report = minutes >= 5
    ? {
        minutes,
        coinsEarned: state.sleeping ? 0 : Math.min(10, Math.floor(minutes / 30)),
        sleeping: !!state.sleeping,
        hungry: hunger < 35
      }
    : null;

  return { state: next, report };
}

function getMoodText(state) {
  if (state.sleeping) return '呼噜呼噜… 正在做美梦';
  if (state.hunger < 30) return '肚子咕咕叫，想吃小鱼干啦';
  if (state.clean < 30) return '毛茸茸的，想洗个澡~';
  if (state.energy < 25) return '有点困了，想打个盹';
  if (state.mood < 35) return '有点无聊，陪我玩一会儿嘛';
  if (state.mood >= 85 && state.hunger >= 60) return '今天也是被宠爱的小猫咪！';
  return '喵~ 在等你来陪我';
}

function getFace(state) {
  if (state.sleeping) return 'sleepy';
  if (state.hunger < 30 || state.clean < 30) return 'sad';
  if (state.mood >= 80 && state.energy >= 40) return 'happy';
  return 'normal';
}

function applyAction(state, action, now) {
  const ts = now || Date.now();
  const next = Object.assign({}, state, { lastTick: ts });
  let ok = true;
  let message = '';
  let coinsDelta = 0;
  let bonus = 0;

  if (action === 'feed') {
    if (next.coins < 2) {
      return { state, ok: false, message: '小鱼干不够啦，去陪猫咪玩或签到吧' };
    }
    next.coins -= 2;
    coinsDelta = -2;
    next.hunger = clamp(next.hunger + 22, 0, 100);
    next.mood = clamp(next.mood + 4, 0, 100);
    next.affinity += 2;
    next.sleeping = false;
    message = '啊呜啊呜，吃得真香！';
  } else if (action === 'play') {
    if (next.energy < 10) {
      return { state, ok: false, message: '猫咪太累了，先让它睡一觉吧' };
    }
    next.energy = clamp(next.energy - 10, 0, 100);
    next.hunger = clamp(next.hunger - 4, 0, 100);
    next.mood = clamp(next.mood + 18, 0, 100);
    next.affinity += 5;
    next.sleeping = false;
    if (Math.random() < 0.35) {
      coinsDelta = 1;
      next.coins += 1;
      message = '抓到逗猫棒啦！还捡到 1 条小鱼干 🐟';
    } else {
      message = '喵呜！玩得好开心~';
    }
  } else if (action === 'bath') {
    next.clean = clamp(next.clean + 28, 0, 100);
    next.mood = clamp(next.mood - 2, 0, 100);
    next.affinity += 3;
    next.sleeping = false;
    message = '洗得香喷喷，毛都蓬松啦 ✨';
  } else if (action === 'pet') {
    if (ts - (next.lastPet || 0) < 2500) {
      return { state, ok: false, message: '慢慢摸，猫咪还没缓过来~' };
    }
    next.lastPet = ts;
    next.mood = clamp(next.mood + 6, 0, 100);
    next.affinity += 4;
    next.sleeping = false;
    if (Math.random() < 0.2) {
      coinsDelta = 1;
      next.coins += 1;
      message = '呼噜呼噜… 赏你 1 条小鱼干 🐟';
    } else {
      message = '蹭蹭你，亲密度 +4 💛';
    }
  } else if (action === 'sleep') {
    next.sleeping = !next.sleeping;
    message = next.sleeping ? '晚安，做个好梦 🌙' : '伸个懒腰，睡饱啦！';
  } else if (action === 'checkin') {
    const key = todayKey(ts);
    if (next.lastCheckin === key) {
      return { state, ok: false, message: '今天已经签过到啦，明天再来~' };
    }
    next.lastCheckin = key;
    next.coins += 6;
    coinsDelta = 6;
    next.affinity += 3;
    message = '每日签到成功！获得 6 条小鱼干 🐟';
  } else {
    return { state, ok: false, message: '未知操作' };
  }

  const beforeLevel = computeLevel(state.affinity).level;
  const afterLevelInfo = computeLevel(next.affinity);
  if (afterLevelInfo.level > beforeLevel) {
    bonus = 5 * (afterLevelInfo.level - beforeLevel);
    next.coins += bonus;
    coinsDelta += bonus;
    message = `升级啦！Lv.${afterLevelInfo.level}「${afterLevelInfo.title}」，奖励 ${bonus} 条小鱼干 🎉`;
  }

  next.totalActions = (state.totalActions || 0) + 1;
  return { state: next, ok, message, coinsDelta, levelUp: bonus > 0, levelInfo: afterLevelInfo };
}

function buyAccessory(state, id) {
  const item = ACCESSORIES.find(function (a) { return a.id === id; });
  if (!item) return { state, ok: false, message: '没有这件装扮' };
  if (state.owned.indexOf(id) >= 0) {
    return { state: Object.assign({}, state, { accessory: id }), ok: true, message: `换上了${item.name}` };
  }
  if (state.coins < item.price) {
    return { state, ok: false, message: `还差 ${item.price - state.coins} 条小鱼干` };
  }
  const next = Object.assign({}, state, {
    coins: state.coins - item.price,
    owned: state.owned.concat([id]),
    accessory: id
  });
  return { state: next, ok: true, message: `买下并戴上了${item.name} ${item.emoji}` };
}

module.exports = {
  LEVELS,
  ACCESSORIES,
  MAX_LEVEL,
  clamp,
  todayKey,
  computeLevel,
  createInitialState,
  settleOffline,
  getMoodText,
  getFace,
  applyAction,
  buyAccessory
};
