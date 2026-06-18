import express from 'express';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { auditUrl } from './audit.js';
import { synthesize, aiStatus } from './ai.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(join(__dirname, '../public')));

app.get('/api/status', (_req, res) => res.json(aiStatus()));

app.post('/api/audit', async (req, res) => {
  const { url } = req.body || {};
  if (!url || typeof url !== 'string') {
    return res.status(400).json({ error: 'Paramètre "url" requis.' });
  }
  try {
    const audit = await auditUrl(url);
    const ai = await synthesize(audit);
    res.json({ audit, ai });
  } catch (e) {
    res.status(422).json({ error: e.message });
  }
});

app.get('/health', (_req, res) => res.json({ status: 'ok' }));

app.listen(PORT, () => {
  console.log(`AuditIA → http://localhost:${PORT}`);
});
