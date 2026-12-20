import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { search } from './search.js';

const app = express();
app.use(cors());
app.use(express.json());

app.post('/api/search', async (req, res) => {
  const r = await search(req.body || {});
  res.status(r.status).json(r.data);
});

const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), '../client/dist');
app.use(express.static(dist));
app.get('*', (_, res) => res.sendFile(path.join(dist, 'index.html'), (err) => err && res.status(404).end()));
app.listen(process.env.PORT || 5000, () => console.log('Lead Finder running'));
