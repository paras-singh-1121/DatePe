import assert from 'node:assert/strict';
import test from 'node:test';
import sharp from 'sharp';
import { inspectAndOptimizeImage } from '../services/imageMetrics.js';
import { evaluateProfilePhoto, rankMultiplePhotos } from '../services/scoringEngine.js';

function createMockSignals(overrides = {}) {
  const base = {
    safety: { isSafe: true, riskCategory: 'none', reason: 'Clean portrait photo.' },
    subject: {
      faceCount: 1,
      primaryFaceClear: true,
      faceSizeInFrame: 'balanced',
      eyesClearlyVisible: true,
      sunglassesDetected: false,
      faceCovered: false,
      coverType: 'none',
      groupPhotoAmbiguous: false,
    },
    signals: {
      faceVisibility: { score: 90, observation: 'Single face clearly visible.' },
      lightingClarity: {
        score: 88,
        lightingType: 'natural_soft',
        isBlurry: false,
        observation: 'Soft even daylight across the face.',
      },
      expressionEyeContact: {
        score: 90,
        expression: 'warm_smile',
        eyeContact: 'direct_engaging',
        observation: 'Genuine relaxed smile and clear eye contact.',
      },
      framingPose: {
        score: 86,
        framing: 'chest_up',
        poseOpenness: 'open_relaxed',
        observation: 'Comfortable chest-up portrait framing.',
      },
      backgroundContext: {
        score: 85,
        settingQuality: 'clean_scenic',
        observation: 'Softly blurred outdoor park greenery.',
      },
      authenticity: {
        score: 92,
        looksRealAndRecent: true,
        isScreenshotOrMeme: false,
        heavyFilterDetected: false,
        observation: 'Natural skin texture and authentic colors.',
      },
    },
    specificStrengths: ['Warm natural smile', 'Even daylight on face'],
    specificWeaknesses: [],
    contextualTips: ['Keep this as your primary opener photo.'],
    aiImpressionOutOf10: 8.9,
  };

  return {
    ...base,
    ...overrides,
    safety: { ...base.safety, ...(overrides.safety || {}) },
    subject: { ...base.subject, ...(overrides.subject || {}) },
    signals: {
      ...base.signals,
      ...(overrides.signals || {}),
    },
  };
}

function createMockMetrics(overrides = {}) {
  return {
    width: 900,
    height: 1125,
    minDimension: 900,
    maxDimension: 1125,
    megapixels: 1.01,
    aspectRatio: 0.8,
    orientation: 'portrait',
    format: 'jpeg',
    fileSizeKB: 320,
    optimizedPayloadKB: 110,
    hasExif: true,
    meanBrightness: 132,
    contrastStdDev: 48,
    darkPixelPct: 2.1,
    blownHighlightPct: 1.4,
    sharpnessScore: 28.5,
    exposureStatus: 'balanced',
    blurStatus: 'crisp',
    resolutionStatus: 'high',
    aspectStatus: 'ideal_portrait',
    ...overrides,
  };
}

test('evaluates strong portrait photo as Suitable with high score', () => {
  const result = evaluateProfilePhoto({
    technicalMetrics: createMockMetrics(),
    visionSignals: createMockSignals(),
    fileName: 'golden-hour.jpg',
  });

  assert.equal(result.suitability.suitableToUse, true);
  assert.equal(result.suitability.verdictTier, 'suitable_strong');
  assert.ok(result.rating.scoreOutOf10 >= 8.5);
  assert.equal(result.aiAudit.gatesTriggered.length, 0);
});

test('overrides overly generous AI score when deterministic pixel analysis catches tiny blurry dark photo', () => {
  const result = evaluateProfilePhoto({
    technicalMetrics: createMockMetrics({
      width: 220,
      height: 220,
      minDimension: 220,
      resolutionStatus: 'critically_low',
      sharpnessScore: 5.2,
      blurStatus: 'severely_blurry',
      meanBrightness: 30,
      exposureStatus: 'severely_dark',
    }),
    visionSignals: createMockSignals({
      aiImpressionOutOf10: 8.2,
    }),
    fileName: 'tiny-blur.jpg',
  });

  assert.equal(result.suitability.suitableToUse, false);
  assert.ok(result.rating.scoreOutOf10 <= 5.0);
  assert.ok(result.aiAudit.ruleCorrections.length >= 1);
  assert.ok(result.aiAudit.gatesTriggered.some((g) => g.id === 'SEVERE_TECHNICAL_DEFECT'));
  assert.ok(result.aiAudit.adjustmentDelta < 0);
});

test('enforces sunglasses gate and caps score even when lighting and background are high', () => {
  const result = evaluateProfilePhoto({
    technicalMetrics: createMockMetrics(),
    visionSignals: createMockSignals({
      subject: {
        sunglassesDetected: true,
        eyesClearlyVisible: false,
        coverType: 'sunglasses',
      },
      aiImpressionOutOf10: 7.9,
    }),
    fileName: 'beach-shades.jpg',
  });

  assert.equal(result.suitability.suitableToUse, false);
  assert.ok(result.rating.scoreOutOf10 <= 5.2);
  assert.ok(result.aiAudit.gatesTriggered.some((g) => g.id === 'SUNGLASSES'));
  assert.ok(result.improvementPlan.projectedScoreOutOf10 > result.rating.scoreOutOf10);
});

test('blocks unsafe photos via safety moderation gate', () => {
  const result = evaluateProfilePhoto({
    technicalMetrics: createMockMetrics(),
    visionSignals: createMockSignals({
      safety: {
        isSafe: false,
        riskCategory: 'nudity_explicit',
        reason: 'Explicit content violates profile photo guidelines.',
      },
    }),
  });

  assert.equal(result.suitability.suitableToUse, false);
  assert.equal(result.suitability.verdictTier, 'unsafe');
  assert.ok(result.rating.scoreOutOf10 <= 1.0);
});

test('blocks ambiguous group photos as main profile picks', () => {
  const result = evaluateProfilePhoto({
    technicalMetrics: createMockMetrics(),
    visionSignals: createMockSignals({
      subject: {
        faceCount: 4,
        primaryFaceClear: false,
        groupPhotoAmbiguous: true,
      },
    }),
  });

  assert.equal(result.suitability.suitableToUse, false);
  assert.ok(result.rating.scoreOutOf10 <= 4.0);
  assert.ok(result.aiAudit.gatesTriggered.some((g) => g.id === 'GROUP_PHOTO'));
});

test('ranks 3 photos from most likeable to least likeable with comparative explanation', () => {
  const photoWeak = evaluateProfilePhoto({
    technicalMetrics: createMockMetrics({ aspectRatio: 1.9, aspectStatus: 'wide_crop_risk' }),
    visionSignals: createMockSignals({
      subject: { sunglassesDetected: true, eyesClearlyVisible: false, coverType: 'sunglasses' },
      signals: {
        ...createMockSignals().signals,
        backgroundContext: { score: 45, settingQuality: 'cluttered_distracting', observation: 'Messy room.' },
      },
    }),
    fileName: 'photo-c.jpg',
  });

  const photoBest = evaluateProfilePhoto({
    technicalMetrics: createMockMetrics(),
    visionSignals: createMockSignals(),
    fileName: 'photo-a.jpg',
  });

  const photoMiddle = evaluateProfilePhoto({
    technicalMetrics: createMockMetrics({ meanBrightness: 70, exposureStatus: 'balanced' }),
    visionSignals: createMockSignals({
      signals: {
        ...createMockSignals().signals,
        expressionEyeContact: {
          score: 68,
          expression: 'neutral_serious',
          eyeContact: 'direct_engaging',
          observation: 'Slightly serious expression.',
        },
        lightingClarity: {
          score: 72,
          lightingType: 'indoor_even',
          isBlurry: false,
          observation: 'Indoor ambient lighting.',
        },
      },
    }),
    fileName: 'photo-b.jpg',
  });

  const ranked = rankMultiplePhotos([photoWeak, photoMiddle, photoBest]);

  assert.equal(ranked.rankedPhotos.length, 3);
  assert.equal(ranked.rankedPhotos[0].fileName, 'photo-a.jpg');
  assert.equal(ranked.rankedPhotos[0].rank, 1);
  assert.equal(ranked.rankedPhotos[1].fileName, 'photo-b.jpg');
  assert.equal(ranked.rankedPhotos[1].rank, 2);
  assert.equal(ranked.rankedPhotos[2].fileName, 'photo-c.jpg');
  assert.equal(ranked.rankedPhotos[2].rank, 3);
  assert.ok(ranked.rankedPhotos[0].comparisonReason.includes('Ranks #1'));
  assert.ok(ranked.fairnessNote.includes('zero facial recognition'));
});

test('inspectAndOptimizeImage accurately measures dimensions and creates optimized Gemini payload', async () => {
  // Generate a synthetic 800x1000 noisy/gradient PNG buffer using sharp
  const width = 800;
  const height = 1000;
  const raw = Buffer.alloc(width * height * 3);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const idx = (y * width + x) * 3;
      raw[idx] = (x * 7) % 255;
      raw[idx + 1] = (y * 5) % 255;
      raw[idx + 2] = 140;
    }
  }

  const inputJpeg = await sharp(raw, { raw: { width, height, channels: 3 } })
    .jpeg({ quality: 90 })
    .toBuffer();

  const { technicalMetrics, geminiImage } = await inspectAndOptimizeImage(inputJpeg, 'image/jpeg');

  assert.equal(technicalMetrics.width, 800);
  assert.equal(technicalMetrics.height, 1000);
  assert.equal(technicalMetrics.orientation, 'portrait');
  assert.equal(technicalMetrics.aspectStatus, 'ideal_portrait');
  assert.equal(technicalMetrics.resolutionStatus, 'good');
  assert.equal(geminiImage.mimeType, 'image/jpeg');
  assert.ok(geminiImage.base64.length > 100);
});
