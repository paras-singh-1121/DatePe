import mongoose from 'mongoose';
import { getEnv } from './env.js';

let dbConnected = false;

const analysisSchema = new mongoose.Schema(
  {
    mode: { type: String, enum: ['single', 'batch'], required: true },
    photoCount: { type: Number, default: 1 },
    topVerdict: String,
    topScoreOutOf10: Number,
    modelUsed: String,
    summaryPayload: { type: mongoose.Schema.Types.Mixed, required: true },
  },
  { timestamps: true }
);

const Analysis = mongoose.models.Analysis || mongoose.model('Analysis', analysisSchema);

/** Connects to MongoDB if MONGODB_URI is set; otherwise runs cleanly stateless. */
export async function connectOptionalDatabase() {
  const { mongodbUri } = getEnv();
  if (!mongodbUri) {
    console.log('[DB] MONGODB_URI not set — running stateless (no database needed).');
    return false;
  }

  try {
    await mongoose.connect(mongodbUri, { serverSelectionTimeoutMS: 4000 });
    dbConnected = true;
    console.log('[DB] Connected to MongoDB.');
    return true;
  } catch (err) {
    dbConnected = false;
    console.warn(`[DB] MongoDB unavailable (${err.message}). Continuing stateless.`);
    return false;
  }
}

export function isDatabaseConnected() {
  return dbConnected && mongoose.connection.readyState === 1;
}

export async function saveAnalysisRecord(payload) {
  if (!isDatabaseConnected()) return null;
  try {
    const doc = await Analysis.create(payload);
    return doc._id.toString();
  } catch {
    return null;
  }
}
