import type { IncomingMessage, ServerResponse } from 'http';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

type ApiRequest = IncomingMessage & { body?: unknown };

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(JSON.stringify(payload));
}

async function readJsonBody(req: ApiRequest): Promise<{ fullName?: string; gender?: string }> {
  if (req.body && typeof req.body === 'object') {
    return req.body as { fullName?: string; gender?: string };
  }
  if (typeof req.body === 'string') {
    return (req.body ? JSON.parse(req.body) : {}) as { fullName?: string; gender?: string };
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString('utf-8').trim();
  return raw ? (JSON.parse(raw) as { fullName?: string; gender?: string }) : {};
}

async function callWithRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isRetryable = msg.includes('503') || msg.includes('500') || msg.includes('UNAVAILABLE');
      if (!isRetryable || attempt === maxRetries) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 700 * (attempt + 1)));
    }
  }
  throw lastErr;
}

async function generateWithModelFallback(
  ai: GoogleGenAI,
  buildParams: (model: string) => Parameters<GoogleGenAI['models']['generateContent']>[0],
) {
  try {
    return await callWithRetry(() => ai.models.generateContent(buildParams('gemini-4-hydrogen')));
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const shouldFallback =
      msg.includes('503') ||
      msg.includes('UNAVAILABLE') ||
      msg.includes('429') ||
      msg.includes('RESOURCE_EXHAUSTED');
    if (!shouldFallback) {
      throw err;
    }
    return await callWithRetry(
      () => ai.models.generateContent(buildParams('gemini-3.1-flash-lite')),
      1,
    );
  }
}

export default async function handler(req: ApiRequest, res: ServerResponse): Promise<void> {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Gunakan metode POST untuk /api/ai/suggest-nickname.' });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    sendJson(res, 500, {
      error:
        'GEMINI_API_KEY belum terkonfigurasi di server. Pastikan GEMINI_API_KEY sudah ditambahkan di Environment Variables Vercel lalu lakukan Redeploy.',
    });
    return;
  }

  let body: { fullName?: string; gender?: string };
  try {
    body = await readJsonBody(req);
  } catch {
    sendJson(res, 400, { error: 'Format JSON permintaan tidak valid.' });
    return;
  }

  const fullName = String(body?.fullName || '').trim().slice(0, 100);
  const gender = String(body?.gender || '').trim().slice(0, 30);
  if (!fullName) {
    sendJson(res, 400, {
      error: 'Isi Nama Lengkap Anak terlebih dahulu agar AI dapat menyarankan nama panggilan.',
    });
    return;
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  try {
    const response = await generateWithModelFallback(ai, (model) => ({
      model,
      contents: `Berikan 3 saran nama panggilan anak TK/PAUD di Indonesia yang singkat, hangat, sopan, dan umum dipakai sehari-hari dari nama lengkap berikut:
Nama Lengkap: ${fullName}
Jenis Kelamin: ${gender || '-'}

Aturan:
- Masing-masing saran maksimal 1 kata (huruf kapital di awal saja, misal: Azza, Zainab, Zai atau Arka, Raka, Tama).
- Urutkan dari yang paling natural dan paling sering dipakai untuk anak di Indonesia.`,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            suggestions: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '3 saran nama panggilan singkat (1 kata per item).',
            },
          },
          required: ['suggestions'],
        },
      },
    }));

    const rawJson = (response.text ?? '')
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '')
      .trim();
    const parsed = JSON.parse(rawJson || '{"suggestions":[]}') as {
      suggestions?: string[];
    };
    const suggestions = Array.isArray(parsed.suggestions)
      ? parsed.suggestions
          .map((s) => String(s || '').trim())
          .filter(Boolean)
          .slice(0, 3)
      : [];
    sendJson(res, 200, { suggestions });
  } catch (err) {
    console.error('Gemini nickname suggestion error:', err);
    const rawMsg = err instanceof Error ? err.message : String(err);
    if (
      rawMsg.includes('API_KEY_INVALID') ||
      rawMsg.includes('PERMISSION_DENIED') ||
      rawMsg.includes('403')
    ) {
      sendJson(res, 403, {
        error:
          'Kunci API Gemini tidak valid atau belum diaktifkan. Periksa GEMINI_API_KEY di Environment Variables Vercel.',
      });
      return;
    }
    if (rawMsg.includes('RESOURCE_EXHAUSTED') || rawMsg.includes('429')) {
      sendJson(res, 429, {
        error:
          'Kuota API Gemini sedang penuh (429). Tunggu 30–60 detik lalu coba lagi, atau gunakan API key dari project Google AI Studio dengan Billing aktif.',
      });
      return;
    }
    if (rawMsg.includes('503') || rawMsg.includes('UNAVAILABLE')) {
      sendJson(res, 503, {
        error: 'Server AI Gemini sedang sibuk sementara (503). Tunggu beberapa detik lalu klik ulang.',
      });
      return;
    }
    sendJson(res, 500, { error: `Gagal menyarankan nama panggilan AI: ${rawMsg}` });
  }
}
