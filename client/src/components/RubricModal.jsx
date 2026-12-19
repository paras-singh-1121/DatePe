import { useEffect } from 'react';
import { Scale, ShieldCheck, X } from 'lucide-react';

const DEFAULT_CATEGORIES = [
  { key: 'faceVisibility', label: 'Face Visibility & Presence', weight: 0.25 },
  { key: 'lightingClarity', label: 'Lighting, Sharpness & Resolution', weight: 0.2 },
  { key: 'expressionEyeContact', label: 'Expression & Eye Contact', weight: 0.2 },
  { key: 'framingPose', label: 'Pose, Framing & Dimensions', weight: 0.15 },
  { key: 'backgroundContext', label: 'Background & Environment', weight: 0.1 },
  { key: 'authenticity', label: 'Authenticity & Naturalness', weight: 0.1 },
];

export function RubricModal({ open, onClose, rubric }) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;
  const categories = rubric?.categories || DEFAULT_CATEGORIES;
  const gates = rubric?.hardPolicyGates || [];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="rubric-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/55 p-3 backdrop-blur-xs sm:p-5"
      onClick={onClose}
    >
      <div
        className="animate-enter flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl ring-1 ring-rose-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-rose-100 px-6 py-4">
          <div>
            <h2 id="rubric-modal-title" className="text-lg font-extrabold text-zinc-900">
              How DatePe Calculates Scores
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              3-stage pipeline: Pixel Inspection (Sharp) → Gemini Vision Signals → Deterministic Rules
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close scoring logic modal"
            className="rounded-full bg-rose-50 p-2 text-slate-600 transition hover:bg-rose-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5 overflow-y-auto px-6 py-5">
          <div>
            <h3 className="mb-2.5 flex items-center gap-1.5 text-xs font-bold tracking-wider text-slate-600 uppercase">
              <Scale className="h-3.5 w-3.5 text-[#d9434e]" /> Weighted Scoring Formula (100%)
            </h3>
            <div className="grid gap-2 sm:grid-cols-2">
              {categories.map((cat) => (
                <div
                  key={cat.key}
                  className="flex items-center justify-between rounded-xl bg-rose-50/55 px-3.5 py-2.5 ring-1 ring-rose-200/70"
                >
                  <span className="text-xs font-semibold text-slate-800">{cat.label}</span>
                  <span className="font-mono text-xs font-bold text-[#d9434e]">
                    {Math.round(cat.weight * 100)}%
                  </span>
                </div>
              ))}
            </div>
          </div>

          {gates.length > 0 ? (
            <div>
              <h3 className="mb-2 text-xs font-bold tracking-wider text-slate-600 uppercase">
                Hard Suitability Caps (Override AI Scores)
              </h3>
              <div className="space-y-2 text-xs text-slate-700">
                {gates.map((g) => (
                  <div
                    key={g.id}
                    className="flex items-center justify-between gap-4 rounded-xl bg-amber-50/75 px-3.5 py-2.5 ring-1 ring-amber-200/80"
                  >
                    <span className="leading-relaxed">
                      <strong className="text-slate-900">{g.label}:</strong> {g.description}
                    </span>
                    <span className="w-20 shrink-0 text-right font-mono font-bold text-[#d9434e]">
                      Max {g.maxScore10}/10
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          <div className="flex items-start gap-2.5 rounded-2xl bg-emerald-50 p-3.5 text-xs text-emerald-950 ring-1 ring-emerald-200/80">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <p className="leading-relaxed">
              <strong>Fairness Guarantee:</strong> Only photographic presentation &amp; technical clarity are scored — never attractiveness, skin tone, age, gender, or face recognition.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
