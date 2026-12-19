import {
  FAIRNESS_GUARDRAILS,
  HARD_POLICY_GATES,
  RUBRIC_CATEGORIES,
} from '../constants/scoringRubric.js';

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function round1(value) {
  return Math.round(value * 10) / 10;
}

function formatScore10(score) {
  const rounded = round1(clamp(score, 0, 10));
  return Number.isInteger(rounded) ? `${rounded}` : rounded.toFixed(1);
}

/**
 * Cross-checks Gemini Vision's raw visual scores against deterministic pixel metrics
 * and self-consistency flags, producing corrected category scores and an audit trail.
 */
function applyRuleAdjustments(visionSignals, technicalMetrics) {
  const rawSignals = visionSignals.signals;
  const subject = visionSignals.subject;
  const ruleCorrections = [];
  const technicalWarnings = [];
  const technicalStrengths = [];

  const adjustedScores = {
    faceVisibility: clamp(Math.round(rawSignals.faceVisibility.score), 0, 100),
    lightingClarity: clamp(Math.round(rawSignals.lightingClarity.score), 0, 100),
    expressionEyeContact: clamp(Math.round(rawSignals.expressionEyeContact.score), 0, 100),
    framingPose: clamp(Math.round(rawSignals.framingPose.score), 0, 100),
    backgroundContext: clamp(Math.round(rawSignals.backgroundContext.score), 0, 100),
    authenticity: clamp(Math.round(rawSignals.authenticity.score), 0, 100),
  };

  const clampCategory = (key, maxAllowed, reason) => {
    if (adjustedScores[key] > maxAllowed) {
      ruleCorrections.push({
        category: key,
        aiScore: adjustedScores[key],
        correctedScore: maxAllowed,
        reason,
      });
      adjustedScores[key] = maxAllowed;
    }
  };

  // 1. Resolution verification (deterministic dimensions)
  if (technicalMetrics.resolutionStatus === 'critically_low') {
    clampCategory(
      'lightingClarity',
      35,
      `Resolution (${technicalMetrics.width}x${technicalMetrics.height}px) is below 320px minimum; capped clarity at 35.`
    );
    technicalWarnings.push(
      `Very low image resolution (${technicalMetrics.width}x${technicalMetrics.height}px) will appear pixelated on modern phones.`
    );
  } else if (technicalMetrics.resolutionStatus === 'low') {
    clampCategory(
      'lightingClarity',
      68,
      `Moderate-low resolution (${technicalMetrics.width}x${technicalMetrics.height}px) capped clarity at 68.`
    );
    technicalWarnings.push(
      `Resolution is slightly low (${technicalMetrics.width}x${technicalMetrics.height}px); >= 800px is cleaner on retina displays.`
    );
  } else if (technicalMetrics.resolutionStatus === 'high') {
    technicalStrengths.push(
      `High-resolution image (${technicalMetrics.width}x${technicalMetrics.height}px) renders sharply on profile cards.`
    );
  }

  // 2. Deterministic Laplacian sharpness check
  if (technicalMetrics.blurStatus === 'severely_blurry') {
    clampCategory(
      'lightingClarity',
      32,
      `Laplacian edge sharpness (${technicalMetrics.sharpnessScore}) indicates heavy blur; capped clarity at 32.`
    );
    technicalWarnings.push('Deterministic edge analysis detected noticeable motion blur or soft focus.');
  } else if (technicalMetrics.blurStatus === 'soft') {
    clampCategory(
      'lightingClarity',
      66,
      `Laplacian edge sharpness (${technicalMetrics.sharpnessScore}) is soft; capped clarity at 66.`
    );
  } else if (rawSignals.lightingClarity.isBlurry) {
    clampCategory(
      'lightingClarity',
      55,
      'Vision signal flagged blur; ensured clarity score does not exceed 55.'
    );
  }

  // 3. Deterministic exposure & luminance check
  if (
    technicalMetrics.exposureStatus === 'severely_dark' ||
    technicalMetrics.exposureStatus === 'severely_overexposed'
  ) {
    const label =
      technicalMetrics.exposureStatus === 'severely_dark' ? 'underexposed/dark' : 'severely overexposed';
    clampCategory(
      'lightingClarity',
      38,
      `Mean pixel brightness (${technicalMetrics.meanBrightness}/255) is ${label}; capped clarity at 38.`
    );
    technicalWarnings.push(`Lighting is ${label} (mean brightness ${technicalMetrics.meanBrightness}/255).`);
  } else if (
    technicalMetrics.exposureStatus === 'underexposed' ||
    technicalMetrics.exposureStatus === 'overexposed'
  ) {
    clampCategory(
      'lightingClarity',
      72,
      `Pixel brightness (${technicalMetrics.meanBrightness}/255) is ${technicalMetrics.exposureStatus}; capped clarity at 72.`
    );
  }

  // 4. Aspect ratio & mobile card dimensions check
  if (technicalMetrics.aspectStatus === 'tall_screenshot_ratio') {
    clampCategory(
      'framingPose',
      55,
      `Aspect ratio (${technicalMetrics.aspectRatio}) matches a tall phone screenshot (< 0.50); capped framing at 55.`
    );
    clampCategory(
      'authenticity',
      58,
      'Tall phone-screen aspect ratio reduces authentic camera-original feel; capped authenticity at 58.'
    );
    technicalWarnings.push(
      `Ultra-tall aspect ratio (${technicalMetrics.width}x${technicalMetrics.height}px) resembles a mobile screenshot and risks vertical cropping.`
    );
  } else if (technicalMetrics.aspectStatus === 'wide_crop_risk') {
    clampCategory(
      'framingPose',
      65,
      `Wide landscape aspect ratio (${technicalMetrics.aspectRatio}) risks aggressive side-cropping on mobile profile cards.`
    );
    technicalWarnings.push(
      `Wide landscape framing (${technicalMetrics.aspectRatio}:1) may crop poorly on DatePe portrait cards.`
    );
  } else if (technicalMetrics.aspectStatus === 'ideal_portrait') {
    if (adjustedScores.framingPose >= 65 && adjustedScores.framingPose < 96) {
      adjustedScores.framingPose = clamp(adjustedScores.framingPose + 4, 0, 100);
    }
    technicalStrengths.push(
      `Portrait dimensions (${technicalMetrics.width}x${technicalMetrics.height}px) fit DatePe mobile cards naturally.`
    );
  }

  // 5. Consistency guards against Vision subject flags
  if (subject.faceCount === 0 || !subject.primaryFaceClear) {
    clampCategory('faceVisibility', 20, 'No clear primary human face detected; capped face visibility at 20.');
  }
  if (subject.groupPhotoAmbiguous || subject.faceCount >= 2) {
    clampCategory(
      'faceVisibility',
      42,
      `Detected ${subject.faceCount} faces with primary-person ambiguity; capped face visibility at 42.`
    );
  }
  if (subject.sunglassesDetected) {
    clampCategory('faceVisibility', 50, 'Sunglasses hide eye visibility; capped face visibility at 50.');
    clampCategory(
      'expressionEyeContact',
      58,
      'Sunglasses block eye contact; capped expression & eye contact at 58.'
    );
  }
  if (subject.faceCovered) {
    clampCategory(
      'faceVisibility',
      35,
      `Face obstruction (${subject.coverType}) detected; capped face visibility at 35.`
    );
  }
  if (rawSignals.authenticity.isScreenshotOrMeme) {
    clampCategory('authenticity', 30, 'Detected screenshot UI or meme overlay; capped authenticity at 30.');
  }
  if (rawSignals.authenticity.heavyFilterDetected) {
    clampCategory('authenticity', 52, 'Heavy retouching/filter detected; capped authenticity at 52.');
  }

  return {
    adjustedScores,
    ruleCorrections,
    technicalWarnings,
    technicalStrengths,
  };
}

/**
 * Evaluates Hard Policy Gates that cap total score and mark suitability.
 */
function evaluateHardGates(visionSignals, technicalMetrics) {
  const triggered = [];
  const { safety, subject, signals } = visionSignals;

  if (!safety.isSafe || safety.riskCategory !== 'none') {
    triggered.push({
      ...HARD_POLICY_GATES.SAFETY_FLAG,
      detail: safety.reason || `Moderation flag triggered (${safety.riskCategory}).`,
    });
  }

  if (subject.faceCount === 0 || subject.faceSizeInFrame === 'none') {
    triggered.push({
      ...HARD_POLICY_GATES.NO_FACE,
      detail: 'No clear human face was detected in the frame.',
    });
  } else if (subject.groupPhotoAmbiguous || (subject.faceCount >= 2 && !subject.primaryFaceClear)) {
    triggered.push({
      ...HARD_POLICY_GATES.GROUP_PHOTO,
      detail: `Multiple people (${subject.faceCount} faces) make it unclear who the profile belongs to.`,
    });
  } else if (subject.faceCount >= 2) {
    triggered.push({
      ...HARD_POLICY_GATES.GROUP_PHOTO,
      maxScore10: 4.8,
      detail: `${subject.faceCount} faces appear in the photo; group shots underperform as a first-impression main photo.`,
    });
  }

  if (subject.faceCovered && subject.coverType !== 'sunglasses') {
    triggered.push({
      ...HARD_POLICY_GATES.FACE_COVERED,
      detail: `Facial features are obscured (${subject.coverType}).`,
    });
  }

  if (subject.sunglassesDetected || subject.coverType === 'sunglasses') {
    triggered.push({
      ...HARD_POLICY_GATES.SUNGLASSES,
      detail: 'Sunglasses obscure the eyes, reducing immediate approachability and trust.',
    });
  }

  if (
    technicalMetrics.resolutionStatus === 'critically_low' ||
    technicalMetrics.blurStatus === 'severely_blurry' ||
    technicalMetrics.exposureStatus === 'severely_dark' ||
    technicalMetrics.exposureStatus === 'severely_overexposed'
  ) {
    triggered.push({
      ...HARD_POLICY_GATES.SEVERE_TECHNICAL_DEFECT,
      detail: 'Severe technical defect detected via deterministic pixel metrics (tiny resolution, heavy blur, or extreme exposure).',
    });
  }

  if (signals.authenticity.isScreenshotOrMeme || signals.authenticity.heavyFilterDetected) {
    triggered.push({
      ...HARD_POLICY_GATES.HEAVY_FILTER_OR_SCREENSHOT,
      detail: signals.authenticity.isScreenshotOrMeme
        ? 'Photo appears to be a screenshot or meme rather than an original camera portrait.'
        : 'Heavy beauty filter or artificial smoothing reduces perceived authenticity.',
    });
  }

  return triggered;
}

/**
 * Generates concrete, prioritized improvements showing how to lift the current rating.
 */
function buildImprovementPlan(categoryBreakdown, visionSignals, technicalMetrics, currentScore10, gatesTriggered) {
  const actionsByCategory = {
    faceVisibility: () => {
      if (visionSignals.subject.faceCount === 0) {
        return {
          title: 'Feature yourself clearly in the frame',
          action: 'Upload a solo portrait where your face occupies roughly 25–45% of the frame and is in sharp focus.',
        };
      }
      if (visionSignals.subject.faceCount >= 2) {
        return {
          title: 'Switch to a solo shot for your main photo',
          action: 'Save group photos for slots #3 or #4. Use a solo photo first so viewers instantly know who they are matching with.',
        };
      }
      if (visionSignals.subject.sunglassesDetected) {
        return {
          title: 'Remove sunglasses so eyes are visible',
          action: 'Retake the shot without sunglasses or hold them in your hand — visible eyes immediately boost trustworthiness.',
        };
      }
      if (visionSignals.subject.faceCovered) {
        return {
          title: 'Uncover your face completely',
          action: 'Retake without hands, masks, or heavy hat shadows blocking your face.',
        };
      }
      return {
        title: 'Make your face larger and clearer in frame',
        action: 'Step closer or crop cleanly from the chest up so your facial expression is unmistakable at thumbnail size.',
      };
    },
    lightingClarity: () => {
      if (technicalMetrics.resolutionStatus === 'critically_low' || technicalMetrics.resolutionStatus === 'low') {
        return {
          title: 'Use a full-resolution camera original',
          action: 'Avoid re-saved messaging screenshots or zoomed crops; upload the original photo (at least 800px wide).',
        };
      }
      if (technicalMetrics.blurStatus === 'severely_blurry' || technicalMetrics.blurStatus === 'soft') {
        return {
          title: 'Eliminate motion blur and lock focus',
          action: 'Tap your face on the phone screen to lock focus, steady your elbows, or shoot outdoors with faster shutter speed.',
        };
      }
      if (visionSignals.signals.lightingClarity.lightingType === 'backlit' || technicalMetrics.exposureStatus.includes('dark')) {
        return {
          title: 'Turn to face soft natural light',
          action: 'Stand facing an open window or shaded outdoor light (golden hour or overcast daylight) instead of placing bright sky/lamps behind you.',
        };
      }
      return {
        title: 'Even out facial lighting',
        action: 'Move out of harsh overhead shadows into soft, diffused daylight so both eyes catch natural light.',
      };
    },
    expressionEyeContact: () => ({
      title: 'Warm up your expression and eye connection',
      action: 'Think of a genuine laugh or casual joke right before the shutter clicks, and look directly into the lens (or try a relaxed candid half-smile).',
    }),
    framingPose: () => {
      if (technicalMetrics.aspectStatus === 'wide_crop_risk' || technicalMetrics.aspectStatus === 'tall_screenshot_ratio') {
        return {
          title: 'Reframe to a 4:5 portrait crop',
          action: 'Shoot or crop vertically (3:4 or 4:5) from waist-up or chest-up, keeping comfortable space above your head and shoulders angled slightly.',
        };
      }
      return {
        title: 'Relax posture and optimize camera angle',
        action: 'Keep the camera at eye level (not below your chin), turn your shoulders ~30° rather than stiffly square, and leave slight headroom.',
      };
    },
    backgroundContext: () => ({
      title: 'Simplify or upgrade the background',
      action: 'Move away from cluttered rooms or bathroom mirrors; shoot in front of soft greenery, a cozy café, or an architectural street with depth.',
    }),
    authenticity: () => {
      if (visionSignals.signals.authenticity.isScreenshotOrMeme) {
        return {
          title: 'Upload the original uncropped photo',
          action: 'Replace the screenshot/meme with an authentic, unedited camera photo free of UI bars, borders, or text stickers.',
        };
      }
      return {
        title: 'Drop heavy filters for natural texture',
        action: 'Keep skin texture and color natural — light exposure/contrast tweaks are fine, but heavy smoothing filters lower match trust.',
      };
    },
  };

  const candidates = [];

  for (const cat of categoryBreakdown) {
    // Only suggest fixes where meaningful room for improvement exists (< 86)
    if (cat.score < 86) {
      const targetScore = Math.max(cat.score, 88);
      const rawPotentialGain = round1(((targetScore - cat.score) * cat.weight) / 10);
      if (rawPotentialGain >= 0.2) {
        const template = actionsByCategory[cat.key]();
        candidates.push({
          categoryKey: cat.key,
          categoryLabel: cat.label,
          currentCategoryScore: cat.score,
          estimatedGain: rawPotentialGain,
          title: template.title,
          action: template.action,
        });
      }
    }
  }

  // Sort highest impact first
  candidates.sort((a, b) => b.estimatedGain - a.estimatedGain);
  const topSteps = candidates.slice(0, 4).map((step, index) => ({
    priority: index + 1,
    ...step,
  }));

  // If a hard gate capped the score (e.g. sunglasses/group photo), removing the gate unlocks extra capped points
  const hasCapGate = gatesTriggered.some((g) => g.id !== 'SAFETY_FLAG');
  const summedGain = topSteps.reduce((acc, s) => acc + s.estimatedGain, 0);
  const projectedScoreOutOf10 = round1(
    clamp(currentScore10 + summedGain + (hasCapGate ? 0.8 : 0), currentScore10, 9.5)
  );

  // Merge unique photo-specific tips from Gemini with deterministic roadmap steps
  const contextualTips = (visionSignals.contextualTips || []).filter(Boolean).slice(0, 4);

  return {
    currentScoreOutOf10: currentScore10,
    projectedScoreOutOf10,
    potentialGainOutOf10: round1(Math.max(0, projectedScoreOutOf10 - currentScore10)),
    roadmapSteps: topSteps,
    photoSpecificTips: contextualTips,
  };
}

/**
 * Full single-photo evaluation combining deterministic pixel inspection,
 * Gemini Vision structured signals, weighted rubric scoring, hard policy gates,
 * and concrete upgrade guidance.
 */
export function evaluateProfilePhoto({ technicalMetrics, visionSignals, fileName = 'photo.jpg' }) {
  const { adjustedScores, ruleCorrections, technicalWarnings, technicalStrengths } =
    applyRuleAdjustments(visionSignals, technicalMetrics);

  const categoryBreakdown = RUBRIC_CATEGORIES.map((cat) => {
    const score = adjustedScores[cat.key];
    const weightedContribution = round1((score * cat.weight) / 10);
    return {
      key: cat.key,
      label: cat.label,
      weightPercent: Math.round(cat.weight * 100),
      weight: cat.weight,
      score,
      weightedContribution,
      observation: visionSignals.signals[cat.key]?.observation || '',
      rationale: cat.rationale,
    };
  });

  const weightedScore100 = categoryBreakdown.reduce((sum, item) => sum + item.score * item.weight, 0);
  const scoreBeforeGates10 = round1(clamp(weightedScore100 / 10, 0, 10));

  const gatesTriggered = evaluateHardGates(visionSignals, technicalMetrics);

  let finalScore10 = scoreBeforeGates10;
  for (const gate of gatesTriggered) {
    finalScore10 = Math.min(finalScore10, gate.maxScore10);
  }
  finalScore10 = round1(clamp(finalScore10, 0, 10));

  // Determine clear Suitability verdict
  const hasSafetyFlag = gatesTriggered.some((g) => g.id === 'SAFETY_FLAG');
  const hasHardUnsuitableGate = gatesTriggered.some((g) => g.forceUnsuitable);

  let suitableToUse = true;
  let verdictTier = 'suitable_strong';
  let verdictLabel = 'Suitable — Strong Profile Pick';
  let suitabilitySummary =
    'This photo is clear, approachable, and well-presented for a DatePe profile.';

  if (hasSafetyFlag) {
    suitableToUse = false;
    verdictTier = 'unsafe';
    verdictLabel = 'Not Suitable — Moderation Flag';
    suitabilitySummary =
      'Do not use this photo. It triggered safety and moderation checks for dating profile guidelines.';
  } else if (hasHardUnsuitableGate || finalScore10 < 5.0) {
    suitableToUse = false;
    verdictTier = 'not_suitable';
    verdictLabel = 'Not Suitable — Do Not Use';
    suitabilitySummary =
      'Hold off on uploading this as your profile photo. Major visibility, group, or technical issues hold back first impressions.';
  } else if (finalScore10 < 6.2) {
    suitableToUse = false;
    verdictTier = 'needs_improvement';
    verdictLabel = 'Needs Improvement — Retake Recommended';
    suitabilitySummary =
      'This photo has potential, but fixing lighting, framing, or visibility issues first will dramatically raise your match quality.';
  } else if (finalScore10 < 7.8) {
    suitableToUse = true;
    verdictTier = 'suitable_good';
    verdictLabel = 'Suitable — Good With Minor Tweaks';
    suitabilitySummary =
      'Safe and usable on DatePe right now. Applying one or two small adjustments can push this into the top tier.';
  }

  // Compile Strengths & Weaknesses ("Why that rating")
  const strengths = Array.from(
    new Set([...(visionSignals.specificStrengths || []), ...technicalStrengths])
  ).slice(0, 5);

  const gateWeaknesses = gatesTriggered.map((g) => g.detail);
  const weaknesses = Array.from(
    new Set([...gateWeaknesses, ...technicalWarnings, ...(visionSignals.specificWeaknesses || [])])
  ).slice(0, 6);

  const weakestCategories = [...categoryBreakdown].sort((a, b) => a.score - b.score);
  const strongestCategories = [...categoryBreakdown].sort((a, b) => b.score - a.score);

  let headline = '';
  if (hasSafetyFlag) {
    headline = `Rated ${formatScore10(finalScore10)}/10 because safety moderation flagged content unsuitable for DatePe.`;
  } else if (finalScore10 >= 8.5) {
    headline = `Rated ${formatScore10(finalScore10)}/10 — excels in ${strongestCategories[0].label.toLowerCase()} and ${strongestCategories[1].label.toLowerCase()}, giving a warm, trustworthy first impression.`;
  } else if (gatesTriggered.length > 0) {
    headline = `Rated ${formatScore10(finalScore10)}/10 (capped from ${formatScore10(scoreBeforeGates10)}/10) primarily due to ${gatesTriggered[0].label.toLowerCase()}, alongside ${weakestCategories[0].label.toLowerCase()}.`;
  } else {
    headline = `Rated ${formatScore10(finalScore10)}/10 — strong in ${strongestCategories[0].label.toLowerCase()} (${strongestCategories[0].score}/100), held back from a higher score by ${weakestCategories[0].label.toLowerCase()} (${weakestCategories[0].score}/100).`;
  }

  const improvementPlan = buildImprovementPlan(
    categoryBreakdown,
    visionSignals,
    technicalMetrics,
    finalScore10,
    gatesTriggered
  );

  const aiRawImpression = round1(clamp(visionSignals.aiImpressionOutOf10 ?? scoreBeforeGates10, 0, 10));

  return {
    fileName,
    suitability: {
      suitableToUse,
      verdictTier,
      verdictLabel,
      summary: suitabilitySummary,
    },
    rating: {
      scoreOutOf10: finalScore10,
      formattedScore: `${formatScore10(finalScore10)}/10`,
      weightedScore100: Math.round(weightedScore100),
      scoreBeforeGates10,
    },
    whyThisRating: {
      headline,
      strengths,
      weaknesses:
        weaknesses.length > 0
          ? weaknesses
          : ['No major presentation flaws detected; only minor polish opportunities remain.'],
    },
    improvementPlan,
    categoryBreakdown,
    technicalMetrics,
    signalFlags: {
      safety: visionSignals.safety,
      subject: visionSignals.subject,
      lightingType: visionSignals.signals.lightingClarity.lightingType,
      expression: visionSignals.signals.expressionEyeContact.expression,
      eyeContact: visionSignals.signals.expressionEyeContact.eyeContact,
      framing: visionSignals.signals.framingPose.framing,
      poseOpenness: visionSignals.signals.framingPose.poseOpenness,
      settingQuality: visionSignals.signals.backgroundContext.settingQuality,
      looksRealAndRecent: visionSignals.signals.authenticity.looksRealAndRecent,
      isScreenshotOrMeme: visionSignals.signals.authenticity.isScreenshotOrMeme,
      heavyFilterDetected: visionSignals.signals.authenticity.heavyFilterDetected,
    },
    aiAudit: {
      aiRawImpressionOutOf10: aiRawImpression,
      weightedBeforeCapsOutOf10: scoreBeforeGates10,
      finalScoreOutOf10: finalScore10,
      adjustmentDelta: round1(finalScore10 - aiRawImpression),
      gatesTriggered,
      ruleCorrections,
    },
    fairnessGuarantees: FAIRNESS_GUARDRAILS,
  };
}

/**
 * Bonus Mode: Ranks 3 photos belonging to the same user (as provided; zero face recognition)
 * from most likeable (#1) to least likeable (#3) and explains the exact ranking drivers.
 */
export function rankMultiplePhotos(results) {
  const indexed = results.map((result, originalIndex) => ({
    originalIndex,
    ...result,
  }));

  const sorted = [...indexed].sort((a, b) => {
    // Primary: final ruled score out of 10
    if (b.rating.scoreOutOf10 !== a.rating.scoreOutOf10) {
      return b.rating.scoreOutOf10 - a.rating.scoreOutOf10;
    }
    // Tie-breaker 1: suitability
    if (a.suitability.suitableToUse !== b.suitability.suitableToUse) {
      return a.suitability.suitableToUse ? -1 : 1;
    }
    // Tie-breaker 2: face visibility + expression
    const aFace = a.categoryBreakdown.find((c) => c.key === 'faceVisibility')?.score || 0;
    const bFace = b.categoryBreakdown.find((c) => c.key === 'faceVisibility')?.score || 0;
    if (bFace !== aFace) return bFace - aFace;

    const aExpr = a.categoryBreakdown.find((c) => c.key === 'expressionEyeContact')?.score || 0;
    const bExpr = b.categoryBreakdown.find((c) => c.key === 'expressionEyeContact')?.score || 0;
    return bExpr - aExpr;
  });

  const rankLabels = [
    '#1 Most Likeable — Best Primary Profile Photo',
    '#2 Runner-Up — Strong Secondary Slot',
    '#3 Least Likeable — Needs Improvement or Skip',
  ];

  const winner = sorted[0];

  const rankedPhotos = sorted.map((photo, idx) => {
    const rank = idx + 1;
    let comparisonReason = '';

    if (idx === 0) {
      const nextBest = sorted[1];
      const edges = findTopCategoryEdges(photo, nextBest);
      comparisonReason =
        nextBest && edges.length > 0
          ? `Ranks #1 (${photo.rating.formattedScore}) ahead of #2 (${nextBest.rating.formattedScore}) primarily due to stronger ${edges.join(' and ')}.`
          : `Ranks #1 (${photo.rating.formattedScore}) with the strongest combination of face clarity, lighting, and approachable expression.`;
    } else {
      const deficits = findTopCategoryEdges(winner, photo);
      const scoreGap = round1(winner.rating.scoreOutOf10 - photo.rating.scoreOutOf10);
      comparisonReason =
        deficits.length > 0
          ? `Trails #1 by ${scoreGap} pts (${photo.rating.formattedScore} vs ${winner.rating.formattedScore}) mainly because #1 outperforms it on ${deficits.join(' and ')}.`
          : `Scored ${photo.rating.formattedScore}, placing #${rank} behind #1 (${winner.rating.formattedScore}).`;
    }

    return {
      rank,
      rankLabel: rankLabels[idx] || `#${rank} Ranked Photo`,
      comparisonReason,
      ...photo,
    };
  });

  const comparisonSummary = buildBatchSummary(rankedPhotos);

  return {
    rankedPhotos,
    comparisonSummary,
    fairnessNote:
      'All 3 photos were treated as belonging to the same user as provided, scored independently on identical presentation signals with zero facial recognition or biometric identity tracking.',
  };
}

function findTopCategoryEdges(higherPhoto, lowerPhoto) {
  if (!higherPhoto || !lowerPhoto) return [];
  const diffs = higherPhoto.categoryBreakdown.map((cat) => {
    const other = lowerPhoto.categoryBreakdown.find((c) => c.key === cat.key);
    return {
      label: cat.label.toLowerCase(),
      diff: cat.score - (other ? other.score : 0),
    };
  });
  diffs.sort((a, b) => b.diff - a.diff);
  return diffs.filter((d) => d.diff >= 5).slice(0, 2).map((d) => d.label);
}

function buildBatchSummary(rankedPhotos) {
  if (rankedPhotos.length < 2) return '';
  const first = rankedPhotos[0];
  const last = rankedPhotos[rankedPhotos.length - 1];
  const spread = round1(first.rating.scoreOutOf10 - last.rating.scoreOutOf10);

  const firstSuit = first.suitability.suitableToUse
    ? `Photo #1 ("${first.fileName}") is recommended as your lead DatePe profile picture at ${first.rating.formattedScore}.`
    : `Photo #1 ("${first.fileName}") leads this batch at ${first.rating.formattedScore}, though we still recommend fixing its flagged issues before making it your primary photo.`;

  return `${firstSuit} Across the 3 photos, ratings span ${spread} points (${first.rating.formattedScore} down to ${last.rating.formattedScore}) based on visibility, lighting/resolution, framing/dimensions, expression, and background clarity.`;
}
