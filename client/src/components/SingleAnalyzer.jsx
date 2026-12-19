import { useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Download,
  Eye,
  Heart,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  TrendingUp,
  Upload,
  X,
} from 'lucide-react';
import { buildReportMarkdown, downloadMarkdown } from '../utils/report.js';
import { ScoreGauge } from './ScoreGauge.jsx';

const MAX_BYTES = 8 * 1024 * 1024;

const SIGNAL_LABELS = [
  'Face & Eye Clarity',
  'Lighting & Sharpness',
  'Smile & Eye Contact',
  'Pose & Portrait Crop',
  'Background Cleanliness',
  'Authenticity & Safety',
];

export function SingleResultPanel({ analysisData, onReset, compact = false }) {
  const [copied, setCopied] = useState(false);
  const [showAudit, setShowAudit] = useState(false);

  const { result, processingMs, isSamplePreview } = analysisData;
  const {
    suitability,
    rating,
    whyThisRating,
    improvementPlan,
    categoryBreakdown,
    technicalMetrics,
    aiAudit,
    modelUsed,
  } = result;

  const ok = suitability.suitableToUse;

  const copyReport = async () => {
    await navigator.clipboard.writeText(buildReportMarkdown(analysisData));
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-4">
      {isSamplePreview ? (
        <div className="animate-enter flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-rose-200 bg-rose-50/90 px-4 py-2.5 text-xs text-rose-950 backdrop-blur-xs">
          <span>
            <strong>Sample UI Preview:</strong> Showing an example report. Upload your own photo for live Gemini Vision analysis.
          </span>
          {onReset ? (
            <button
              type="button"
              onClick={onReset}
              className="rounded-full bg-white px-3 py-1 font-bold text-[#d9434e] ring-1 ring-rose-200 transition hover:bg-rose-100"
            >
              Try Real Photo
            </button>
          ) : null}
        </div>
      ) : null}

      {/* 1. Suitability Verdict */}
      <div
        className={`animate-enter rounded-3xl border p-5 shadow-sm backdrop-blur-sm ${
          ok
            ? 'border-emerald-200 bg-emerald-50/90 text-emerald-950'
            : 'border-rose-200 bg-rose-50/90 text-rose-950'
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            {ok ? (
              <CheckCircle2 className="animate-heart-pop mt-0.5 h-6 w-6 shrink-0 text-emerald-600" />
            ) : (
              <AlertCircle className="animate-heart-pop mt-0.5 h-6 w-6 shrink-0 text-[#d9434e]" />
            )}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold tracking-wider text-slate-700 uppercase">
                  1. Suitability
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white ${
                    ok ? 'bg-emerald-600' : 'bg-[#d9434e]'
                  }`}
                >
                  {ok ? 'Use on Profile' : 'Do Not Use'}
                </span>
              </div>
              <h2 className="mt-1 text-lg font-extrabold tracking-tight">
                {suitability.verdictLabel}
              </h2>
              <p className="mt-1 text-sm opacity-90">{suitability.summary}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={copyReport}
              className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-800 ring-1 ring-rose-200/80 transition hover:bg-rose-50"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy Report'}
            </button>
            <button
              type="button"
              onClick={() =>
                downloadMarkdown(
                  `datepe-report-${result.fileName.replace(/\.[^.]+$/, '')}.md`,
                  buildReportMarkdown(analysisData)
                )
              }
              className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-800 ring-1 ring-rose-200/80 transition hover:bg-rose-50"
            >
              <Download className="h-3.5 w-3.5" /> .md
            </button>
            {onReset && !compact ? (
              <button
                type="button"
                onClick={onReset}
                className="inline-flex items-center gap-1.5 rounded-full bg-zinc-900 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#d9434e]"
              >
                <RotateCcw className="h-3.5 w-3.5" /> New Photo
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {/* 2. Likeability Rating + 6-Pillar Breakdown */}
      <div className="animate-enter motion-reduce:animate-none [animation-delay:80ms] rounded-3xl border border-rose-200/60 bg-white/95 p-5 shadow-sm backdrop-blur-sm">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <div className="flex shrink-0 flex-col items-center rounded-2xl bg-rose-50/60 px-5 py-4 ring-1 ring-rose-200/70">
            <span className="mb-1 text-[11px] font-bold tracking-wider text-slate-700 uppercase">
              2. Likeability
            </span>
            <ScoreGauge score={rating.scoreOutOf10} />
            <span className="mt-1 font-mono text-[11px] font-medium text-slate-600">
              {rating.weightedScore100}/100 pts • {processingMs}ms
            </span>
          </div>

          <div className="flex-1 space-y-2.5">
            {categoryBreakdown.map((cat) => {
              const barColor =
                cat.score >= 80
                  ? 'bg-emerald-500'
                  : cat.score >= 60
                  ? 'bg-amber-500'
                  : 'bg-[#d9434e]';
              return (
                <div key={cat.key}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800">
                      {cat.label}{' '}
                      <span className="font-mono text-[11px] text-slate-500">
                        ({cat.weightPercent}%)
                      </span>
                    </span>
                    <span className="font-mono font-bold text-slate-900">{cat.score}/100</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-rose-100/70">
                    <div
                      className={`h-full rounded-full transition-all duration-700 ease-out ${barColor}`}
                      style={{ width: `${Math.max(4, cat.score)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 3. Why That Rating */}
      <div className="animate-enter motion-reduce:animate-none [animation-delay:160ms] rounded-3xl border border-rose-200/60 bg-white/95 p-5 shadow-sm backdrop-blur-sm">
        <span className="text-[11px] font-bold tracking-wider text-slate-600 uppercase">
          3. Why This Rating
        </span>
        <p className="mt-1 text-sm font-bold text-slate-900">{whyThisRating.headline}</p>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl bg-emerald-50/70 p-3.5 ring-1 ring-emerald-200/80">
            <p className="mb-2 flex items-center gap-1.5 text-xs font-bold text-emerald-900">
              <ThumbsUp className="h-3.5 w-3.5 text-emerald-600" /> Strengths
            </p>
            <ul className="space-y-1.5 text-xs leading-relaxed text-emerald-950">
              {whyThisRating.strengths.map((s) => (
                <li key={s}>• {s}</li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl bg-rose-50/70 p-3.5 ring-1 ring-rose-200/80">
            <p className="mb-2 flex items-center gap-1.5 text-xs font-bold text-rose-900">
              <ThumbsDown className="h-3.5 w-3.5 text-[#d9434e]" /> Held Back By
            </p>
            <ul className="space-y-1.5 text-xs leading-relaxed text-rose-950">
              {whyThisRating.weaknesses.map((w) => (
                <li key={w}>• {w}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* 4. How To Improve It */}
      <div className="animate-enter motion-reduce:animate-none [animation-delay:240ms] rounded-3xl border border-rose-200/60 bg-white/95 p-5 shadow-sm backdrop-blur-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-[11px] font-bold tracking-wider text-[#d9434e] uppercase">
              4. How To Improve It
            </span>
            <h3 className="text-sm font-extrabold text-slate-900">Concrete Upgrade Steps</h3>
          </div>
          {improvementPlan.potentialGainOutOf10 > 0 ? (
            <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800 ring-1 ring-emerald-200">
              <TrendingUp className="h-3.5 w-3.5" />
              {improvementPlan.currentScoreOutOf10}/10
              <ArrowRight className="h-3 w-3" />
              ~{improvementPlan.projectedScoreOutOf10}/10
            </div>
          ) : null}
        </div>

        <div className="mt-3 space-y-2.5">
          {improvementPlan.roadmapSteps.length > 0 ? (
            improvementPlan.roadmapSteps.map((step) => (
              <div
                key={step.priority}
                className="flex items-start gap-3 rounded-2xl bg-rose-50/45 p-3 ring-1 ring-rose-200/60 transition hover:bg-rose-50/80"
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#d9434e] font-mono text-xs font-bold text-white">
                  {step.priority}
                </span>
                <div className="flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900">{step.title}</span>
                    <span className="shrink-0 whitespace-nowrap font-mono text-[11px] font-bold text-emerald-700">
                      +{step.estimatedGain} pts
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-600">{step.action}</p>
                </div>
              </div>
            ))
          ) : (
            <p className="text-xs text-slate-600">
              Already near peak presentation quality — ready to use as your lead photo.
            </p>
          )}
        </div>
      </div>

      {/* Collapsible Pixel & AI Rule Audit */}
      <div className="overflow-hidden rounded-3xl border border-rose-200/60 bg-white/95 shadow-sm backdrop-blur-sm">
        <button
          type="button"
          onClick={() => setShowAudit((v) => !v)}
          className="flex w-full items-center justify-between px-5 py-3.5 text-left text-xs font-bold text-slate-700 transition hover:bg-rose-50/40"
        >
          <span>
            Pixel Telemetry &amp; AI Rule Audit ({aiAudit.aiRawImpressionOutOf10}/10 AI →{' '}
            {aiAudit.finalScoreOutOf10}/10 Verified)
          </span>
          <ChevronDown
            className={`h-4 w-4 text-slate-500 transition-transform duration-300 ${
              showAudit ? 'rotate-180' : ''
            }`}
          />
        </button>

        {showAudit ? (
          <div className="space-y-3 border-t border-rose-100 px-5 py-4 text-xs">
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-xl bg-rose-50/60 p-2.5">
                <p className="text-[11px] text-slate-600">Resolution</p>
                <p className="font-mono font-bold text-slate-900">
                  {technicalMetrics.width}×{technicalMetrics.height}
                </p>
              </div>
              <div className="rounded-xl bg-rose-50/60 p-2.5">
                <p className="text-[11px] text-slate-600">Aspect</p>
                <p className="font-mono font-bold text-slate-900">{technicalMetrics.aspectRatio}:1</p>
              </div>
              <div className="rounded-xl bg-rose-50/60 p-2.5">
                <p className="text-[11px] text-slate-600">Brightness</p>
                <p className="font-mono font-bold text-slate-900">
                  {technicalMetrics.meanBrightness}/255
                </p>
              </div>
              <div className="rounded-xl bg-rose-50/60 p-2.5">
                <p className="text-[11px] text-slate-600">Sharpness</p>
                <p className="font-mono font-bold text-slate-900">{technicalMetrics.sharpnessScore}</p>
              </div>
            </div>

            <p className="text-slate-600">
              Vision model: <span className="font-mono font-semibold text-slate-800">{modelUsed}</span>
            </p>

            {aiAudit.gatesTriggered.map((g) => (
              <p key={g.id} className="rounded-lg bg-rose-50 px-3 py-2 text-rose-900">
                <strong>Gate ({g.label}, max {g.maxScore10}/10):</strong> {g.detail}
              </p>
            ))}

            {aiAudit.ruleCorrections.map((c, idx) => (
              <p key={idx} className="rounded-lg bg-amber-50 px-3 py-2 text-amber-950">
                <strong>Override ({c.category}: {c.aiScore} → {c.correctedScore}):</strong> {c.reason}
              </p>
            ))}

            {aiAudit.gatesTriggered.length === 0 && aiAudit.ruleCorrections.length === 0 ? (
              <p className="text-emerald-800">
                All Gemini signals passed pixel verification and policy checks with zero overrides.
              </p>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function SingleAnalyzer({
  file,
  previewUrl,
  result,
  loading,
  onSelectFile,
  onClear,
  onAnalyze,
  onLoadSample,
}) {
  const inputRef = useRef(null);
  const [dragActive, setDragActive] = useState(false);
  const [fileError, setFileError] = useState('');

  const handleFile = (picked) => {
    if (!picked) return;
    if (!picked.type.startsWith('image/')) {
      setFileError('Please choose a valid image (JPG, PNG, WEBP, HEIC).');
      return;
    }
    if (picked.size > MAX_BYTES) {
      setFileError('Image must be 8 MB or smaller.');
      return;
    }
    setFileError('');
    onSelectFile(picked);
  };

  const suitable = result?.result?.suitability?.suitableToUse;

  return (
    <div className="grid items-stretch gap-6 lg:grid-cols-12">
      {/* Left: DatePe App Phone-Card Frame */}
      <div className="animate-enter lg:col-span-5">
        <div className="h-full rounded-[2rem] border border-rose-200/80 bg-white/95 p-3.5 shadow-xl shadow-rose-950/5 backdrop-blur-sm lg:sticky lg:top-20 lg:h-auto">
          {!previewUrl ? (
            <div
              role="button"
              tabIndex={0}
              onClick={() => !loading && inputRef.current?.click()}
              onKeyDown={(e) => {
                if ((e.key === 'Enter' || e.key === ' ') && !loading) {
                  e.preventDefault();
                  inputRef.current?.click();
                }
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                handleFile(e.dataTransfer?.files?.[0]);
              }}
              className={`group flex aspect-[4/3] cursor-pointer flex-col items-center justify-center rounded-[1.5rem] border-2 border-dashed p-6 text-center transition-all duration-300 sm:aspect-[3/4] ${
                dragActive
                  ? 'scale-[0.99] border-[#d9434e] bg-rose-50/90'
                  : 'border-rose-200 bg-gradient-to-b from-rose-50/60 to-white hover:border-[#d9434e] hover:bg-rose-50/50'
              }`}
            >
              <div className="animate-float mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-[#d9434e] to-rose-400 text-white shadow-lg shadow-rose-500/25 transition-transform duration-300 group-hover:scale-105">
                <Heart className="h-7 w-7 fill-white/25" />
              </div>
              <p className="text-base font-extrabold text-zinc-900">Drop your profile photo</p>
              <p className="mt-1 max-w-xs text-xs text-slate-600">
                Preview inside a DatePe dating card • JPG, PNG, WEBP up to 8 MB
              </p>
              <span className="mt-5 inline-flex items-center gap-2 rounded-full bg-zinc-900 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition group-hover:bg-[#d9434e]">
                <Camera className="h-3.5 w-3.5" /> Choose Photo
              </span>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Sleek DatePe Phone-Card Preview */}
              <div className="relative aspect-[3/4] overflow-hidden rounded-[1.5rem] bg-zinc-950 ring-1 ring-black/10">
                <img src={previewUrl} alt="DatePe card preview" className="h-full w-full object-cover" />

                {/* Top App Bar Overlay */}
                <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between bg-gradient-to-b from-black/55 to-transparent px-4 pt-3 pb-8">
                  <span className="text-xs font-extrabold tracking-tight text-white">DatePe</span>
                </div>

                <button
                  type="button"
                  onClick={onClear}
                  disabled={loading}
                  aria-label="Remove photo"
                  className="absolute top-3 right-3 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-xs transition hover:bg-black/80"
                >
                  <X className="h-4 w-4" />
                </button>

                {/* Animated Scan Laser while Analyzing */}
                {loading ? (
                  <>
                    <div className="animate-scan pointer-events-none absolute inset-x-0 z-10 h-1 bg-gradient-to-r from-transparent via-[#ff5a67] to-transparent shadow-[0_0_18px_4px_rgba(217,67,78,0.65)]" />
                    <div className="absolute inset-0 bg-rose-950/20 backdrop-blur-[1px]" />
                    <div className="absolute inset-x-0 bottom-16 flex justify-center">
                      <span className="inline-flex items-center gap-2 rounded-full bg-black/75 px-3.5 py-1.5 text-xs font-bold text-white backdrop-blur-md">
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-rose-400" />
                        Scanning Impression...
                      </span>
                    </div>
                  </>
                ) : null}

                {/* Floating Score Pill on Card */}
                {result ? (
                  <div className="animate-heart-pop absolute top-3 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-white/95 px-3.5 py-1 text-xs font-extrabold shadow-md backdrop-blur-xs">
                    <span
                      className={`h-2 w-2 rounded-full ${suitable ? 'bg-emerald-500' : 'bg-[#d9434e]'}`}
                    />
                    <span className="text-zinc-900">{result.result.rating.formattedScore}</span>
                  </div>
                ) : null}

                {/* Bottom Card Gradient + Dating Reactions (mirrors datepe.in card) */}
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/90 via-black/45 to-transparent" />
                <div className="absolute inset-x-4 bottom-3.5 flex items-end justify-between gap-3 text-white">
                  <div className="min-w-0">
                    <span className="inline-block rounded-full bg-white/20 px-2.5 py-0.5 text-[10px] font-bold tracking-wider uppercase backdrop-blur-xs">
                      Profile Card
                    </span>
                    <p className="mt-1 truncate text-sm font-bold">
                      {file?.name || result?.result?.fileName || 'Profile Photo'}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <span
                      className={`flex h-9 w-9 items-center justify-center rounded-full border transition ${
                        result && !suitable
                          ? 'animate-heart-pop border-rose-400 bg-[#d9434e] text-white shadow-lg shadow-rose-500/40'
                          : 'border-white/30 bg-black/45 text-white/80'
                      }`}
                    >
                      <X className="h-4 w-4" />
                    </span>
                    <span
                      className={`flex h-9 w-9 items-center justify-center rounded-full border transition ${
                        result && suitable
                          ? 'animate-heart-pop border-emerald-300 bg-emerald-500 text-white shadow-lg shadow-emerald-500/40'
                          : 'border-white/30 bg-black/45 text-rose-300'
                      }`}
                    >
                      <Heart className={`h-4 w-4 ${result && suitable ? 'fill-white' : 'fill-rose-400/50'}`} />
                    </span>
                  </div>
                </div>
              </div>

              {!result ? (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={onAnalyze}
                    disabled={loading}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-[#d9434e] px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-rose-500/25 transition hover:bg-[#c53641] active:scale-[0.98] disabled:opacity-60"
                  >
                    {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                    {loading ? 'Analyzing...' : 'Analyze Photo'}
                  </button>
                  <button
                    type="button"
                    onClick={() => inputRef.current?.click()}
                    disabled={loading}
                    className="rounded-full border border-rose-200 bg-rose-50/70 px-4 py-2.5 text-xs font-bold text-slate-800 transition hover:bg-rose-100/70"
                  >
                    Swap
                  </button>
                </div>
              ) : null}
            </div>
          )}

          {fileError ? (
            <p className="mt-2.5 rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              {fileError}
            </p>
          ) : null}
        </div>
      </div>

      {/* Right: Intro / Loading / Full 4-Part Analysis */}
      <div className="animate-enter motion-reduce:animate-none [animation-delay:80ms] lg:col-span-7">
        {loading ? (
          <div className="flex h-full min-h-[340px] flex-col items-center justify-center rounded-[2rem] border border-rose-200/70 bg-white/90 p-8 text-center shadow-xl shadow-rose-950/5 backdrop-blur-sm">
            <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-[#d9434e]">
              <Heart className="h-7 w-7 animate-pulse fill-rose-200" />
            </div>
            <h3 className="mt-4 text-lg font-extrabold text-zinc-900">Analyzing Your Photo</h3>
            <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-slate-600">
              Measuring pixel sharpness &amp; brightness → Extracting Gemini Vision signals →
              Verifying DatePe fairness &amp; suitability rules
            </p>
          </div>
        ) : result ? (
          <SingleResultPanel analysisData={result} onReset={onClear} />
        ) : (
          <div className="flex h-full flex-col justify-between gap-5 rounded-[2rem] border border-rose-200/70 bg-white/90 p-6 shadow-xl shadow-rose-950/5 backdrop-blur-sm sm:p-8">
            <div className="space-y-4">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-3 py-1 text-[11px] font-bold text-[#d9434e] ring-1 ring-rose-200/80">
                  <Heart className="h-3 w-3 fill-[#d9434e]" /> First-Impression Check
                </span>
                <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-zinc-900 sm:text-[1.7rem]">
                  Does this photo deserve your #1 DatePe spot?
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  Upload a profile photo to get an instant suitability verdict, a weighted rating out
                  of 10, clear strengths &amp; weaknesses, and concrete tips to boost your spark.
                </p>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                {SIGNAL_LABELS.map((label) => (
                  <div
                    key={label}
                    className="flex items-center gap-2.5 rounded-2xl bg-rose-50/45 px-3.5 py-2.5 text-xs font-semibold text-zinc-800 ring-1 ring-rose-200/60 transition hover:bg-rose-50"
                  >
                    <span className="h-2 w-2 shrink-0 rounded-full bg-[#d9434e]" />
                    {label}
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-start gap-2.5 rounded-2xl bg-emerald-50/80 p-3.5 text-xs text-emerald-950 ring-1 ring-emerald-200/80">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <p className="leading-relaxed">
                  <strong>Fairness First:</strong> Evaluates lighting, clarity, framing, and
                  expression craft only — never attractiveness, skin tone, age, gender, or face
                  recognition.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-rose-50/60 px-4 py-3 ring-1 ring-rose-200/70">
                <span className="text-xs font-medium text-slate-700">
                  Want to see how the DatePe report looks first?
                </span>
                <button
                  type="button"
                  onClick={onLoadSample}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-zinc-900 shadow-2xs ring-1 ring-rose-200 transition hover:bg-rose-50"
                >
                  <Eye className="h-3.5 w-3.5 text-[#d9434e]" /> Preview Sample Report
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
        className="hidden"
        onChange={(e) => {
          handleFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
    </div>
  );
}
