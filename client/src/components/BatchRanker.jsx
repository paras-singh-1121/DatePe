import { useEffect, useRef, useState } from 'react';
import {
  Award,
  Check,
  Copy,
  Download,
  Heart,
  ImagePlus,
  Layers,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { buildReportMarkdown, downloadMarkdown } from '../utils/report.js';
import { ScoreGauge } from './ScoreGauge.jsx';
import { SingleResultPanel } from './SingleAnalyzer.jsx';

const MAX_BYTES = 8 * 1024 * 1024;

export function BatchRanker({
  files,
  previewUrls,
  batchResult,
  loading,
  onSetSlot,
  onSetAll,
  onClearSlot,
  onReset,
  onAnalyzeBatch,
}) {
  const bulkRef = useRef(null);
  const slotRefs = [useRef(null), useRef(null), useRef(null)];
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [dragIdx, setDragIdx] = useState(null);
  const [fileError, setFileError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setSelectedIdx(0);
  }, [batchResult]);

  const validFile = (f) => {
    if (!f) return false;
    if (!f.type.startsWith('image/')) {
      setFileError('All 3 uploads must be valid images (JPG, PNG, WEBP, HEIC).');
      return false;
    }
    if (f.size > MAX_BYTES) {
      setFileError(`"${f.name}" exceeds 8 MB.`);
      return false;
    }
    setFileError('');
    return true;
  };

  if (loading) {
    return (
      <div className="animate-enter rounded-[2rem] border border-rose-200/70 bg-white/95 p-10 text-center shadow-xl shadow-rose-950/5">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-[#d9434e]">
          <Heart className="h-7 w-7 animate-pulse fill-rose-200" />
        </div>
        <h3 className="mt-4 text-lg font-extrabold text-zinc-900">
          Rating &amp; Ranking All 3 Photos
        </h3>
        <p className="mt-1.5 text-xs text-slate-600">
          Scoring each photo independently on pose, framing, lighting &amp; expression with zero face
          recognition
        </p>
      </div>
    );
  }

  if (batchResult) {
    const { rankedPhotos, comparisonSummary, fairnessNote, processingMs } = batchResult;
    const inspected = rankedPhotos[selectedIdx] || rankedPhotos[0];

    const copyBatch = async () => {
      await navigator.clipboard.writeText(buildReportMarkdown(batchResult));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    };

    return (
      <div className="space-y-6">
        <div className="animate-enter rounded-[2rem] border border-rose-200/80 bg-white/95 p-6 shadow-xl shadow-rose-950/5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-3xl">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#d9434e] px-3.5 py-1 text-xs font-bold text-white">
                <Award className="h-3.5 w-3.5" /> Ranked Most Likeable First ({processingMs}ms)
              </span>
              <p className="mt-3 text-sm font-medium leading-relaxed text-zinc-800">
                {comparisonSummary}
              </p>
              <p className="mt-2 flex items-center gap-1.5 text-xs text-emerald-800">
                <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" /> {fairnessNote}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={copyBatch}
                className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-rose-50"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy Report'}
              </button>
              <button
                type="button"
                onClick={() => downloadMarkdown('datepe-3-photo-ranking.md', buildReportMarkdown(batchResult))}
                className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-rose-50"
              >
                <Download className="h-3.5 w-3.5" /> .md
              </button>
              <button
                type="button"
                onClick={onReset}
                className="inline-flex items-center gap-1.5 rounded-full bg-zinc-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#d9434e]"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Rank New Set
              </button>
            </div>
          </div>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          {rankedPhotos.map((photo, idx) => {
            const isSelected = idx === selectedIdx;
            const isTop = photo.rank === 1;
            return (
              <div
                key={`${photo.fileName}-${photo.originalIndex}`}
                className={`animate-enter flex flex-col overflow-hidden rounded-[1.75rem] border bg-white/95 shadow-sm transition-all duration-300 hover:-translate-y-1 ${
                  isSelected
                    ? 'border-[#d9434e] ring-2 ring-[#d9434e]/25 shadow-lg shadow-rose-950/10'
                    : isTop
                    ? 'border-emerald-300'
                    : 'border-rose-200/70'
                }`}
              >
                <div className="relative aspect-[3/4] bg-slate-100">
                  <img
                    src={previewUrls[photo.originalIndex]}
                    alt={photo.fileName}
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute top-3 left-3 flex items-center gap-2">
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-extrabold text-white shadow ${
                        isTop ? 'bg-emerald-600' : 'bg-zinc-900'
                      }`}
                    >
                      #{photo.rank}
                    </span>
                    <span className="rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-bold text-slate-800 shadow">
                      {photo.suitability.suitableToUse ? 'Suitable' : 'Not Suitable'}
                    </span>
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold text-[#d9434e] uppercase">
                          {isTop ? 'Best Main Photo' : `Rank #${photo.rank}`}
                        </p>
                        <p className="truncate text-sm font-bold text-slate-900">{photo.fileName}</p>
                      </div>
                      <ScoreGauge score={photo.rating.scoreOutOf10} compact />
                    </div>
                    <p className="mt-3 rounded-2xl bg-rose-50/55 p-3 text-xs leading-relaxed text-slate-700">
                      {photo.comparisonReason}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedIdx(idx)}
                    className={`mt-4 w-full rounded-full py-2 text-xs font-bold transition ${
                      isSelected
                        ? 'bg-[#d9434e] text-white'
                        : 'bg-rose-50 text-slate-800 hover:bg-rose-100'
                    }`}
                  >
                    {isSelected ? 'Viewing Details Below' : `Inspect #${photo.rank} Report`}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {inspected ? (
          <div className="space-y-3">
            <h3 className="text-sm font-extrabold text-slate-900">
              Detailed Breakdown — #{inspected.rank} ({inspected.fileName})
            </h3>
            <SingleResultPanel
              analysisData={{
                mode: 'single',
                analyzedAt: batchResult.analyzedAt,
                processingMs,
                result: inspected,
              }}
              compact
            />
          </div>
        ) : null}
      </div>
    );
  }

  const readyCount = files.filter(Boolean).length;

  return (
    <div className="animate-enter rounded-[2rem] border border-rose-200/80 bg-white/95 p-6 shadow-xl shadow-rose-950/5 backdrop-blur-sm sm:p-7">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-zinc-900">Upload 3 Photos to Compare</h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Rated individually out of 10 on pose, framing, lighting &amp; expression, then ranked
            most-likeable first. JPG, PNG, WEBP up to 8 MB each.
          </p>
        </div>
        <button
          type="button"
          onClick={() => bulkRef.current?.click()}
          className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50/70 px-4 py-2 text-xs font-bold text-slate-800 transition hover:bg-rose-100/80"
        >
          <Layers className="h-3.5 w-3.5 text-[#d9434e]" /> Select 3 at Once
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {['Photo A', 'Photo B', 'Photo C'].map((label, idx) => (
          <div
            key={label}
            onDragOver={(e) => {
              e.preventDefault();
              setDragIdx(idx);
            }}
            onDragLeave={() => setDragIdx(null)}
            onDrop={(e) => {
              e.preventDefault();
              setDragIdx(null);
              const dropped = Array.from(e.dataTransfer?.files || []).slice(0, 3);
              if (dropped.length > 1 && dropped.every(validFile)) {
                onSetAll([dropped[0] || null, dropped[1] || null, dropped[2] || null]);
              } else if (dropped[0] && validFile(dropped[0])) {
                onSetSlot(idx, dropped[0]);
              }
            }}
            className="overflow-hidden rounded-[1.5rem] border border-rose-200/80 bg-rose-50/35 transition duration-300 hover:-translate-y-0.5 hover:shadow-md hover:shadow-rose-950/5"
          >
            {files[idx] ? (
              <div className="relative aspect-[3/4]">
                <img src={previewUrls[idx]} alt={label} className="h-full w-full object-cover" />
                <button
                  type="button"
                  onClick={() => onClearSlot(idx)}
                  aria-label={`Remove ${label}`}
                  className="absolute top-2.5 right-2.5 flex h-7 w-7 items-center justify-center rounded-full bg-black/70 text-white hover:bg-black"
                >
                  <X className="h-4 w-4" />
                </button>
                <span className="absolute bottom-2.5 left-2.5 rounded-full bg-black/70 px-3 py-0.5 text-[11px] font-bold text-white backdrop-blur-xs">
                  {label}
                </span>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => slotRefs[idx].current?.click()}
                className={`flex aspect-[4/3] w-full flex-col items-center justify-center gap-2 border-2 border-dashed p-4 transition sm:aspect-[3/4] ${
                  dragIdx === idx
                    ? 'border-[#d9434e] bg-rose-50'
                    : 'border-rose-200 hover:border-[#d9434e] hover:bg-rose-50/60'
                }`}
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-[#d9434e] shadow-sm ring-1 ring-rose-200/80">
                  <ImagePlus className="h-5 w-5" />
                </div>
                <span className="text-sm font-bold text-zinc-900">{label}</span>
                <span className="text-xs text-slate-600">Drop or click to pick</span>
              </button>
            )}
            <input
              ref={slotRefs[idx]}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f && validFile(f)) onSetSlot(idx, f);
                e.target.value = '';
              }}
            />
          </div>
        ))}
      </div>

      {fileError ? (
        <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
          {fileError}
        </p>
      ) : null}

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs font-semibold text-slate-600">{readyCount}/3 photos selected</span>
        <button
          type="button"
          onClick={onAnalyzeBatch}
          disabled={readyCount !== 3}
          className="inline-flex items-center gap-2 rounded-full bg-[#d9434e] px-6 py-2.5 text-sm font-bold text-white shadow-md shadow-rose-500/25 transition hover:bg-[#c53641] active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 disabled:shadow-none"
        >
          <Sparkles className="h-4 w-4" /> Rate &amp; Rank All 3
        </button>
      </div>

      <input
        ref={bulkRef}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
        className="hidden"
        onChange={(e) => {
          const list = Array.from(e.target.files || []).slice(0, 3);
          if (list.length > 0 && list.every(validFile)) {
            if (list.length === 3) {
              onSetAll([list[0], list[1], list[2]]);
            } else {
              const merged = [...files];
              let cursor = 0;
              for (let i = 0; i < merged.length && cursor < list.length; i += 1) {
                if (!merged[i]) {
                  merged[i] = list[cursor];
                  cursor += 1;
                }
              }
              for (let i = 0; i < merged.length && cursor < list.length; i += 1) {
                merged[i] = list[cursor];
                cursor += 1;
              }
              onSetAll(merged);
            }
          }
          e.target.value = '';
        }}
      />
    </div>
  );
}
