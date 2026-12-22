import {
  Shirt,
  Wind,
  Sparkles,
  Gem,
  Flame,
  Layers,
  BedDouble,
  Sun,
  Footprints,
  Snowflake,
  Droplets,
} from 'lucide-react';

const ICON_MAP = {
  shirt: Shirt,
  wind: Wind,
  sparkles: Sparkles,
  gem: Gem,
  flame: Flame,
  layers: Layers,
  bed: BedDouble,
  sun: Sun,
  footprints: Footprints,
  snowflake: Snowflake,
};

const TINT_MAP = {
  'Wash & Fold': 'bg-cyan-500/12 text-cyan-700 dark:text-cyan-300 ring-cyan-500/20',
  'Dry Cleaning': 'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 ring-indigo-500/20',
  'Iron & Press': 'bg-amber-500/12 text-amber-700 dark:text-amber-300 ring-amber-500/20',
  'Home & Bedding': 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 ring-emerald-500/20',
  'Special Care': 'bg-rose-500/12 text-rose-700 dark:text-rose-300 ring-rose-500/20',
};

export default function ServiceIcon({ icon, category, size = 'md' }) {
  const Icon = ICON_MAP[icon] || Droplets;
  const tint = TINT_MAP[category] || TINT_MAP['Wash & Fold'];
  const box = size === 'sm' ? 'w-9 h-9 rounded-xl' : size === 'lg' ? 'w-14 h-14 rounded-2xl' : 'w-11 h-11 rounded-2xl';
  const glyph = size === 'sm' ? 'w-4 h-4' : size === 'lg' ? 'w-7 h-7' : 'w-5 h-5';

  return (
    <div className={`${box} ${tint} ring-1 inline-flex items-center justify-center shrink-0`}>
      <Icon className={glyph} />
    </div>
  );
}
