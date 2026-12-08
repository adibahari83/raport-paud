import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const DATA_DIR = path.resolve(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'raport-store.json');

const app = express();

// Security headers (frame-compatible for AI Studio preview & safe for public VPS)
app.use((_req: Request, res: Response, next: NextFunction) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-DNS-Prefetch-Control', 'off');
  next();
});

app.use(express.json({ limit: '25mb' }));

// Health check
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    aiConfigured: Boolean(process.env.GEMINI_API_KEY),
    environment: IS_PROD ? 'production' : 'development',
  });
});

// Server-side persistence store (useful on VPS; client also mirrors to localStorage)
app.get('/api/store', (_req: Request, res: Response) => {
  try {
    if (!fs.existsSync(DATA_FILE)) {
      res.json({ exists: false, data: null });
      return;
    }
    const raw = fs.readFileSync(DATA_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    res.json({ exists: true, data: parsed });
  } catch (err) {
    console.error('Failed to read server store:', err);
    res.status(500).json({ error: 'Gagal membaca data tersimpan di server.' });
  }
});

app.put('/api/store', (req: Request, res: Response) => {
  try {
    const payload = req.body;
    if (!payload || typeof payload !== 'object' || !Array.isArray(payload.students)) {
      res.status(400).json({ error: 'Format data tidak valid.' });
      return;
    }
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpFile = `${DATA_FILE}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(payload, null, 2), 'utf-8');
    fs.renameSync(tmpFile, DATA_FILE);
    res.json({ ok: true, updatedAt: new Date().toISOString() });
  } catch (err) {
    console.error('Failed to save server store:', err);
    res.status(500).json({ error: 'Gagal menyimpan data ke server.' });
  }
});

interface IncomingImage {
  mimeType: string;
  data: string;
}

interface GenerateSectionBody {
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
    const shouldFallback =
      msg.includes('503') ||
      msg.includes('UNAVAILABLE') ||
      msg.includes('429') ||
      msg.includes('RESOURCE_EXHAUSTED');
    if (!shouldFallback) {
      throw err;
    }
    return await callWithRetry(() => ai.models.generateContent(buildParams('gemini-3.1-flash-lite')), 1);
  }
}

// AI Narrative Generator endpoint using @google/genai
app.post('/api/ai/generate-section', async (req: Request, res: Response) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    res.status(500).json({
      error:
        'GEMINI_API_KEY belum terkonfigurasi di server. Pastikan kunci API tersedia di Secrets AI Studio atau file .env pada VPS.',
    });
    return;
  }

  const body = req.body as GenerateSectionBody;
  if (!body || !body.sectionType) {
    res.status(400).json({ error: 'Jenis bagian raport (sectionType) wajib diisi.' });
    return;
  }

  const validSections = new Set([
    'nilaiAgama',
    'jatiDiri',
    'literasiSains',
    'kokurikuler',
    'informasiPerkembangan',
  ]);
  if (!validSections.has(body.sectionType)) {
    res.status(400).json({ error: 'Jenis bagian raport tidak dikenali.' });
    return;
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

  if (!body.sectionType) {
    res.status(400).json({ error: 'Jenis bagian raport (sectionType) wajib diisi.' });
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
        res.status(502).json({ error: 'AI tidak mengembalikan isi deskripsi. Silakan coba lagi.' });
        return;
      }
      res.json({ descriptions });
      return;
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
      res.status(502).json({ error: 'AI tidak menghasilkan teks deskripsi. Silakan coba klik ulang.' });
      return;
    }

    res.json({
      text: generatedText,
    });
  } catch (err) {
    console.error('Gemini API error:', err);
    const rawMsg = err instanceof Error ? err.message : String(err);
    if (rawMsg.includes('API_KEY_INVALID') || rawMsg.includes('PERMISSION_DENIED') || rawMsg.includes('403')) {
      res.status(403).json({
        error: 'Kunci API Gemini tidak valid atau belum diaktifkan. Periksa pengaturan Secrets / .env.',
      });
      return;
    }
    if (rawMsg.includes('RESOURCE_EXHAUSTED') || rawMsg.includes('429')) {
      res.status(429).json({
        error:
          'Kuota API Gemini sedang penuh (429). Tunggu 30–60 detik lalu coba lagi, atau gunakan API key dari project Google AI Studio dengan Billing aktif.',
      });
      return;
    }
    if (rawMsg.includes('503') || rawMsg.includes('UNAVAILABLE')) {
      res.status(503).json({
        error: 'Server AI Gemini sedang sibuk sementara (503). Tunggu beberapa detik lalu klik ulang.',
      });
      return;
    }
    res.status(500).json({
      error: `Gagal menghasilkan deskripsi AI: ${rawMsg}`,
    });
  }
});

// AI Nickname suggestion endpoint
app.post('/api/ai/suggest-nickname', async (req: Request, res: Response) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    res.status(500).json({
      error:
        'GEMINI_API_KEY belum terkonfigurasi di server. Pastikan kunci API tersedia di Secrets AI Studio atau file .env pada VPS.',
    });
    return;
  }

  const fullName = String(req.body?.fullName || '').trim().slice(0, 100);
  const gender = String(req.body?.gender || '').trim().slice(0, 30);
  if (!fullName) {
    res.status(400).json({ error: 'Isi Nama Lengkap Anak terlebih dahulu agar AI dapat menyarankan nama panggilan.' });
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
    res.json({ suggestions });
  } catch (err) {
    console.error('Gemini nickname suggestion error:', err);
    const rawMsg = err instanceof Error ? err.message : String(err);
    res.status(500).json({ error: `Gagal menyarankan nama panggilan AI: ${rawMsg}` });
  }
});

// Ensure unmatched API routes return structured JSON 404
app.use('/api', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'Endpoint API tidak ditemukan di server.' });
});

async function startServer() {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { maxAge: '1d' }));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SiRaport PAUD server berjalan di http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
