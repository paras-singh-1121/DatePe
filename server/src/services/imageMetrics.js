import sharp from 'sharp';
import { PIXEL_THRESHOLDS } from '../constants/scoringRubric.js';

/**
 * Step 1 of the hybrid pipeline:
 * Measures real dimensions, aspect ratio, brightness, and Laplacian edge sharpness
 * on the original photo BEFORE creating a lightweight 1024px JPEG for Gemini Vision.
 */
export async function inspectAndOptimizeImage(inputBuffer, originalMime = 'image/jpeg') {
  const metadata = await sharp(inputBuffer).metadata();

  // EXIF orientations 5..8 rotate 90/270 deg and swap width/height.
  const swapsAxes = (metadata.orientation || 1) >= 5;
  const width = swapsAxes ? metadata.height || 0 : metadata.width || 0;
  const height = swapsAxes ? metadata.width || 0 : metadata.height || 0;
  const minDimension = Math.min(width, height);
  const aspectRatio = height > 0 ? Number((width / height).toFixed(2)) : 1;

  const orientation =
    aspectRatio < 0.92 ? 'portrait' : aspectRatio > 1.08 ? 'landscape' : 'square';

  const { data: grayPixels, info } = await sharp(inputBuffer)
    .rotate()
    .resize(320, 320, { fit: 'inside', withoutEnlargement: true })
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const pixelStats = computePixelStats(grayPixels, info.width, info.height);
  const resolutionStatus =
    minDimension < PIXEL_THRESHOLDS.hardMinWidthOrHeight
      ? 'critically_low'
      : minDimension < PIXEL_THRESHOLDS.minRecommendedWidthOrHeight
      ? 'low'
      : minDimension < 900
      ? 'good'
      : 'high';

  const aspectStatus =
    aspectRatio >= 0.62 && aspectRatio <= 0.92
      ? 'ideal_portrait'
      : aspectRatio <= 1.12 && aspectRatio > 0.92
      ? 'good_square'
      : aspectRatio <= 1.55 && aspectRatio > 1.12
      ? 'acceptable_landscape'
      : aspectRatio < 0.5
      ? 'tall_screenshot_ratio'
      : aspectRatio < 0.62
      ? 'narrow_vertical'
      : 'wide_crop_risk';

  // Resize to max 1024px JPEG (~100KB) so Gemini Vision stays fast and within free-tier quotas.
  const optimizedBuffer = await sharp(inputBuffer)
    .rotate()
    .resize(1024, 1024, { fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 82, mozjpeg: true })
    .toBuffer();

  return {
    technicalMetrics: {
      width,
      height,
      minDimension,
      maxDimension: Math.max(width, height),
      megapixels: Number(((width * height) / 1_000_000).toFixed(2)),
      aspectRatio,
      orientation,
      format: metadata.format || originalMime.split('/')[1] || 'unknown',
      fileSizeKB: Math.round(inputBuffer.length / 1024),
      optimizedPayloadKB: Math.round(optimizedBuffer.length / 1024),
      resolutionStatus,
      aspectStatus,
      ...pixelStats,
    },
    geminiImage: {
      base64: optimizedBuffer.toString('base64'),
      mimeType: 'image/jpeg',
    },
  };
}

function computePixelStats(pixels, width, height) {
  const total = width * height;
  if (!total || width < 3 || height < 3) {
    return {
      meanBrightness: 128,
      contrastStdDev: 40,
      sharpnessScore: 20,
      exposureStatus: 'balanced',
      blurStatus: 'acceptable',
    };
  }

  let sum = 0;
  for (let i = 0; i < total; i += 1) sum += pixels[i];
  const meanBrightness = sum / total;

  let sqDiff = 0;
  for (let i = 0; i < total; i += 1) {
    const d = pixels[i] - meanBrightness;
    sqDiff += d * d;
  }
  const contrastStdDev = Math.sqrt(sqDiff / total);

  // 3x3 Laplacian edge energy to detect focus/motion blur deterministically.
  let lapSum = 0;
  let lapSqSum = 0;
  let count = 0;
  for (let y = 1; y < height - 1; y += 1) {
    const row = y * width;
    for (let x = 1; x < width - 1; x += 1) {
      const i = row + x;
      const lap = 4 * pixels[i] - pixels[i - 1] - pixels[i + 1] - pixels[i - width] - pixels[i + width];
      lapSum += lap;
      lapSqSum += lap * lap;
      count += 1;
    }
  }
  const lapMean = count ? lapSum / count : 0;
  const sharpnessScore = Math.sqrt(Math.max(0, count ? lapSqSum / count - lapMean * lapMean : 0));

  const exposureStatus =
    meanBrightness < PIXEL_THRESHOLDS.severeDarkBrightness
      ? 'severely_dark'
      : meanBrightness < PIXEL_THRESHOLDS.idealMinBrightness
      ? 'underexposed'
      : meanBrightness > PIXEL_THRESHOLDS.severeOverexposedBrightness
      ? 'severely_overexposed'
      : meanBrightness > PIXEL_THRESHOLDS.idealMaxBrightness
      ? 'overexposed'
      : 'balanced';

  const blurStatus =
    sharpnessScore < PIXEL_THRESHOLDS.severeBlurLaplacianStd
      ? 'severely_blurry'
      : sharpnessScore < PIXEL_THRESHOLDS.softBlurLaplacianStd
      ? 'soft'
      : sharpnessScore < PIXEL_THRESHOLDS.goodSharpnessLaplacianStd
      ? 'acceptable'
      : 'crisp';

  return {
    meanBrightness: Number(meanBrightness.toFixed(1)),
    contrastStdDev: Number(contrastStdDev.toFixed(1)),
    sharpnessScore: Number(sharpnessScore.toFixed(1)),
    exposureStatus,
    blurStatus,
  };
}
