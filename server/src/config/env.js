import dotenv from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const envFilePath = path.resolve(__dirname, '..', '..', '.env');

const PLACEHOLDER_KEY = 'your_gemini_api_key_here';

const DEFAULT_ALLOWED_ORIGINS = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  // vercel link here
];

function cleanEnvValue(value) {
  return String(value || '')
    .trim()
    .replace(/^['"]|['"]$/g, '');
}

function normalizeOrigin(origin) {
  return cleanEnvValue(origin).replace(/\/+$/, '');
}

/**
 * Reloads server/.env cleanly on demand when present locally, while preserving
 * platform environment variables injected by hosts like Render.
 */
export function getEnv() {
  if (fs.existsSync(envFilePath)) {
    dotenv.config({ path: envFilePath, override: true });
  }

  const configuredOrigins = cleanEnvValue(process.env.CLIENT_ORIGIN)
    .split(',')
    .map(normalizeOrigin)
    .filter(Boolean);

  const allowedOrigins = Array.from(
    new Set([...DEFAULT_ALLOWED_ORIGINS, ...configuredOrigins])
  );

  return {
    port: Number(process.env.PORT) || 5000,
    nodeEnv: process.env.NODE_ENV || 'development',
    publicUrl: normalizeOrigin(process.env.RENDER_EXTERNAL_URL) || `http://localhost:${Number(process.env.PORT) || 5000}`,
    allowedOrigins,
    geminiApiKey: cleanEnvValue(process.env.GEMINI_API_KEY),
    geminiModel: cleanEnvValue(process.env.GEMINI_MODEL) || 'gemini-2.5-flash',
    geminiFallbackModels: [
      'gemini-2.5-flash',
      'gemini-2.5-flash-lite',
      'gemini-2.0-flash',
      'gemini-3.5-flash-lite',
      'gemini-3.8-flash',
    ],
    mongodbUri: cleanEnvValue(process.env.MONGODB_URI),
    maxUploadBytes: 8 * 1024 * 1024,
  };
}

export function isGeminiConfigured() {
  const { geminiApiKey } = getEnv();
  return Boolean(geminiApiKey && geminiApiKey !== PLACEHOLDER_KEY);
}
