import { GoogleGenAI, Type } from '@google/genai';
import { getEnv, isGeminiConfigured } from '../config/env.js';

export class AppError extends Error {
  constructor(message, statusCode = 500, code = 'INTERNAL_ERROR') {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

const SIGNAL_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    safety: {
      type: Type.OBJECT,
      properties: {
        isSafe: { type: Type.BOOLEAN },
        riskCategory: {
          type: Type.STRING,
          enum: ['none', 'nudity_explicit', 'minor_risk', 'violence_weapon', 'hate_symbol', 'other_unsafe'],
        },
        reason: { type: Type.STRING },
      },
      required: ['isSafe', 'riskCategory', 'reason'],
    },
    subject: {
      type: Type.OBJECT,
      properties: {
        faceCount: { type: Type.INTEGER },
        primaryFaceClear: { type: Type.BOOLEAN },
        faceSizeInFrame: { type: Type.STRING, enum: ['tiny', 'distant', 'balanced', 'too_close', 'none'] },
        eyesClearlyVisible: { type: Type.BOOLEAN },
        sunglassesDetected: { type: Type.BOOLEAN },
        faceCovered: { type: Type.BOOLEAN },
        coverType: { type: Type.STRING, enum: ['none', 'sunglasses', 'mask', 'hand', 'hat_shadow', 'other'] },
        groupPhotoAmbiguous: { type: Type.BOOLEAN },
      },
      required: [
        'faceCount',
        'primaryFaceClear',
        'faceSizeInFrame',
        'eyesClearlyVisible',
        'sunglassesDetected',
        'faceCovered',
        'coverType',
        'groupPhotoAmbiguous',
      ],
    },
    signals: {
      type: Type.OBJECT,
      properties: {
        faceVisibility: {
          type: Type.OBJECT,
          properties: { score: { type: Type.NUMBER }, observation: { type: Type.STRING } },
          required: ['score', 'observation'],
        },
        lightingClarity: {
          type: Type.OBJECT,
          properties: {
            score: { type: Type.NUMBER },
            lightingType: {
              type: Type.STRING,
              enum: ['natural_soft', 'golden_hour', 'indoor_even', 'harsh_shadow', 'backlit', 'dim_dark', 'flash_glare'],
            },
            isBlurry: { type: Type.BOOLEAN },
            observation: { type: Type.STRING },
          },
          required: ['score', 'lightingType', 'isBlurry', 'observation'],
        },
        expressionEyeContact: {
          type: Type.OBJECT,
          properties: {
            score: { type: Type.NUMBER },
            expression: {
              type: Type.STRING,
              enum: ['warm_smile', 'relaxed_friendly', 'neutral_serious', 'tense_forced', 'looking_away', 'not_visible'],
            },
            eyeContact: { type: Type.STRING, enum: ['direct_engaging', 'pleasant_candid', 'avoidant', 'obscured'] },
            observation: { type: Type.STRING },
          },
          required: ['score', 'expression', 'eyeContact', 'observation'],
        },
        framingPose: {
          type: Type.OBJECT,
          properties: {
            score: { type: Type.NUMBER },
            framing: {
              type: Type.STRING,
              enum: ['head_and_shoulders', 'chest_up', 'waist_up', 'full_body', 'extreme_closeup', 'awkward_crop'],
            },
            poseOpenness: { type: Type.STRING, enum: ['open_relaxed', 'natural_candid', 'stiff_frontal', 'slouched_closed'] },
            observation: { type: Type.STRING },
          },
          required: ['score', 'framing', 'poseOpenness', 'observation'],
        },
        backgroundContext: {
          type: Type.OBJECT,
          properties: {
            score: { type: Type.NUMBER },
            settingQuality: {
              type: Type.STRING,
              enum: ['clean_scenic', 'pleasant_indoor', 'neutral_plain', 'slightly_busy', 'cluttered_distracting', 'mirror_bathroom'],
            },
            observation: { type: Type.STRING },
          },
          required: ['score', 'settingQuality', 'observation'],
        },
        authenticity: {
          type: Type.OBJECT,
          properties: {
            score: { type: Type.NUMBER },
            looksRealAndRecent: { type: Type.BOOLEAN },
            isScreenshotOrMeme: { type: Type.BOOLEAN },
            heavyFilterDetected: { type: Type.BOOLEAN },
            observation: { type: Type.STRING },
          },
          required: ['score', 'looksRealAndRecent', 'isScreenshotOrMeme', 'heavyFilterDetected', 'observation'],
        },
      },
      required: [
        'faceVisibility',
        'lightingClarity',
        'expressionEyeContact',
        'framingPose',
        'backgroundContext',
        'authenticity',
      ],
    },
    specificStrengths: { type: Type.ARRAY, items: { type: Type.STRING } },
    specificWeaknesses: { type: Type.ARRAY, items: { type: Type.STRING } },
    contextualTips: { type: Type.ARRAY, items: { type: Type.STRING } },
    aiImpressionOutOf10: { type: Type.NUMBER },
  },
  required: [
    'safety',
    'subject',
    'signals',
    'specificStrengths',
    'specificWeaknesses',
    'contextualTips',
    'aiImpressionOutOf10',
  ],
};

const VISION_SYSTEM_PROMPT = `You are an objective photography-presentation evaluator for DatePe (a dating app).
Inspect photographic presentation signals in the uploaded image and return structured JSON matching the schema.

FAIRNESS & PRIVACY RULES:
1. NEVER judge attractiveness, facial beauty, body shape, skin tone, race, ethnicity, gender, or age.
2. NEVER perform facial recognition or guess a person's identity.
3. Score each of the 6 presentation pillars from 0 to 100 based solely on photographic craft and profile clarity.
4. Keep strengths, weaknesses, and tips factual, specific to this photo, and constructive.`;

let cachedClient = null;
let cachedApiKey = '';
let cachedVertexMode = false;

function getGeminiClient() {
  const env = getEnv();

  if (!isGeminiConfigured()) {
    throw new AppError(
      'GEMINI_API_KEY is missing in server/.env.',
      503,
      'GEMINI_API_KEY_MISSING'
    );
  }

  if (!cachedClient || cachedApiKey !== env.geminiApiKey) {
    cachedClient = new GoogleGenAI({
      apiKey: env.geminiApiKey,
      vertexai: false,
    });

    cachedApiKey = env.geminiApiKey;
  }

  return { ai: cachedClient, env };
}


function extractGoogleErrorMessage(err) {
  const raw = String(err?.message || 'Unknown Gemini API error');
  try {
    const parsed = JSON.parse(raw);
    return parsed?.error?.message || raw;
  } catch {
    return raw;
  }
}

function formatKeyRejectionError(err) {
  const googleMessage = extractGoogleErrorMessage(err);
  const status = err?.status || err?.statusCode || 401;

  if (googleMessage.toLowerCase().includes('suspended')) {
    return new AppError(
      `Your Google API key is associated with a suspended project. Create a new API key under a new active Google AI Studio project. Original error: ${googleMessage}`,
      403,
      'GEMINI_PROJECT_SUSPENDED'
    );
  }

  return new AppError(
    `Gemini API request failed (${status}): ${googleMessage}`,
    status,
    'GEMINI_API_ERROR'
  );
}


async function discoverFlashModel(ai) {
  try {
    const pager = await ai.models.list();
    for await (const model of pager) {
      const name = (model.name || '').replace(/^models\//, '');
      const actions = model.supportedActions || [];
      if (name.includes('flash') && (actions.length === 0 || actions.includes('generateContent'))) {
        return name;
      }
    }
  } catch {
    return null;
  }
  return null;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Step 2 of the hybrid pipeline:
 * Calls Google Gemini Vision API with structured JSON schema + automatic Flash model fallback.
 */
export async function extractVisualSignals(
  base64Image,
  mimeType = 'image/jpeg'
) {
  const { ai, env } = getGeminiClient();

  const candidates = Array.from(
    new Set([
      env.geminiModel,
      ...env.geminiFallbackModels
    ].filter(Boolean))
  );

  // Keep the remaining existing analysis code below.
  const imagePart = { inlineData: { data: base64Image, mimeType } };

  const runModel = async (model) => {
    const response = await ai.models.generateContent({
      model,
      contents: [
        imagePart,
        { text: 'Evaluate this dating profile photo for presentation signals, safety, and usability. Return JSON.' },
      ],
      config: {
        systemInstruction: VISION_SYSTEM_PROMPT,
        temperature: 0.2,
        responseMimeType: 'application/json',
        responseSchema: SIGNAL_SCHEMA,
      },
    });
    if (!response?.text) throw new Error('Empty response from Gemini Vision API.');
    return JSON.parse(response.text);
  };

  let lastError = null;

  for (const model of candidates) {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const visionSignals = await runModel(model);
        return { visionSignals, modelUsed: model };
      } catch (err) {
        lastError = err;
        const msg = extractGoogleErrorMessage(err).toLowerCase();
        const status = err?.status || err?.statusCode;

        if (status === 401 || status === 403 || msg.includes('api key not valid') || msg.includes('permission denied')) {
          throw formatKeyRejectionError(err);
        }
        if (status === 404 || msg.includes('not found') || msg.includes('not supported')) {
          break; // Try next model
        }
        if (status === 429 || status === 503 || msg.includes('quota') || msg.includes('rate')) {
          if (attempt === 0) {
            await sleep(1000);
            continue;
          }
          break;
        }
        break;
      }
    }
  }

  // Last-resort auto-discovery if every static Flash name returned 404
  const discovered = await discoverFlashModel(ai);
  if (discovered && !candidates.includes(discovered)) {
    try {
      const visionSignals = await runModel(discovered);
      return { visionSignals, modelUsed: discovered };
    } catch (err) {
      lastError = err;
    }
  }

  const finalStatus = lastError?.status || lastError?.statusCode;
  if (finalStatus === 429) {
    throw new AppError(
      'Google Gemini free-tier rate limit reached temporarily. Wait a few seconds and retry.',
      429,
      'GEMINI_RATE_LIMITED'
    );
  }

  throw new AppError(
    `Gemini Vision error: ${extractGoogleErrorMessage(lastError)}`,
    502,
    'GEMINI_UPSTREAM_ERROR'
  );
}
