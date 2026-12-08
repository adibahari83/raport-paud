import { sendJson, type ApiRequest, type ApiResponse } from './_gemini';

export default function handler(req: ApiRequest, res: ApiResponse): void {
  if (req.method === 'GET') {
    sendJson(res, 200, { exists: false, data: null });
    return;
  }
  if (req.method === 'PUT' || req.method === 'POST') {
    sendJson(res, 200, { ok: true, localOnly: true, updatedAt: new Date().toISOString() });
    return;
  }
  sendJson(res, 405, { error: 'Method tidak diizinkan.' });
}
