import { Router } from 'express';
import multer from 'multer';
import { isDatabaseConnected, saveAnalysisRecord } from '../config/db.js';
import { getEnv, isGeminiConfigured } from '../config/env.js';
import {
  FAIRNESS_GUARDRAILS,
  HARD_POLICY_GATES,
  RUBRIC_CATEGORIES,
} from '../constants/scoringRubric.js';
import { AppError, extractVisualSignals } from '../services/geminiVision.js';
import { inspectAndOptimizeImage } from '../services/imageMetrics.js';
import { evaluateProfilePhoto, rankMultiplePhotos } from '../services/scoringEngine.js';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: getEnv().maxUploadBytes, files: 3 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME_TYPES.has(file.mimetype.toLowerCase())) {
      cb(null, true);
    } else {
      cb(
        new AppError(
          `Unsupported file type "${file.mimetype}". Upload JPEG, PNG, WEBP, or HEIC images.`,
          400,
          'UNSUPPORTED_FILE_TYPE'
        )
      );
    }
  },
});

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function analyzeOneFile(file) {
  const { technicalMetrics, geminiImage } = await inspectAndOptimizeImage(file.buffer, file.mimetype);
  const { visionSignals, modelUsed } = await extractVisualSignals(geminiImage.base64, geminiImage.mimeType);
  const evaluation = evaluateProfilePhoto({
    technicalMetrics,
    visionSignals,
    fileName: file.originalname || 'photo.jpg',
  });
  return { ...evaluation, modelUsed };
}

const router = Router();

router.get('/health', (_req, res) => {
  const env = getEnv();
  res.json({
    success: true,
    service: 'DatePe Profile Photo Analyzer API',
    geminiConfigured: isGeminiConfigured(),
    geminiModel: env.geminiModel,
    databaseConnected: isDatabaseConnected(),
  });
});

router.get('/rubric', (_req, res) => {
  res.json({
    success: true,
    rubric: {
      categories: RUBRIC_CATEGORIES,
      hardPolicyGates: Object.values(HARD_POLICY_GATES),
      fairnessGuardrails: FAIRNESS_GUARDRAILS,
    },
  });
});

router.post('/analyze/single', upload.single('photo'), async (req, res, next) => {
  try {
    if (!req.file) {
      throw new AppError('Please upload a photo under the "photo" field.', 400, 'MISSING_PHOTO');
    }

    const startedAt = Date.now();
    const result = await analyzeOneFile(req.file);
    const processingMs = Date.now() - startedAt;

    const recordId = await saveAnalysisRecord({
      mode: 'single',
      photoCount: 1,
      topVerdict: result.suitability.verdictLabel,
      topScoreOutOf10: result.rating.scoreOutOf10,
      modelUsed: result.modelUsed,
      summaryPayload: { fileName: result.fileName, rating: result.rating },
    });

    res.json({
      success: true,
      data: {
        mode: 'single',
        analyzedAt: new Date().toISOString(),
        processingMs,
        recordId,
        result,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/analyze/batch', upload.array('photos', 3), async (req, res, next) => {
  try {
    const files = req.files || [];
    if (files.length !== 3) {
      throw new AppError(
        `Please upload exactly 3 photos to rank (received ${files.length}).`,
        400,
        'INVALID_BATCH_COUNT'
      );
    }

    const startedAt = Date.now();
    // Stagger requests by 250ms to stay gentle on Gemini free-tier RPM burst limits.
    const analyzed = await Promise.all(
      files.map(async (file, idx) => {
        if (idx > 0) await delay(idx * 250);
        return analyzeOneFile(file);
      })
    );

    const ranking = rankMultiplePhotos(analyzed);
    const processingMs = Date.now() - startedAt;
    const top = ranking.rankedPhotos[0];

    const recordId = await saveAnalysisRecord({
      mode: 'batch',
      photoCount: files.length,
      topVerdict: top?.suitability?.verdictLabel,
      topScoreOutOf10: top?.rating?.scoreOutOf10,
      modelUsed: top?.modelUsed,
      summaryPayload: {
        rankedOrder: ranking.rankedPhotos.map((p) => ({
          rank: p.rank,
          fileName: p.fileName,
          scoreOutOf10: p.rating.scoreOutOf10,
        })),
      },
    });

    res.json({
      success: true,
      data: {
        mode: 'batch',
        analyzedAt: new Date().toISOString(),
        processingMs,
        recordId,
        ...ranking,
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
