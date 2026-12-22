import { Check, XCircle } from 'lucide-react';
import { STATUS_META, STATUS_STEPS } from '../utils/constants';

export function StatusBadge({ status, pulse = false }) {
  const meta = STATUS_META[status] || STATUS_META.placed;
  const activePulse = pulse && !['delivered', 'cancelled'].includes(status);

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border whitespace-nowrap ${meta.bg}`}
    >
      <span className="relative flex h-2 w-2">
        {activePulse && (
          <span
            className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${meta.dot}`}
          />
        )}
        <span className={`relative inline-flex rounded-full h-2 w-2 ${meta.dot}`} />
      </span>
      {meta.label}
    </span>
  );
}

export function StatusStepper({ status, compact = false }) {
  if (status === 'cancelled') {
    return (
      <div className="flex items-center gap-2 px-4 py-3 rounded-2xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 text-sm font-medium">
        <XCircle className="w-4 h-4 shrink-0" />
        This order was cancelled.
      </div>
    );
  }

  const currentIdx = STATUS_STEPS.findIndex((s) => s.key === status);
  const progressPct =
    currentIdx <= 0 ? 0 : (currentIdx / (STATUS_STEPS.length - 1)) * 100;

  return (
    <div className="w-full py-2">
      <div className="relative flex items-center justify-between">
        {/* Background track */}
        <div className="absolute left-4 right-4 top-4 h-1 bg-slate-200 dark:bg-slate-700 rounded-full" />
        {/* Animated progress track */}
        <div
          className="absolute left-4 top-4 h-1 bg-gradient-to-r from-cyan-500 via-teal-500 to-emerald-500 rounded-full transition-all duration-700 ease-out"
          style={{ width: `calc(${progressPct}% - ${progressPct === 0 ? 0 : 12}px)` }}
        />

        {STATUS_STEPS.map((step, idx) => {
          const done = idx < currentIdx;
          const active = idx === currentIdx;
          return (
            <div key={step.key} className="relative z-10 flex flex-col items-center">
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold border-2 transition-all duration-300 ${
                  done
                    ? 'bg-emerald-500 border-emerald-500 text-white shadow-sm shadow-emerald-500/30'
                    : active
                    ? 'bg-cyan-600 border-cyan-400 text-white ring-4 ring-cyan-500/20 scale-110 shadow-md shadow-cyan-500/30'
                    : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-600 text-slate-400'
                }`}
              >
                {done ? <Check className="w-4 h-4 stroke-[3]" /> : idx + 1}
              </div>
              <span
                className={`mt-2 text-[11px] font-semibold text-center leading-tight max-w-[68px] ${
                  active
                    ? 'text-cyan-700 dark:text-cyan-300'
                    : done
                    ? 'text-slate-700 dark:text-slate-200'
                    : 'text-slate-400 dark:text-slate-500'
                } ${compact ? 'hidden sm:block' : ''}`}
              >
                {compact ? step.short : step.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
