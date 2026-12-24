import { get, set, currentUser, setCurrentUser, clearCurrentUser, sessions, setSessions } from './storage.js';
import { register, login, logout, userList } from './auth.js';
import { TARGETS, targetById, scoresFor, scoreValue, isX } from './targets.js';
import { EXERCISES } from './exercises.js';
import { TIPS } from './tips.js';

const app = document.getElementById('app');
const nav = document.getElementById('nav');

let state = { view: 'home', training: null };

function toast(msg) {
  let t = document.getElementById('toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; document.body.appendChild(t); }
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2200);
}

function fmtDate(iso) {
  try { return new Date(iso).toLocaleString('it-IT'); } catch (e) { return iso; }
}

function updateNav() {
  nav.querySelectorAll('.nav-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.view === state.view);
  });
}

function allSessions() { return sessions(); }
function mySessions() {
  const u = currentUser() || 'ospite';
  return allSessions().filter(s => s.user === u);
}
function saveSessions(s) { setSessions(s); }

// ---------- HOME ----------
function homeHTML() {
  const u = currentUser();
  const ms = mySessions();
  const best = ms.length ? Math.max(...ms.map(s => s.total)) : 0;
  const last = ms[0];
  return `
    <section class="card">
      <h2>Benvenuto${u ? ', ' + u : ''} 🏹</h2>
      <p>Allenati al tiro con l'arco: scegli un bersaglio, segna le frecce, consulta esercizi e consigli tecnici.</p>
      <div class="grid grid-3">
        <div class="stat"><div class="num">${ms.length}</div><div class="lbl">Sessioni</div></div>
        <div class="stat"><div class="num">${best}</div><div class="lbl">Punteggio migliore</div></div>
        <div class="stat"><div class="num">${last ? last.avgArrow : '-'}</div><div class="lbl">Media ultima</div></div>
      </div>
      <div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap;">
        <button class="btn" data-action="go-training">Nuovo allenamento</button>
        <button class="btn secondary" data-action="go-exercises">Esercizi</button>
        <button class="btn secondary" data-action="go-tips">Consigli</button>
      </div>
    </section>
    <section class="card">
      <h3>Bersagli disponibili</h3>
      ${TARGETS.map(t => `<div class="session-row"><div><strong>${t.name}</strong><br><small style="color:var(--muted)">${t.desc}</small></div></div>`).join('')}
    </section>
  `;
}

// ---------- TRAINING ----------
function trainingHTML() {
  if (!state.training) return trainingSetupHTML();
  const t = state.training;
  const target = targetById(t.targetId);
  const totalSoFar = t.ends.flat().reduce((s,l)=>s+scoreValue(t.targetId,l),0)
    + t.currentArrows.reduce((s,l)=>s+scoreValue(t.targetId,l),0);
  const endNum = t.currentEnd + 1;
  const done = t.ends.length;
  const progress = `${done}/${t.endsTotal} volée completate`;
  const scoreLabels = scoresFor(t.targetId);
  return `
    <section class="card">
      <h2>${target.name}</h2>
      <p style="color:var(--muted)">${progress} · Freccia ${t.currentArrows.length + 1} di ${t.arrowsPerEnd}</p>
      <div class="stat" style="margin:8px 0;"><div class="num">${totalSoFar}</div><div class="lbl">Totale parziale</div></div>
      ${t.currentArrows.length ? `
        <div><strong>Volée ${endNum}:</strong></div>
        <div class="arrow-list">${t.currentArrows.map(l=>`<span class="arrow-chip">${l}</span>`).join('')}</div>
      ` : '<p style="color:var(--muted)">Nessuna freccia in questa volée.</p>'}
      <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:12px;">
        ${scoreLabels.map(l => `<button class="score-btn ${l==='X'?'x':''} ${l==='M'?'miss':''}" data-action="score" data-score="${l}">${l}</button>`).join('')}
      </div>
      <div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap;">
        <button class="btn secondary small" data-action="undo-arrow" ${t.currentArrows.length===0?'disabled':''}>Annulla ultima</button>
        <button class="btn danger small" data-action="abort-training">Interrompi</button>
      </div>
    </section>
    ${t.ends.length ? `
    <section class="card">
      <h3>Volée completate</h3>
      ${t.ends.map((e,i)=>`<div class="session-row"><span>Volée ${i+1}</span><span>${e.join(' ')} = ${e.reduce((s,l)=>s+scoreValue(t.targetId,l),0)}</span></div>`).join('')}
    </section>` : ''}
  `;
}

function trainingSetupHTML() {
  return `
    <section class="card">
      <h2>Nuovo allenamento</h2>
      <div class="field">
        <label for="targetSelect">Bersaglio</label>
        <select id="targetSelect" class="input">
          ${TARGETS.map(t => `<option value="${t.id}">${t.name}</option>`).join('')}
        </select>
      </div>
      <div class="field">
        <label for="arrowsSelect">Frecce per volée</label>
        <select id="arrowsSelect" class="input">
          <option value="3">3</option>
          <option value="6">6</option>
        </select>
      </div>
      <div class="field">
        <label for="endsInput">Numero di volée</label>
        <input id="endsInput" type="number" class="input" value="10" min="1" max="30">
      </div>
      <button class="btn btn-block" data-action="start-training">Inizia</button>
    </section>
  `;
}

function startTraining() {
  const targetId = document.getElementById('targetSelect').value;
  const arrowsPerEnd = parseInt(document.getElementById('arrowsSelect').value, 10);
  const endsTotal = parseInt(document.getElementById('endsInput').value, 10);
  if (!endsTotal || endsTotal < 1) { toast('Inserisci un numero valido di volée.'); return; }
  state.training = { targetId, arrowsPerEnd, endsTotal, ends: [], currentEnd: 0, currentArrows: [] };
  render();
}

function recordScore(label) {
  const t = state.training;
  if (!t) return;
  t.currentArrows.push(label);
  if (t.currentArrows.length >= t.arrowsPerEnd) {
    t.ends.push([...t.currentArrows]);
    t.currentArrows = [];
    t.currentEnd++;
    if (t.currentEnd >= t.endsTotal) {
      finishTraining();
      return;
    }
  }
  render();
}

function undoArrow() {
  const t = state.training;
  if (!t || t.currentArrows.length === 0) return;
  t.currentArrows.pop();
  render();
}

function finishTraining() {
  const t = state.training;
  const sess = saveSessionFrom(t);
  state.training = null;
  state.view = 'history';
  updateNav();
  render();
  toast('Sessione salvata: ' + sess.total + ' punti');
}

function saveSessionFrom(t) {
  const target = targetById(t.targetId);
  const allArrows = [...t.ends.flat()];
  const total = allArrows.reduce((s,l)=>s+scoreValue(t.targetId,l),0);
  const xCount = allArrows.filter(l=>isX(l)).length;
  const avgArrow = allArrows.length ? total / allArrows.length : 0;
  const avgEnd = t.ends.length ? total / t.ends.length : 0;
  const list = allSessions();
  const sess = {
    id: Date.now(),
    user: currentUser() || 'ospite',
    date: new Date().toISOString(),
    targetId: t.targetId,
    targetName: target.name,
    arrowsPerEnd: t.arrowsPerEnd,
    endsTotal: t.endsTotal,
    ends: t.ends,
    total, xCount,
    arrowCount: allArrows.length,
    avgArrow: +avgArrow.toFixed(2),
    avgEnd: +avgEnd.toFixed(2)
  };
  list.unshift(sess);
  saveSessions(list);
  return sess;
}

function abortTraining() {
  if (!confirm('Interrompere l\'allenamento? I dati non salvati andranno persi.')) return;
  state.training = null;
  render();
}

// ---------- EXERCISES ----------
function exercisesHTML() {
  return `
    <section class="card">
      <h2>Esercizi</h2>
      <div class="field">
        <input id="exFilter" class="input" placeholder="Filtra per livello o bersaglio..." />
      </div>
      <div id="exList">
        ${EXERCISES.map(e => `
          <div class="card" style="margin-bottom:8px;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong>${e.title}</strong>
              <span class="chip">${e.level}</span>
            </div>
            <div style="color:var(--muted);font-size:.9rem;">Bersaglio: ${e.target} · ${e.reps}</div>
            <p style="margin:6px 0 0;">${e.desc}</p>
          </div>
        `).join('')}
      </div>
    </section>
  `;
}

// ---------- TIPS ----------
function tipsHTML() {
  const cats = [...new Set(TIPS.map(t=>t.cat))];
  return `
    <section class="card">
      <h2>Consigli tecnici</h2>
      ${cats.map(c => `
        <h3>${c}</h3>
        ${TIPS.filter(t=>t.cat===c).map(t=>`<div class="session-row"><span>${t.text}</span></div>`).join('')}
      `).join('')}
    </section>
  `;
}

// ---------- HISTORY ----------
function historyHTML() {
  const ms = mySessions();
  return `
    <section class="card">
      <h2>Storico punteggi</h2>
      ${ms.length ? `
        <canvas id="chart" width="600" height="200"></canvas>
        <div style="margin-top:12px;">
          ${ms.map(s => `
            <div class="card" style="margin-bottom:8px;">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <strong>${s.targetName}</strong>
                <span class="chip">${fmtDate(s.date)}</span>
              </div>
              <div class="grid grid-3" style="margin-top:8px;">
                <div class="stat"><div class="num">${s.total}</div><div class="lbl">Totale</div></div>
                <div class="stat"><div class="num">${s.xCount}</div><div class="lbl">X</div></div>
                <div class="stat"><div class="num">${s.avgArrow}</div><div class="lbl">Media freccia</div></div>
              </div>
              <details style="margin-top:8px;">
                <summary>Dettagli volée</summary>
                ${s.ends.map((e,i)=>`<div>Volée ${i+1}: ${e.join(' ')} = ${e.reduce((a,l)=>a+scoreValue(s.targetId,l),0)}</div>`).join('')}
              </details>
              <button class="btn danger small" data-action="delete-session" data-id="${s.id}" style="margin-top:8px;">Elimina</button>
            </div>
          `).join('')}
        </div>
        <button class="btn secondary" data-action="clear-history" style="margin-top:8px;">Svuota storico</button>
      ` : '<p class="empty">Nessuna sessione registrata. Inizia un allenamento!</p>'}
    </section>
  `;
}

function drawChart() {
  const canvas = document.getElementById('chart');
  if (!canvas) return;
  const ms = mySessions().slice(0, 10).reverse();
  const ctx = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  ctx.clearRect(0,0,w,h);
  if (ms.length === 0) return;
  const max = Math.max(...ms.map(s=>s.total), 1);
  const barW = w / ms.length;
  ms.forEach((s,i) => {
    const bh = (s.total / max) * (h - 30);
    const x = i * barW + 4;
    ctx.fillStyle = '#2e7d32';
    ctx.fillRect(x, h - bh - 20, barW - 8, bh);
    ctx.fillStyle = '#1f2a1f';
    ctx.font = '10px sans-serif';
    ctx.fillText(s.total, x, h - bh - 24);
  });
}

// ---------- ACCOUNT ----------
function accountHTML() {
  const u = currentUser();
  if (u) {
    return `
      <section class="card">
        <h2>Account</h2>
        <p>Connesso come <strong>${u}</strong>.</p>
        <button class="btn danger" data-action="logout">Esci</button>
      </section>
      <section class="card">
        <h3>Utenti registrati (locale)</h3>
        <p>${userList().map(x=>`<span class="chip">${x}</span>`).join(' ') || 'Nessuno'}</p>
        <p style="color:var(--muted);font-size:.85rem;">I dati restano su questo browser. Le password sono salvate solo come hash (PBKDF2 + salt).</p>
      </section>
    `;
  }
  return `
    <section class="card">
      <h2>Account</h2>
      <p style="color:var(--muted);">Usa un account per tenere separati i punteggi, oppure continua come ospite.</p>
      <div class="grid grid-2">
        <div>
          <h3>Accedi</h3>
          <form id="loginForm">
            <div class="field"><label>Username</label><input name="username" class="input" required></div>
            <div class="field"><label>Password</label><input name="password" type="password" class="input" required></div>
            <button class="btn btn-block" type="submit">Accedi</button>
          </form>
        </div>
        <div>
          <h3>Registrati</h3>
          <form id="registerForm">
            <div class="field"><label>Username</label><input name="username" class="input" required></div>
            <div class="field"><label>Password</label><input name="password" type="password" class="input" required minlength="6"></div>
            <button class="btn btn-block secondary" type="submit">Registrati</button>
          </form>
        </div>
      </div>
    </section>
  `;
}

// ---------- RENDER ----------
function render() {
  switch (state.view) {
    case 'home': app.innerHTML = homeHTML(); break;
    case 'training': app.innerHTML = trainingHTML(); break;
    case 'exercises': app.innerHTML = exercisesHTML(); bindExercises(); break;
    case 'tips': app.innerHTML = tipsHTML(); break;
    case 'history': app.innerHTML = historyHTML(); drawChart(); break;
    case 'account': app.innerHTML = accountHTML(); bindAccount(); break;
    default: app.innerHTML = homeHTML();
  }
}

function bindExercises() {
  const input = document.getElementById('exFilter');
  if (!input) return;
  input.addEventListener('input', () => {
    const q = input.value.toLowerCase();
    const list = document.getElementById('exList');
    const filtered = EXERCISES.filter(e =>
      e.title.toLowerCase().includes(q) || e.level.toLowerCase().includes(q) || e.target.toLowerCase().includes(q));
    list.innerHTML = filtered.map(e => `
      <div class="card" style="margin-bottom:8px;">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <strong>${e.title}</strong><span class="chip">${e.level}</span>
        </div>
        <div style="color:var(--muted);font-size:.9rem;">Bersaglio: ${e.target} · ${e.reps}</div>
        <p style="margin:6px 0 0;">${e.desc}</p>
      </div>
    `).join('') || '<p class="empty">Nessun risultato.</p>';
  });
}

function bindAccount() {
  const lf = document.getElementById('loginForm');
  if (lf) lf.addEventListener('submit', async e => {
    e.preventDefault();
    const fd = new FormData(lf);
    try { await login(fd.get('username'), fd.get('password')); toast('Accesso effettuato'); render(); updateNav(); }
    catch (err) { toast(err.message); }
  });
  const rf = document.getElementById('registerForm');
  if (rf) rf.addEventListener('submit', async e => {
    e.preventDefault();
    const fd = new FormData(rf);
    try { await register(fd.get('username'), fd.get('password')); toast('Registrazione completata'); render(); updateNav(); }
    catch (err) { toast(err.message); }
  });
}

// delegated clicks
app.addEventListener('click', e => {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const a = el.dataset.action;
  switch (a) {
    case 'go-training': state.view = 'training'; state.training = null; updateNav(); render(); break;
    case 'go-exercises': state.view = 'exercises'; updateNav(); render(); break;
    case 'go-tips': state.view = 'tips'; updateNav(); render(); break;
    case 'start-training': startTraining(); break;
    case 'score': recordScore(el.dataset.score); break;
    case 'undo-arrow': undoArrow(); break;
    case 'abort-training': abortTraining(); break;
    case 'delete-session': {
      const id = Number(el.dataset.id);
      const list = allSessions().filter(s => s.id !== id);
      saveSessions(list);
      render();
      toast('Sessione eliminata');
      break;
    }
    case 'clear-history': {
      if (!confirm('Svuotare tutto lo storico?')) return;
      const u = currentUser() || 'ospite';
      saveSessions(allSessions().filter(s => s.user !== u));
      render();
      toast('Storico svuotato');
      break;
    }
    case 'logout': logout(); state.view = 'account'; updateNav(); render(); toast('Disconnesso'); break;
  }
});

// menu toggle
const menuBtn = document.getElementById('menuBtn');
menuBtn.addEventListener('click', () => nav.classList.toggle('open'));

// nav clicks
nav.addEventListener('click', e => {
  const btn = e.target.closest('.nav-btn');
  if (!btn) return;
  state.view = btn.dataset.view;
  if (state.view !== 'training') state.training = null;
  updateNav();
  render();
});

// init
updateNav();
render();
