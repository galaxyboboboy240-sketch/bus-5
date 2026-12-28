import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const isProd = process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT) || 3000;

interface ChatTurnInput {
  role: 'user' | 'assistant';
  text: string;
}

interface AssistantContext {
  companyName?: string;
  assistantName?: string;
  day?: number;
  dateText?: string;
  clockText?: string;
  seasonLabel?: string;
  weatherLabel?: string;
  cashText?: string;
  operatingProfitText?: string;
  reputation?: number;
  dieselPrice?: number;
  loanAmountOwed?: number;
  busCount?: number;
  activeBusCount?: number;
  idleBusCount?: number;
  lowConditionBuses?: string[];
  lowFuelBuses?: string[];
  driverCount?: number;
  tiredDriverNames?: string[];
  cleanerCount?: number;
  activeIncidentCount?: number;
  unreadReviewCount?: number;
  upcomingEvents?: string[];
  bestUsedBusDeal?: string;
  savedPlans?: string[];
}

function sanitizeShortText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function sanitizeStringList(value: unknown, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === 'string')
    .map((s) => s.trim().slice(0, maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

function buildContextSummary(raw: unknown): string {
  const ctx: AssistantContext = raw && typeof raw === 'object' ? (raw as AssistantContext) : {};
  const lines: string[] = [];

  const companyName = sanitizeShortText(ctx.companyName, 60) || 'PO Pemain';
  const day = typeof ctx.day === 'number' && Number.isFinite(ctx.day) ? Math.max(1, Math.floor(ctx.day)) : 1;
  const dateText = sanitizeShortText(ctx.dateText, 40);
  const clockText = sanitizeShortText(ctx.clockText, 20);
  const seasonLabel = sanitizeShortText(ctx.seasonLabel, 60);
  const weatherLabel = sanitizeShortText(ctx.weatherLabel, 40);
  const cashText = sanitizeShortText(ctx.cashText, 40);
  const profitText = sanitizeShortText(ctx.operatingProfitText, 40);
  const reputation =
    typeof ctx.reputation === 'number' && Number.isFinite(ctx.reputation)
      ? Math.round(ctx.reputation)
      : 60;
  const dieselPrice =
    typeof ctx.dieselPrice === 'number' && Number.isFinite(ctx.dieselPrice)
      ? Math.round(ctx.dieselPrice)
      : 6800;
  const loanAmountOwed =
    typeof ctx.loanAmountOwed === 'number' && Number.isFinite(ctx.loanAmountOwed)
      ? Math.round(ctx.loanAmountOwed)
      : 0;

  lines.push(`Perusahaan: ${companyName}`);
  lines.push(`Waktu: Hari ke-${day}${dateText ? ` (${dateText})` : ''}${clockText ? ` pukul ${clockText}` : ''}`);
  if (seasonLabel) lines.push(`Musim/Kalender: ${seasonLabel}`);
  if (weatherLabel) lines.push(`Cuaca saat ini: ${weatherLabel}`);
  if (cashText) lines.push(`Kas: ${cashText}`);
  if (profitText) lines.push(`Laba/Rugi operasi hari ini: ${profitText}`);
  lines.push(`Reputasi: ${reputation}/100 | Harga Solar: Rp ${dieselPrice.toLocaleString('id-ID')}/L`);
  if (loanAmountOwed > 0) {
    lines.push(`Pinjaman aktif: Rp ${loanAmountOwed.toLocaleString('id-ID')}`);
  }

  const busCount = typeof ctx.busCount === 'number' ? Math.max(0, Math.floor(ctx.busCount)) : 0;
  const activeBusCount = typeof ctx.activeBusCount === 'number' ? Math.max(0, Math.floor(ctx.activeBusCount)) : 0;
  const idleBusCount = typeof ctx.idleBusCount === 'number' ? Math.max(0, Math.floor(ctx.idleBusCount)) : 0;
  lines.push(`Armada: ${busCount} unit total (${activeBusCount} beroperasi, ${idleBusCount} di terminal/idle)`);

  const lowCond = sanitizeStringList(ctx.lowConditionBuses, 6, 80);
  if (lowCond.length > 0) lines.push(`Bus kondisi perlu servis: ${lowCond.join('; ')}`);

  const lowFuel = sanitizeStringList(ctx.lowFuelBuses, 6, 80);
  if (lowFuel.length > 0) lines.push(`Bus BBM menipis: ${lowFuel.join('; ')}`);

  const driverCount = typeof ctx.driverCount === 'number' ? Math.max(0, Math.floor(ctx.driverCount)) : 0;
  const cleanerCount = typeof ctx.cleanerCount === 'number' ? Math.max(0, Math.floor(ctx.cleanerCount)) : 0;
  lines.push(`Kru: ${driverCount} sopir, ${cleanerCount} petugas kebersihan`);

  const tired = sanitizeStringList(ctx.tiredDriverNames, 6, 60);
  if (tired.length > 0) lines.push(`Sopir lelah: ${tired.join(', ')}`);

  const incidentCount =
    typeof ctx.activeIncidentCount === 'number' ? Math.max(0, Math.floor(ctx.activeIncidentCount)) : 0;
  const unreadRev =
    typeof ctx.unreadReviewCount === 'number' ? Math.max(0, Math.floor(ctx.unreadReviewCount)) : 0;
  if (incidentCount > 0) lines.push(`Insiden jalan aktif: ${incidentCount}`);
  if (unreadRev > 0) lines.push(`Ulasan penumpang belum dibaca: ${unreadRev}`);

  const upcoming = sanitizeStringList(ctx.upcomingEvents, 4, 100);
  if (upcoming.length > 0) lines.push(`Agenda kalender mendatang: ${upcoming.join('; ')}`);

  const bestUsed = sanitizeShortText(ctx.bestUsedBusDeal, 160);
  if (bestUsed) lines.push(`Peluang bursa bus bekas hari ini: ${bestUsed}`);

  const plans = sanitizeStringList(ctx.savedPlans, 10, 140);
  if (plans.length > 0) {
    lines.push(`Rencana & pengingat pribadi pemain:\n- ${plans.join('\n- ')}`);
  } else {
    lines.push('Rencana & pengingat pribadi pemain: belum ada catatan tersimpan.');
  }

  return lines.join('\n');
}

let cachedClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.trim() === '') return null;
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return cachedClient;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '128kb' }));

  app.post('/api/assistant', async (req, res) => {
    try {
      const body = req.body as {
        message?: unknown;
        history?: unknown;
        context?: unknown;
      };

      const message = sanitizeShortText(body?.message, 800);
      if (!message) {
        return res.status(400).json({ error: 'Pesan tidak boleh kosong.' });
      }

      const ai = getGeminiClient();
      if (!ai) {
        return res.status(503).json({
          error:
            'Kunci Gemini API belum tersedia di server. Silakan periksa panel Settings > Secrets.',
        });
      }

      const rawHistory = Array.isArray(body?.history) ? body.history : [];
      const history: ChatTurnInput[] = rawHistory
        .filter(
          (item): item is ChatTurnInput =>
            Boolean(item) &&
            typeof item === 'object' &&
            ((item as ChatTurnInput).role === 'user' ||
              (item as ChatTurnInput).role === 'assistant') &&
            typeof (item as ChatTurnInput).text === 'string'
        )
        .map((item) => ({
          role: item.role,
          text: item.text.trim().slice(0, 800),
        }))
        .filter((item) => item.text.length > 0)
        .slice(-8);

      const ctxObj =
        body?.context && typeof body.context === 'object'
          ? (body.context as AssistantContext)
          : {};
      const assistantName =
        sanitizeShortText(ctxObj.assistantName, 36) || 'Raka — Asisten Operasi';
      const contextSummary = buildContextSummary(body?.context);

      const systemInstruction = [
        `Kamu adalah ${assistantName}, asisten pribadi & manajer operasi cerdas di game simulasi PO bus Indonesia "Nusantara Transit".`,
        'Bantu pemain dalam Bahasa Indonesia yang santai, jelas, praktis, dan langsung ke inti (maksimal sekitar 160–220 kata per jawaban, gunakan poin singkat bila perlu).',
        'Fokus pada:',
        '1. Mengingatkan rencana/target pribadi pemain yang tertulis di konteks bila relevan.',
        '2. Memberi peringatan operasional nyata (BBM menipis, kondisi bus perlu servis di Bengkel, sopir lelah, insiden aktif, ulasan baru, bunga pinjaman).',
        '3. Menyarankan langkah bisnis cerdas (misal berburu bus bekas Ekonomi yang lebih murah lalu diremajakan, memilih rute menguntungkan, bersiap menghadapi musim ramai/mudik, atau menjaga arus kas).',
        'Selalu gunakan angka dan nama bus/rencana yang benar-benar ada di data kondisi game di bawah. Jangan mengarang angka palsu yang tidak ada di konteks. Jangan pernah memakai markdown heading besar.',
        '',
        '=== DATA KONDISI GAME SAAT INI ===',
        contextSummary,
      ].join('\n');

      const transcript = history
        .map((turn) => `${turn.role === 'user' ? 'Pemain' : 'Asisten'}: ${turn.text}`)
        .join('\n');

      const fullPrompt = transcript
        ? `Riwayat singkat percakapan:\n${transcript}\n\nPertanyaan/permintaan terbaru dari pemain:\n${message}`
        : message;

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: fullPrompt,
        system_instruction: systemInstruction,
        generation_config: {
          thinking_level: 'low',
        },
        store: false,
      });

      const reply = (interaction.output_text ?? '').trim();
      if (!reply) {
        return res.status(502).json({
          error: 'Asisten AI belum menghasilkan jawaban. Coba kirim ulang pertanyaan Anda.',
        });
      }

      return res.json({ reply });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      const status =
        typeof (err as { status?: unknown })?.status === 'number'
          ? (err as { status: number }).status
          : 500;

      if (status === 429 || msg.includes('RESOURCE_EXHAUSTED')) {
        return res.status(429).json({
          error:
            'Kuota Gemini API sedang penuh. Tunggu sebentar atau periksa tier kunci API di panel Settings > Secrets.',
        });
      }
      if (status === 401 || status === 403 || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
        return res.status(403).json({
          error:
            'Akses Gemini API ditolak atau kunci API tidak valid. Periksa panel Settings > Secrets.',
        });
      }

      console.error('[/api/assistant error]', msg);
      return res.status(500).json({
        error: 'Gagal menghubungi asisten AI. Coba lagi beberapa saat.',
      });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Nusantara Transit server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
