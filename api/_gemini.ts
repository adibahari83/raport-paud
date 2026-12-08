import type { IncomingMessage, ServerResponse } from 'http';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

export type ApiRequest = IncomingMessage & { body?: unknown };
export type ApiResponse = ServerResponse;

export class AiHttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function sendJson(res: ApiResponse, status: number, payload: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(JSON.stringify(payload));
}

export async function readJsonBody<T = Record<string, unknown>>(req: ApiRequest): Promise<T> {
  if (req.body && typeof req.body === 'object') {
    return req.body as T;
  }
  if (typeof req.body === 'string') {
    return (req.body ? JSON.parse(req.body) : {}) as T;
  }

  const chunks: Buffer[] = [];
  let totalBytes = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    totalBytes += buf.length;
    if (totalBytes > 25 * 1024 * 1024) {
      throw new AiHttpError(413, 'Ukuran data melebihi batas maksimal 25MB.');
    }
    chunks.push(buf);
  }
  const raw = Buffer.concat(chunks).toString('utf-8').trim();
  if (!raw) return {} as T;
  try {
    return JSON.parse(raw) as T;
  } catch {
    throw new AiHttpError(400, 'Format JSON permintaan tidak valid.');
  }
}

interface IncomingImage {
  mimeType: string;
  data: string;
}

export interface GenerateSectionBody {
  sectionType: 'nilaiAgama' | 'jatiDiri' | 'literasiSains' | 'kokurikuler' | 'informasiPerkembangan';
  studentName?: string;
  nickname?: string;
  ageGroup?: string;
  semester?: string;
  briefNotes?: string;
  kokurikulerTitle?: string;
  aspectTitles?: string[];
  images?: IncomingImage[];
  existingContext?: {
    nilaiAgamaSummary?: string;
    jatiDiri?: string;
    literasiSains?: string;
    kokurikuler?: string;
  };
}

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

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
    const isOverloaded = msg.includes('503') || msg.includes('UNAVAILABLE');
    if (!isOverloaded) {
      throw err;
    }
    return await callWithRetry(
      () => ai.models.generateContent(buildParams('gemini-3.1-flash-lite')),
      1,
    );
  }
}

function createAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new AiHttpError(
      500,
      'GEMINI_API_KEY belum terkonfigurasi di server. Pastikan GEMINI_API_KEY sudah ditambahkan di Environment Variables Vercel / Secrets.',
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function mapGeminiError(err: unknown, contextLabel: string): AiHttpError {
  if (err instanceof AiHttpError) return err;
  const rawMsg = err instanceof Error ? err.message : String(err);
  if (
    rawMsg.includes('API_KEY_INVALID') ||
    rawMsg.includes('PERMISSION_DENIED') ||
    rawMsg.includes('403')
  ) {
    return new AiHttpError(
      403,
      'Kunci API Gemini tidak valid atau belum aktif. Periksa GEMINI_API_KEY di Environment Variables Vercel / Secrets.',
    );
  }
  if (rawMsg.includes('RESOURCE_EXHAUSTED') || rawMsg.includes('429')) {
    return new AiHttpError(
      429,
      'Kuota API Gemini sedang penuh (429). Tunggu beberapa saat lalu coba lagi.',
    );
  }
  if (rawMsg.includes('503') || rawMsg.includes('UNAVAILABLE')) {
    return new AiHttpError(
      503,
      'Server AI Gemini sedang sibuk sementara (503). Tunggu beberapa detik lalu klik ulang.',
    );
  }
  return new AiHttpError(500, `${contextLabel}: ${rawMsg}`);
}

export async function generateSectionWithAi(
  body: GenerateSectionBody,
): Promise<{ descriptions?: string[]; text?: string }> {
  if (!body || !body.sectionType) {
    throw new AiHttpError(400, 'Jenis bagian raport (sectionType) wajib diisi.');
  }

  const validSections = new Set([
    'nilaiAgama',
    'jatiDiri',
    'literasiSains',
    'kokurikuler',
    'informasiPerkembangan',
  ]);
  if (!validSections.has(body.sectionType)) {
    throw new AiHttpError(400, 'Jenis bagian raport tidak dikenali.');
  }

  const manualNickname = (body.nickname || '').trim().slice(0, 60);
  const fullName = (body.studentName || manualNickname || 'Ananda').trim().slice(0, 100);
  const nickname = manualNickname || fullName;
  const ageGroup = (body.ageGroup || 'B (5-6 Tahun)').trim().slice(0, 60);
  const briefNotes = (body.briefNotes || '').trim().slice(0, 2000);
  const rawImages = Array.isArray(body.images) ? body.images.slice(0, 4) : [];

  const imageParts: Array<{ inlineData: { mimeType: string; data: string } }> = [];
  for (const img of rawImages) {
    if (
      img &&
      typeof img.mimeType === 'string' &&
      typeof img.data === 'string' &&
      ALLOWED_IMAGE_MIME_TYPES.has(img.mimeType.toLowerCase()) &&
      img.data.length > 0 &&
      img.data.length < 8_000_000
    ) {
      imageParts.push({
        inlineData: {
          mimeType: img.mimeType === 'image/jpg' ? 'image/jpeg' : img.mimeType,
          data: img.data,
        },
      });
    }
  }

  const ai = createAiClient();

  const nicknameInstruction = manualNickname
    ? `- Gunakan nama panggilan anak ("${manualNickname}") secara konsisten di awal kalimat dan variasi kata ganti "Ia" agar natural.`
    : `- Pilih satu nama panggilan singkat yang paling natural (1 kata) dari nama lengkap "${fullName}" lalu gunakan secara konsisten di awal kalimat dan variasi kata ganti "Ia".`;

  const systemInstruction = `Anda adalah guru TK/PAUD profesional di Indonesia yang menyusun laporan perkembangan anak (Raport Kurikulum Merdeka Fase Fondasi).
Gaya bahasa:
- Gunakan Bahasa Indonesia yang hangat, positif, apresiatif, objektif, dan mudah dipahami orang tua.
${nicknameInstruction}
- Amati detail kegiatan nyata dari foto yang dilampirkan (jika ada foto: ekspresi, aktivitas belajar/bermain, alat peraga, interaksi dengan teman/guru, kemandirian) lalu padukan dengan catatan singkat guru.
- Jangan menulis judul bagian, bullet point, markdown (**bold**), atau komentar pembuka seperti "Berikut adalah deskripsi...". Langsung berikan teks narasi raport yang siap cetak.`;

  try {
    if (body.sectionType === 'nilaiAgama') {
      const aspects =
        Array.isArray(body.aspectTitles) && body.aspectTitles.length > 0
          ? body.aspectTitles.slice(0, 10)
          : [
              'Pembiasaan Ibadah',
              "Pembiasaan Al-Qur'an & Hadis",
              'Pembiasaan Mengenal Asmaul Husna',
              'Pembiasaan Akhlak & Adab',
              'Pembiasaan Disiplin & Tanggung Jawab',
              'Pembiasaan Nasionalisme',
            ];

      const promptText = `Susun deskripsi perkembangan anak untuk elemen "Nilai Agama dan Budi Pekerti" pada Raport TK.
Nama Lengkap: ${fullName}
Nama Panggilan: ${nickname}
Kelompok/Kelas: ${ageGroup}
Catatan singkat guru: ${
        briefNotes ||
        (imageParts.length > 0
          ? '(amati aktivitas nyata anak dari foto terlampir)'
          : '(tidak ada catatan khusus; susun draf awal perkembangan yang positif dan wajar sesuai usia anak TK Kurikulum Merdeka untuk setiap aspek)')
      }

Buat tepat ${aspects.length} deskripsi singkat (masing-masing 1 kalimat padat sekitar 15–22 kata) sesuai urutan aspek pembiasaan berikut:
${aspects.map((a, idx) => `${idx + 1}. ${a}`).join('\n')}

Kembalikan JSON sesuai skema dengan array "descriptions" berisi ${aspects.length} string yang urutannya sama persis dengan daftar aspek di atas.`;

      const response = await generateWithModelFallback(ai, (model) => ({
        model,
        contents: {
          parts: [...imageParts, { text: promptText }],
        },
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              descriptions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: `Daftar tepat ${aspects.length} deskripsi perkembangan anak sesuai urutan aspek pembiasaan.`,
              },
            },
            required: ['descriptions'],
          },
        },
      }));

      const rawJson = (response.text ?? '')
        .trim()
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/, '')
        .trim();
      const parsed = JSON.parse(rawJson || '{"descriptions":[]}') as {
        descriptions?: string[];
      };
      const descriptions = Array.isArray(parsed.descriptions)
        ? parsed.descriptions.map((d) => String(d ?? '').trim())
        : [];
      if (descriptions.filter(Boolean).length === 0) {
        throw new AiHttpError(502, 'AI tidak mengembalikan isi deskripsi. Silakan coba lagi.');
      }
      return { descriptions };
    }

    let sectionPrompt = '';
    const emptyPhotoOrStarterHint =
      imageParts.length > 0
        ? '(amati aktivitas nyata anak dari foto terlampir)'
        : '(tidak ada catatan khusus; susun draf awal capaian perkembangan anak TK Kurikulum Merdeka yang wajar, hangat, dan positif sesuai kelompok usianya)';
    if (body.sectionType === 'jatiDiri') {
      sectionPrompt = `Susun narasi raport untuk elemen "Jati Diri" (pengenalan identitas diri, kemandirian sehari-hari, kepercayaan diri, interaksi sosial, pengelolaan emosi, aturan/giliran).
Nama Panggilan: ${nickname}
Kelompok/Kelas: ${ageGroup}
Catatan singkat guru: ${briefNotes || emptyPhotoOrStarterHint}
Format: Tulis tepat 2 paragraf yang dipisahkan oleh satu baris kosong. Setiap paragraf 3-4 kalimat (total sekitar 90-125 kata) agar pas dengan kotak raport.`;
    } else if (body.sectionType === 'literasiSains') {
      sectionPrompt = `Susun narasi raport untuk elemen "Dasar-Dasar Literasi, Matematika, Sains, Rekayasa, Teknologi, dan Seni".
Nama Panggilan: ${nickname}
Kelompok/Kelas: ${ageGroup}
Catatan singkat guru: ${briefNotes || emptyPhotoOrStarterHint}
Format: Tulis tepat 2 paragraf yang dipisahkan oleh satu baris kosong. Paragraf 1 membahas literasi awal dan matematika/berhitung/klasifikasi; Paragraf 2 membahas sains/eksperimen, teknologi/alat bantu, dan kreativitas seni. Total sekitar 95-130 kata agar pas dengan kotak raport.`;
    } else if (body.sectionType === 'kokurikuler') {
      const title = (body.kokurikulerTitle || 'Projek Kokurikuler').trim();
      sectionPrompt = `Susun narasi raport untuk kegiatan "${title}".
Nama Panggilan: ${nickname}
Kelompok/Kelas: ${ageGroup}
Catatan singkat guru: ${briefNotes || emptyPhotoOrStarterHint}
Format: Tulis 1 paragraf utuh yang mengalir (4-5 kalimat, sekitar 65-90 kata) yang menggambarkan antusiasme, proses kegiatan, kerja sama, keterampilan motorik/kemandirian yang terlatih, serta sikap positif anak.`;
    } else {
      const ctx = body.existingContext || {};
      sectionPrompt = `Susun ringkasan penutup raport bagian "Informasi Mengenai Perkembangan Anak" untuk ${nickname} (${ageGroup}).
Catatan guru untuk ringkasan/rekomendasi: ${briefNotes || '(buat sintesis positif dan seimbang)'}
Konteks capaian sebelumnya:
- Nilai Agama: ${ctx.nilaiAgamaSummary || '-'}
- Jati Diri: ${ctx.jatiDiri || '-'}
- Literasi & STEAM: ${ctx.literasiSains || '-'}
- Kokurikuler: ${ctx.kokurikuler || '-'}

Format: Tulis 1 paragraf ringkasan menyeluruh (5-6 kalimat, sekitar 75-100 kata) yang merangkum kekuatan utama ${nickname}, aspek yang masih terus didampingi dengan hangat, serta kesiapan melanjutkan tahap perkembangan berikutnya bersama dukungan guru dan orang tua.`;
    }

    const response = await generateWithModelFallback(ai, (model) => ({
      model,
      contents: {
        parts: [...imageParts, { text: sectionPrompt }],
      },
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    }));

    const generatedText = (response.text ?? '').trim();
    if (!generatedText) {
      throw new AiHttpError(502, 'AI tidak menghasilkan teks deskripsi. Silakan coba klik ulang.');
    }

    return { text: generatedText };
  } catch (err) {
    console.error('Gemini API error:', err);
    throw mapGeminiError(err, 'Gagal menghasilkan deskripsi AI');
  }
}

export async function suggestNicknameWithAi(
  fullNameRaw: string,
  genderRaw?: string,
): Promise<{ suggestions: string[] }> {
  const fullName = String(fullNameRaw || '').trim().slice(0, 100);
  const gender = String(genderRaw || '').trim().slice(0, 30);
  if (!fullName) {
    throw new AiHttpError(
      400,
      'Isi Nama Lengkap Anak terlebih dahulu agar AI dapat menyarankan nama panggilan.',
    );
  }

  const ai = createAiClient();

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
    return { suggestions };
  } catch (err) {
    console.error('Gemini nickname suggestion error:', err);
    throw mapGeminiError(err, 'Gagal menyarankan nama panggilan AI');
  }
}
