import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, BookOpen, Heart, Layers, Sparkles, X } from 'lucide-react';
import { BatchRanker } from './components/BatchRanker.jsx';
import { RubricModal } from './components/RubricModal.jsx';
import { SingleAnalyzer } from './components/SingleAnalyzer.jsx';
import {
  analyzeBatchPhotosApi,
  analyzeSinglePhotoApi,
  fetchApiHealth,
  fetchScoringRubric,
} from './services/api.js';

const SAMPLE_PREVIEW_SVG =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1066" viewBox="0 0 800 1066">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#d9434e"/>
          <stop offset="100%" stop-color="#fb923c"/>
        </linearGradient>
      </defs>
      <rect width="800" height="1066" fill="url(#bg)"/>
      <circle cx="400" cy="390" r="145" fill="#ffffff" fill-opacity="0.24"/>
      <path d="M180 860 C180 630 620 630 620 860" fill="#ffffff" fill-opacity="0.24"/>
    </svg>`
  );

const SAMPLE_ANALYSIS_DATA = {
  mode: 'single',
  isSamplePreview: true,
  analyzedAt: new Date().toISOString(),
  processingMs: 1120,
  result: {
    fileName: 'sample-daylight-portrait.jpg',
    modelUsed: 'sample-preview',
    suitability: {
      suitableToUse: true,
      verdictTier: 'suitable_strong',
      verdictLabel: 'Suitable — Strong Profile Pick',
      summary: 'Clear solo subject, natural daylight, and warm eye contact make this a strong DatePe opener.',
    },
    rating: { scoreOutOf10: 8.6, formattedScore: '8.6/10', weightedScore100: 86 },
    whyThisRating: {
      headline:
        'Rated 8.6/10 — excels in face visibility & lighting, held back slightly from 9+ by a busy background corner.',
      strengths: [
        'Single unobstructed face with clear eyes and relaxed genuine smile',
        'Even soft daylight illuminates face cleanly without harsh shadows',
        'Vertical 3:4 portrait framing fits mobile DatePe cards without cropping',
      ],
      weaknesses: ['Slightly bright sky corner pulls minor visual attention away from face'],
    },
    improvementPlan: {
      currentScoreOutOf10: 8.6,
      projectedScoreOutOf10: 9.1,
      potentialGainOutOf10: 0.5,
      roadmapSteps: [
        {
          priority: 1,
          title: 'Trim bright upper background edge',
          estimatedGain: 0.3,
          action: 'Crop slightly tighter around chest-up so soft foliage frames your face evenly.',
        },
      ],
    },
    categoryBreakdown: [
      { key: 'faceVisibility', label: 'Face Visibility & Presence', weightPercent: 25, score: 92, observation: 'Clear solo face.' },
      { key: 'lightingClarity', label: 'Lighting, Sharpness & Resolution', weightPercent: 20, score: 88, observation: 'Balanced exposure and sharp eyes.' },
      { key: 'expressionEyeContact', label: 'Expression & Eye Contact', weightPercent: 20, score: 89, observation: 'Warm natural smile.' },
      { key: 'framingPose', label: 'Pose, Framing & Dimensions', weightPercent: 15, score: 84, observation: 'Portrait 3:4 framing.' },
      { key: 'backgroundContext', label: 'Background & Environment', weightPercent: 10, score: 74, observation: 'Minor bright corner.' },
      { key: 'authenticity', label: 'Authenticity & Naturalness', weightPercent: 10, score: 88, observation: 'Natural unedited colors.' },
    ],
    technicalMetrics: { width: 960, height: 1280, aspectRatio: 0.75, meanBrightness: 136.2, sharpnessScore: 27.4 },
    aiAudit: {
      aiRawImpressionOutOf10: 8.5,
      finalScoreOutOf10: 8.6,
      gatesTriggered: [],
      ruleCorrections: [],
    },
  },
};

function revokeBlobUrl(url) {
  if (url && url.startsWith('blob:')) {
    URL.revokeObjectURL(url);
  }
}

export default function App() {
  const [mode, setMode] = useState('single');
  const [apiHealth, setApiHealth] = useState(null);
  const [rubric, setRubric] = useState(null);
  const [rubricOpen, setRubricOpen] = useState(false);

  const [singleFile, setSingleFile] = useState(null);
  const [singlePreviewUrl, setSinglePreviewUrl] = useState('');
  const [singleResult, setSingleResult] = useState(null);

  const [batchFiles, setBatchFiles] = useState([null, null, null]);
  const [batchPreviewUrls, setBatchPreviewUrls] = useState(['', '', '']);
  const [batchResult, setBatchResult] = useState(null);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const abortRef = useRef(null);
  const latestUrlsRef = useRef({ single: '', batch: ['', '', ''] });

  useEffect(() => {
    latestUrlsRef.current = { single: singlePreviewUrl, batch: batchPreviewUrls };
  }, [singlePreviewUrl, batchPreviewUrls]);

  // Revoke remaining blob URLs only on unmount so adding Photo B or C never revokes Photo A.
  useEffect(() => {
    return () => {
      revokeBlobUrl(latestUrlsRef.current.single);
      latestUrlsRef.current.batch.forEach(revokeBlobUrl);
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetchApiHealth(controller.signal)
      .then(setApiHealth)
      .catch(() => setApiHealth({ geminiConfigured: false, unreachable: true }));
    fetchScoringRubric(controller.signal).then(setRubric).catch(() => {});
    return () => controller.abort();
  }, []);

  const cancelPending = () => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
  };

  const runAnalysis = async (task) => {
    cancelPending();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setErrorMsg('');
    try {
      await task(controller.signal);
    } catch (err) {
      if (err.name !== 'AbortError') {
        setErrorMsg(err.message || 'Analysis failed. Please check server/.env and try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const apiReady = apiHealth?.geminiConfigured;

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b border-rose-200/60 bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2.5 px-4 py-2.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            {/* Overlapping twin-heart DatePe brand mark */}
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 ring-1 ring-rose-200/80">
              <svg viewBox="0 0 32 32" className="h-5 w-5" aria-hidden="true">
                <path
                  d="M12.5 24C8 20.4 4.5 16.9 4.5 12.6A4.6 4.6 0 0 1 12.5 9.5a4.6 4.6 0 0 1 4.1 2.2c0 4.6-4.1 8.5-4.1 12.3Z"
                  fill="#f48b94"
                />
                <path
                  d="M19.5 25.5c-4.7-3.8-8.5-7.4-8.5-11.9a4.8 4.8 0 0 1 8.5-3.2 4.8 4.8 0 0 1 8.5 3.2c0 4.5-3.8 8.1-8.5 11.9Z"
                  fill="#d9434e"
                />
              </svg>
            </div>
            <div className="leading-none">
              <span className="text-base font-extrabold tracking-tight text-zinc-900">DatePe</span>
              <p className="mt-0.5 text-[10px] font-semibold tracking-wide text-slate-600">
                Love Liberated • Photo Studio
              </p>
            </div>
          </div>

          <div className="order-3 flex w-full items-center justify-center rounded-full bg-rose-100/70 p-1 sm:order-2 sm:w-auto">
            <button
              type="button"
              onClick={() => {
                cancelPending();
                setLoading(false);
                setErrorMsg('');
                setMode('single');
              }}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold transition sm:flex-initial ${
                mode === 'single'
                  ? 'bg-white text-zinc-900 shadow-xs'
                  : 'text-slate-700 hover:text-zinc-900'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 text-[#d9434e]" /> Single Photo
            </button>
            <button
              type="button"
              onClick={() => {
                cancelPending();
                setLoading(false);
                setErrorMsg('');
                setMode('batch');
              }}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold transition sm:flex-initial ${
                mode === 'batch'
                  ? 'bg-white text-zinc-900 shadow-xs'
                  : 'text-slate-700 hover:text-zinc-900'
              }`}
            >
              <Layers className="h-3.5 w-3.5 text-[#d9434e]" /> 3-Photo Ranker
            </button>
          </div>

          <div className="order-2 flex items-center gap-2 sm:order-3">
            <button
              type="button"
              onClick={() => setRubricOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-zinc-800 transition hover:bg-rose-50"
            >
              <BookOpen className="h-3.5 w-3.5 text-[#d9434e]" /> Scoring Logic
            </button>
            <span
              className={`hidden items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold md:inline-flex ${
                apiReady
                  ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
                  : 'bg-amber-50 text-amber-900 ring-1 ring-amber-200'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${apiReady ? 'bg-emerald-500' : 'bg-amber-500'}`}
              />
              {apiReady ? 'Gemini Live' : 'Setup Needed'}
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 space-y-5 px-4 pt-6 pb-10 sm:px-6">
        {/* Compact DatePe Editorial Banner */}
        <section className="animate-enter flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <Heart className="h-3.5 w-3.5 fill-[#d9434e] text-[#d9434e]" />
              Find your spark — first impressions matter on DatePe
            </p>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-zinc-900 sm:text-3xl">
              {mode === 'single' ? (
                <>
                  Real Dating Starts With a <span className="text-[#d9434e]">Great Photo.</span>
                </>
              ) : (
                <>
                  Compare 3 Photos. <span className="text-[#d9434e]">Pick Your Best Spark.</span>
                </>
              )}
            </h1>
          </div>
        </section>

        {errorMsg ? (
          <div className="animate-enter flex items-start justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50/95 px-4 py-3.5 text-sm text-rose-950 shadow-xs">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#d9434e]" />
              <div className="space-y-1">
                <p className="font-bold">Could not analyze photo</p>
                <p className="text-xs leading-relaxed text-rose-900">{errorMsg}</p>
                {errorMsg.includes('aistudio.google.com') ? (
                  <a
                    href="https://aistudio.google.com/apikey"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-block text-xs font-bold text-[#d9434e] underline hover:text-rose-900"
                  >
                    Open Google AI Studio API Keys →
                  </a>
                ) : null}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setErrorMsg('')}
              aria-label="Dismiss error"
              className="rounded-lg p-1 text-rose-700 hover:bg-rose-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : null}

        {mode === 'single' ? (
          <SingleAnalyzer
            file={singleFile}
            previewUrl={singlePreviewUrl}
            result={singleResult}
            loading={loading}
            onSelectFile={(file) => {
              revokeBlobUrl(singlePreviewUrl);
              setSingleFile(file);
              setSinglePreviewUrl(URL.createObjectURL(file));
              setSingleResult(null);
              setErrorMsg('');
            }}
            onClear={() => {
              cancelPending();
              revokeBlobUrl(singlePreviewUrl);
              setSingleFile(null);
              setSinglePreviewUrl('');
              setSingleResult(null);
              setErrorMsg('');
            }}
            onAnalyze={() =>
              singleFile &&
              runAnalysis(async (signal) => {
                const data = await analyzeSinglePhotoApi(singleFile, signal);
                setSingleResult(data);
              })
            }
            onLoadSample={() => {
              revokeBlobUrl(singlePreviewUrl);
              setErrorMsg('');
              setSingleFile(null);
              setSinglePreviewUrl(SAMPLE_PREVIEW_SVG);
              setSingleResult(SAMPLE_ANALYSIS_DATA);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        ) : (
          <BatchRanker
            files={batchFiles}
            previewUrls={batchPreviewUrls}
            batchResult={batchResult}
            loading={loading}
            onSetSlot={(idx, file) => {
              const oldUrl = batchPreviewUrls[idx];
              const nextUrl = URL.createObjectURL(file);
              revokeBlobUrl(oldUrl);
              setBatchFiles((p) => p.map((v, i) => (i === idx ? file : v)));
              setBatchPreviewUrls((p) => p.map((v, i) => (i === idx ? nextUrl : v)));
              setBatchResult(null);
              setErrorMsg('');
            }}
            onSetAll={(nextFiles) => {
              batchPreviewUrls.forEach(revokeBlobUrl);
              setBatchFiles(nextFiles);
              setBatchPreviewUrls(nextFiles.map((f) => (f ? URL.createObjectURL(f) : '')));
              setBatchResult(null);
              setErrorMsg('');
            }}
            onClearSlot={(idx) => {
              revokeBlobUrl(batchPreviewUrls[idx]);
              setBatchFiles((p) => p.map((v, i) => (i === idx ? null : v)));
              setBatchPreviewUrls((p) => p.map((v, i) => (i === idx ? '' : v)));
              setBatchResult(null);
            }}
            onReset={() => {
              cancelPending();
              batchPreviewUrls.forEach(revokeBlobUrl);
              setBatchFiles([null, null, null]);
              setBatchPreviewUrls(['', '', '']);
              setBatchResult(null);
              setErrorMsg('');
            }}
            onAnalyzeBatch={() =>
              runAnalysis(async (signal) => {
                const data = await analyzeBatchPhotosApi(batchFiles, signal);
                setBatchResult(data);
              })
            }
          />
        )}
      </main>

      <footer className="border-t border-rose-200/60 bg-white/70 py-4 text-center text-xs text-slate-600 backdrop-blur-xs">
        DatePe Photo Studio • Hybrid Pixel Metrics + Gemini Vision + Deterministic Fairness Rules
      </footer>

      <RubricModal open={rubricOpen} onClose={() => setRubricOpen(false)} rubric={rubric} />
    </div>
  );
}
