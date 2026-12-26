import { createAiWorkerServer } from './server.js';

const port = Number(process.env.PORT ?? 4001);
const hmacSecret = process.env.KLERKPH_HMAC_SECRET ?? '';
const geminiApiKey = process.env.GEMINI_API_KEY ?? '';
const primaryModel = process.env.GEMINI_PRIMARY_MODEL ?? 'gemini-2.5-pro';
const fallbackModel = process.env.GEMINI_FALLBACK_MODEL ?? 'gemini-2.5-flash';

const server = createAiWorkerServer({
  hmacSecret,
  geminiApiKey,
  primaryModel,
  fallbackModel
});

server.listen(port, '0.0.0.0', () => {
  console.log(
    JSON.stringify({
      event: 'klerkph_ai_worker_started',
      port,
      primaryModel,
      fallbackModel,
      tz: process.env.TZ ?? 'Asia/Manila'
    })
  );
});
