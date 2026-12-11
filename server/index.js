import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import healthHandler from '../api/health.js';
import roomHandler from '../api/room.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DIST_DIR = path.resolve(__dirname, '../dist');

const PORT = Number(process.env.PORT || 3000);
const app = express();

app.use(express.json());

app.all('/api/health', (req, res) => healthHandler(req, res));
app.all('/api/room', (req, res) => roomHandler(req, res));

app.use(
  express.static(DIST_DIR, {
    setHeaders(res, filePath) {
      if (filePath.endsWith(`${path.sep}sw.js`)) {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      }
    },
  })
);

app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/')) return next();
  res.sendFile(path.join(DIST_DIR, 'index.html'), (err) => {
    if (err) res.status(404).send('Build not found. Run npm run build first.');
  });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`CHISPA server running at http://localhost:${PORT}`);
});
