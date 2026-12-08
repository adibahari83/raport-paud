import {
  AiHttpError,
  generateSectionWithAi,
  readJsonBody,
  sendJson,
  type ApiRequest,
  type ApiResponse,
  type GenerateSectionBody,
} from '../_gemini';

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Gunakan metode POST untuk /api/ai/generate-section.' });
    return;
  }

  try {
    const body = await readJsonBody<GenerateSectionBody>(req);
    const result = await generateSectionWithAi(body);
    sendJson(res, 200, result);
  } catch (err) {
    if (err instanceof AiHttpError) {
      sendJson(res, err.status, { error: err.message });
      return;
    }
    sendJson(res, 500, {
      error: err instanceof Error ? err.message : 'Gagal menghasilkan deskripsi AI.',
    });
  }
}
