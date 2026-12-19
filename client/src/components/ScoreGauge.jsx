export function ScoreGauge({ score, compact = false }) {
  const safe = Math.max(0, Math.min(10, Number(score) || 0));
  const strokeWidth = compact ? 8 : 8;
  const radius = 42;
  const circ = 2 * Math.PI * radius;
  const offset = circ - (safe / 10) * circ;

  const color = safe >= 7.5 ? '#059669' : safe >= 5.5 ? '#d97706' : '#d9434e';
  const textTone =
    safe >= 7.5 ? 'text-emerald-700' : safe >= 5.5 ? 'text-amber-700' : 'text-[#d9434e]';

  const label = Number.isInteger(safe) ? `${safe}` : safe.toFixed(1);

  return (
    <div
      className={`relative inline-flex shrink-0 items-center justify-center ${
        compact ? 'h-16 w-16 sm:h-[70px] sm:w-[70px]' : 'h-24 w-24 sm:h-[104px] sm:w-[104px]'
      }`}
    >
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke="#fce7ea"
          strokeWidth={strokeWidth}
        />
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeDasharray={circ}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className="transition-all duration-700 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="flex items-baseline">
          <span
            className={`font-mono font-extrabold tracking-tight ${textTone} ${
              compact ? 'text-base sm:text-lg' : 'text-xl sm:text-2xl'
            }`}
          >
            {label}
          </span>
          <span className="ml-0.5 text-[10px] font-semibold text-slate-600 sm:text-xs">/10</span>
        </div>
      </div>
    </div>
  );
}
