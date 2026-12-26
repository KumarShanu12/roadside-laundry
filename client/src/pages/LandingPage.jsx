import { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import {
  ArrowRight,
  Sparkles,
  Zap,
  Truck,
  ShieldCheck,
  Leaf,
  Clock,
  Star,
  Plus,
  Minus,
  CheckCircle2,
  Tag,
  Copy,
  ShoppingBag,
  Award,
  Droplets,
} from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../context/LanguageContext';
import Navbar from '../components/Navbar';
import InteractiveButton from '../components/InteractiveButton';
import ServiceIcon from '../components/ServiceIcon';
import WashingScene from '../components/WashingScene';
import { SERVICE_CATEGORIES, formatMoney } from '../utils/constants';
import { useSeo } from '../utils/useSeo';

export default function LandingPage() {
  useSeo({
    title: 'Roadside Laundry — Doorstep Pickup, Wash & Fold, Dry Cleaning',
    description:
      'Book doorstep laundry pickup in 60 seconds. Eco-friendly wash & fold, dry cleaning, steam press, sneaker spa & 24h express delivery with instant UPI payment.',
    robots: 'index, follow',
  });
  const navigate = useNavigate();
  const { user, isAdmin } = useAuth();
  const { t } = useLang();
  const [services, setServices] = useState([]);
  const [promos, setPromos] = useState([]);
  const [activeCategory, setActiveCategory] = useState('All');
  const [estimatorCart, setEstimatorCart] = useState({});
  const [expressPreview, setExpressPreview] = useState(false);

  useEffect(() => {
    api
      .get('/services')
      .then((res) => setServices(res.data.services || []))
      .catch(() => {});
    api
      .get('/promos')
      .then((res) => setPromos(res.data.promos || []))
      .catch(() => {});
  }, []);

  const filteredServices = useMemo(() => {
    if (activeCategory === 'All') return services;
    return services.filter((s) => s.category === activeCategory);
  }, [services, activeCategory]);

  const updateQty = (serviceId, delta) => {
    setEstimatorCart((prev) => {
      const next = Math.max(0, (prev[serviceId] || 0) + delta);
      const updated = { ...prev };
      if (next === 0) {
        delete updated[serviceId];
      } else {
        updated[serviceId] = next;
      }
      if (Object.keys(updated).length > 0) {
        sessionStorage.setItem(
          'freshfold_draft_cart',
          JSON.stringify({ cart: updated, express: expressPreview })
        );
      } else {
        sessionStorage.removeItem('freshfold_draft_cart');
      }
      return updated;
    });
  };

  const estimateSummary = useMemo(() => {
    let itemsCount = 0;
    let subtotal = 0;
    for (const [id, qty] of Object.entries(estimatorCart)) {
      const srv = services.find((s) => s._id === id);
      if (srv) {
        itemsCount += qty;
        subtotal += srv.price * qty;
      }
    }
    const expressFee = expressPreview ? subtotal * 0.4 : 0;
    return { itemsCount, subtotal, expressFee, total: subtotal + expressFee };
  }, [estimatorCart, services, expressPreview]);

  const handleBookEstimate = () => {
    if (estimateSummary.itemsCount > 0) {
      sessionStorage.setItem(
        'freshfold_draft_cart',
        JSON.stringify({ cart: estimatorCart, express: expressPreview })
      );
    }
    if (user) {
      navigate(isAdmin ? '/admin' : '/dashboard?tab=book');
    } else {
      navigate('/login');
    }
  };

  const copyPromo = (code) => {
    navigator.clipboard?.writeText(code);
    toast.success(`Copied promo code ${code}!`);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <Navbar />

      {/* HERO SECTION */}
      <section className="relative overflow-hidden bg-animated-hero text-white">
        {/* Decorative grid overlay */}
        <div
          className="absolute inset-0 opacity-[0.07] pointer-events-none"
          style={{
            backgroundImage:
              'linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)',
            backgroundSize: '48px 48px',
          }}
        />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-20 lg:pt-22 lg:pb-28">
          <div className="grid lg:grid-cols-12 gap-12 items-center">
            {/* Hero Copy */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55 }}
              className="lg:col-span-7 space-y-6"
            >
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/20 glass-card text-xs font-semibold text-cyan-200">
                <Sparkles className="w-3.5 h-3.5 text-cyan-300" />
                <span>{t('heroBadge')}</span>
              </div>

              <h1 className="font-display font-extrabold text-4xl sm:text-5xl lg:text-6xl leading-[1.06] tracking-tight">
                {t('heroTitle1')}{' '}
                <span className="bg-gradient-to-r from-cyan-300 via-teal-200 to-emerald-300 bg-clip-text text-transparent">
                  {t('heroTitle2')}
                </span>
              </h1>

              <p className="text-base sm:text-lg text-slate-300 max-w-xl leading-relaxed">
                {t('heroDesc')}
              </p>

              {/* Hero CTAs */}
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <InteractiveButton
                  size="lg"
                  variant="primary"
                  iconRight={ArrowRight}
                  onClick={() => navigate(user ? (isAdmin ? '/admin' : '/dashboard?tab=book') : '/login')}
                >
                  {user ? (isAdmin ? t('adminConsole') : t('ctaBook')) : t('ctaBook')}
                </InteractiveButton>
                <InteractiveButton
                  size="lg"
                  variant="glass"
                  icon={ShieldCheck}
                  onClick={() => navigate('/login?role=admin')}
                >
                  {t('ctaAdmin')}
                </InteractiveButton>
                <a
                  href="#services"
                  className="px-4 py-3 text-sm font-semibold text-cyan-200 hover:text-white transition-colors"
                >
                  {t('ctaPricing')}
                </a>
              </div>

              {/* Trust Strip */}
              <div className="grid grid-cols-3 gap-4 pt-6 border-t border-white/10 max-w-lg">
                {[
                  { value: '24h', label: t('statTurnaround') },
                  { value: '4.9★', label: t('statReviews') },
                  { value: '99.8%', label: t('statOntime') },
                ].map((stat) => (
                  <div key={stat.label}>
                    <div className="font-display font-extrabold text-2xl sm:text-3xl text-white tabular-nums">
                      {stat.value}
                    </div>
                    <div className="text-xs text-slate-300/90 mt-0.5">{stat.label}</div>
                  </div>
                ))}
              </div>
            </motion.div>

            {/* Hero Animated Washing Clothes Illustration */}
            <motion.div
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.45, delay: 0.05 }}
              className="lg:col-span-5 relative"
            >
              <div className="relative mx-auto max-w-md space-y-4 pb-6">
                <WashingScene />

                {/* Compact Live Tracking Status Strip below animation */}
                <div className="rounded-2xl bg-white/10 glass-card border border-white/20 px-4 py-3.5 shadow-xl flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-cyan-300 animate-ping" />
                      <span className="text-xs font-bold text-white truncate">
                        Order #FF-2026-1041 • Washing
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-300 mt-0.5 truncate">
                      6 kg Wash &amp; Fold • 4 Shirts • Delivery 5–8 PM
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-emerald-400/20 border border-emerald-300/40 text-emerald-200 text-[11px] font-bold shrink-0">
                    Express 24h ⚡
                  </span>
                </div>

                {/* Eco badge tucked cleanly */}
                <div className="inline-flex items-center gap-2.5 rounded-2xl bg-white dark:bg-slate-900 text-slate-900 dark:text-white px-3.5 py-2.5 shadow-xl border border-slate-200/80 dark:border-slate-700">
                  <div className="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 flex items-center justify-center">
                    <Leaf className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold leading-none">Eco-Certified Wash</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      40% less water • 60fps ultra-light UI
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* PROMO STRIP */}
      {promos.length > 0 && (
        <section id="offers" className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-wrap items-center justify-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-cyan-700 dark:text-cyan-400">
              <Tag className="w-3.5 h-3.5" /> {t('activeOffers')}
            </span>
            {promos.slice(0, 3).map((promo) => (
              <button
                key={promo._id}
                onClick={() => copyPromo(promo.code)}
                className="group inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-cyan-50 dark:bg-cyan-500/10 border border-dashed border-cyan-400/70 hover:bg-cyan-100 dark:hover:bg-cyan-500/20 text-xs font-semibold text-cyan-800 dark:text-cyan-200 transition-all active:scale-95 cursor-pointer"
              >
                <span className="font-mono font-bold tracking-wider">{promo.code}</span>
                <span className="text-slate-600 dark:text-slate-300 font-normal hidden sm:inline">
                  — {promo.discountType === 'percent' ? `${promo.value}% off` : `$${promo.value} off`}
                </span>
                <Copy className="w-3 h-3 opacity-60 group-hover:opacity-100" />
              </button>
            ))}
          </div>
        </section>
      )}

      {/* INTERACTIVE SERVICES & PRICING ESTIMATOR */}
      <section id="services" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-cyan-600 dark:text-cyan-400">
              {t('pricingEyebrow')}
            </span>
            <h2 className="font-display font-extrabold text-3xl sm:text-4xl mt-1.5 tracking-tight">
              {t('pricingTitle')}
            </h2>
            <p className="text-slate-500 dark:text-slate-400 mt-2 max-w-2xl">
              {t('pricingDesc')}
            </p>
          </div>

          <button
            onClick={() =>
              setExpressPreview((v) => {
                const next = !v;
                if (Object.keys(estimatorCart).length > 0) {
                  sessionStorage.setItem(
                    'freshfold_draft_cart',
                    JSON.stringify({ cart: estimatorCart, express: next })
                  );
                }
                return next;
              })
            }
            className={`inline-flex items-center gap-2.5 px-4 py-2.5 rounded-2xl border text-sm font-semibold transition-all cursor-pointer active:scale-95 shrink-0 ${
              expressPreview
                ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-lg shadow-amber-500/25'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-amber-400'
            }`}
          >
            <Zap className={`w-4 h-4 ${expressPreview ? 'fill-slate-950' : 'text-amber-500'}`} />
            {expressPreview ? t('expressOn') : t('expressOff')}
          </button>
        </div>

        {/* Category Filter Chips */}
        <div className="flex items-center gap-2 overflow-x-auto pb-3 mb-6">
          {SERVICE_CATEGORIES.map((cat) => {
            const active = activeCategory === cat;
            return (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat)}
                className={`px-4 py-2 rounded-full text-sm font-semibold whitespace-nowrap transition-all active:scale-95 cursor-pointer border ${
                  active
                    ? 'bg-cyan-600 text-white border-cyan-500 shadow-md shadow-cyan-600/25'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-cyan-400 hover:text-cyan-700 dark:hover:text-cyan-300'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* Service Cards */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredServices.map((srv) => {
            const qty = estimatorCart[srv._id] || 0;
            return (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2 }}
                key={srv._id}
                className={`group rounded-3xl p-5 bg-white dark:bg-slate-900 border transition-all duration-200 flex flex-col justify-between ${
                  qty > 0
                    ? 'border-cyan-500 ring-2 ring-cyan-500/20 shadow-lg shadow-cyan-600/10'
                    : 'border-slate-200 dark:border-slate-800 hover:border-cyan-300 dark:hover:border-cyan-700 hover:shadow-lg'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-4">
                    <ServiceIcon icon={srv.icon} category={srv.category} />
                    <div className="flex items-center gap-1.5">
                      {srv.tag && (
                        <span className="px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                          {srv.tag}
                        </span>
                      )}
                    </div>
                  </div>
                  <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                    {srv.name}
                  </h3>
                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                    {srv.description}
                  </p>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-display font-extrabold text-xl text-cyan-700 dark:text-cyan-400 tabular-nums">
                      {formatMoney(srv.price)}
                      <span className="text-xs font-medium text-slate-400"> / {srv.unit}</span>
                    </div>
                    <div className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                      <Clock className="w-3 h-3" /> {srv.turnaroundHours}h standard
                    </div>
                  </div>

                  {qty === 0 ? (
                    <InteractiveButton
                      size="sm"
                      variant="secondary"
                      icon={Plus}
                      onClick={() => updateQty(srv._id, 1)}
                    >
                      {t('add')}
                    </InteractiveButton>
                  ) : (
                    <div className="inline-flex items-center gap-2 bg-cyan-600 text-white rounded-xl p-1 shadow-md shadow-cyan-600/25">
                      <button
                        onClick={() => updateQty(srv._id, -1)}
                        className="w-7 h-7 rounded-lg bg-white/15 hover:bg-white/25 flex items-center justify-center active:scale-90 transition cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-6 text-center text-sm font-bold tabular-nums">{qty}</span>
                      <button
                        onClick={() => updateQty(srv._id, 1)}
                        className="w-7 h-7 rounded-lg bg-white/15 hover:bg-white/25 flex items-center justify-center active:scale-90 transition cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* Sticky Estimate Floating Bar */}
        {estimateSummary.itemsCount > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-8 sticky bottom-5 z-30 rounded-2xl bg-slate-900/95 dark:bg-cyan-950/95 glass-card text-white border border-cyan-500/30 p-4 sm:px-6 flex flex-wrap items-center justify-between gap-4 shadow-2xl"
          >
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-cyan-500/20 border border-cyan-400/30 flex items-center justify-center text-cyan-300">
                <ShoppingBag className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs text-slate-300">
                  {estimateSummary.itemsCount} item(s) selected
                  {expressPreview && ' • Express 24h'}
                </div>
                <div className="font-display font-extrabold text-xl tabular-nums">
                  Est. {formatMoney(estimateSummary.total)}
                  <span className="text-xs font-normal text-slate-400 ml-1.5">+ tax</span>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <InteractiveButton
                variant="glass"
                size="sm"
                onClick={() => {
                  setEstimatorCart({});
                  sessionStorage.removeItem('freshfold_draft_cart');
                }}
              >
                {t('clear')}
              </InteractiveButton>
              <InteractiveButton
                variant="primary"
                size="md"
                iconRight={ArrowRight}
                onClick={handleBookEstimate}
              >
                {t('continueBook')}
              </InteractiveButton>
            </div>
          </motion.div>
        )}
      </section>

      {/* HOW IT WORKS */}
      <section
        id="how-it-works"
        className="bg-white dark:bg-slate-900/60 border-y border-slate-200 dark:border-slate-800 py-20"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <span className="text-xs font-bold uppercase tracking-widest text-cyan-600 dark:text-cyan-400">
              {t('howEyebrow')}
            </span>
            <h2 className="font-display font-extrabold text-3xl sm:text-4xl mt-1.5 tracking-tight">
              {t('howTitle')}
            </h2>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                step: '01',
                title: 'Schedule Online',
                desc: 'Pick your garments, preferred time window, and detergent scent in under 60 seconds.',
                icon: Clock,
                color: 'from-cyan-500 to-sky-600',
              },
              {
                step: '02',
                title: 'Doorstep Pickup',
                desc: 'Our friendly courier arrives with eco garment bags and tags every piece securely.',
                icon: Truck,
                color: 'from-indigo-500 to-violet-600',
              },
              {
                step: '03',
                title: 'Precision Cleaning',
                desc: 'Color-sorted washes, stain rescue, gentle drying, and crisp steam pressing.',
                icon: Sparkles,
                color: 'from-teal-500 to-emerald-600',
              },
              {
                step: '04',
                title: 'Fresh Delivery',
                desc: 'Track live until our driver drops neatly folded or hung outfits at your door.',
                icon: CheckCircle2,
                color: 'from-amber-500 to-orange-500',
              },
            ].map((item) => (
              <div
                key={item.step}
                className="relative rounded-3xl p-6 bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:-translate-y-1 hover:shadow-xl transition-all duration-300"
              >
                <div className="flex items-center justify-between mb-5">
                  <div
                    className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${item.color} text-white flex items-center justify-center shadow-lg`}
                  >
                    <item.icon className="w-6 h-6" />
                  </div>
                  <span className="font-display font-extrabold text-3xl text-slate-200 dark:text-slate-800">
                    {item.step}
                  </span>
                </div>
                <h3 className="font-display font-bold text-lg">{item.title}</h3>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* TESTIMONIALS */}
      <section id="reviews" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <span className="text-xs font-bold uppercase tracking-widest text-cyan-600 dark:text-cyan-400">
            {t('reviewsEyebrow')}
          </span>
          <h2 className="font-display font-extrabold text-3xl sm:text-4xl mt-1.5 tracking-tight">
            {t('reviewsTitle')}
          </h2>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {[
            {
              name: 'Priya Sharma',
              role: 'Patna • IT Engineer',
              quote:
                'Boring Road se pickup aur agle din crisp ironing delivery! UPI payment aur Saturday 9 AM reminder ekdum mast feature hai.',
              initials: 'PS',
              color: '#0891B2',
            },
            {
              name: 'Rohit Verma',
              role: 'Lucknow • Architect',
              quote:
                'Express 24h saved me before my wedding function. My suit came back looking brand new with zero hassle.',
              initials: 'RV',
              color: '#4F46E5',
            },
            {
              name: 'Anjali Singh',
              role: 'Varanasi • Founder',
              quote:
                'Sneaker Spa + blanket refresh is amazing, aur Bhojpuri/Hindi language option se ghar ke sab log easily book kar lete hain!',
              initials: 'AS',
              color: '#059669',
            },
          ].map((review) => (
            <div
              key={review.name}
              className="rounded-3xl p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-xl transition-all"
            >
              <div className="flex items-center gap-0.5 text-amber-400 mb-4">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star key={i} className="w-4 h-4 fill-amber-400" />
                ))}
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-5">
                &ldquo;{review.quote}&rdquo;
              </p>
              <div className="flex items-center gap-3">
                <div
                  className="w-10 h-10 rounded-full flex items-center justify-center text-white text-xs font-bold"
                  style={{ backgroundColor: review.color }}
                >
                  {review.initials}
                </div>
                <div>
                  <div className="text-sm font-bold">{review.name}</div>
                  <div className="text-xs text-slate-400">{review.role}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* BOTTOM CTA & FOOTER */}
      <footer className="bg-slate-950 text-slate-300 pt-16 pb-10 border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="rounded-3xl bg-gradient-to-r from-cyan-600 via-teal-600 to-indigo-600 p-8 sm:p-12 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 mb-14 shadow-2xl">
            <div className="text-white max-w-xl">
              <h3 className="font-display font-extrabold text-2xl sm:text-3xl tracking-tight">
                {t('ctaBottomTitle')}
              </h3>
              <p className="text-cyan-100 mt-2 text-sm sm:text-base">
                Join today and get 50 bonus reward points plus ₹850 off with code{' '}
                <strong className="font-mono bg-white/15 px-2 py-0.5 rounded">FIRST10</strong>.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <InteractiveButton
                variant="dark"
                size="lg"
                iconRight={ArrowRight}
                onClick={() => navigate('/login?mode=register')}
              >
                {t('ctaBottomBtn')}
              </InteractiveButton>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 pt-6 border-t border-slate-800/80">
            <div className="flex items-center gap-2 text-slate-300 font-semibold">
              <Sparkles className="w-4 h-4 text-cyan-400" />
              Roadside Laundry &amp; Garment Care
            </div>
            <div>Demo User: maya@freshfold.com / user123 &bull; Admin: admin@freshfold.com / admin123</div>
            <div>© {new Date().getFullYear()} Roadside Laundry MERN App</div>
          </div>
        </div>
      </footer>
    </div>
  );
}
