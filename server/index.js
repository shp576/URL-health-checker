const express = require('express');
const cors = require('cors');
const axios = require('axios');
const sqlite3 = require('sqlite3');
const { open } = require('sqlite');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 4000;
const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'url-health.db');
const CLIENT_DIST_PATH = path.join(__dirname, '..', 'dist');

app.use(cors());
app.use(express.json());
app.use(express.static(CLIENT_DIST_PATH));

let db;

function normalizeUrl(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return null;

  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

  try {
    return new URL(withProtocol).toString();
  } catch {
    return null;
  }
}

async function initializeDatabase() {
  db = await open({
    filename: DB_PATH,
    driver: sqlite3.Database,
  });

  await db.exec(`
    CREATE TABLE IF NOT EXISTS checks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      url TEXT NOT NULL,
      status TEXT NOT NULL,
      response_time_ms INTEGER,
      http_status_code INTEGER,
      error_message TEXT,
      checked_at TEXT NOT NULL
    )
  `);
}

async function checkUrl(url) {
  const startedAt = Date.now();

  try {
    const response = await axios.get(url, {
      timeout: 10000,
      validateStatus: () => true,
    });

    const responseTime = Date.now() - startedAt;
    const isUp = response.status >= 200 && response.status < 400;

    return {
      url,
      status: isUp ? 'UP' : 'DOWN',
      responseTimeMs: responseTime,
      httpStatusCode: response.status,
      errorMessage: null,
      checkedAt: new Date().toISOString(),
    };
  } catch (error) {
    return {
      url,
      status: 'DOWN',
      responseTimeMs: Date.now() - startedAt,
      httpStatusCode: error.response?.status || null,
      errorMessage: error.code === 'ECONNABORTED' ? 'Request timed out after 10 seconds' : error.message,
      checkedAt: new Date().toISOString(),
    };
  }
}

async function saveCheck(result) {
  const saved = await db.run(
    `INSERT INTO checks (url, status, response_time_ms, http_status_code, error_message, checked_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    result.url,
    result.status,
    result.responseTimeMs,
    result.httpStatusCode,
    result.errorMessage,
    result.checkedAt
  );

  return { id: saved.lastID, ...result };
}

app.post('/api/check', async (req, res) => {
  const urls = Array.isArray(req.body.urls) ? req.body.urls : [];
  const normalizedUrls = [...new Set(urls.map(normalizeUrl).filter(Boolean))];

  if (normalizedUrls.length === 0) {
    return res.status(400).json({ message: 'Please provide at least one valid URL.' });
  }

  const checked = await Promise.all(normalizedUrls.map(checkUrl));
  const saved = await Promise.all(checked.map(saveCheck));

  res.json({ results: saved });
});

app.get('/api/history', async (req, res) => {
  const rows = await db.all(`
    SELECT
      id,
      url,
      status,
      response_time_ms AS responseTimeMs,
      http_status_code AS httpStatusCode,
      error_message AS errorMessage,
      checked_at AS checkedAt
    FROM checks
    ORDER BY checked_at DESC
    LIMIT 100
  `);

  res.json({ history: rows });
});

app.get('/api/metrics', async (req, res) => {
  const rows = await db.all(`
    SELECT
      url,
      COUNT(*) AS totalChecks,
      SUM(CASE WHEN status = 'UP' THEN 1 ELSE 0 END) AS upChecks,
      ROUND((SUM(CASE WHEN status = 'UP' THEN 1 ELSE 0 END) * 100.0) / COUNT(*), 2) AS uptimePercent,
      ROUND(AVG(response_time_ms), 0) AS averageResponseTimeMs,
      MAX(checked_at) AS lastCheckedAt
    FROM checks
    GROUP BY url
    ORDER BY lastCheckedAt DESC
  `);

  res.json({ metrics: rows });
});

app.get('*', (req, res) => {
  res.sendFile(path.join(CLIENT_DIST_PATH, 'index.html'));
});

initializeDatabase()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`URL health monitor API running on http://localhost:${PORT}`);
    });
  })
  .catch((error) => {
    console.error('Failed to start server:', error);
    process.exit(1);
  });
