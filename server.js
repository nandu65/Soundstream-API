const express = require('express');
const { execFile } = require('child_process');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const COOKIES = process.env.YT_COOKIES_FILE || '/etc/secrets/cookies.txt';
const TTL_MS = 5 * 60 * 60 * 1000;

const cache = new Map(); // id -> { url, ts }

// CORS — allow your Vercel frontend (and localhost for testing)
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

app.get('/api/audio', (req, res) => {
  const id = req.query.id || '';
  if (!/^[A-Za-z0-9_-]{11}$/.test(id)) {
    return res.status(400).json({ error: 'invalid video id' });
  }

  const hit = cache.get(id);
  if (hit && Date.now() - hit.ts < TTL_MS) {
    return res.json({ url: hit.url });
  }

  const args = [
    '--no-playlist',
    '-f', '140',              // m4a audio-only
    '-g',                     // print direct URL
    '--cookies', COOKIES,
    `https://www.youtube.com/watch?v=${id}`,
  ];

  execFile('yt-dlp', args, { timeout: 20000 }, (err, stdout, stderr) => {
    if (err) {
      console.error('yt-dlp failed for', id, '\n', stderr);
      return res.status(502).json({
        error: 'extract failed',
        detail: (stderr || '').slice(0, 300),
      });
    }
    const url = stdout.trim().split('\n')[0];
    if (!url || !url.startsWith('http')) {
      return res.status(502).json({ error: 'no url returned' });
    }
    cache.set(id, { url, ts: Date.now() });
    res.json({ url });
  });
});

app.get('/', (req, res) => {
  res.json({
    ok: true,
    endpoint: '/api/audio?id=<videoId>',
    cookiesFile: COOKIES,
  });
});

app.listen(PORT, () => {
  console.log('SoundStream API listening on port', PORT);
});