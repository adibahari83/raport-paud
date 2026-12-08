import {
  AiHttpError,
  readJsonBody,
  sendJson,
  suggestNicknameWithAi,
  type ApiRequest,
  type ApiResponse,
} from '../_gemini';

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Gunakan metode POST untuk /api/ai/suggest-nickname.' });
    return;
  }

  try {
    const body = await readJsonBody<{ fullName?: string; gender?: string }>(req);
    const result = await suggestNicknameWithAi(body.fullName || '', body.gender);
    sendJson(res, 200, result);
  } catch (err) {
    if (err instanceof AiHttpError) {
      sendJson(res, err.status, { error: err.message });
      return;
    }
    sendJson(res, 500, {
      error: err instanceof Error ? err.message : 'Gagal menyarankan nama panggilan AI.',
    });
  }
}
