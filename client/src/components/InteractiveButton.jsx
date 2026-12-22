import { useState, useCallback } from 'react';
import { Loader2 } from 'lucide-react';

const VARIANTS = {
  primary:
    'btn-sheen bg-gradient-to-r from-cyan-600 via-teal-600 to-sky-600 text-white shadow-lg shadow-cyan-700/25 hover:shadow-xl hover:shadow-cyan-600/35 hover:brightness-110 border border-cyan-400/30',
  secondary:
    'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 shadow-sm hover:border-cyan-400/70 hover:text-cyan-700 dark:hover:text-cyan-300 hover:shadow-md',
  emerald:
    'btn-sheen bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-600/25 hover:shadow-emerald-500/35 hover:brightness-110 border border-emerald-400/30',
  indigo:
    'btn-sheen bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-lg shadow-indigo-600/25 hover:shadow-indigo-500/35 hover:brightness-110 border border-indigo-400/30',
  dark:
    'btn-sheen bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-100 shadow-lg shadow-slate-900/20',
  ghost:
    'bg-transparent text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-white',
  danger:
    'bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30 hover:bg-rose-600 hover:text-white hover:border-rose-600',
  glass:
    'btn-sheen bg-white/12 hover:bg-white/22 text-white border border-white/25 glass-card shadow-lg',
};

const SIZES = {
  xs: 'text-xs px-2.5 py-1.5 rounded-lg gap-1.5',
  sm: 'text-sm px-3.5 py-2 rounded-xl gap-2',
  md: 'text-sm px-5 py-2.5 rounded-xl gap-2',
  lg: 'text-base px-6 py-3.5 rounded-2xl gap-2.5',
};

export default function InteractiveButton({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  className = '',
  icon: Icon,
  iconRight: IconRight,
  onClick,
  type = 'button',
  ...props
}) {
  const [ripples, setRipples] = useState([]);

  const handleClick = useCallback(
    (e) => {
      if (disabled || loading) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const diameter = Math.max(rect.width, rect.height);
      const x = e.clientX - rect.left - diameter / 2;
      const y = e.clientY - rect.top - diameter / 2;
      const id = Date.now() + Math.random();
      setRipples((prev) => [...prev, { id, x, y, diameter }]);
      setTimeout(() => {
        setRipples((prev) => prev.filter((r) => r.id !== id));
      }, 600);
      onClick?.(e);
    },
    [disabled, loading, onClick]
  );

  return (
    <button
      type={type}
      disabled={disabled || loading}
      onClick={handleClick}
      className={`relative overflow-hidden inline-flex items-center justify-center font-semibold tracking-tight cursor-pointer select-none transition-all duration-200 active:scale-[0.96] disabled:opacity-55 disabled:cursor-not-allowed disabled:active:scale-100 focus:outline-none focus:ring-2 focus:ring-cyan-500/40 ${VARIANTS[variant] || VARIANTS.primary} ${SIZES[size] || SIZES.md} ${className}`}
      {...props}
    >
      {ripples.map((r) => (
        <span
          key={r.id}
          className="ripple-dot"
          style={{ width: r.diameter, height: r.diameter, left: r.x, top: r.y }}
        />
      ))}
      {loading ? (
        <Loader2 className="w-4 h-4 animate-spin shrink-0" />
      ) : (
        Icon && <Icon className="w-4 h-4 shrink-0" />
      )}
      <span className="relative z-10 inline-flex items-center gap-1.5">{children}</span>
      {!loading && IconRight && <IconRight className="w-4 h-4 shrink-0 relative z-10" />}
    </button>
  );
}
