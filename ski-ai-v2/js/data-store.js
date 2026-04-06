// ─── SKI AI · DATA STORE ─────────────────────────────────

const SkiAI = {
  STORAGE_KEY: 'skiai_data_v1',
  save(data) { try { localStorage.setItem(this.STORAGE_KEY, JSON.stringify(data)); } catch(e) {} },
  load() { try { const r = localStorage.getItem(this.STORAGE_KEY); return r ? JSON.parse(r) : null; } catch(e) { return null; } },
  clear() { try { localStorage.removeItem(this.STORAGE_KEY); } catch(e) {} },
  getDefault() { return { lastRun: null, cameras: {}, opsAlerts: [], history: [] }; }
};

// ── API calls go through /api/analyze (Vercel serverless proxy) ──
async function claudeVision(b64, prompt) {
  const res = await fetch('/api/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 1000,
      messages: [{ role: 'user', content: [
        { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: b64 } },
        { type: 'text', text: prompt }
      ]}]
    })
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `API error ${res.status}`);
  }
  const data = await res.json();
  return data.content.map(i => i.text || '').join('');
}

async function claudeText(prompt) {
  const res = await fetch('/api/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 800,
      messages: [{ role: 'user', content: prompt }]
    })
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `API error ${res.status}`);
  }
  const data = await res.json();
  return data.content.map(i => i.text || '').join('');
}

function parseJSON(text) {
  return JSON.parse(text.replace(/```json|```/g, '').trim());
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

const CAM_CONFIG = {
  village: {
    name: 'Village 360',
    liftZone: 'Silver Bullet Plaza — Village Base',
    desc: 'Village 360 panoramic camera at Blue Mountain Ontario base village. Shows Memory Lane, Tranquility, Smart Alec runs plus Silver Bullet lift plaza and main queue corrals. Chairlift every 10-20 sec, 2-4 people per chair.'
  },
  mountain: {
    name: 'Mountain Top',
    liftZone: 'Smart Alec — Upper Mountain',
    desc: 'Mountain Top camera looking down from summit at Blue Mountain Ontario. Shows Smart Alec chairlift towers and upper slope. Chairlift every 10-20 sec, 2-4 people per chair.'
  }
};

function barColor(pct) {
  return pct < 40 ? '#2ecc7a' : pct < 70 ? '#f0a030' : '#e84040';
}

function condTagHTML(tags) {
  const tagMap = {
    'powder': 'powder', 'powder day': 'powder',
    'icy': 'icy', 'ice': 'icy',
    'busy': 'busy', 'crowded': 'busy', 'very crowded': 'busy',
    'clear': 'clear', 'good visibility': 'clear',
    'foggy': 'foggy', 'fog': 'foggy', 'overcast': 'foggy', 'low visibility': 'foggy',
    'snowing': 'snowing', 'snowfall': 'snowing', 'fresh snow': 'snowing'
  };
  if (!tags || !tags.length) return '';
  return tags.map(t => `<span class="cond-tag ${tagMap[t.toLowerCase()] || ''}">${t}</span>`).join('');
}
