import { useEffect, useMemo, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import toast from 'react-hot-toast';
import {
  LayoutDashboard,
  PlusCircle,
  Package,
  MapPin,
  Settings,
  Sparkles,
  Award,
  CheckCircle2,
  Clock,
  DollarSign,
  Plus,
  Minus,
  Zap,
  Tag,
  Trash2,
  Star,
  RotateCcw,
  Receipt,
  Search,
  CreditCard,
  Smartphone,
  Banknote,
  Calendar,
  ArrowRight,
  XCircle,
  LocateFixed,
} from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../context/LanguageContext';
import Navbar from '../components/Navbar';
import InteractiveButton from '../components/InteractiveButton';
import ServiceIcon from '../components/ServiceIcon';
import WashingScene from '../components/WashingScene';
import PaymentModal from '../components/PaymentModal';
import { StatusBadge, StatusStepper } from '../components/StatusBadge';
import Modal from '../components/Modal';
import { detectCurrentAddress } from '../utils/geolocation';
import { useSeo } from '../utils/useSeo';
import {
  SERVICE_CATEGORIES,
  TIME_SLOTS,
  ADDONS_CONFIG,
  QUICK_PRESETS,
  formatMoney,
  formatDate,
  formatDateTime,
} from '../utils/constants';

const todayISO = () => new Date().toISOString().split('T')[0];

export default function UserDashboard() {
  useSeo({
    title: 'My Dashboard — Roadside Laundry',
    description: 'Book doorstep laundry pickup, pay via UPI or Card, and track every wash live.',
    robots: 'noindex, nofollow',
  });
  const { user, setUser, refreshUser } = useAuth();
  const { t } = useLang();
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState(searchParams.get('tab') || 'overview');

  const [services, setServices] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  // Order builder state
  const [category, setCategory] = useState('All');
  const [cart, setCart] = useState({});
  const [express, setExpress] = useState(false);
  const [addons, setAddons] = useState({
    ecoDetergent: false,
    stainTreatment: false,
    hangerDelivery: false,
  });
  const [pickupDate, setPickupDate] = useState(todayISO());
  const [pickupSlot, setPickupSlot] = useState(TIME_SLOTS[0]);
  const [deliverySlot, setDeliverySlot] = useState(TIME_SLOTS[3]);
  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [manualAddress, setManualAddress] = useState({
    label: 'Home',
    street: '',
    city: 'San Francisco, CA',
    zip: '',
    instructions: '',
  });
  const [paymentMethod, setPaymentMethod] = useState('Card');
  const [notes, setNotes] = useState('');
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState(null);
  const [placingOrder, setPlacingOrder] = useState(false);

  // Orders filter & modals
  const [orderFilter, setOrderFilter] = useState('all');
  const [orderSearch, setOrderSearch] = useState('');
  const [receiptOrder, setReceiptOrder] = useState(null);

  // Address modal
  const [addressModalOpen, setAddressModalOpen] = useState(false);
  const [newAddress, setNewAddress] = useState({
    label: 'Home',
    street: '',
    city: 'San Francisco, CA',
    zip: '',
    instructions: '',
    isDefault: false,
  });
  const [locating, setLocating] = useState(false);

  // Payment modal state
  const [payOrder, setPayOrder] = useState(null);
  const [payIntent, setPayIntent] = useState(null);

  // Profile state
  const [profileForm, setProfileForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    preferences: user?.preferences || {
      detergent: 'Fresh Ocean',
      starch: 'Light',
      foldStyle: 'Standard',
    },
  });
  const [savingProfile, setSavingProfile] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [srvRes, ordRes] = await Promise.all([
        api.get('/services'),
        api.get('/orders?mine=true'),
      ]);
      setServices(srvRes.data.services || []);
      setOrders(ordRes.data.orders || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    // Load draft cart from landing estimator if present
    const draft = sessionStorage.getItem('freshfold_draft_cart');
    if (draft) {
      try {
        const parsed = JSON.parse(draft);
        if (parsed.cart && Object.keys(parsed.cart).length > 0) {
          setCart(parsed.cart);
          setExpress(Boolean(parsed.express));
          toast.success('Loaded your estimated items into the pickup builder!');
        }
      } catch {
        // ignore
      }
      sessionStorage.removeItem('freshfold_draft_cart');
    }
  }, [loadData]);

  useEffect(() => {
    if (user?.addresses?.length) {
      const def = user.addresses.find((a) => a.isDefault) || user.addresses[0];
      setSelectedAddressId((prev) => prev || def._id);
    }
    if (user) {
      setProfileForm({
        name: user.name || '',
        phone: user.phone || '',
        preferences: user.preferences || {
          detergent: 'Fresh Ocean',
          starch: 'Light',
          foldStyle: 'Standard',
        },
      });
    }
  }, [user]);

  const switchTab = (tab) => {
    setActiveTab(tab);
    setSearchParams(tab === 'overview' ? {} : { tab });
  };

  // Cart calculations
  const cartItems = useMemo(() => {
    return Object.entries(cart)
      .map(([serviceId, quantity]) => {
        const srv = services.find((s) => s._id === serviceId);
        if (!srv || quantity <= 0) return null;
        return {
          serviceId: srv._id,
          name: srv.name,
          category: srv.category,
          price: srv.price,
          unit: srv.unit,
          quantity,
          subtotal: srv.price * quantity,
        };
      })
      .filter(Boolean);
  }, [cart, services]);

  const pricing = useMemo(() => {
    const subtotal = cartItems.reduce((sum, item) => sum + item.subtotal, 0);
    const expressFee = express ? subtotal * 0.4 : 0;
    const addonFee = ADDONS_CONFIG.reduce(
      (sum, a) => sum + (addons[a.key] ? a.price : 0),
      0
    );
    let discount = 0;
    if (appliedPromo && subtotal >= (appliedPromo.minOrder || 0)) {
      discount =
        appliedPromo.discountType === 'percent'
          ? Math.min(appliedPromo.maxDiscount || 999, (subtotal * appliedPromo.value) / 100)
          : Math.min(subtotal, appliedPromo.value);
    }
    const taxable = Math.max(0, subtotal + expressFee + addonFee - discount);
    const tax = taxable * 0.08;
    const total = taxable + tax;
    return { subtotal, expressFee, addonFee, discount, tax, total };
  }, [cartItems, express, addons, appliedPromo]);

  const updateCartQty = (id, delta) => {
    setCart((prev) => {
      const next = Math.max(0, (prev[id] || 0) + delta);
      if (next === 0) {
        const copy = { ...prev };
        delete copy[id];
        return copy;
      }
      return { ...prev, [id]: next };
    });
  };

  const applyPreset = (preset) => {
    const nextCart = {};
    for (const entry of preset.matchNames) {
      const match = services.find((s) =>
        s.name.toLowerCase().includes(entry.match.toLowerCase())
      );
      if (match) nextCart[match._id] = entry.qty;
    }
    setCart(nextCart);
    switchTab('book');
    toast.success(`Applied "${preset.label}" preset!`);
  };

  const handleApplyPromo = async () => {
    if (!promoInput.trim()) return;
    try {
      const { data } = await api.post('/promos/validate', {
        code: promoInput.trim(),
        subtotal: pricing.subtotal,
      });
      setAppliedPromo(data.promo);
      toast.success(`Promo ${data.promo.code} applied! Saved ${formatMoney(data.discount)}`);
    } catch (err) {
      setAppliedPromo(null);
      toast.error(err.message);
    }
  };

  const openPaymentForOrder = async (order) => {
    try {
      const { data } = await api.post('/payments/create-intent', { orderId: order._id });
      setPayOrder(order);
      setPayIntent(data);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleUseCurrentLocation = async (target = 'modal') => {
    setLocating(true);
    try {
      const detected = await detectCurrentAddress();
      if (target === 'manual') {
        setManualAddress((prev) => ({
          ...prev,
          street: detected.street,
          city: detected.city,
          zip: detected.zip,
          instructions: detected.instructions || prev.instructions,
        }));
      } else {
        setNewAddress((prev) => ({
          ...prev,
          street: detected.street,
          city: detected.city,
          zip: detected.zip,
          instructions: detected.instructions || prev.instructions,
        }));
      }
      toast.success(`Location detected: ${detected.street}, ${detected.city}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLocating(false);
    }
  };

  const handlePlaceOrder = async () => {
    if (cartItems.length === 0) {
      return toast.error('Add at least one garment or service first.');
    }
    const savedAddr = user?.addresses?.find((a) => a._id === selectedAddressId);
    const pickupAddress = savedAddr || manualAddress;
    if (!pickupAddress?.street?.trim() || !pickupAddress?.zip?.trim()) {
      return toast.error('Please select or enter a complete pickup address.');
    }

    setPlacingOrder(true);
    try {
      const { data } = await api.post('/orders', {
        items: cartItems.map((i) => ({ serviceId: i.serviceId, quantity: i.quantity })),
        pickupAddress,
        pickupDate,
        pickupSlot,
        deliverySlot,
        express,
        addons,
        notes,
        promoCode: appliedPromo?.code || '',
        paymentMethod,
      });

      confetti({
        particleCount: 80,
        spread: 68,
        origin: { y: 0.65 },
        colors: ['#06b6d4', '#10b981', '#6366f1', '#f59e0b'],
      });
      toast.success(`Order ${data.order.orderNumber} placed! +${data.order.rewardPointsEarned} reward pts`);
      setCart({});
      setAppliedPromo(null);
      setPromoInput('');
      setNotes('');
      setExpress(false);
      setAddons({ ecoDetergent: false, stainTreatment: false, hangerDelivery: false });
      await Promise.all([loadData(), refreshUser()]);
      if (paymentMethod !== 'Cash on Delivery') {
        await openPaymentForOrder(data.order);
      } else {
        switchTab('orders');
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setPlacingOrder(false);
    }
  };

  const handleCancelOrder = async (orderId) => {
    try {
      await api.patch(`/orders/${orderId}/cancel`);
      toast.success('Order cancelled.');
      loadData();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleReorder = (order) => {
    const nextCart = {};
    for (const item of order.items || []) {
      if (services.some((s) => s._id === item.serviceId)) {
        nextCart[item.serviceId] = item.quantity;
      }
    }
    if (Object.keys(nextCart).length === 0) {
      return toast.error('Original items are no longer available.');
    }
    setCart(nextCart);
    setExpress(Boolean(order.express));
    switchTab('book');
    toast.success(`Loaded items from ${order.orderNumber}!`);
  };

  const handleAddAddress = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.post('/auth/addresses', newAddress);
      setUser(data.user);
      setAddressModalOpen(false);
      setNewAddress({
        label: 'Home',
        street: '',
        city: 'San Francisco, CA',
        zip: '',
        instructions: '',
        isDefault: false,
      });
      toast.success('Pickup address saved!');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleSetDefaultAddress = async (id) => {
    try {
      const { data } = await api.patch(`/auth/addresses/${id}/default`);
      setUser(data.user);
      setSelectedAddressId(id);
      toast.success('Default address updated.');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDeleteAddress = async (id) => {
    try {
      const { data } = await api.delete(`/auth/addresses/${id}`);
      setUser(data.user);
      if (selectedAddressId === id) {
        setSelectedAddressId(data.user.addresses?.[0]?._id || '');
      }
      toast.success('Address removed.');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const { data } = await api.patch('/auth/profile', profileForm);
      setUser(data.user);
      toast.success('Preferences saved!');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingProfile(false);
    }
  };

  // Dashboard metrics
  const metrics = useMemo(() => {
    const active = orders.filter((o) => !['delivered', 'cancelled'].includes(o.status));
    const delivered = orders.filter((o) => o.status === 'delivered');
    const spent = orders
      .filter((o) => o.status !== 'cancelled')
      .reduce((s, o) => s + (o.total || 0), 0);
    return { active, delivered, spent };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (orderFilter === 'active' && ['delivered', 'cancelled'].includes(o.status)) return false;
      if (orderFilter === 'delivered' && o.status !== 'delivered') return false;
      if (orderFilter === 'cancelled' && o.status !== 'cancelled') return false;
      if (orderSearch.trim()) {
        const q = orderSearch.trim().toLowerCase();
        return (
          o.orderNumber.toLowerCase().includes(q) ||
          (o.items || []).some((i) => i.name.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [orders, orderFilter, orderSearch]);

  const filteredServices = useMemo(() => {
    if (category === 'All') return services;
    return services.filter((s) => s.category === category);
  }, [services, category]);

  const TABS = [
    { id: 'overview', label: t('tabOverview'), icon: LayoutDashboard },
    {
      id: 'book',
      label: t('tabBook'),
      icon: PlusCircle,
      badge: cartItems.reduce((s, i) => s + i.quantity, 0) || null,
    },
    {
      id: 'orders',
      label: t('tabOrders'),
      icon: Package,
      badge: metrics.active.length || null,
    },
    { id: 'addresses', label: t('tabAddresses'), icon: MapPin },
    { id: 'preferences', label: t('tabPreferences'), icon: Settings },
  ];

  const latestActiveOrder = metrics.active[0];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 pb-16">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
        {/* Welcome Banner */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="font-display font-extrabold text-2xl sm:text-3xl tracking-tight">
              {t('hello')}, {user?.name?.split(' ')[0]} ji <span className="inline-block">🙏</span>
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Manage your pickups, track every cycle live, and enjoy reward perks.
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-amber-800 dark:text-amber-300 text-sm font-bold">
              <Award className="w-4 h-4" />
              {user?.rewardPoints || 0} {t('rewardPoints')}
            </div>
            <InteractiveButton
              variant="primary"
              icon={PlusCircle}
              onClick={() => switchTab('book')}
            >
              {t('newPickup')}
            </InteractiveButton>
          </div>
        </div>

        {/* Animated Tab Navigation */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-7 border-b border-slate-200 dark:border-slate-800">
          {TABS.map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => switchTab(t.id)}
                className={`relative inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold whitespace-nowrap transition-all cursor-pointer ${
                  active
                    ? 'text-cyan-700 dark:text-cyan-300'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/70'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="userTabBg"
                    transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                    className="absolute inset-0 bg-cyan-50 dark:bg-cyan-500/15 border border-cyan-200/80 dark:border-cyan-500/30 rounded-xl"
                  />
                )}
                <t.icon className="w-4 h-4 relative z-10" />
                <span className="relative z-10">{t.label}</span>
                {t.badge && (
                  <span className="relative z-10 px-1.5 py-0.5 min-w-[20px] rounded-full bg-cyan-600 text-white text-[10px] font-bold text-center">
                    {t.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {loading ? (
          <div className="py-24 text-center text-slate-400">Loading your Roadside Laundry workspace...</div>
        ) : (
          <>
            {/* ========== OVERVIEW TAB ========== */}
            {activeTab === 'overview' && (
              <div className="space-y-6">
                {/* KPI Cards */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  {[
                    {
                      label: 'Active Orders',
                      value: metrics.active.length,
                      icon: Clock,
                      tint: 'bg-cyan-500/12 text-cyan-700 dark:text-cyan-300',
                    },
                    {
                      label: 'Completed Washes',
                      value: metrics.delivered.length,
                      icon: CheckCircle2,
                      tint: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300',
                    },
                    {
                      label: 'Total Spent',
                      value: formatMoney(metrics.spent),
                      icon: DollarSign,
                      tint: 'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300',
                    },
                    {
                      label: 'Reward Points',
                      value: user?.rewardPoints || 0,
                      icon: Award,
                      tint: 'bg-amber-500/12 text-amber-700 dark:text-amber-300',
                    },
                  ].map((kpi) => (
                    <div
                      key={kpi.label}
                      className="rounded-3xl p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md transition"
                    >
                      <div className={`w-10 h-10 rounded-xl ${kpi.tint} flex items-center justify-center mb-3`}>
                        <kpi.icon className="w-5 h-5" />
                      </div>
                      <div className="font-display font-extrabold text-2xl sm:text-3xl tabular-nums">
                        {kpi.value}
                      </div>
                      <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1">
                        {kpi.label}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Live Active Order Tracker */}
                {latestActiveOrder ? (
                  <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm p-6">
                    <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                      <div className="flex items-center gap-3.5">
                        {latestActiveOrder.status === 'washing' && <WashingScene compact />}
                        <div>
                          <span className="text-xs font-bold uppercase tracking-widest text-cyan-600 dark:text-cyan-400">
                            Live Order Tracker
                          </span>
                          <h2 className="font-display font-bold text-xl mt-0.5 flex items-center gap-2.5">
                            {latestActiveOrder.orderNumber}
                            <StatusBadge status={latestActiveOrder.status} pulse />
                            {latestActiveOrder.express && (
                              <span className="text-xs px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300 font-semibold">
                                ⚡ Express 24h
                              </span>
                            )}
                          </h2>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <InteractiveButton
                          size="sm"
                          variant="secondary"
                          icon={Receipt}
                          onClick={() => setReceiptOrder(latestActiveOrder)}
                        >
                          Receipt
                        </InteractiveButton>
                        <InteractiveButton
                          size="sm"
                          variant="primary"
                          iconRight={ArrowRight}
                          onClick={() => switchTab('orders')}
                        >
                          All Orders
                        </InteractiveButton>
                      </div>
                    </div>

                    <StatusStepper status={latestActiveOrder.status} />

                    <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-sm">
                      <span className="text-slate-500 dark:text-slate-400">
                        Pickup: <strong className="text-slate-800 dark:text-slate-200">{latestActiveOrder.pickupDate} ({latestActiveOrder.pickupSlot})</strong>
                      </span>
                      <span className="text-slate-500 dark:text-slate-400">
                        Driver: <strong className="text-slate-800 dark:text-slate-200">{latestActiveOrder.assignedDriver}</strong>
                      </span>
                      <span className="font-display font-bold text-lg text-cyan-700 dark:text-cyan-400 tabular-nums">
                        {formatMoney(latestActiveOrder.total)}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-3xl bg-gradient-to-r from-cyan-600 via-teal-600 to-sky-700 text-white p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-lg">
                    <div>
                      <h2 className="font-display font-bold text-2xl">No active laundry right now!</h2>
                      <p className="text-cyan-100 text-sm mt-1">
                        Schedule a doorstep pickup in 60 seconds and relax while we handle the rest.
                      </p>
                    </div>
                    <InteractiveButton
                      variant="dark"
                      size="lg"
                      icon={Sparkles}
                      onClick={() => switchTab('book')}
                    >
                      Schedule Pickup
                    </InteractiveButton>
                  </div>
                )}

                {/* One-Click Quick Presets */}
                <div>
                  <h3 className="font-display font-bold text-lg mb-3">Quick-Book Bundles</h3>
                  <div className="grid md:grid-cols-3 gap-4">
                    {QUICK_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        onClick={() => applyPreset(preset)}
                        className="group text-left rounded-3xl p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-cyan-400 hover:shadow-lg transition-all active:scale-[0.98] cursor-pointer"
                      >
                        <div className="flex items-center justify-between mb-2">
                          <span className="font-display font-bold text-base group-hover:text-cyan-700 dark:group-hover:text-cyan-300 transition">
                            {preset.label}
                          </span>
                          <span className="px-2.5 py-0.5 rounded-full bg-cyan-50 dark:bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 text-[11px] font-bold">
                            {preset.badge}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
                          {preset.desc}
                        </p>
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-cyan-600 dark:text-cyan-400">
                          Load bundle <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ========== BOOK PICKUP TAB ========== */}
            {activeTab === 'book' && (
              <div className="grid lg:grid-cols-12 gap-6 items-start">
                {/* Left: Service Selection & Options */}
                <div className="lg:col-span-8 space-y-6">
                  {/* Category Filter Pills */}
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {SERVICE_CATEGORIES.map((cat) => (
                      <button
                        key={cat}
                        onClick={() => setCategory(cat)}
                        className={`px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap border transition-all active:scale-95 cursor-pointer ${
                          category === cat
                            ? 'bg-cyan-600 text-white border-cyan-500 shadow-md shadow-cyan-600/20'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-cyan-400'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>

                  {/* Services Grid */}
                  <div className="grid sm:grid-cols-2 gap-4">
                    {filteredServices.map((srv) => {
                      const qty = cart[srv._id] || 0;
                      return (
                        <div
                          key={srv._id}
                          className={`rounded-2xl p-4 bg-white dark:bg-slate-900 border transition-all flex items-center justify-between gap-3 ${
                            qty > 0
                              ? 'border-cyan-500 ring-2 ring-cyan-500/20 shadow-md'
                              : 'border-slate-200 dark:border-slate-800 hover:border-cyan-300'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <ServiceIcon icon={srv.icon} category={srv.category} size="sm" />
                            <div className="min-w-0">
                              <div className="font-semibold text-sm truncate">{srv.name}</div>
                              <div className="text-xs text-cyan-700 dark:text-cyan-400 font-bold tabular-nums">
                                {formatMoney(srv.price)} / {srv.unit}
                              </div>
                            </div>
                          </div>

                          {qty === 0 ? (
                            <InteractiveButton
                              size="xs"
                              variant="secondary"
                              icon={Plus}
                              onClick={() => updateCartQty(srv._id, 1)}
                            >
                              Add
                            </InteractiveButton>
                          ) : (
                            <div className="inline-flex items-center gap-1.5 bg-cyan-600 text-white rounded-xl p-1 shrink-0">
                              <button
                                onClick={() => updateCartQty(srv._id, -1)}
                                className="w-6 h-6 rounded-lg bg-white/15 hover:bg-white/25 flex items-center justify-center active:scale-90 cursor-pointer"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <span className="w-5 text-center text-xs font-bold tabular-nums">
                                {qty}
                              </span>
                              <button
                                onClick={() => updateCartQty(srv._id, 1)}
                                className="w-6 h-6 rounded-lg bg-white/15 hover:bg-white/25 flex items-center justify-center active:scale-90 cursor-pointer"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Speed & Care Add-ons */}
                  <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
                    <h3 className="font-display font-bold text-base">Speed &amp; Care Upgrades</h3>

                    <button
                      type="button"
                      onClick={() => setExpress((v) => !v)}
                      className={`w-full flex items-center justify-between gap-4 p-4 rounded-2xl border-2 text-left transition-all active:scale-[0.99] cursor-pointer ${
                        express
                          ? 'border-amber-400 bg-amber-50 dark:bg-amber-500/10'
                          : 'border-slate-200 dark:border-slate-800 hover:border-amber-300'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${express ? 'bg-amber-500 text-slate-950' : 'bg-amber-100 dark:bg-amber-500/20 text-amber-600'}`}>
                          <Zap className="w-5 h-5" />
                        </div>
                        <div>
                          <div className="font-bold text-sm">Express 24-Hour Turnaround</div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            Priority washing &amp; next-day doorstep delivery (+40%)
                          </div>
                        </div>
                      </div>
                      <span className={`px-3 py-1 rounded-full text-xs font-bold ${express ? 'bg-amber-500 text-slate-950' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'}`}>
                        {express ? 'ENABLED' : 'ADD'}
                      </span>
                    </button>

                    <div className="grid sm:grid-cols-3 gap-3">
                      {ADDONS_CONFIG.map((a) => {
                        const checked = addons[a.key];
                        return (
                          <button
                            key={a.key}
                            type="button"
                            onClick={() => setAddons((prev) => ({ ...prev, [a.key]: !prev[a.key] }))}
                            className={`text-left p-3.5 rounded-2xl border transition-all active:scale-[0.98] cursor-pointer ${
                              checked
                                ? 'border-cyan-500 bg-cyan-50/70 dark:bg-cyan-500/10 ring-1 ring-cyan-500/30'
                                : 'border-slate-200 dark:border-slate-800 hover:border-cyan-300'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 mb-1">
                              <span className="text-xs font-bold">{a.label}</span>
                              <span className="text-xs font-bold text-cyan-700 dark:text-cyan-400">
                                +{formatMoney(a.price)}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                              {a.desc}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Schedule & Address */}
                  <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-5">
                    <h3 className="font-display font-bold text-base flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-cyan-600" /> Pickup Schedule &amp; Address
                    </h3>

                    <div className="grid sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                          Pickup Date
                        </label>
                        <input
                          type="date"
                          min={todayISO()}
                          value={pickupDate}
                          onChange={(e) => setPickupDate(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                          Delivery Window
                        </label>
                        <select
                          value={deliverySlot}
                          onChange={(e) => setDeliverySlot(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
                        >
                          {TIME_SLOTS.map((slot) => (
                            <option key={slot} value={slot}>{slot}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                        Pickup Time Slot
                      </label>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {TIME_SLOTS.map((slot) => (
                          <button
                            key={slot}
                            type="button"
                            onClick={() => setPickupSlot(slot)}
                            className={`py-2 px-2 rounded-xl text-[11px] font-bold border transition active:scale-95 cursor-pointer ${
                              pickupSlot === slot
                                ? 'bg-cyan-600 text-white border-cyan-500 shadow-sm'
                                : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-cyan-400'
                            }`}
                          >
                            {slot}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Saved Addresses or Manual */}
                    {user?.addresses?.length > 0 ? (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-semibold text-slate-500">
                            Select Pickup Address
                          </label>
                          <button
                            type="button"
                            onClick={() => setAddressModalOpen(true)}
                            className="text-xs font-bold text-cyan-600 hover:underline cursor-pointer"
                          >
                            + Add New
                          </button>
                        </div>
                        <div className="grid sm:grid-cols-2 gap-3">
                          {user.addresses.map((addr) => {
                            const selected = selectedAddressId === addr._id;
                            return (
                              <button
                                key={addr._id}
                                type="button"
                                onClick={() => setSelectedAddressId(addr._id)}
                                className={`text-left p-3.5 rounded-2xl border transition cursor-pointer ${
                                  selected
                                    ? 'border-cyan-500 bg-cyan-50/70 dark:bg-cyan-500/10 ring-1 ring-cyan-500/30'
                                    : 'border-slate-200 dark:border-slate-800 hover:border-cyan-300'
                                }`}
                              >
                                <div className="flex items-center justify-between mb-1">
                                  <span className="text-xs font-bold">{addr.label}</span>
                                  {addr.isDefault && (
                                    <span className="text-[10px] font-bold text-emerald-600">Default</span>
                                  )}
                                </div>
                                <div className="text-xs text-slate-600 dark:text-slate-300">{addr.street}</div>
                                <div className="text-[11px] text-slate-400">{addr.city} {addr.zip}</div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <label className="text-xs font-semibold text-slate-500">
                            Pickup Address
                          </label>
                          <InteractiveButton
                            size="xs"
                            variant="secondary"
                            icon={LocateFixed}
                            loading={locating}
                            onClick={() => handleUseCurrentLocation('manual')}
                          >
                            Use Current Location
                          </InteractiveButton>
                        </div>
                        <div className="grid sm:grid-cols-2 gap-3">
                          <input
                            placeholder="Street Address & Apt"
                            value={manualAddress.street}
                            onChange={(e) => setManualAddress({ ...manualAddress, street: e.target.value })}
                            className="sm:col-span-2 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                          />
                          <input
                            placeholder="City & State"
                            value={manualAddress.city}
                            onChange={(e) => setManualAddress({ ...manualAddress, city: e.target.value })}
                            className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                          />
                          <input
                            placeholder="PIN / ZIP Code"
                            value={manualAddress.zip}
                            onChange={(e) => setManualAddress({ ...manualAddress, zip: e.target.value })}
                            className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                          />
                        </div>
                      </div>
                    )}

                    {/* Payment Method & Notes */}
                    <div className="grid sm:grid-cols-3 gap-2">
                      {[
                        { id: 'Card', icon: CreditCard },
                        { id: 'UPI', icon: Smartphone },
                        { id: 'Cash on Delivery', icon: Banknote },
                      ].map((pm) => (
                        <button
                          key={pm.id}
                          type="button"
                          onClick={() => setPaymentMethod(pm.id)}
                          className={`flex items-center justify-center gap-2 py-2.5 rounded-xl border text-xs font-bold transition active:scale-95 cursor-pointer ${
                            paymentMethod === pm.id
                              ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white shadow-sm'
                              : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          <pm.icon className="w-4 h-4" />
                          {pm.id}
                        </button>
                      ))}
                    </div>

                    <textarea
                      rows={2}
                      placeholder="Special instructions (e.g., delicate collar, fold preference, buzzer code)..."
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
                    />
                  </div>
                </div>

                {/* Right: Sticky Summary Card */}
                <div className="lg:col-span-4 lg:sticky lg:top-24">
                  <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl p-6 space-y-5">
                    <div className="flex items-center justify-between">
                      <h3 className="font-display font-bold text-lg">{t('orderSummary')}</h3>
                      {cartItems.length > 0 && (
                        <button
                          onClick={() => setCart({})}
                          className="text-xs font-semibold text-rose-500 hover:underline cursor-pointer"
                        >
                          Clear bag
                        </button>
                      )}
                    </div>

                    {cartItems.length === 0 ? (
                      <div className="py-8 text-center text-sm text-slate-400 border border-dashed border-slate-200 dark:border-slate-700 rounded-2xl">
                        Tap <strong>+ Add</strong> on any service to begin building your pickup bag.
                      </div>
                    ) : (
                      <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                        {cartItems.map((item) => (
                          <div key={item.serviceId} className="flex items-center justify-between text-sm">
                            <div className="min-w-0 pr-2">
                              <div className="font-medium truncate">{item.name}</div>
                              <div className="text-[11px] text-slate-400">
                                {item.quantity} × {formatMoney(item.price)}/{item.unit}
                              </div>
                            </div>
                            <div className="font-semibold tabular-nums shrink-0">
                              {formatMoney(item.subtotal)}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Promo Code */}
                    <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <div className="flex gap-2">
                        <div className="relative flex-1">
                          <Tag className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            placeholder="FRESH20 / FIRST10"
                            value={promoInput}
                            onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                            className="w-full pl-8 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono uppercase"
                          />
                        </div>
                        <InteractiveButton size="xs" variant="secondary" onClick={handleApplyPromo}>
                          Apply
                        </InteractiveButton>
                      </div>
                      {appliedPromo && (
                        <div className="flex items-center justify-between text-xs text-emerald-600 dark:text-emerald-400 font-semibold px-2">
                          <span>✓ {appliedPromo.code} applied</span>
                          <button
                            onClick={() => setAppliedPromo(null)}
                            className="text-slate-400 hover:text-rose-500 cursor-pointer"
                          >
                            Remove
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Totals */}
                    <div className="space-y-2 text-sm pt-3 border-t border-slate-100 dark:border-slate-800">
                      <div className="flex justify-between text-slate-500">
                        <span>Subtotal</span>
                        <span className="tabular-nums">{formatMoney(pricing.subtotal)}</span>
                      </div>
                      {pricing.expressFee > 0 && (
                        <div className="flex justify-between text-amber-600">
                          <span>Express 24h</span>
                          <span className="tabular-nums">+{formatMoney(pricing.expressFee)}</span>
                        </div>
                      )}
                      {pricing.addonFee > 0 && (
                        <div className="flex justify-between text-slate-500">
                          <span>Care Add-ons</span>
                          <span className="tabular-nums">+{formatMoney(pricing.addonFee)}</span>
                        </div>
                      )}
                      {pricing.discount > 0 && (
                        <div className="flex justify-between text-emerald-600 font-semibold">
                          <span>Promo Discount</span>
                          <span className="tabular-nums">-{formatMoney(pricing.discount)}</span>
                        </div>
                      )}
                      <div className="flex justify-between text-slate-500">
                        <span>Estimated Tax (8%)</span>
                        <span className="tabular-nums">{formatMoney(pricing.tax)}</span>
                      </div>
                      <div className="flex justify-between font-display font-extrabold text-xl pt-2 border-t border-slate-200 dark:border-slate-700">
                        <span>Total</span>
                        <span className="text-cyan-700 dark:text-cyan-400 tabular-nums">
                          {formatMoney(pricing.total)}
                        </span>
                      </div>
                    </div>

                    <InteractiveButton
                      variant="primary"
                      size="lg"
                      className="w-full"
                      loading={placingOrder}
                      disabled={cartItems.length === 0}
                      icon={Sparkles}
                      onClick={handlePlaceOrder}
                    >
                      {t('placeOrder')}
                    </InteractiveButton>
                    <p className="text-[11px] text-center text-slate-400">
                      You&apos;ll earn <strong>+{Math.round(pricing.total)} reward pts</strong> on this order!
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* ========== MY ORDERS TAB ========== */}
            {activeTab === 'orders' && (
              <div className="space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2 overflow-x-auto">
                    {['all', 'active', 'delivered', 'cancelled'].map((f) => (
                      <button
                        key={f}
                        onClick={() => setOrderFilter(f)}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-bold capitalize border transition cursor-pointer ${
                          orderFilter === f
                            ? 'bg-cyan-600 text-white border-cyan-500'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                  <div className="relative w-full sm:w-64">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      placeholder="Search order # or item..."
                      value={orderSearch}
                      onChange={(e) => setOrderSearch(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm"
                    />
                  </div>
                </div>

                {filteredOrders.length === 0 ? (
                  <div className="py-16 text-center rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <Package className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                    <p className="text-slate-500 text-sm">No matching orders found.</p>
                    <InteractiveButton
                      className="mt-4"
                      size="sm"
                      onClick={() => switchTab('book')}
                    >
                      Book Your First Pickup
                    </InteractiveButton>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {filteredOrders.map((order) => (
                      <div
                        key={order._id}
                        className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-sm space-y-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-display font-bold text-lg">
                                {order.orderNumber}
                              </span>
                              <StatusBadge status={order.status} pulse />
                              {order.express && (
                                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
                                  ⚡ Express
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-slate-500 mt-1">
                              Placed {formatDateTime(order.createdAt)} &bull; Pickup: {order.pickupDate} ({order.pickupSlot})
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="font-display font-extrabold text-xl text-cyan-700 dark:text-cyan-400 tabular-nums">
                              {formatMoney(order.total)}
                            </div>
                            <div className="text-[11px] text-slate-400 capitalize">
                              {order.paymentMethod} • {order.paymentStatus}
                            </div>
                          </div>
                        </div>

                        <StatusStepper status={order.status} compact />

                        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                          <div className="text-xs text-slate-600 dark:text-slate-300">
                            {(order.items || [])
                              .map((i) => `${i.quantity}× ${i.name}`)
                              .join(' • ')}
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {order.paymentStatus === 'pending' && order.status !== 'cancelled' && (
                              <InteractiveButton
                                size="xs"
                                variant="emerald"
                                icon={Smartphone}
                                onClick={() => openPaymentForOrder(order)}
                              >
                                {order.paymentMethod === 'Cash on Delivery' ? 'Pay via UPI' : 'Pay Now'}
                              </InteractiveButton>
                            )}
                            <InteractiveButton
                              size="xs"
                              variant="secondary"
                              icon={Receipt}
                              onClick={() => setReceiptOrder(order)}
                            >
                              Receipt
                            </InteractiveButton>
                            <InteractiveButton
                              size="xs"
                              variant="primary"
                              icon={RotateCcw}
                              onClick={() => handleReorder(order)}
                            >
                              Reorder
                            </InteractiveButton>
                            {['placed', 'picked_up'].includes(order.status) && (
                              <InteractiveButton
                                size="xs"
                                variant="danger"
                                icon={XCircle}
                                onClick={() => handleCancelOrder(order._id)}
                              >
                                Cancel
                              </InteractiveButton>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* ========== ADDRESSES TAB ========== */}
            {activeTab === 'addresses' && (
              <div className="space-y-5">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-display font-bold text-xl">Saved Pickup Addresses</h2>
                    <p className="text-sm text-slate-500">Speed up checkout with your frequent spots.</p>
                  </div>
                  <InteractiveButton
                    icon={Plus}
                    size="sm"
                    onClick={() => setAddressModalOpen(true)}
                  >
                    Add Address
                  </InteractiveButton>
                </div>

                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {(user?.addresses || []).map((addr) => (
                    <div
                      key={addr._id}
                      className={`rounded-3xl p-5 bg-white dark:bg-slate-900 border ${
                        addr.isDefault
                          ? 'border-cyan-500 ring-2 ring-cyan-500/15'
                          : 'border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className="inline-flex items-center gap-1.5 font-display font-bold text-base">
                          <MapPin className="w-4 h-4 text-cyan-600" /> {addr.label}
                        </span>
                        {addr.isDefault && (
                          <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold">
                            Default
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-slate-700 dark:text-slate-200">{addr.street}</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {addr.city} {addr.zip}
                      </p>
                      {addr.instructions && (
                        <p className="text-xs text-slate-400 mt-2 italic">&ldquo;{addr.instructions}&rdquo;</p>
                      )}
                      <div className="flex gap-2 mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                        {!addr.isDefault && (
                          <InteractiveButton
                            size="xs"
                            variant="secondary"
                            icon={Star}
                            onClick={() => handleSetDefaultAddress(addr._id)}
                          >
                            Set Default
                          </InteractiveButton>
                        )}
                        <InteractiveButton
                          size="xs"
                          variant="danger"
                          icon={Trash2}
                          onClick={() => handleDeleteAddress(addr._id)}
                        >
                          Remove
                        </InteractiveButton>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ========== PREFERENCES TAB ========== */}
            {activeTab === 'preferences' && (
              <form
                onSubmit={handleSaveProfile}
                className="max-w-2xl rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-8 space-y-6"
              >
                <div>
                  <h2 className="font-display font-bold text-xl">Profile &amp; Care Preferences</h2>
                  <p className="text-sm text-slate-500">
                    Applied automatically to every laundry pickup you schedule.
                  </p>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                      Full Name
                    </label>
                    <input
                      value={profileForm.name}
                      onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                      Phone
                    </label>
                    <input
                      value={profileForm.phone}
                      onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                    />
                  </div>
                </div>

                {[
                  {
                    key: 'detergent',
                    label: 'Preferred Detergent Scent',
                    options: ['Fresh Ocean', 'Hypoallergenic', 'Lavender Breeze', 'Unscented'],
                  },
                  {
                    key: 'starch',
                    label: 'Shirt Press Starch Level',
                    options: ['None', 'Light', 'Medium', 'Heavy'],
                  },
                  {
                    key: 'foldStyle',
                    label: 'Fold & Return Style',
                    options: ['Standard', 'KonMari', 'Hangers'],
                  },
                ].map((group) => (
                  <div key={group.key}>
                    <label className="block text-xs font-semibold text-slate-500 mb-2">
                      {group.label}
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {group.options.map((opt) => {
                        const selected = profileForm.preferences?.[group.key] === opt;
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() =>
                              setProfileForm({
                                ...profileForm,
                                preferences: { ...profileForm.preferences, [group.key]: opt },
                              })
                            }
                            className={`px-4 py-2 rounded-xl text-xs font-bold border transition active:scale-95 cursor-pointer ${
                              selected
                                ? 'bg-cyan-600 text-white border-cyan-500 shadow-sm'
                                : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}

                <InteractiveButton type="submit" variant="primary" loading={savingProfile}>
                  Save Preferences
                </InteractiveButton>
              </form>
            )}
          </>
        )}
      </main>

      {/* Add Address Modal */}
      <Modal
        open={addressModalOpen}
        onClose={() => setAddressModalOpen(false)}
        title="Add Pickup Address"
        subtitle="Where should our courier collect your garments?"
      >
        <form onSubmit={handleAddAddress} className="space-y-4">
          <div className="flex items-center justify-between gap-2 p-3 rounded-2xl bg-cyan-50/70 dark:bg-cyan-500/10 border border-cyan-200/70 dark:border-cyan-500/30">
            <span className="text-xs font-medium text-cyan-900 dark:text-cyan-200">
              Auto-fill using your device GPS
            </span>
            <InteractiveButton
              size="xs"
              variant="primary"
              icon={LocateFixed}
              loading={locating}
              onClick={() => handleUseCurrentLocation('modal')}
            >
              Detect Location
            </InteractiveButton>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Label</label>
              <input
                required
                placeholder="Home / Office"
                value={newAddress.label}
                onChange={(e) => setNewAddress({ ...newAddress, label: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">ZIP Code</label>
              <input
                required
                placeholder="94110"
                value={newAddress.zip}
                onChange={(e) => setNewAddress({ ...newAddress, zip: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">Street Address</label>
            <input
              required
              placeholder="742 Evergreen Terrace, Apt 4B"
              value={newAddress.street}
              onChange={(e) => setNewAddress({ ...newAddress, street: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">City &amp; State</label>
            <input
              required
              value={newAddress.city}
              onChange={(e) => setNewAddress({ ...newAddress, city: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">
              Courier Instructions (optional)
            </label>
            <input
              placeholder="Gate code, bell #, concierge note"
              value={newAddress.instructions}
              onChange={(e) => setNewAddress({ ...newAddress, instructions: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
            />
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={newAddress.isDefault}
              onChange={(e) => setNewAddress({ ...newAddress, isDefault: e.target.checked })}
              className="rounded accent-cyan-600"
            />
            Set as default pickup address
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <InteractiveButton variant="ghost" onClick={() => setAddressModalOpen(false)}>
              Cancel
            </InteractiveButton>
            <InteractiveButton type="submit" variant="primary">
              Save Address
            </InteractiveButton>
          </div>
        </form>
      </Modal>

      {/* Receipt Modal */}
      <Modal
        open={Boolean(receiptOrder)}
        onClose={() => setReceiptOrder(null)}
        title={`Digital Receipt — ${receiptOrder?.orderNumber || ''}`}
        subtitle={`Placed on ${formatDate(receiptOrder?.createdAt)}`}
      >
        {receiptOrder && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <StatusBadge status={receiptOrder.status} />
              <span className="text-xs font-semibold text-slate-500">
                Payment: {receiptOrder.paymentMethod} ({receiptOrder.paymentStatus})
                {receiptOrder.paymentRef && (
                  <span className="block text-[10px] font-mono text-emerald-600">
                    Ref: {receiptOrder.paymentRef}
                  </span>
                )}
              </span>
            </div>

            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 p-4 space-y-2">
              {(receiptOrder.items || []).map((item, idx) => (
                <div key={idx} className="flex justify-between text-sm">
                  <span>
                    {item.quantity}× {item.name}{' '}
                    <span className="text-xs text-slate-400">({item.unit})</span>
                  </span>
                  <span className="font-semibold tabular-nums">{formatMoney(item.subtotal)}</span>
                </div>
              ))}
              <div className="pt-2 mt-2 border-t border-slate-200 dark:border-slate-700 space-y-1 text-xs text-slate-500">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span>{formatMoney(receiptOrder.subtotal)}</span>
                </div>
                {receiptOrder.expressFee > 0 && (
                  <div className="flex justify-between text-amber-600">
                    <span>Express 24h Fee</span>
                    <span>+{formatMoney(receiptOrder.expressFee)}</span>
                  </div>
                )}
                {receiptOrder.addonFee > 0 && (
                  <div className="flex justify-between">
                    <span>Care Add-ons</span>
                    <span>+{formatMoney(receiptOrder.addonFee)}</span>
                  </div>
                )}
                {receiptOrder.discount > 0 && (
                  <div className="flex justify-between text-emerald-600">
                    <span>Promo ({receiptOrder.promoCode})</span>
                    <span>-{formatMoney(receiptOrder.discount)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Tax</span>
                  <span>{formatMoney(receiptOrder.tax)}</span>
                </div>
                <div className="flex justify-between text-base font-display font-extrabold text-slate-900 dark:text-white pt-1.5">
                  <span>Total</span>
                  <span>{formatMoney(receiptOrder.total)}</span>
                </div>
              </div>
            </div>

            {/* History Timeline */}
            {receiptOrder.statusHistory?.length > 0 && (
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                  Activity Log
                </h4>
                <div className="space-y-2">
                  {receiptOrder.statusHistory.map((h, i) => (
                    <div key={i} className="flex items-start justify-between text-xs gap-2">
                      <span className="font-medium text-slate-700 dark:text-slate-200">
                        {h.note || h.status}
                      </span>
                      <span className="text-slate-400 whitespace-nowrap">
                        {formatDateTime(h.timestamp)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <InteractiveButton variant="secondary" onClick={() => window.print()}>
                Print
              </InteractiveButton>
              <InteractiveButton variant="primary" onClick={() => setReceiptOrder(null)}>
                Done
              </InteractiveButton>
            </div>
          </div>
        )}
      </Modal>

      {/* UPI / Razorpay Payment Modal */}
      <PaymentModal
        open={Boolean(payOrder && payIntent)}
        onClose={() => {
          setPayOrder(null);
          setPayIntent(null);
          switchTab('orders');
        }}
        order={payOrder}
        intent={payIntent}
        onVerified={async () => {
          setPayOrder(null);
          setPayIntent(null);
          await loadData();
          switchTab('orders');
        }}
      />
    </div>
  );
}
