const express = require('express');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');

const app = express();
const db = new DatabaseSync(path.join(__dirname, 'rychly-pocitar.db'));
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: '30kb' }));
app.use(express.static(path.join(__dirname, 'public')));

db.exec(`
  CREATE TABLE IF NOT EXISTS players (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nickname TEXT NOT NULL COLLATE NOCASE UNIQUE,
    best_score INTEGER NOT NULL DEFAULT 0,
    total_score INTEGER NOT NULL DEFAULT 0,
    level_scores TEXT NOT NULL DEFAULT '[]',
    level_best_scores TEXT NOT NULL DEFAULT '[0,0,0,0,0,0,0,0,0,0]',
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  )
`);

// Safe migration for databases created by earlier versions.
const cols = db.prepare('PRAGMA table_info(players)').all().map((c) => c.name);
if (!cols.includes('level_best_scores')) {
  db.exec("ALTER TABLE players ADD COLUMN level_best_scores TEXT NOT NULL DEFAULT '[0,0,0,0,0,0,0,0,0,0]'");
}
if (!cols.includes('total_score')) {
  db.exec('ALTER TABLE players ADD COLUMN total_score INTEGER NOT NULL DEFAULT 0');
}

function parseLevelBest(raw) {
  try {
    const parsed = JSON.parse(raw || '[0,0,0,0,0,0,0,0,0,0]');
    if (!Array.isArray(parsed)) return Array(10).fill(0);
    return Array.from({ length: 10 }, (_, idx) => {
      const val = Number(parsed[idx]);
      return Number.isFinite(val) && val > 0 ? Math.min(5000, Math.round(val)) : 0;
    });
  } catch {
    return Array(10).fill(0);
  }
}

function syncPlayerTotal(playerRow) {
  const bestArr = parseLevelBest(playerRow.level_best_scores);
  const sumOfLevels = bestArr.reduce((acc, v) => acc + v, 0);
  const legacyBest = Number(playerRow.best_score) || 0;
  const computedTotal = Math.max(sumOfLevels, legacyBest);
  const nextBest = Math.max(legacyBest, computedTotal);

  db.prepare(`
    UPDATE players
    SET total_score = ?, best_score = ?, level_best_scores = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(computedTotal, nextBest, JSON.stringify(bestArr), playerRow.id);

  return { levelBestScores: bestArr, totalScore: computedTotal, bestScore: nextBest };
}

// Backfill total_score on startup for existing rows.
const existingPlayers = db.prepare('SELECT * FROM players').all();
for (const row of existingPlayers) {
  syncPlayerTotal(row);
}

const validNick = (n) => typeof n === 'string' && /^[\p{L}\p{N}_ -]{2,16}$/u.test(n.trim());

app.post('/api/register', (req, res) => {
  const nickname = typeof req.body.nickname === 'string' ? req.body.nickname.trim() : '';
  if (!validNick(nickname)) {
    return res.status(400).json({ error: 'Prezývka musí mať 2 až 16 znakov.' });
  }

  let player = db.prepare('SELECT * FROM players WHERE nickname = ? COLLATE NOCASE').get(nickname);
  if (player) {
    const synced = syncPlayerTotal(player);
    return res.json({
      ok: true,
      exists: true,
      nickname: player.nickname,
      totalScore: synced.totalScore,
      levelBestScores: synced.levelBestScores
    });
  }

  try {
    db.prepare('INSERT INTO players(nickname, best_score, total_score) VALUES(?, 0, 0)').run(nickname);
  } catch {
    return res.status(409).json({ error: 'Táto prezývka už existuje.' });
  }

  return res.json({
    ok: true,
    exists: false,
    nickname,
    totalScore: 0,
    levelBestScores: Array(10).fill(0)
  });
});

app.post('/api/level-best', (req, res) => {
  const nickname = typeof req.body.nickname === 'string' ? req.body.nickname.trim() : '';
  const level = req.body.level;
  const score = req.body.score;

  if (
    !validNick(nickname) ||
    !Number.isInteger(level) ||
    level < 1 ||
    level > 10 ||
    !Number.isInteger(score) ||
    score < 0 ||
    score > 5000
  ) {
    return res.status(400).json({ error: 'Neplatné skóre levelu.' });
  }

  const p = db.prepare('SELECT * FROM players WHERE nickname = ? COLLATE NOCASE').get(nickname);
  if (!p) {
    return res.status(404).json({ error: 'Hráč neexistuje.' });
  }

  const prevTotal = Number(p.total_score) || 0;
  const best = parseLevelBest(p.level_best_scores);
  const oldBest = best[level - 1] || 0;
  const newLevelBest = Math.max(oldBest, score);
  best[level - 1] = newLevelBest;

  const newTotal = Math.max(prevTotal, best.reduce((a, b) => a + b, 0));
  const nextBest = Math.max(Number(p.best_score) || 0, newTotal);

  db.prepare(`
    UPDATE players
    SET level_best_scores = ?, total_score = ?, best_score = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(JSON.stringify(best), newTotal, nextBest, p.id);

  return res.json({
    ok: true,
    bestScore: newLevelBest,
    totalScore: newTotal,
    levelBestScores: best,
    newRecord: score > oldBest,
    newTotalRecord: newTotal > prevTotal
  });
});

app.post('/api/results', (req, res) => {
  const nickname = typeof req.body.nickname === 'string' ? req.body.nickname.trim() : '';
  const scores = req.body.levelScores;

  if (
    !validNick(nickname) ||
    !Array.isArray(scores) ||
    scores.length !== 10 ||
    !scores.every((n) => Number.isInteger(n) && n >= 0 && n <= 5000)
  ) {
    return res.status(400).json({ error: 'Neplatné údaje výsledku.' });
  }

  const p = db.prepare('SELECT * FROM players WHERE nickname = ? COLLATE NOCASE').get(nickname);
  if (!p) {
    return res.status(404).json({ error: 'Hráč nie je zaregistrovaný.' });
  }

  const prevTotal = Number(p.total_score) || 0;
  const runTotal = scores.reduce((a, b) => a + b, 0);
  const best = parseLevelBest(p.level_best_scores);
  for (let i = 0; i < 10; i++) {
    best[i] = Math.max(best[i] || 0, scores[i]);
  }

  const sumLevels = best.reduce((a, b) => a + b, 0);
  const updatedTotal = Math.max(prevTotal, sumLevels, runTotal);
  const isNew = updatedTotal > prevTotal;

  db.prepare(`
    UPDATE players
    SET best_score = ?, total_score = ?, level_scores = ?, level_best_scores = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(updatedTotal, updatedTotal, JSON.stringify(scores), JSON.stringify(best), p.id);

  return res.json({
    ok: true,
    runTotal,
    totalScore: updatedTotal,
    bestScore: updatedTotal,
    levelBestScores: best,
    newRecord: isNew
  });
});

app.get('/api/leaderboard', (req, res) => {
  const rows = db.prepare(`
    SELECT
      nickname,
      total_score AS totalScore,
      best_score AS bestScore,
      level_best_scores AS levelBestScores
    FROM players
    ORDER BY total_score DESC, best_score DESC, nickname COLLATE NOCASE
    LIMIT 50
  `).all();

  res.json(
    rows.map((r) => {
      const levelBestScores = parseLevelBest(r.levelBestScores);
      const computed = Math.max(Number(r.totalScore) || 0, Number(r.bestScore) || 0, levelBestScores.reduce((a, b) => a + b, 0));
      return {
        nickname: r.nickname,
        totalScore: computed,
        bestScore: computed,
        levelBestScores
      };
    })
  );
});

app.get('/api/player/:nickname', (req, res) => {
  const p = db.prepare('SELECT * FROM players WHERE nickname = ? COLLATE NOCASE').get(req.params.nickname);
  if (!p) {
    return res.status(404).json({ error: 'Hráč sa nenašiel.' });
  }
  const synced = syncPlayerTotal(p);
  res.json({
    nickname: p.nickname,
    totalScore: synced.totalScore,
    bestScore: synced.bestScore,
    levelBestScores: synced.levelBestScores
  });
});

app.listen(PORT, () => console.log(`Rýchly počtár v6 beží na porte ${PORT}`));