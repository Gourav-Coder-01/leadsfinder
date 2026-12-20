import { search } from '../server/search.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const r = await search(req.body || {});
  res.status(r.status).json(r.data);
}
