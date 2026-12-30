const model = require('./cat-model');

const STORAGE_KEY = 'cat_cafe_save_v1';

function load() {
  try {
    const raw = wx.getStorageSync(STORAGE_KEY);
    if (!raw || typeof raw !== 'object') {
      return { data: model.createInitialState(), error: null, isNew: true };
    }
    const base = model.createInitialState();
    return { data: Object.assign(base, raw), error: null, isNew: false };
  } catch (e) {
    return { data: model.createInitialState(), error: '读取本地存档失败', isNew: true };
  }
}

function save(state) {
  try {
    wx.setStorageSync(STORAGE_KEY, state);
    return { ok: true, error: null };
  } catch (e) {
    return { ok: false, error: '保存进度失败，请检查存储空间' };
  }
}

function reset() {
  const state = model.createInitialState();
  save(state);
  return state;
}

module.exports = { STORAGE_KEY, load, save, reset };
