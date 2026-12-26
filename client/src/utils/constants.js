export const SERVICE_CATEGORIES = [
  'All',
  'Wash & Fold',
  'Dry Cleaning',
  'Iron & Press',
  'Home & Bedding',
  'Special Care',
];

export const STATUS_STEPS = [
  { key: 'placed', label: 'Placed', short: 'Placed', desc: 'Order confirmed & queued' },
  { key: 'picked_up', label: 'Picked Up', short: 'Picked', desc: 'Collected from doorstep' },
  { key: 'washing', label: 'Washing', short: 'Wash', desc: 'Deep clean in progress' },
  { key: 'drying_folding', label: 'Drying & Folding', short: 'Fold', desc: 'Crisp dry & neat fold' },
  { key: 'quality_check', label: 'Quality Check', short: 'Inspect', desc: '5-point garment check' },
  { key: 'out_for_delivery', label: 'Out for Delivery', short: 'Transit', desc: 'Driver heading your way' },
  { key: 'delivered', label: 'Delivered', short: 'Done', desc: 'Freshly delivered!' },
];

export const STATUS_META = {
  placed: {
    label: 'Placed',
    bg: 'bg-sky-100 text-sky-800 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30',
    dot: 'bg-sky-500',
  },
  picked_up: {
    label: 'Picked Up',
    bg: 'bg-indigo-100 text-indigo-800 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30',
    dot: 'bg-indigo-500',
  },
  washing: {
    label: 'Washing',
    bg: 'bg-cyan-100 text-cyan-800 border-cyan-200 dark:bg-cyan-500/15 dark:text-cyan-300 dark:border-cyan-500/30',
    dot: 'bg-cyan-500',
  },
  drying_folding: {
    label: 'Drying & Folding',
    bg: 'bg-violet-100 text-violet-800 border-violet-200 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-500/30',
    dot: 'bg-violet-500',
  },
  quality_check: {
    label: 'Quality Check',
    bg: 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
    dot: 'bg-amber-500',
  },
  out_for_delivery: {
    label: 'Out for Delivery',
    bg: 'bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-500/15 dark:text-orange-300 dark:border-orange-500/30',
    dot: 'bg-orange-500',
  },
  delivered: {
    label: 'Delivered',
    bg: 'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
    dot: 'bg-emerald-500',
  },
  cancelled: {
    label: 'Cancelled',
    bg: 'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
    dot: 'bg-rose-500',
  },
};

export const TIME_SLOTS = [
  '8:00 AM - 11:00 AM',
  '11:00 AM - 2:00 PM',
  '2:00 PM - 5:00 PM',
  '5:00 PM - 8:00 PM',
];

export const ADDONS_CONFIG = [
  {
    key: 'ecoDetergent',
    label: 'Eco Plant Detergent',
    desc: 'Hypoallergenic, biodegradable fresh clean',
    price: 2.5,
  },
  {
    key: 'stainTreatment',
    label: 'Targeted Stain Rescue',
    desc: 'Pre-treat coffee, ink, oil & collar spots',
    price: 4.0,
  },
  {
    key: 'hangerDelivery',
    label: 'Contour Hanger Pack',
    desc: 'Returned crease-free in breathable covers',
    price: 2.5,
  },
];

export const DRIVERS = ['Marco R.', 'Priya S.', 'Devon L.', 'Elena M.', 'Unassigned'];

export const QUICK_PRESETS = [
  {
    id: 'weekly',
    label: 'Weekly Wash',
    badge: 'Popular',
    desc: '6 kg Everyday Wash & Fold + 2 Shirts',
    matchNames: [
      { match: 'Everyday Wash', qty: 6 },
      { match: 'Dress Shirt', qty: 2 },
    ],
  },
  {
    id: 'executive',
    label: 'Workweek Crisp',
    badge: 'Pro',
    desc: '1 Suit Clean + 4 Dress Shirts + 2 Trousers',
    matchNames: [
      { match: 'Two-Piece Suit', qty: 1 },
      { match: 'Dress Shirt', qty: 4 },
      { match: 'Trousers', qty: 2 },
    ],
  },
  {
    id: 'refresh',
    label: 'Home Refresh',
    badge: 'Cozy',
    desc: '1 Duvet Set + 1 Sneaker Spa',
    matchNames: [
      { match: 'Duvet', qty: 1 },
      { match: 'Sneaker', qty: 1 },
    ],
  },
];

// Indian Rupee (INR) display conversion (matches USD_TO_INR_RATE=85 on backend UPI/Razorpay)
export const INR_RATE = 85;
export const toInr = (usdValue) => Math.round(Number(usdValue || 0) * INR_RATE);
export const formatMoney = (value) =>
  `₹${toInr(value).toLocaleString('en-IN')}`;

export const formatDate = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

export const formatDateTime = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
};

export const getNextStatus = (current) => {
  const idx = STATUS_STEPS.findIndex((s) => s.key === current);
  if (idx === -1 || idx >= STATUS_STEPS.length - 1) return null;
  return STATUS_STEPS[idx + 1];
};
