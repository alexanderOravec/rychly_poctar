const $ = (id) => document.getElementById(id);

const TIME_MS = 15000;
const POINTS = 1000;
const PER_LEVEL = 5;
const SAVE_KEY = 'rychly-pocitar-active-v5';

const levelNames = [
  'Sčítanie jednociferných čísel',
  'Odčítanie jednociferných čísel',
  'Sčítanie a odčítanie do 50',
  'Násobenie do 10',
  'Delenie do 100',
  'Desatinné čísla do 50',
  'Príklady so zátvorkami',
  'Príklady s negatívnymi číslami',
  'Mocniny a odmocniny',
  'Všetko dokopy (3+ čísla)'
];

let nickname = '';
let levelIndex = 0;
let questionIndex = 0;
let usedQuestions = new Set();
let levelQuestionScores = [];
let allLevelScores = Array(10).fill(null);
let question = null;
let deadline = 0;
let timer = null;
let transitionTimer = null;
let locked = false;
let levelBest = Array(10).fill(0);
let playerTotalScore = 0;
let savedRun = null;

const rand = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;
const pick = (a) => a[rand(0, a.length - 1)];
const fmt = (n) => (Number.isInteger(n) ? String(n) : String(Number(n.toFixed(2))).replace('.', ','));
const make = (text, answer) => ({
  text,
  answer: Number(typeof answer === 'number' ? answer.toFixed(4) : answer)
});

function basic(level) {
  let a, b, op;
  if (level === 0) {
    a = rand(1, 9);
    b = rand(1, 9);
    return make(`${a} + ${b}`, a + b);
  }
  if (level === 1) {
    a = rand(1, 9);
    b = rand(1, a);
    return make(`${a} − ${b}`, a - b);
  }
  if (level === 2) {
    a = rand(10, 50);
    b = rand(10, 50);
    op = Math.random() < 0.5 ? '+' : '−';
    if (op === '−' && b > a) [a, b] = [b, a];
    return make(`${a} ${op} ${b}`, op === '+' ? a + b : a - b);
  }
  if (level === 3) {
    a = rand(1, 10);
    b = rand(1, 10);
    return make(`${a} × ${b}`, a * b);
  }
  if (level === 4) {
    b = rand(1, 10);
    const q = rand(1, 10);
    return make(`${b * q} ÷ ${b}`, q);
  }
  if (level === 5) {
    a = rand(1, 500) / 10;
    b = rand(1, 500) / 10;
    op = Math.random() < 0.5 ? '+' : '−';
    if (op === '−' && b > a) [a, b] = [b, a];
    return make(`${fmt(a)} ${op} ${fmt(b)}`, op === '+' ? a + b : a - b);
  }
  if (level === 6) {
    const kind = rand(0, 5);
    if (kind === 0) {
      a = rand(1, 9);
      b = rand(1, 9);
      const c = rand(1, 9);
      return make(`(${a} + ${b}) × ${c}`, (a + b) * c);
    }
    if (kind === 1) {
      a = rand(2, 9);
      b = rand(1, a);
      const c = rand(1, 9);
      return make(`${c} × (${a} − ${b})`, c * (a - b));
    }
    if (kind === 2) {
      a = rand(1, 10);
      b = rand(1, 10);
      const c = rand(1, 10);
      return make(`(${a} × ${b}) + ${c}`, a * b + c);
    }
    if (kind === 3) {
      b = rand(1, 9);
      const q = rand(1, 9);
      const c = rand(1, 9);
      return make(`(${b * q} ÷ ${b}) + ${c}`, q + c);
    }
    if (kind === 4) {
      a = rand(1, 300) / 10;
      b = rand(1, 300) / 10;
      return make(`(${fmt(a)} + ${fmt(b)})`, a + b);
    }
    a = rand(1, 300) / 10;
    b = rand(1, 300) / 10;
    if (b > a) [a, b] = [b, a];
    return make(`(${fmt(a)} − ${fmt(b)})`, a - b);
  }
  if (level === 7) {
    const kind = rand(0, 4);
    a = rand(-12, 12);
    b = rand(-12, 12);
    if (kind === 0) return make(`${a} + (${b})`, a + b);
    if (kind === 1) return make(`${a} − (${b})`, a - b);
    if (kind === 2) return make(`(${a}) × (${b})`, a * b);
    if (kind === 3) {
      b = rand(1, 10);
      const q = rand(1, 10);
      const sign = Math.random() < 0.5 ? -1 : 1;
      return make(`${sign * b * q} ÷ (${b})`, sign * q);
    }
    const c = rand(1, 9);
    return make(`(${a} + ${b}) × (${c})`, (a + b) * c);
  }
  if (level === 8) {
    a = rand(1, 10);
    return Math.random() < 0.5 ? make(`${a}²`, a * a) : make(`√${a * a}`, a);
  }
  return hardLevel10();
}

// Level 10: always >= 3 numbers and diverse operators/symbols (+, −, ×, ÷, (), negatives, decimals, ², √).
function hardLevel10() {
  const variant = rand(0, 6);

  if (variant === 0) {
    // 3 numbers: (x²) + y − z  or  (x²) − y + z
    const base = rand(2, 9);
    const y = rand(1, 12);
    const z = rand(1, 12);
    const sq = base * base;
    if (Math.random() < 0.5) {
      return make(`${base}² + ${y} − ${z}`, sq + y - z);
    }
    return make(`${base}² − (${y} + ${z})`, sq - (y + z));
  }

  if (variant === 1) {
    // 3 numbers with root & multiplication: √(s) × m − d
    const r = rand(2, 9);
    const m = rand(2, 6);
    const d = rand(1, 15);
    return make(`√${r * r} × ${m} − ${d}`, r * m - d);
  }

  if (variant === 2) {
    // 3 numbers with division, parentheses & negative sign: (div ÷ d) + (neg)
    const d = rand(2, 8);
    const q = rand(2, 8);
    const neg = -rand(1, 12);
    return make(`(${d * q} ÷ ${d}) + (${neg})`, q + neg);
  }

  if (variant === 3) {
    // 4 numbers: (a + b) × c − d
    const a = rand(-8, 8);
    const b = rand(1, 8);
    const c = rand(2, 5);
    const d = rand(1, 12);
    return make(`(${a} + ${b}) × ${c} − ${d}`, (a + b) * c - d);
  }

  if (variant === 4) {
    // 3 numbers with decimals & addition/subtraction: dec1 + dec2 − dec3
    const dec1 = rand(5, 180) / 10;
    const dec2 = rand(5, 140) / 10;
    const dec3 = rand(5, 100) / 10;
    return make(`${fmt(dec1)} + ${fmt(dec2)} − ${fmt(dec3)}`, dec1 + dec2 - dec3);
  }

  if (variant === 5) {
    // 4 numbers mixing power, root, subtraction & division: a² + √b − (c ÷ d)
    const a = rand(2, 7);
    const rootVal = rand(2, 8);
    const d = rand(2, 6);
    const q = rand(1, 5);
    return make(`${a}² + √${rootVal * rootVal} − (${d * q} ÷ ${d})`, a * a + rootVal - q);
  }

  // variant === 6: 3 numbers with negative factor & brackets: (−a) × (b − c) + d
  const negA = -rand(2, 6);
  const b = rand(2, 9);
  const c = rand(1, b - 1);
  const d = rand(1, 14);
  return make(`(${negA}) × (${b} − ${c}) + ${d}`, negA * (b - c) + d);
}

function createQuestion() {
  return levelIndex === 9 ? hardLevel10() : basic(levelIndex);
}

function show(id) {
  ['home-screen', 'game-screen', 'level-screen', 'end-screen'].forEach((x) => {
    $(x).classList.toggle('hidden', x !== id);
  });
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));
}

function updateTotalBadge() {
  const badge = $('player-total-badge');
  if (badge) {
    badge.textContent = `Celkové skóre: ${Number(playerTotalScore || 0).toLocaleString('sk-SK')} bodov`;
  }
}

function saveRun() {
  if (!nickname) return;
  const data = {
    nickname,
    levelIndex,
    questionIndex,
    levelQuestionScores,
    allLevelScores,
    question,
    remaining: Math.max(0, deadline - Date.now()),
    screen: $('game-screen').classList.contains('hidden') ? 'level' : 'game',
    usedQuestions: [...usedQuestions]
  };
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {}
}

function clearSaved() {
  localStorage.removeItem(SAVE_KEY);
  savedRun = null;
  updateResumeButton();
}

function updateResumeButton() {
  const raw = localStorage.getItem(SAVE_KEY);
  let d = null;
  try {
    d = raw ? JSON.parse(raw) : null;
  } catch {}
  savedRun = d;
  $('resume-btn').classList.toggle(
    'hidden',
    !d || d.nickname.toLowerCase() !== $('nickname').value.trim().toLowerCase()
  );
}

async function loadBoards() {
  try {
    const r = await fetch('/api/leaderboard');
    if (!r.ok) throw new Error();
    const rows = await r.json();
    const html = rows.length
      ? rows
          .map((p, i) => {
            const total = Number(p.totalScore ?? p.bestScore ?? 0);
            return `<tr><td>${i + 1}</td><td>${escapeHtml(p.nickname)}</td><td>${total.toLocaleString('sk-SK')}</td></tr>`;
          })
          .join('')
      : '<tr><td colspan="3">Zatiaľ bez výsledkov.</td></tr>';

    for (const id of ['home-leaderboard', 'end-leaderboard']) {
      $(id).innerHTML = html;
    }
  } catch {
    $('home-leaderboard').innerHTML = '<tr><td colspan="3">Rebríček sa nepodarilo načítať.</td></tr>';
  }
}

async function loadPlayer() {
  const r = await fetch('/api/player/' + encodeURIComponent(nickname));
  if (r.ok) {
    const p = await r.json();
    levelBest = Array.isArray(p.levelBestScores) ? p.levelBestScores : Array(10).fill(0);
    playerTotalScore = Number(p.totalScore ?? p.bestScore ?? 0);
    updateTotalBadge();
  }
}

function renderLevelPicker() {
  const grid = $('level-options');
  grid.innerHTML = '';
  updateTotalBadge();

  levelNames.forEach((name, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'level-option';
    b.innerHTML = `<span>LEVEL ${i + 1}</span><strong>${escapeHtml(name)}</strong><small>Rekord: ${(levelBest[i] || 0).toLocaleString('sk-SK')} bodov</small>`;
    b.addEventListener('click', () => startLevel(i));
    grid.appendChild(b);
  });

  $('level-picker').classList.remove('hidden');
}

async function login() {
  const n = $('nickname').value.trim();
  if (!/^[\p{L}\p{N}_ -]{2,16}$/u.test(n)) {
    $('login-message').textContent = 'Prezývka musí mať 2 až 16 znakov.';
    return;
  }

  try {
    const r = await fetch('/api/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nickname: n })
    });
    const d = await r.json();
    if (!r.ok) throw new Error(d.error || 'Chyba pri prihlásení.');

    nickname = d.nickname;
    if (Array.isArray(d.levelBestScores)) {
      levelBest = d.levelBestScores;
    }
    if (typeof d.totalScore === 'number') {
      playerTotalScore = d.totalScore;
    }
    await loadPlayer();

    $('login-message').textContent = d.exists
      ? 'Prihlásený existujúci hráč.'
      : 'Hráč bol zaregistrovaný.';
    renderLevelPicker();
    updateResumeButton();
    await loadBoards();
  } catch (e) {
    $('login-message').textContent = e.message;
  }
}

function startLevel(i) {
  clearSaved();
  nickname = nickname || $('nickname').value.trim();
  levelIndex = i;
  questionIndex = 0;
  usedQuestions = new Set();
  levelQuestionScores = [];
  allLevelScores = Array(10).fill(null);
  locked = false;
  beginQuestion();
}

function resumeGame() {
  const d = savedRun;
  if (!d) return;
  nickname = d.nickname;
  levelIndex = d.levelIndex;
  questionIndex = d.questionIndex;
  levelQuestionScores = d.levelQuestionScores || [];
  allLevelScores = d.allLevelScores || Array(10).fill(null);
  usedQuestions = new Set(d.usedQuestions || []);
  question = d.question;
  locked = false;

  if (d.screen === 'level') {
    finishLevel(false);
    return;
  }

  show('game-screen');
  $('level-label').textContent = `LEVEL ${levelIndex + 1} / 10`;
  $('operation-name').textContent = levelNames[levelIndex];
  $('player-label').textContent = nickname;
  showQuestion(Math.max(0, d.remaining || TIME_MS));
}

function beginQuestion() {
  if (questionIndex >= PER_LEVEL) {
    finishLevel();
    return;
  }
  question = createQuestion();
  let attempts = 0;
  while (usedQuestions.has(question.text) && attempts++ < 30) {
    question = createQuestion();
  }
  usedQuestions.add(question.text);

  show('game-screen');
  $('level-label').textContent = `LEVEL ${levelIndex + 1} / 10`;
  $('operation-name').textContent = levelNames[levelIndex];
  $('player-label').textContent = nickname;
  showQuestion(TIME_MS);
}

function updateLiveLevelScore() {
  const sum = levelQuestionScores.reduce((a, b) => a + (b || 0), 0);
  $('level-live-score').textContent = `Skóre levelu: ${sum.toLocaleString('sk-SK')}`;
}

function updateClearButtonState() {
  const btn = $('clear-answer-btn');
  if (!btn) return;
  btn.classList.toggle('has-value', $('answer').value.length > 0);
}

function showQuestion(remaining) {
  locked = false;
  clearInterval(timer);
  clearTimeout(transitionTimer);

  $('question-label').textContent = `Príklad ${questionIndex + 1} / ${PER_LEVEL}`;
  $('question').textContent = question.text + ' = ?';
  $('feedback').textContent = '';
  $('feedback').className = '';
  $('question-score').textContent = 'Skóre príkladu: 1 000';
  updateLiveLevelScore();

  $('answer').value = '';
  updateClearButtonState();

  deadline = Date.now() + remaining;
  updateTimer();
  timer = setInterval(updateTimer, 50);
  saveRun();
  $('answer').focus();
}

function currentScore() {
  return Math.max(0, Math.min(POINTS, Math.floor((deadline - Date.now()) / 15)));
}

function updateTimer() {
  const left = Math.max(0, deadline - Date.now());
  $('timer').textContent = (left / 1000).toFixed(2) + ' s';
  $('timer-fill').style.width = (left / TIME_MS) * 100 + '%';
  $('question-score').textContent = `Skóre príkladu: ${Math.max(0, Math.floor(left / 15)).toLocaleString('sk-SK')}`;
  if (left <= 0) {
    recordQuestion(0, 'Čas vypršal. Za tento príklad máš 0 bodov.');
  }
}

function recordQuestion(score, message) {
  if (locked) return;
  locked = true;
  clearInterval(timer);
  timer = null;

  levelQuestionScores[questionIndex] = score;
  $('feedback').textContent = message;
  $('feedback').className = score > 0 ? 'good' : 'bad';
  $('question-score').textContent = `Skóre príkladu: ${score.toLocaleString('sk-SK')}`;
  updateLiveLevelScore();
  saveRun();

  transitionTimer = setTimeout(() => {
    questionIndex++;
    if (questionIndex >= PER_LEVEL) {
      finishLevel();
    } else {
      beginQuestion();
    }
  }, 650);
}

function answer(e) {
  e.preventDefault();
  if (locked || !question) return;
  const raw = $('answer').value.trim();
  if (!raw) return;
  const normalized = raw.replace(/\s+/g, '').replace(',', '.').replace('−', '-');
  const val = Number(normalized);
  if (Number.isFinite(val) && Math.abs(val - question.answer) < 1e-4) {
    recordQuestion(currentScore(), 'Správne!');
  } else {
    recordQuestion(0, `Nesprávne. Správna odpoveď: ${fmt(question.answer)}. Za tento príklad máš 0 bodov.`);
  }
}

async function finishLevel(save = true) {
  clearInterval(timer);
  clearTimeout(transitionTimer);
  timer = null;
  locked = true;

  const total = levelQuestionScores.reduce((a, b) => a + (b || 0), 0);
  allLevelScores[levelIndex] = total;

  $('level-title').textContent = `Level ${levelIndex + 1} dokončený!`;
  $('level-total').textContent = `Získal si ${total.toLocaleString('sk-SK')} z 5 000 bodov.`;
  $('question-results').innerHTML = levelQuestionScores
    .map((s, i) => `<div class="score-card">Príklad ${i + 1}<strong>${(s || 0).toLocaleString('sk-SK')} bodov</strong></div>`)
    .join('');
  $('next-btn').textContent = levelIndex === 9 ? 'Dokončiť hru' : 'Pokračovať na ďalší level →';

  show('level-screen');
  saveRun();

  let best = levelBest[levelIndex] || 0;
  $('level-best-label').textContent = `Tvoje najvyššie skóre: ${best.toLocaleString('sk-SK')} bodov.`;
  $('level-total-saved-label').textContent = `Aktuálne celkové skóre: ${Number(playerTotalScore || 0).toLocaleString('sk-SK')} bodov.`;

  if (save && nickname) {
    try {
      const r = await fetch('/api/level-best', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nickname, level: levelIndex + 1, score: total })
      });
      const d = await r.json();
      if (r.ok) {
        best = d.bestScore;
        levelBest[levelIndex] = best;
        if (Array.isArray(d.levelBestScores)) {
          levelBest = d.levelBestScores;
        }
        if (typeof d.totalScore === 'number') {
          playerTotalScore = d.totalScore;
        }
        updateTotalBadge();
        renderLevelPicker();
        $('level-best-label').textContent = `Tvoje najvyššie skóre: ${best.toLocaleString('sk-SK')} bodov.`;
        $('level-total-saved-label').textContent = `Uložené celkové skóre: ${Number(playerTotalScore).toLocaleString('sk-SK')} bodov.`;
        await loadBoards();
      }
    } catch {
      $('level-best-label').textContent += ' (Skóre sa nepodarilo zosynchronizovať.)';
    }
  }

  saveRun();
}

async function finishGame() {
  const completed = allLevelScores.every((x) => Number.isInteger(x));
  const total = allLevelScores.reduce((a, b) => a + (b || 0), 0);

  $('final-message').textContent = completed
    ? `${nickname}, tvoje skóre je ${total.toLocaleString('sk-SK')} z 50 000 bodov.`
    : 'Dokončil si hranie, ale keďže si nezačal od levelu 1 alebo si niektoré levely preskočil, výsledok sa nezapočíta do globálneho rebríčka.';

  $('final-scores').innerHTML = allLevelScores
    .map(
      (s, i) =>
        `<div class="score-card">Level ${i + 1}<strong>${s === null ? 'Neodohraný' : s.toLocaleString('sk-SK') + ' bodov'}</strong></div>`
    )
    .join('');

  show('end-screen');

  if (completed && nickname) {
    try {
      const r = await fetch('/api/results', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nickname, levelScores: allLevelScores })
      });
      const d = await r.json();
      if (r.ok) {
        if (typeof d.totalScore === 'number') {
          playerTotalScore = d.totalScore;
          updateTotalBadge();
        }
        $('final-message').textContent += d.newRecord
          ? ' Nový osobný rekord!'
          : ` Tvoj najlepší výsledok zostáva ${Number(d.bestScore).toLocaleString('sk-SK')} bodov.`;
      }
    } catch {
      $('final-message').textContent += ' Výsledok sa nepodarilo uložiť.';
    }
  }

  clearSaved();
  await loadBoards();
}

function goHome() {
  clearTimeout(transitionTimer);
  clearInterval(timer);
  timer = null;
  saveRun();
  show('home-screen');
  if (nickname) {
    renderLevelPicker();
  }
  updateResumeButton();
  loadBoards();
}

document.querySelectorAll('.tab').forEach((btn) =>
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('active', b === btn));
    document.querySelectorAll('.tab-content').forEach((c) => c.classList.toggle('hidden', c.id !== btn.dataset.tab));
    if (btn.dataset.tab === 'leaderboard-tab') loadBoards();
  })
);

$('start-btn').addEventListener('click', login);
$('nickname').addEventListener('input', updateResumeButton);
$('resume-btn').addEventListener('click', resumeGame);
$('answer').addEventListener('input', updateClearButtonState);
$('clear-answer-btn').addEventListener('click', () => {
  $('answer').value = '';
  updateClearButtonState();
  $('answer').focus();
});
$('answer-form').addEventListener('submit', answer);
$('game-home-btn').addEventListener('click', goHome);
$('level-home-btn').addEventListener('click', goHome);
$('repeat-btn').addEventListener('click', () => {
  questionIndex = 0;
  usedQuestions = new Set();
  levelQuestionScores = [];
  beginQuestion();
});
$('next-btn').addEventListener('click', () => {
  if (levelIndex === 9) finishGame();
  else {
    levelIndex++;
    questionIndex = 0;
    usedQuestions = new Set();
    levelQuestionScores = [];
    beginQuestion();
  }
});
$('end-home-btn').addEventListener('click', () => {
  show('home-screen');
  if (nickname) renderLevelPicker();
  loadBoards();
});

window.addEventListener('beforeunload', saveRun);
setInterval(() => {
  if (!$('game-screen').classList.contains('hidden') && !locked) saveRun();
}, 300);

updateResumeButton();
if (savedRun && savedRun.nickname) {
  $('nickname').value = savedRun.nickname;
  updateResumeButton();
}
loadBoards();