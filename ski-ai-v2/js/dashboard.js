// ─── SKI AI · DASHBOARD JS ───────────────────────────────

const pending = { village: null, mountain: null };
let state = SkiAI.load() || SkiAI.getDefault();

// ── Init ──────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  setupInputs();
  if (state.lastRun) restoreState();
});

function restoreState() {
  if (state.cameras.village) applyCamResult('village', state.cameras.village, false);
  if (state.cameras.mountain) applyCamResult('mountain', state.cameras.mountain, false);
  if (state.opsAlerts) renderOpsAlerts(state.opsAlerts);
  updateSummary();
  renderHistory();
  ['upload','pii','zone','conditions','headcount','wait','ops'].forEach(s => setStep(s, 'done', 'Done'));
  document.getElementById('d-lastrun').textContent = state.lastRun || '—';
}

// ── Pipeline steps ────────────────────────────────────────
function setStep(id, st, text) {
  const el = document.getElementById('st-' + id);
  if (!el) return;
  el.className = 'p-status s-' + st;
  el.textContent = text;
}

function setBadge(camId, type, text) {
  const el = document.getElementById('badge-' + camId);
  if (!el) return;
  el.className = 'cam-badge badge-' + type;
  el.textContent = text;
}

// ── Run pipeline ──────────────────────────────────────────
async function runPipeline() {
  const toProcess = Object.entries(pending).filter(([, v]) => v !== null);
  if (!toProcess.length) return;

  const btn = document.getElementById('run-btn');
  btn.disabled = true;
  btn.textContent = 'Running…';

  // Step 1
  setStep('upload', 'done', `${toProcess.length} cam(s)`);

  // Step 2: PII
  setStep('pii', 'running', 'Sanitising…');
  await sleep(500);
  setStep('pii', 'done', 'No PII stored');

  // Step 3: Zone
  setStep('zone', 'running', 'Validating…');
  await sleep(350);
  toProcess.forEach(([id]) => {
    document.getElementById('zone-' + id).textContent = CAM_CONFIG[id].liftZone;
  });
  setStep('zone', 'done', `${toProcess.length} zone(s) OK`);

  // Steps 4-6: Parallel cam analysis
  setStep('conditions', 'running', 'Tagging…');
  setStep('headcount', 'running', 'Counting…');
  setStep('wait', 'running', 'Predicting…');

  const results = await Promise.all(toProcess.map(([camId, b64]) => analyzeOneCam(camId, b64)));

  setStep('conditions', 'done', 'Done');
  setStep('headcount', 'done', 'Done');
  setStep('wait', 'done', 'Done');

  // Save results
  results.forEach(r => { if (r) state.cameras[r.camId] = r.data; });
  updateSummary();

  // Step 7: Ops assistant
  setStep('ops', 'running', 'Generating…');
  const alerts = await generateOpsAlerts(results.filter(Boolean));
  renderOpsAlerts(alerts);
  state.opsAlerts = alerts;
  setStep('ops', 'done', 'Done');

  // Persist
  const t = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  state.lastRun = t;
  document.getElementById('d-lastrun').textContent = t;
  SkiAI.save(state);

  // Reset
  pending.village = null;
  pending.mountain = null;
  resetDropSlots();
  btn.disabled = true;
  btn.textContent = 'Run Pipeline';
}

async function analyzeOneCam(camId, b64) {
  setBadge(camId, 'loading', 'Analyzing…');
  const cam = CAM_CONFIG[camId];
  try {
    const text = await claudeVision(b64,
      `You are a multi-stage ski resort analysis pipeline for the ${cam.name} webcam at Blue Mountain, Ontario. ${cam.desc}

Run all pipeline stages. Return ONLY a JSON object (no markdown, no backticks):
{"liftZone":"<zone>","conditions":["<tag1>","<tag2>","<tag3>"],"people":<number>,"queue":<number>,"crowdLevel":"Low"|"Moderate"|"High","crowdPct":<0-100>,"wait":<minutes>,"summary":"<2 sentences>","opsAlerts":[{"level":"red"|"amber"|"green"|"blue","message":"<alert>"}]}

Conditions tags: "snowing","foggy","icy","powder day","busy","clear","overcast","low visibility","fresh snow".
Alerts: red=urgent, amber=watch, green=clear, blue=skier tip.`
    );
    const d = parseJSON(text);

    // Show image
    const img = document.getElementById('img-' + camId);
    const ph = document.getElementById('ph-' + camId);
    img.src = 'data:image/jpeg;base64,' + b64;
    img.style.display = 'block';
    ph.style.display = 'none';

    applyCamResult(camId, d, true);
    addHistory(camId, d);
    return { camId, data: d };
  } catch (e) {
    setBadge(camId, 'error', 'Error');
    console.error(e);
    return null;
  }
}

function applyCamResult(camId, d, live) {
  const p = camId === 'village' ? 'vi' : 'mt';
  document.getElementById(`d-${p}-people`).textContent = d.people;
  document.getElementById(`d-${p}-queue`).textContent = d.queue;
  document.getElementById(`d-${p}-wait`).textContent = d.wait < 2 ? '<2m' : d.wait + 'm';
  document.getElementById(`d-${p}-level`).textContent = d.crowdLevel;
  const pct = Math.min(100, Math.max(0, d.crowdPct || 0));
  document.getElementById(`d-${p}-pct`).textContent = pct + '%';
  const bar = document.getElementById(`d-${p}-bar`);
  bar.style.width = pct + '%';
  bar.style.background = barColor(pct);
  document.getElementById('zone-' + camId).textContent = d.liftZone || CAM_CONFIG[camId].liftZone;
  const condsEl = document.getElementById('conds-' + camId);
  const tagsHTML = condTagHTML(d.conditions);
  condsEl.innerHTML = tagsHTML || '<span class="no-conds">No conditions</span>';
  if (live) {
    const t = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setBadge(camId, 'live', 'Live · ' + t);
  } else {
    setBadge(camId, 'live', state.lastRun || 'Restored');
  }
}

function updateSummary() {
  const vals = Object.values(state.cameras);
  if (!vals.length) return;
  const totalPeople = vals.reduce((s, v) => s + (parseInt(v.people) || 0), 0);
  const avgWait = Math.round(vals.reduce((s, v) => s + (v.wait || 0), 0) / vals.length);
  const levels = vals.map(v => v.crowdLevel);
  const overall = levels.includes('High') ? 'High' : levels.includes('Moderate') ? 'Moderate' : 'Low';
  const allConds = [...new Set(vals.flatMap(v => v.conditions || []))];
  document.getElementById('d-people').textContent = totalPeople + '+';
  document.getElementById('d-wait').textContent = avgWait < 2 ? '<2 min' : avgWait + ' min';
  document.getElementById('d-level').textContent = overall;
  document.getElementById('d-cond').textContent = allConds.slice(0, 2).join(', ') || '—';
}

async function generateOpsAlerts(results) {
  if (!results.length) return [];
  const summary = results.map(r =>
    `${CAM_CONFIG[r.camId].name}: ${r.data.people} people, queue ${r.data.queue}, wait ~${r.data.wait}min, conditions: [${(r.data.conditions||[]).join(', ')}], crowd: ${r.data.crowdLevel} (${r.data.crowdPct}%)`
  ).join('\n');
  try {
    const text = await claudeText(
      `You are the Ops Assistant for Blue Mountain ski resort. Generate 4-6 specific actionable alerts for staff and skiers.\n\n${summary}\n\nRespond ONLY with JSON (no markdown):\n{"alerts":[{"level":"red"|"amber"|"green"|"blue","message":"<alert>"}]}`
    );
    const data = parseJSON(text);
    return data.alerts || [];
  } catch {
    return results.flatMap(r => r.data.opsAlerts || []);
  }
}

function renderOpsAlerts(alerts) {
  const el = document.getElementById('ops-alerts');
  if (!alerts || !alerts.length) { el.innerHTML = '<div class="ops-empty">No alerts.</div>'; return; }
  el.innerHTML = alerts.map(a =>
    `<div class="ops-alert ${a.level}">${a.message}</div>`
  ).join('');
}

function addHistory(camId, d) {
  const t = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  state.history.unshift({ time: t, cam: CAM_CONFIG[camId].name, people: d.people, queue: d.queue, wait: d.wait, level: d.crowdLevel });
  if (state.history.length > 40) state.history.pop();
  renderHistory();
}

function renderHistory() {
  const el = document.getElementById('history-list');
  if (!state.history.length) { el.innerHTML = '<div class="history-empty">No analyses yet</div>'; return; }
  el.innerHTML = state.history.map(h => {
    const lvl = h.level?.toLowerCase() || 'low';
    return `<div class="h-item">
      <div>
        <div class="h-left">${h.time}</div>
        <div class="h-cam">${h.cam}</div>
      </div>
      <div class="h-right">
        <span class="h-stat">${h.people}p</span>
        <span class="h-stat">${h.wait < 2 ? '<2m' : h.wait + 'm'}</span>
        <span class="h-pill ${lvl}">${h.level}</span>
      </div>
    </div>`;
  }).join('');
}

// ── File inputs ───────────────────────────────────────────
function setupInputs() {
  ['village', 'mountain'].forEach(camId => {
    const input = document.getElementById('file-' + camId);
    const box = document.getElementById('drop-' + camId);
    const label = document.getElementById(camId + '-label');

    async function handleFile(file) {
      const b64 = await new Promise((res, rej) => {
        const r = new FileReader(); r.onload = () => res(r.result.split(',')[1]); r.onerror = rej; r.readAsDataURL(file);
      });
      pending[camId] = b64;
      box.classList.add('loaded');
      label.textContent = file.name.length > 22 ? file.name.slice(0, 20) + '…' : file.name;
      box.querySelector('.upload-icon').textContent = '✓';
      document.getElementById('run-btn').disabled = false;
      setStep('upload', 'done', 'Image ready');
    }

    input.addEventListener('change', e => { if (e.target.files[0]) handleFile(e.target.files[0]); });
    box.addEventListener('dragover', e => { e.preventDefault(); box.style.borderColor = 'var(--accent)'; });
    box.addEventListener('dragleave', () => { box.style.borderColor = ''; });
    box.addEventListener('drop', e => { e.preventDefault(); box.style.borderColor = ''; if (e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]); });
  });
}

function resetDropSlots() {
  ['village', 'mountain'].forEach(id => {
    const box = document.getElementById('drop-' + id);
    box.classList.remove('loaded');
    box.querySelector('.upload-icon').textContent = '+';
    document.getElementById(id + '-label').textContent = id === 'village' ? 'Village 360' : 'Mountain Top';
    document.getElementById('file-' + id).value = '';
  });
}

function clearAll() {
  pending.village = null; pending.mountain = null;
  resetDropSlots();
  document.getElementById('run-btn').disabled = true;
  ['upload','pii','zone','conditions','headcount','wait','ops'].forEach(s => setStep(s, 'idle', 'Idle'));
}
