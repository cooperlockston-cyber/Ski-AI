// ─── SKI AI · PUBLIC PAGE JS ─────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
  generateSnowflakes();
  loadPublicData();
});

function generateSnowflakes() {
  const wrap = document.getElementById('snowflakes');
  for (let i = 0; i < 40; i++) {
    const sf = document.createElement('div');
    sf.className = 'snowflake';
    sf.style.left = Math.random() * 100 + '%';
    sf.style.width = sf.style.height = (Math.random() * 3 + 1) + 'px';
    sf.style.animationDuration = (Math.random() * 8 + 6) + 's';
    sf.style.animationDelay = (Math.random() * 8) + 's';
    sf.style.opacity = Math.random() * 0.5 + 0.1;
    wrap.appendChild(sf);
  }
}

function loadPublicData() {
  const state = SkiAI.load();
  if (!state || !state.lastRun) {
    setNoData();
    return;
  }

  document.getElementById('last-updated').textContent = 'Updated ' + state.lastRun;

  if (state.cameras.village) renderPublicCard('village', state.cameras.village);
  if (state.cameras.mountain) renderPublicCard('mountain', state.cameras.mountain);
  renderOverallVerdict(state);
}

function renderPublicCard(camId, d) {
  const p = camId === 'village' ? 'vi' : 'mt';
  const card = document.getElementById('card-' + camId);

  // Wait number
  const waitEl = document.getElementById(`pub-${p}-wait`);
  waitEl.textContent = d.wait < 2 ? '<2' : d.wait;

  // Crowd bar
  const pct = Math.min(100, Math.max(0, d.crowdPct || 0));
  const bar = document.getElementById(`pub-${p}-bar`);
  bar.style.width = pct + '%';
  bar.style.background = pct < 40 ? '#2ecc7a' : pct < 70 ? '#f0a030' : '#e84040';

  // Crowd label
  const lvl = document.getElementById(`pub-${p}-level`);
  lvl.textContent = d.crowdLevel;
  lvl.className = 'crowd-label ' + (d.crowdLevel || '').toLowerCase();

  // Stats
  document.getElementById(`pub-${p}-people`).textContent = d.people;
  document.getElementById(`pub-${p}-queue`).textContent = d.queue;

  // Conditions
  document.getElementById(`pub-${p}-conds`).innerHTML = condTagHTML(d.conditions);

  // Verdict
  document.getElementById(`pub-${p}-verdict`).textContent = d.summary || '';

  // Card border color
  const lvlLow = (d.crowdLevel || '').toLowerCase();
  card.classList.remove('crowd-high', 'crowd-moderate', 'crowd-low');
  card.classList.add('crowd-' + lvlLow);
}

function renderOverallVerdict(state) {
  const vals = Object.values(state.cameras || {});
  if (!vals.length) { setNoData(); return; }

  const levels = vals.map(v => v.crowdLevel);
  const overall = levels.includes('High') ? 'High' : levels.includes('Moderate') ? 'Moderate' : 'Low';
  const avgWait = Math.round(vals.reduce((s, v) => s + (v.wait || 0), 0) / vals.length);

  const icon = document.getElementById('verdict-icon');
  const headline = document.getElementById('verdict-headline');
  const sub = document.getElementById('verdict-sub');
  const verdict = document.getElementById('overall-verdict');

  if (overall === 'High') {
    icon.textContent = '🔴';
    headline.textContent = 'Very busy — expect long queues';
    sub.textContent = `Village base queue is heavy with ~${avgWait} min wait. Try Orchard or South base if possible.`;
    verdict.style.borderColor = 'rgba(232,64,64,0.3)';
  } else if (overall === 'Moderate') {
    icon.textContent = '🟡';
    headline.textContent = 'Moderate crowds — plan accordingly';
    sub.textContent = `Around ${avgWait} min wait at main lifts. Off-peak times will be shorter.`;
    verdict.style.borderColor = 'rgba(240,160,48,0.3)';
  } else {
    icon.textContent = '🟢';
    headline.textContent = 'Good to go — low crowds!';
    sub.textContent = `Under ${avgWait < 2 ? 2 : avgWait} min wait. Great time to head up!`;
    verdict.style.borderColor = 'rgba(46,204,122,0.25)';
  }
}

function setNoData() {
  document.getElementById('last-updated').textContent = 'No data yet';
  document.getElementById('verdict-headline').textContent = 'No live data available';
  document.getElementById('verdict-sub').textContent = 'Open the Ops Dashboard and upload a webcam screenshot to get live analysis.';
}
