const ENV_ID = 'willing-tick-d5gafuzsp06df4989';
const TABLE = 'cat_rank';
const API_BASE = 'https://' + ENV_ID + '.api.tcloudbasegateway.com/v1/rdb/rest/' + TABLE;
const CLIENT_ID_KEY = 'cat_cafe_client_id_v1';

// CloudBase Publishable Key（公开密钥，仅映射 anon 角色，受 RLS 约束）
const PUBLISHABLE_KEY = 'eyJhbGciOiJSUzI1NiIsImtpZCI6IjRmYjZkMjQzLTkxYTItNDIyNS1hODNlLTIyMDJiM2JiNTI3OCJ9.eyJpc3MiOiJodHRwczovL3dpbGxpbmctdGljay1kNWdhZnV6c3AwNmRmNDk4OS5hcC1zaGFuZ2hhaS50Y2ItYXBpLnRlbmNlbnRjbG91ZGFwaS5jb20iLCJzdWIiOiJhbm9uIiwiYXVkIjoid2lsbGluZy10aWNrLWQ1Z2FmdXpzcDA2ZGY0OTg5IiwiZXhwIjo0MTAyMjMxMjgyLCJpYXQiOjE3OTg1NDgwODIsIm5vbmNlIjoiOG1uU2lxb3lURGFSZldPaWJxd0xZdyIsImF0X2hhc2giOiI4bW5TaXFveVREYVJmV09pYnF3TFl3IiwibmFtZSI6IkFub255bW91cyIsInNjb3BlIjoiYW5vbnltb3VzIiwicHJvamVjdF9pZCI6IndpbGxpbmctdGljay1kNWdhZnV6c3AwNmRmNDk4OSIsIm1ldGEiOnsicGxhdGZvcm0iOiJQdWJsaXNoYWJsZUtleSJ9LCJyb2xlIjoiYW5vbiIsImlzX2Fub255bW91cyI6dHJ1ZSwiYXBwX21ldGFkYXRhIjp7InByb3ZpZGVyIjoiYW5vbnltb3VzIiwicHJvdmlkZXJzIjpbImFub255bW91cyJdfSwidXNlcl9tZXRhZGF0YSI6eyJuYW1lIjoiQW5vbnltb3VzIn0sInVzZXJfdHlwZSI6IiIsImNsaWVudF90eXBlIjoiY2xpZW50X3VzZXIiLCJpc19zeXN0ZW1fYWRtaW4iOmZhbHNlfQ.KipCDMzv1oNmNwQicZNiWzPZqcqtI2FwJragbBm0wkBcClpWJXlBwCtXbE_QjVvGyHTjVZOhowORFavSSqBfGlUKiXMukmqRWMpkOHPGpSsm94BsY60dkL0mHay3EM9FI-n6BmOE-TOC6ruQSziNerNrkqbSUhJ7JUZP0cJANqkJuATnaYUpia2fCXGuNbmiWbJYuJpDeb7ENb9zbYkWvsVbm-38OKLW2hJPab4RhrZuVhO9_oaeEby-bRXFXjEcLAH21ysiRfps5qhveovp4kMoRWks_wiRfAo1IloQnzt6meUJG4u0K4JaJv3WidCRIy0CDDWhqgQVxj4lM372p940Y2Dr53M6Lk4bk2BQT5kVCKuhaHpvvvNB-Uc_k1kmHSkUsMbCOkd778DIZKkw2dngMYSESTy-JeuFbduTlJzDnSYpGl1M4GlTLX4xA5r0DLpbBTFe2RSeVys4sq6WSCGBaKMFdxZ8PupLOFb72GPWchlneogW5v1KDtuBYw4Su8ca8QYXWEqwO5YbRlrrO_UH4jqFf9K5yDadTN_T6_EjJUe1lsvsrO-_0c59-MQBYfZEES2Pbqzwt2NjY_U76InW2nbvNsIlAkygB7hU6iGnTEfr2ggCfYfSsQlPcgRpzKM4xxgJm_27Sppv52zAHNhEPxxwaZAFu_g1q6hDlcE';

function getClientId() {
  try {
    let id = wx.getStorageSync(CLIENT_ID_KEY);
    if (typeof id === 'string' && id.length >= 16) return id;
    id = '';
    for (let i = 0; i < 4; i++) {
      id += Math.random().toString(16).slice(2) + Date.now().toString(16);
    }
    id = id.slice(0, 32);
    wx.setStorageSync(CLIENT_ID_KEY, id);
    return id;
  } catch (e) {
    return 'anonymous' + Date.now().toString(16);
  }
}

function headers(extra) {
  const h = Object.assign({
    'Authorization': 'Bearer ' + PUBLISHABLE_KEY,
    'Content-Type': 'application/json'
  }, extra || {});
  return h;
}

function request(method, url, body, extraHeaders) {
  return new Promise(function (resolve, reject) {
    wx.request({
      url: url,
      method: method,
      header: headers(extraHeaders),
      data: body,
      timeout: 8000,
      success: function (res) {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve(res.data);
        } else {
          let msg = '云端请求失败(' + res.statusCode + ')';
          if (res.data && (res.data.message || res.data.error)) {
            msg = res.data.message || res.data.error;
          }
          reject(new Error(msg));
        }
      },
      fail: function (err) {
        reject(new Error((err && err.errMsg) || '网络连接失败'));
      }
    });
  });
}

function isReady() {
  return typeof PUBLISHABLE_KEY === 'string' && PUBLISHABLE_KEY.length > 20;
}

function normalizeError(err) {
  if (!err) return '云端请求失败';
  const msg = err.message || err.errMsg || '';
  if (msg.indexOf('401') >= 0 || msg.indexOf('JWT') >= 0) return '云端密钥未配置或已失效';
  if (msg.indexOf('timeout') >= 0 || msg.indexOf('超时') >= 0) return '连接云端超时';
  return msg || '云端请求失败';
}

async function fetchRank(limit) {
  if (!isReady()) {
    return { data: null, error: '云端密钥未配置', source: 'cloud' };
  }
  try {
    const url = API_BASE + '?select=client_id,nickname,level,title,affinity,coins,updated_at'
      + '&order=affinity.desc&order=updated_at.desc&limit=' + (limit || 20);
    const list = await request('GET', url);
    return { data: Array.isArray(list) ? list : [], error: null, source: 'cloud' };
  } catch (e) {
    return { data: null, error: normalizeError(e), source: 'cloud' };
  }
}

async function submitScore(payload) {
  if (!isReady()) {
    return { ok: false, error: '云端密钥未配置' };
  }
  try {
    const clientId = getClientId();
    const row = {
      client_id: clientId,
      nickname: String(payload.nickname || '神秘铲屎官').slice(0, 12),
      level: Math.max(1, Math.min(99, Math.floor(Number(payload.level) || 1))),
      title: String(payload.title || '初来乍到').slice(0, 20),
      affinity: Math.max(0, Math.min(100000, Math.floor(Number(payload.affinity) || 0))),
      coins: Math.max(0, Math.min(1000000, Math.floor(Number(payload.coins) || 0))),
      updated_at: new Date().toISOString()
    };
    const existing = await request('GET', API_BASE + '?client_id=eq.' + encodeURIComponent(clientId) + '&select=id&limit=1');
    if (Array.isArray(existing) && existing.length > 0) {
      await request('PATCH', API_BASE + '?client_id=eq.' + encodeURIComponent(clientId), row);
      return { ok: true, error: null, mode: 'update' };
    }
    await request('POST', API_BASE, row, { 'Prefer': 'return=representation' });
    return { ok: true, error: null, mode: 'add' };
  } catch (e) {
    return { ok: false, error: normalizeError(e) };
  }
}

module.exports = {
  ENV_ID,
  TABLE,
  API_BASE,
  getClientId,
  isReady,
  fetchRank,
  submitScore
};
