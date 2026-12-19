/**
 * DatePe Profile Photo Scoring Rubric & Fairness Guardrails
 *
 * Weighted rubric grounded in dating-profile conversion research:
 * - Solo, unobstructed face & visible eyes build immediate warmth and trust.
 * - Balanced lighting & crisp focus signal effort and authenticity.
 * - Genuine expression & eye connection outperform neutral/tense poses.
 * - Portrait/vertical framing fits mobile dating cards without harsh cropping.
 */
export const RUBRIC_CATEGORIES = [
  {
    key: 'faceVisibility',
    label: 'Face Visibility & Presence',
    weight: 0.25,
    rationale:
      'Profile viewers decide in under a second; a single, clearly visible face with unobstructed eyes creates immediate trust.',
  },
  {
    key: 'lightingClarity',
    label: 'Lighting, Sharpness & Resolution',
    weight: 0.20,
    rationale:
      'Even lighting, accurate exposure, and sharp focus make facial expressions readable and prevent low-effort impressions.',
  },
  {
    key: 'expressionEyeContact',
    label: 'Expression & Eye Contact',
    weight: 0.20,
    rationale:
      'Warm smiles and natural eye contact measurably increase approachability and perceived friendliness on dating cards.',
  },
  {
    key: 'framingPose',
    label: 'Pose, Framing & Dimensions',
    weight: 0.15,
    rationale:
      'Relaxed shoulders, waist-up or chest-up framing, and vertical/square aspect ratios display cleanly on mobile screens.',
  },
  {
    key: 'backgroundContext',
    label: 'Background & Environment',
    weight: 0.10,
    rationale:
      'Clean or scenic backgrounds keep attention on the person and add subtle personality cues without visual clutter.',
  },
  {
    key: 'authenticity',
    label: 'Authenticity & Naturalness',
    weight: 0.10,
    rationale:
      'Natural color and unedited candidness outperform heavy beauty filters, screenshots, and overly staged studio looks.',
  },
];

export const HARD_POLICY_GATES = {
  SAFETY_FLAG: {
    id: 'SAFETY_FLAG',
    maxScore10: 1.0,
    forceUnsuitable: true,
    label: 'Safety & Moderation Gate',
    description: 'Blocks NSFW, explicit, violent, hateful, or underage-risk imagery from profile use.',
  },
  NO_FACE: {
    id: 'NO_FACE',
    maxScore10: 2.0,
    forceUnsuitable: true,
    label: 'Missing Human Subject',
    description: 'Primary profile photos must clearly feature a real person.',
  },
  GROUP_PHOTO: {
    id: 'GROUP_PHOTO',
    maxScore10: 4.0,
    forceUnsuitable: true,
    label: 'Group Photo Ambiguity',
    description: 'Multiple prominent faces force viewers to guess who the profile belongs to.',
  },
  FACE_COVERED: {
    id: 'FACE_COVERED',
    maxScore10: 4.5,
    forceUnsuitable: true,
    label: 'Covered Face Obstruction',
    description: 'Masks, hands, helmets, or heavy shadows obscuring key facial features.',
  },
  SUNGLASSES: {
    id: 'SUNGLASSES',
    maxScore10: 5.2,
    forceUnsuitable: true,
    label: 'Hidden Eyes (Sunglasses)',
    description: 'Sunglasses hide eye expression, reducing perceived warmth and trustworthiness on first impression.',
  },
  SEVERE_TECHNICAL_DEFECT: {
    id: 'SEVERE_TECHNICAL_DEFECT',
    maxScore10: 5.0,
    forceUnsuitable: true,
    label: 'Severe Resolution / Blur / Darkness Gate',
    description: 'Deterministic pixel inspection caught ultra-low resolution, severe blur, or extreme underexposure.',
  },
  HEAVY_FILTER_OR_SCREENSHOT: {
    id: 'HEAVY_FILTER_OR_SCREENSHOT',
    maxScore10: 6.0,
    forceUnsuitable: false,
    label: 'Authenticity Gate (Filter / Screenshot)',
    description: 'Heavy smoothing filters, stickers, or mobile UI screenshots reduce authenticity.',
  },
};

export const FAIRNESS_GUARDRAILS = [
  'Scores measure photographic craft and presentation signals only — never physical attractiveness, facial geometry, age, gender, skin tone, ethnicity, or body type.',
  'Zero facial recognition, identity verification, or biometric matching is ever performed, including in 3-photo comparison mode.',
  'Objective technical metrics (resolution, aspect ratio, brightness, edge sharpness) are computed deterministically before AI interpretation to prevent subjective bias.',
  'AI vision outputs are constrained to structured visual observations and audited against deterministic rules and hard policy caps.',
];

export const PIXEL_THRESHOLDS = {
  minRecommendedWidthOrHeight: 600,
  hardMinWidthOrHeight: 320,
  idealMinBrightness: 65,
  idealMaxBrightness: 205,
  severeDarkBrightness: 42,
  severeOverexposedBrightness: 235,
  minContrastStdDev: 28,
  severeBlurLaplacianStd: 9,
  softBlurLaplacianStd: 16,
  goodSharpnessLaplacianStd: 25,
};
