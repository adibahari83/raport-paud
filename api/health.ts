import { sendJson, type ApiRequest, type ApiResponse } from './_gemini';

export default function handler(_req: ApiRequest, res: ApiResponse): void {
  sendJson(res, 200, {
    status: 'ok',
    aiConfigured: Boolean(process.env.GEMINI_API_KEY),
    environment: 'vercel',
  });
}
