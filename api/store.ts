import type { IncomingMessage, ServerResponse } from 'http';

export default function handler(req: IncomingMessage, res: ServerResponse): void {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (req.method === 'GET') {
    res.statusCode = 200;
    res.end(JSON.stringify({ exists: false, data: null }));
    return;
  }
  if (req.method === 'PUT' || req.method === 'POST') {
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: true, localOnly: true, updatedAt: new Date().toISOString() }));
    return;
  }

  res.statusCode = 405;
  res.end(JSON.stringify({ error: 'Method tidak diizinkan.' }));
}
