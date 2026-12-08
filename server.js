import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

// Do not expose server internals, build scripts, or SQL migrations
app.use((req, res, next) => {
  const p = req.path.toLowerCase();
  if (
    p === '/server.js' ||
    p === '/package.json' ||
    p === '/package-lock.json' ||
    p.startsWith('/tools/') ||
    p === '/tools' ||
    p.startsWith('/supabase/') ||
    p === '/supabase' ||
    p.startsWith('/src/') ||
    p === '/src'
  ) {
    return res.status(404).sendFile(path.join(__dirname, '404.html'));
  }
  next();
});

// Digital Asset Links (TWA / PWABuilder Android) harus bisa dibuka di /.well-known/assetlinks.json
app.use(
  '/.well-known',
  express.static(path.join(__dirname, '.well-known'), {
    dotfiles: 'allow',
    setHeaders(res) {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache');
    },
  })
);

app.use(
  express.static(__dirname, {
    extensions: ['html'],
    index: 'index.html',
    dotfiles: 'ignore',
    redirect: true,
    setHeaders(res, filePath) {
      if (filePath.endsWith('sw.js')) {
        // service worker harus selalu segar dan boleh mengatur seluruh situs
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Service-Worker-Allowed', '/');
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      } else if (filePath.endsWith('manifest.webmanifest')) {
        res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache');
      }
    },
  })
);

app.use((req, res) => {
  res.status(404).sendFile(path.join(__dirname, '404.html'));
});

app.listen(PORT, HOST, () => {
  console.log(`GoWithDME static server running at http://${HOST}:${PORT}`);
});
