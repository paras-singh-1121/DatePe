/** Formats either a Single Photo result or 3-Photo Ranking result as clean Markdown. */
export function buildReportMarkdown(data) {
  if (data.mode === 'batch') {
    const lines = [
      `# DatePe 3-Photo Ranking Report`,
      `**Summary:** ${data.comparisonSummary}`,
      ``,
      ...data.rankedPhotos.flatMap((photo) => [
        `## ${photo.rankLabel}`,
        `- **File:** ${photo.fileName}`,
        `- **Suitability:** ${photo.suitability.suitableToUse ? 'Suitable' : 'Not Suitable'} (${photo.suitability.verdictLabel})`,
        `- **Rating:** ${photo.rating.formattedScore}`,
        `- **Why Ranked #${photo.rank}:** ${photo.comparisonReason}`,
        `- **Strengths:** ${photo.whyThisRating.strengths.slice(0, 2).join('; ')}`,
        `- **Top Improvement:** ${photo.improvementPlan.roadmapSteps[0]?.action || 'Minor polish only'}`,
        ``,
      ]),
      `> ${data.fairnessNote}`,
    ];
    return lines.join('\n');
  }

  const { result, processingMs } = data;
  const { suitability, rating, whyThisRating, improvementPlan, categoryBreakdown, technicalMetrics, aiAudit } =
    result;

  return [
    `# DatePe Profile Photo Report`,
    `**Photo:** ${result.fileName} (${processingMs} ms)`,
    ``,
    `## 1. Suitability`,
    `${suitability.suitableToUse ? 'SUITABLE TO USE' : 'DO NOT USE'} — ${suitability.verdictLabel}`,
    `${suitability.summary}`,
    ``,
    `## 2. Likeability Rating`,
    `**${rating.formattedScore}** (${rating.weightedScore100}/100 presentation score)`,
    ``,
    `## 3. Why That Rating`,
    `${whyThisRating.headline}`,
    ``,
    `**Strengths:**`,
    ...whyThisRating.strengths.map((s) => `- ${s}`),
    ``,
    `**Weaknesses:**`,
    ...whyThisRating.weaknesses.map((w) => `- ${w}`),
    ``,
    `**Weighted Pillars:**`,
    ...categoryBreakdown.map((c) => `- ${c.label} (${c.weightPercent}%): ${c.score}/100 — ${c.observation}`),
    ``,
    `## 4. How To Improve (${improvementPlan.currentScoreOutOf10}/10 -> ${improvementPlan.projectedScoreOutOf10}/10)`,
    ...improvementPlan.roadmapSteps.map(
      (s) => `${s.priority}. **${s.title} (+${s.estimatedGain} pts):** ${s.action}`
    ),
    ``,
    `## Technical & Rule Check`,
    `- Dimensions: ${technicalMetrics.width}x${technicalMetrics.height}px (${technicalMetrics.orientation})`,
    `- Brightness: ${technicalMetrics.meanBrightness}/255 | Sharpness: ${technicalMetrics.sharpnessScore}`,
    `- AI Raw vs Verified Final: ${aiAudit.aiRawImpressionOutOf10}/10 -> ${aiAudit.finalScoreOutOf10}/10`,
  ].join('\n');
}

export function downloadMarkdown(filename, text) {
  const blob = new Blob([text], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
