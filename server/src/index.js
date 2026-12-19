import { connectOptionalDatabase } from './config/db.js';
import { getEnv, isGeminiConfigured } from './config/env.js';
import { createApp } from './app.js';

async function bootstrap() {
  await connectOptionalDatabase();
  const env = getEnv();
  const app = createApp();

  app.listen(env.port, () => {
    console.log(`[Server] DatePe API running on ${env.publicUrl} (port ${env.port})`);
    console.log(`[CORS] Allowed origins: ${env.allowedOrigins.join(', ')}`);
    console.log(
      `[Gemini] ${
        isGeminiConfigured()
          ? `Key configured (model: ${env.geminiModel})`
          : 'GEMINI_API_KEY not set yet — add your key in server/.env or host env vars'
      }`
    );
  });
}

bootstrap();
