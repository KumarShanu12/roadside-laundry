import { useEffect, useState, useCallback, useMemo } from 'react';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import {
  LayoutDashboard,
  ClipboardList,
  Sparkles,
  Users,
  Tag,
  DollarSign,
  TrendingUp,
  Clock,
  CheckCircle2,
  Search,
  Plus,
  ArrowRight,
  Edit3,
  Trash2,
  Eye,
  ShieldCheck,
  Power,
  RefreshCw,
  Mail,
  Send,
  ExternalLink,
  MessageCircle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
} from 'recharts';
import { api } from '../api';
import Navbar from '../components/Navbar';
import InteractiveButton from '../components/InteractiveButton';
import ServiceIcon from '../components/ServiceIcon';
import { StatusBadge, StatusStepper } from '../components/StatusBadge';
import Modal from '../components/Modal';
import {
  STATUS_STEPS,
  SERVICE_CATEGORIES,
  DRIVERS,
  formatMoney,
  formatDate,
  formatDateTime,
  getNextStatus,
} from '../utils/constants';
import { useSeo } from '../utils/useSeo';

const CHART_COLORS = ['#06b6d4', '#6366f1', '#10b981', '#f59e0b', '#8b5cf6', '#f43f5e', '#0ea5e9'];

const ICON_OPTIONS = [
  'shirt',
  'wind',
  'sparkles',
  'gem',
  'flame',
  'layers',
  'bed',
  'sun',
  'footprints',
  'snowflake',
];

export default function AdminDashboard() {
  useSeo({
    title: 'Admin Console — Roadside Laundry',
    description: 'Operations, analytics, order management, services, promos, and email logs.',
    robots: 'noindex, nofollow',
  });
  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);

  const [stats, setStats] = useState(null);
  const [orders, setOrders] = useState([]);
  const [services, setServices] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [promos, setPromos] = useState([]);
  const [emailLogs, setEmailLogs] = useState([]);
  const [mailerInfo, setMailerInfo] = useState(null);
  const [previewEmail, setPreviewEmail] = useState(null);
  const [testEmailTo, setTestEmailTo] = useState('');
  const [sendingTest, setSendingTest] = useState(false);
  const [waLogs, setWaLogs] = useState([]);
  const [waScheduler, setWaScheduler] = useState(null);
  const [sendingWaBlast, setSendingWaBlast] = useState(false);

  // Order filters & modal
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatus, setOrderStatus] = useState('all');
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [statusNote, setStatusNote] = useState('');
  const [updatingOrderId, setUpdatingOrderId] = useState(null);

  // Service modal
  const [serviceModalOpen, setServiceModalOpen] = useState(false);
  const [editingService, setEditingService] = useState(null);
  const [serviceForm, setServiceForm] = useState({
    name: '',
    category: 'Wash & Fold',
    description: '',
    price: '',
    unit: 'item',
    turnaroundHours: 24,
    icon: 'sparkles',
    tag: '',
    popular: false,
  });

  // Promo modal
  const [promoModalOpen, setPromoModalOpen] = useState(false);
  const [promoForm, setPromoForm] = useState({
    code: '',
    description: '',
    discountType: 'percent',
    value: 15,
    minOrder: 20,
    maxDiscount: 25,
  });

  const loadAll = useCallback(async () => {
    try {
      const [statsRes, ordersRes, srvRes, custRes, promoRes, mailRes, waRes] = await Promise.all([
        api.get('/admin/stats'),
        api.get('/orders'),
        api.get('/services?all=true'),
        api.get('/admin/customers'),
        api.get('/promos?all=true'),
        api.get('/admin/emails'),
        api.get('/admin/whatsapp'),
      ]);
      setStats(statsRes.data);
      setOrders(ordersRes.data.orders || []);
      setServices(srvRes.data.services || []);
      setCustomers(custRes.data.customers || []);
      setPromos(promoRes.data.promos || []);
      setEmailLogs(mailRes.data.emails || []);
      setMailerInfo(mailRes.data.mailer || null);
      setWaLogs(waRes.data.logs || []);
      setWaScheduler(waRes.data.scheduler || null);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleAdvanceStatus = async (order, targetStatus = null, noteText = '') => {
    const next = targetStatus || getNextStatus(order.status)?.key;
    if (!next) return;
    setUpdatingOrderId(order._id);
    try {
      const { data } = await api.patch(`/orders/${order._id}/status`, {
        status: next,
        note: noteText,
      });
      if (next === 'delivered' && order.status !== 'delivered') {
        toast.success(`${order.orderNumber} delivered! Thank You email sent ✉️`);
      } else {
        toast.success(`${order.orderNumber} → ${next.replace(/_/g, ' ')}`);
      }
      if (selectedOrder?._id === order._id) setSelectedOrder(data.order);
      setStatusNote('');
      await loadAll();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleAssignDriver = async (orderId, driver) => {
    try {
      const { data } = await api.patch(`/orders/${orderId}/status`, {
        assignedDriver: driver,
      });
      toast.success(`Assigned driver: ${driver}`);
      if (selectedOrder?._id === orderId) setSelectedOrder(data.order);
      loadAll();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handlePaymentStatus = async (orderId, paymentStatus) => {
    try {
      const { data } = await api.patch(`/orders/${orderId}/status`, { paymentStatus });
      toast.success(`Payment marked as ${paymentStatus}`);
      if (selectedOrder?._id === orderId) setSelectedOrder(data.order);
      loadAll();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDeleteOrder = async (orderId) => {
    try {
      await api.delete(`/orders/${orderId}`);
      toast.success('Order removed.');
      setSelectedOrder(null);
      loadAll();
    } catch (err) {
      toast.error(err.message);
    }
  };

  // Service CRUD
  const openAddService = () => {
    setEditingService(null);
    setServiceForm({
      name: '',
      category: 'Wash & Fold',
      description: '',
      price: '',
      unit: 'item',
      turnaroundHours: 24,
      icon: 'sparkles',
      tag: '',
      popular: false,
    });
    setServiceModalOpen(true);
  };

  const openEditService = (srv) => {
    setEditingService(srv);
    setServiceForm({
      name: srv.name,
      category: srv.category,
      description: srv.description,
      price: srv.price,
      unit: srv.unit,
      turnaroundHours: srv.turnaroundHours,
      icon: srv.icon,
      tag: srv.tag || '',
      popular: Boolean(srv.popular),
    });
    setServiceModalOpen(true);
  };

  const handleSaveService = async (e) => {
    e.preventDefault();
    try {
      if (editingService) {
        await api.put(`/services/${editingService._id}`, serviceForm);
        toast.success('Service updated!');
      } else {
        await api.post('/services', serviceForm);
        toast.success('New service created!');
      }
      setServiceModalOpen(false);
      loadAll();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleToggleService = async (srv) => {
    try {
      await api.put(`/services/${srv._id}`, { isActive: !srv.isActive });
      toast.success(`${srv.name} ${srv.isActive ? 'paused' : 'activated'}`);
      loadAll();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDeleteService = async (srvId) => {
    try {
      await api.delete(`/services/${srvId}`);
      toast.success('Service deleted.');
      loadAll();
    } catch (err) {
      toast.error(err.message);
    }
  };

  // Customer Toggle
  const handleToggleCustomer = async (cust) => {
    try {
      await api.patch(`/admin/customers/${cust._id}/toggle`);
      toast.success(`${cust.name} ${cust.isActive ? 'suspended' : 'reactivated'}`);
      loadAll();
    } catch (err) {
      toast.error(err.message);
    }
  };

  // Promo CRUD
  const handleCreatePromo = async (e) => {
    e.preventDefault();
    try {
      await api.post('/promos', promoForm);
      toast.success(`Promo code ${promoForm.code.toUpperCase()} created!`);
      setPromoModalOpen(false);
      setPromoForm({
        code: '',
        description: '',
        discountType: 'percent',
        value: 15,
        minOrder: 20,
        maxDiscount: 25,
      });
      loadAll();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleTogglePromo = async (promo) => {
    try {
      await api.patch(`/promos/${promo._id}`, { isActive: !promo.isActive });
      toast.success(`${promo.code} ${promo.isActive ? 'disabled' : 'enabled'}`);
      loadAll();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDeletePromo = async (promoId) => {
    try {
      await api.delete(`/promos/${promoId}`);
      toast.success('Promo code deleted.');
      loadAll();
    } catch (err) {
      toast.error(err.message);
    }
  };

  // Email Logs
  const handleSendTestEmail = async (e) => {
    e.preventDefault();
    setSendingTest(true);
    try {
      const { data } = await api.post('/admin/emails/test', { to: testEmailTo });
      toast.success(`Test email processed (${data.email.status})!`);
      setTestEmailTo('');
      await loadAll();
      setPreviewEmail(data.email);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSendingTest(false);
    }
  };

  const handleDeleteEmailLog = async (id) => {
    try {
      await api.delete(`/admin/emails/${id}`);
      toast.success('Email log removed.');
      if (previewEmail?._id === id) setPreviewEmail(null);
      loadAll();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleSendSaturdayBlast = async () => {
    setSendingWaBlast(true);
    try {
      const { data } = await api.post('/admin/whatsapp/send-now');
      toast.success(`Processed Saturday reminder for ${data.count} customer(s)!`);
      loadAll();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSendingWaBlast(false);
    }
  };

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (orderStatus !== 'all' && o.status !== orderStatus) return false;
      if (orderSearch.trim()) {
        const q = orderSearch.trim().toLowerCase();
        return (
          o.orderNumber.toLowerCase().includes(q) ||
          (o.userName || '').toLowerCase().includes(q) ||
          (o.userEmail || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [orders, orderStatus, orderSearch]);

  const TABS = [
    { id: 'overview', label: 'Analytics', icon: LayoutDashboard },
    { id: 'orders', label: 'Orders', icon: ClipboardList, badge: stats?.kpis?.activeOrders || null },
    { id: 'services', label: 'Services', icon: Sparkles },
    { id: 'customers', label: 'Customers', icon: Users },
    { id: 'promos', label: 'Promo Codes', icon: Tag },
    { id: 'emails', label: 'Email Logs', icon: Mail, badge: emailLogs.length || null },
    { id: 'whatsapp', label: 'WhatsApp 9AM', icon: MessageCircle, badge: waLogs.length || null },
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 pb-16">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-indigo-600 dark:text-indigo-400 mb-1">
              <ShieldCheck className="w-3.5 h-3.5" /> Operations Command Center
            </div>
            <h1 className="font-display font-extrabold text-2xl sm:text-3xl tracking-tight">
              Roadside Laundry Admin Console
            </h1>
          </div>
          <div className="flex items-center gap-2.5">
            <InteractiveButton
              variant="secondary"
              size="sm"
              icon={RefreshCw}
              onClick={() => {
                loadAll();
                toast.success('Dashboard synced!');
              }}
            >
              Sync Live
            </InteractiveButton>
            <InteractiveButton
              variant="indigo"
              size="sm"
              icon={Plus}
              onClick={openAddService}
            >
              Add Service
            </InteractiveButton>
          </div>
        </div>

        {/* Animated Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-7 border-b border-slate-200 dark:border-slate-800">
          {TABS.map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                className={`relative inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold whitespace-nowrap transition-all cursor-pointer ${
                  active
                    ? 'text-indigo-700 dark:text-indigo-300'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/70'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="adminTabBg"
                    transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                    className="absolute inset-0 bg-indigo-50 dark:bg-indigo-500/15 border border-indigo-200/80 dark:border-indigo-500/30 rounded-xl"
                  />
                )}
                <t.icon className="w-4 h-4 relative z-10" />
                <span className="relative z-10">{t.label}</span>
                {t.badge != null && (
                  <span className="relative z-10 px-1.5 py-0.5 min-w-[20px] rounded-full bg-indigo-600 text-white text-[10px] font-bold text-center">
                    {t.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {loading ? (
          <div className="py-24 text-center text-slate-400">Loading admin analytics...</div>
        ) : (
          <>
            {/* ========== OVERVIEW / ANALYTICS TAB ========== */}
            {activeTab === 'overview' && stats && (
              <div className="space-y-6">
                {/* KPI Strip */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  {[
                    {
                      label: 'Total Revenue',
                      value: formatMoney(stats.kpis.totalRevenue),
                      sub: `Avg ${formatMoney(stats.kpis.avgOrderValue)} / order`,
                      icon: DollarSign,
                      tint: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300',
                    },
                    {
                      label: 'Active Orders',
                      value: stats.kpis.activeOrders,
                      sub: `${stats.kpis.expressOrders} express orders`,
                      icon: Clock,
                      tint: 'bg-cyan-500/12 text-cyan-700 dark:text-cyan-300',
                    },
                    {
                      label: 'Delivered Orders',
                      value: stats.kpis.deliveredOrders,
                      sub: `${stats.kpis.totalOrders} total orders`,
                      icon: CheckCircle2,
                      tint: 'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300',
                    },
                    {
                      label: 'Registered Customers',
                      value: stats.kpis.totalCustomers,
                      sub: `${stats.kpis.activeServices} active services`,
                      icon: Users,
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
                      <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                        {kpi.label}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-1">{kpi.sub}</div>
                    </div>
                  ))}
                </div>

                {/* Charts Grid */}
                <div className="grid lg:grid-cols-12 gap-6">
                  {/* Revenue Trend Area Chart */}
                  <div className="lg:col-span-7 rounded-3xl p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <h3 className="font-display font-bold text-lg flex items-center gap-2">
                          <TrendingUp className="w-4 h-4 text-emerald-500" /> 7-Day Revenue Trend
                        </h3>
                        <p className="text-xs text-slate-400">Daily order revenue (₹ INR)</p>
                      </div>
                    </div>
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={stats.dailyTrend}>
                          <defs>
                            <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.35} />
                              <stop offset="95%" stopColor="#06b6d4" stopOpacity={0.02} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.18} />
                          <XAxis dataKey="day" tick={{ fontSize: 12 }} stroke="#94a3b8" />
                          <YAxis tick={{ fontSize: 12 }} stroke="#94a3b8" />
                          <Tooltip
                            contentStyle={{
                              borderRadius: '14px',
                              border: '1px solid rgba(148,163,184,0.2)',
                              background: '#0f172a',
                              color: '#fff',
                            }}
                          />
                          <Area
                            type="monotone"
                            dataKey="revenue"
                            stroke="#06b6d4"
                            strokeWidth={3}
                            fillOpacity={1}
                            fill="url(#revGrad)"
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Status Distribution Donut */}
                  <div className="lg:col-span-5 rounded-3xl p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
                    <h3 className="font-display font-bold text-lg mb-1">Orders by Stage</h3>
                    <p className="text-xs text-slate-400 mb-3">Live distribution across workflow</p>
                    <div className="h-52">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={stats.statusBreakdown}
                            dataKey="count"
                            nameKey="label"
                            innerRadius={52}
                            outerRadius={80}
                            paddingAngle={4}
                          >
                            {stats.statusBreakdown.map((_, idx) => (
                              <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip
                            contentStyle={{
                              borderRadius: '12px',
                              border: 'none',
                              background: '#0f172a',
                              color: '#fff',
                            }}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="flex flex-wrap gap-2 mt-2">
                      {stats.statusBreakdown.map((s, idx) => (
                        <span
                          key={s.status}
                          className="inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800"
                        >
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                          />
                          {s.label}: <strong>{s.count}</strong>
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Category Revenue Bar Chart + Recent Orders */}
                <div className="grid lg:grid-cols-12 gap-6">
                  <div className="lg:col-span-5 rounded-3xl p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
                    <h3 className="font-display font-bold text-lg mb-4">Revenue by Category</h3>
                    <div className="h-60">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={stats.categoryRevenue} layout="vertical" margin={{ left: 10 }}>
                          <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.15} horizontal={false} />
                          <XAxis type="number" tick={{ fontSize: 11 }} stroke="#94a3b8" />
                          <YAxis
                            type="category"
                            dataKey="name"
                            width={105}
                            tick={{ fontSize: 11 }}
                            stroke="#94a3b8"
                          />
                          <Tooltip
                            contentStyle={{
                              borderRadius: '12px',
                              border: 'none',
                              background: '#0f172a',
                              color: '#fff',
                            }}
                          />
                          <Bar dataKey="revenue" fill="#6366f1" radius={[0, 8, 8, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="lg:col-span-7 rounded-3xl p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="font-display font-bold text-lg">Live Order Queue</h3>
                      <InteractiveButton
                        size="xs"
                        variant="secondary"
                        iconRight={ArrowRight}
                        onClick={() => setActiveTab('orders')}
                      >
                        Manage All
                      </InteractiveButton>
                    </div>
                    <div className="space-y-3">
                      {stats.recentOrders.map((order) => {
                        const next = getNextStatus(order.status);
                        return (
                          <div
                            key={order._id}
                            className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-sm">{order.orderNumber}</span>
                                <StatusBadge status={order.status} pulse />
                              </div>
                              <div className="text-xs text-slate-500 mt-0.5 truncate">
                                {order.userName} • {formatMoney(order.total)}
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              {next && (
                                <InteractiveButton
                                  size="xs"
                                  variant="primary"
                                  loading={updatingOrderId === order._id}
                                  onClick={() => handleAdvanceStatus(order)}
                                >
                                  → {next.short}
                                </InteractiveButton>
                              )}
                              <InteractiveButton
                                size="xs"
                                variant="secondary"
                                icon={Eye}
                                onClick={() => setSelectedOrder(order)}
                              >
                                View
                              </InteractiveButton>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ========== ORDERS MANAGEMENT TAB ========== */}
            {activeTab === 'orders' && (
              <div className="space-y-5">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                    {[{ key: 'all', label: 'All' }, ...STATUS_STEPS, { key: 'cancelled', label: 'Cancelled' }].map(
                      (s) => (
                        <button
                          key={s.key}
                          onClick={() => setOrderStatus(s.key)}
                          className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition cursor-pointer ${
                            orderStatus === s.key
                              ? 'bg-indigo-600 text-white border-indigo-500 shadow-sm'
                              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {s.label}
                        </button>
                      )
                    )}
                  </div>
                  <div className="relative w-full lg:w-64 shrink-0">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      placeholder="Order # or customer..."
                      value={orderSearch}
                      onChange={(e) => setOrderSearch(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm"
                    />
                  </div>
                </div>

                <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                      <thead className="bg-slate-50 dark:bg-slate-800/70 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200 dark:border-slate-800">
                        <tr>
                          <th className="px-5 py-3.5">Order</th>
                          <th className="px-5 py-3.5">Customer</th>
                          <th className="px-5 py-3.5">Status</th>
                          <th className="px-5 py-3.5">Driver</th>
                          <th className="px-5 py-3.5">Total</th>
                          <th className="px-5 py-3.5 text-right">Quick Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {filteredOrders.map((order) => {
                          const next = getNextStatus(order.status);
                          return (
                            <tr
                              key={order._id}
                              className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition"
                            >
                              <td className="px-5 py-4">
                                <div className="font-bold flex items-center gap-1.5">
                                  {order.orderNumber}
                                  {order.express && (
                                    <span title="Express 24h" className="text-amber-500">⚡</span>
                                  )}
                                </div>
                                <div className="text-[11px] text-slate-400">
                                  {order.pickupDate} • {order.items?.length || 0} service(s)
                                </div>
                              </td>
                              <td className="px-5 py-4">
                                <div className="font-medium">{order.userName}</div>
                                <div className="text-[11px] text-slate-400">{order.userEmail}</div>
                              </td>
                              <td className="px-5 py-4">
                                <StatusBadge status={order.status} pulse />
                              </td>
                              <td className="px-5 py-4">
                                <select
                                  value={order.assignedDriver || 'Unassigned'}
                                  onChange={(e) => handleAssignDriver(order._id, e.target.value)}
                                  className="text-xs px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-medium cursor-pointer"
                                >
                                  {DRIVERS.map((d) => (
                                    <option key={d} value={d}>{d}</option>
                                  ))}
                                </select>
                              </td>
                              <td className="px-5 py-4">
                                <div className="font-bold tabular-nums">{formatMoney(order.total)}</div>
                                <div className={`text-[10px] uppercase font-bold ${order.paymentStatus === 'paid' ? 'text-emerald-600' : 'text-amber-600'}`}>
                                  {order.paymentStatus}
                                </div>
                              </td>
                              <td className="px-5 py-4 text-right">
                                <div className="inline-flex items-center gap-2">
                                  {next && (
                                    <InteractiveButton
                                      size="xs"
                                      variant="emerald"
                                      loading={updatingOrderId === order._id}
                                      onClick={() => handleAdvanceStatus(order)}
                                    >
                                      → {next.label}
                                    </InteractiveButton>
                                  )}
                                  <InteractiveButton
                                    size="xs"
                                    variant="secondary"
                                    icon={Eye}
                                    onClick={() => setSelectedOrder(order)}
                                  >
                                    Manage
                                  </InteractiveButton>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                        {filteredOrders.length === 0 && (
                          <tr>
                            <td colSpan={6} className="px-5 py-12 text-center text-slate-400">
                              No orders match this filter.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* ========== SERVICES CATALOG TAB ========== */}
            {activeTab === 'services' && (
              <div className="space-y-5">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-display font-bold text-xl">Laundry Services &amp; Pricing</h2>
                    <p className="text-sm text-slate-500">Create, edit, or pause items shown in the customer booking portal.</p>
                  </div>
                  <InteractiveButton variant="indigo" icon={Plus} size="sm" onClick={openAddService}>
                    Add Service
                  </InteractiveButton>
                </div>

                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {services.map((srv) => (
                    <div
                      key={srv._id}
                      className={`rounded-3xl p-5 bg-white dark:bg-slate-900 border transition flex flex-col justify-between ${
                        srv.isActive
                          ? 'border-slate-200 dark:border-slate-800'
                          : 'border-dashed border-slate-300 dark:border-slate-700 opacity-65'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2 mb-3">
                          <ServiceIcon icon={srv.icon} category={srv.category} />
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                              srv.isActive
                                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                                : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                            }`}
                          >
                            {srv.isActive ? 'Active' : 'Paused'}
                          </span>
                        </div>
                        <div className="text-[11px] uppercase tracking-wider font-bold text-cyan-600 dark:text-cyan-400">
                          {srv.category}
                        </div>
                        <h3 className="font-display font-bold text-base mt-0.5">{srv.name}</h3>
                        <p className="text-xs text-slate-500 mt-1 line-clamp-2">{srv.description}</p>
                        <div className="font-display font-extrabold text-lg text-slate-900 dark:text-white mt-3 tabular-nums">
                          {formatMoney(srv.price)}{' '}
                          <span className="text-xs font-medium text-slate-400">
                            / {srv.unit} • {srv.turnaroundHours}h
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                        <InteractiveButton
                          size="xs"
                          variant="secondary"
                          icon={Edit3}
                          onClick={() => openEditService(srv)}
                        >
                          Edit
                        </InteractiveButton>
                        <InteractiveButton
                          size="xs"
                          variant={srv.isActive ? 'ghost' : 'emerald'}
                          icon={Power}
                          onClick={() => handleToggleService(srv)}
                        >
                          {srv.isActive ? 'Pause' : 'Enable'}
                        </InteractiveButton>
                        <InteractiveButton
                          size="xs"
                          variant="danger"
                          icon={Trash2}
                          className="ml-auto"
                          onClick={() => handleDeleteService(srv._id)}
                        >
                          Delete
                        </InteractiveButton>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ========== CUSTOMERS TAB ========== */}
            {activeTab === 'customers' && (
              <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 dark:bg-slate-800/70 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        <th className="px-5 py-3.5">Customer</th>
                        <th className="px-5 py-3.5">Phone</th>
                        <th className="px-5 py-3.5">Orders</th>
                        <th className="px-5 py-3.5">Lifetime Spent</th>
                        <th className="px-5 py-3.5">Rewards</th>
                        <th className="px-5 py-3.5">Status</th>
                        <th className="px-5 py-3.5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {customers.map((c) => (
                        <tr key={c._id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-3">
                              <div
                                className="w-9 h-9 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0"
                                style={{ backgroundColor: c.avatarColor || '#0E7490' }}
                              >
                                {c.name?.charAt(0).toUpperCase()}
                              </div>
                              <div>
                                <div className="font-bold">{c.name}</div>
                                <div className="text-[11px] text-slate-400">{c.email}</div>
                              </div>
                            </div>
                          </td>
                          <td className="px-5 py-4 text-xs text-slate-500">{c.phone || '—'}</td>
                          <td className="px-5 py-4 font-semibold tabular-nums">{c.orderCount}</td>
                          <td className="px-5 py-4 font-bold text-emerald-600 tabular-nums">
                            {formatMoney(c.totalSpent)}
                          </td>
                          <td className="px-5 py-4 text-xs font-semibold text-amber-600 tabular-nums">
                            {c.rewardPoints || 0} pts
                          </td>
                          <td className="px-5 py-4">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                c.isActive
                                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                                  : 'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'
                              }`}
                            >
                              {c.isActive ? 'Active' : 'Suspended'}
                            </span>
                          </td>
                          <td className="px-5 py-4 text-right">
                            <InteractiveButton
                              size="xs"
                              variant={c.isActive ? 'danger' : 'emerald'}
                              onClick={() => handleToggleCustomer(c)}
                            >
                              {c.isActive ? 'Suspend' : 'Activate'}
                            </InteractiveButton>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* ========== PROMO CODES TAB ========== */}
            {activeTab === 'promos' && (
              <div className="space-y-5">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-display font-bold text-xl">Promotional Coupons</h2>
                    <p className="text-sm text-slate-500">Boost repeat pickups with targeted discounts.</p>
                  </div>
                  <InteractiveButton
                    variant="indigo"
                    icon={Plus}
                    size="sm"
                    onClick={() => setPromoModalOpen(true)}
                  >
                    Create Promo
                  </InteractiveButton>
                </div>

                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {promos.map((p) => (
                    <div
                      key={p._id}
                      className="rounded-3xl p-5 bg-white dark:bg-slate-900 border border-dashed border-cyan-400/60 flex flex-col justify-between gap-4"
                    >
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className="font-mono font-extrabold text-xl text-cyan-700 dark:text-cyan-400 tracking-wider">
                            {p.code}
                          </span>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                              p.isActive
                                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                                : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                            }`}
                          >
                            {p.isActive ? 'Active' : 'Disabled'}
                          </span>
                        </div>
                        <p className="text-sm text-slate-600 dark:text-slate-300">{p.description}</p>
                        <div className="flex flex-wrap gap-3 text-[11px] text-slate-400 mt-3">
                          <span>Min order: {formatMoney(p.minOrder)}</span>
                          <span>Used: {p.usageCount || 0}×</span>
                        </div>
                      </div>
                      <div className="flex gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                        <InteractiveButton
                          size="xs"
                          variant="secondary"
                          onClick={() => handleTogglePromo(p)}
                        >
                          {p.isActive ? 'Disable' : 'Enable'}
                        </InteractiveButton>
                        <InteractiveButton
                          size="xs"
                          variant="danger"
                          icon={Trash2}
                          className="ml-auto"
                          onClick={() => handleDeletePromo(p._id)}
                        >
                          Delete
                        </InteractiveButton>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ========== EMAIL LOGS TAB ========== */}
            {activeTab === 'emails' && (
              <div className="space-y-5">
                <div className="grid lg:grid-cols-12 gap-4 items-stretch">
                  <div className="lg:col-span-6 rounded-3xl p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="font-display font-bold text-lg flex items-center gap-2">
                          <Mail className="w-5 h-5 text-cyan-600" /> Automated Mail System
                        </h2>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                            mailerInfo?.configured
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300'
                          }`}
                        >
                          {mailerInfo?.configured ? 'Real SMTP Active' : mailerInfo?.mode || 'Preview Sandbox'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                        Automatically sends a <strong>Welcome Email</strong> on every login/signup and a{' '}
                        <strong>Thank You Receipt Email</strong> whenever an order is marked <strong>Delivered</strong>.
                        All emails are stored in MongoDB <code className="font-mono">emaillogs</code>.
                      </p>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Transport: <strong className="text-slate-600 dark:text-slate-200">{mailerInfo?.host || '—'}</strong>
                      {!mailerInfo?.configured && (
                        <span> • Add SMTP_HOST/SMTP_USER/SMTP_PASS in server/.env for real inboxes.</span>
                      )}
                    </div>
                  </div>

                  <form
                    onSubmit={handleSendTestEmail}
                    className="lg:col-span-6 rounded-3xl p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <h3 className="font-display font-bold text-base">Send a Test Email</h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Verify HTML rendering &amp; delivery straight into MongoDB Email Logs.
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="email"
                        placeholder="recipient@example.com (blank = your admin email)"
                        value={testEmailTo}
                        onChange={(e) => setTestEmailTo(e.target.value)}
                        className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
                      />
                      <InteractiveButton
                        type="submit"
                        variant="indigo"
                        size="sm"
                        icon={Send}
                        loading={sendingTest}
                      >
                        Send Test
                      </InteractiveButton>
                    </div>
                  </form>
                </div>

                <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                      <thead className="bg-slate-50 dark:bg-slate-800/70 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200 dark:border-slate-800">
                        <tr>
                          <th className="px-5 py-3.5">Type</th>
                          <th className="px-5 py-3.5">Recipient</th>
                          <th className="px-5 py-3.5">Subject</th>
                          <th className="px-5 py-3.5">Status</th>
                          <th className="px-5 py-3.5">Sent At</th>
                          <th className="px-5 py-3.5 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {emailLogs.map((log) => (
                          <tr key={log._id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition">
                            <td className="px-5 py-4">
                              <span
                                className={`px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap ${
                                  log.type === 'welcome_login'
                                    ? 'bg-cyan-100 text-cyan-800 dark:bg-cyan-500/15 dark:text-cyan-300'
                                    : log.type === 'order_completed'
                                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300'
                                    : 'bg-indigo-100 text-indigo-800 dark:bg-indigo-500/15 dark:text-indigo-300'
                                }`}
                              >
                                {log.type === 'welcome_login'
                                  ? 'Welcome Login'
                                  : log.type === 'order_completed'
                                  ? 'Order Thank You'
                                  : 'Test Email'}
                              </span>
                            </td>
                            <td className="px-5 py-4">
                              <div className="font-semibold text-xs">{log.recipientName || '—'}</div>
                              <div className="text-[11px] text-slate-400">{log.to}</div>
                            </td>
                            <td className="px-5 py-4 text-xs font-medium max-w-[260px] truncate">
                              {log.subject}
                            </td>
                            <td className="px-5 py-4">
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold capitalize ${
                                  log.status === 'sent'
                                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                                    : log.status === 'failed'
                                    ? 'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'
                                    : 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300'
                                }`}
                              >
                                {log.status}
                              </span>
                            </td>
                            <td className="px-5 py-4 text-xs text-slate-400 whitespace-nowrap">
                              {formatDateTime(log.createdAt)}
                            </td>
                            <td className="px-5 py-4 text-right">
                              <div className="inline-flex items-center gap-2">
                                <InteractiveButton
                                  size="xs"
                                  variant="secondary"
                                  icon={Eye}
                                  onClick={() => setPreviewEmail(log)}
                                >
                                  Preview
                                </InteractiveButton>
                                {log.previewUrl && (
                                  <a
                                    href={log.previewUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-cyan-50 dark:bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-500/30 hover:bg-cyan-100 transition"
                                  >
                                    Inbox <ExternalLink className="w-3 h-3" />
                                  </a>
                                )}
                                <InteractiveButton
                                  size="xs"
                                  variant="danger"
                                  icon={Trash2}
                                  onClick={() => handleDeleteEmailLog(log._id)}
                                >
                                  Delete
                                </InteractiveButton>
                              </div>
                            </td>
                          </tr>
                        ))}
                        {emailLogs.length === 0 && (
                          <tr>
                            <td colSpan={6} className="px-5 py-12 text-center text-slate-400">
                              No emails sent yet. Log in as a customer, mark an order Delivered, or click <strong>Send Test</strong> above!
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
            {/* ========== WHATSAPP SATURDAY 9 AM TAB ========== */}
            {activeTab === 'whatsapp' && (
              <div className="space-y-5">
                <div className="rounded-3xl p-5 sm:p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <h2 className="font-display font-bold text-lg flex items-center gap-2">
                        <MessageCircle className="w-5 h-5 text-[#25D366]" /> Recurring Saturday 9:00 AM IST Reminder
                      </h2>
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                        {waScheduler?.configured ? `LIVE (${waScheduler.provider})` : 'Queue + wa.me Mode'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 leading-relaxed max-w-2xl">
                      Automatically targets every active customer with a saved mobile/WhatsApp number every{' '}
                      <strong>Saturday at 9:00 AM IST</strong>. Next scheduled run:{' '}
                      <strong className="text-slate-700 dark:text-slate-200">
                        {waScheduler?.nextRunIso ? formatDateTime(waScheduler.nextRunIso) : 'Next Saturday 9:00 AM IST'}
                      </strong>
                      {!waScheduler?.configured && (
                        <span> • Add Meta Cloud API or Twilio WhatsApp keys in server/.env for automatic push delivery.</span>
                      )}
                    </p>
                  </div>
                  <InteractiveButton
                    variant="emerald"
                    size="sm"
                    icon={Send}
                    loading={sendingWaBlast}
                    onClick={handleSendSaturdayBlast}
                  >
                    Send Saturday Blast Now
                  </InteractiveButton>
                </div>

                <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                      <thead className="bg-slate-50 dark:bg-slate-800/70 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200 dark:border-slate-800">
                        <tr>
                          <th className="px-5 py-3.5">Customer</th>
                          <th className="px-5 py-3.5">Phone</th>
                          <th className="px-5 py-3.5">Type</th>
                          <th className="px-5 py-3.5">Status</th>
                          <th className="px-5 py-3.5">Created</th>
                          <th className="px-5 py-3.5 text-right">Send</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {waLogs.map((log) => (
                          <tr key={log._id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                            <td className="px-5 py-3.5 font-semibold text-xs">{log.recipientName || 'Customer'}</td>
                            <td className="px-5 py-3.5 text-xs font-mono text-slate-600 dark:text-slate-300">{log.phone}</td>
                            <td className="px-5 py-3.5 text-xs capitalize">{String(log.type || '').replace(/_/g, ' ')}</td>
                            <td className="px-5 py-3.5">
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold capitalize ${
                                  log.status === 'sent'
                                    ? 'bg-emerald-100 text-emerald-700'
                                    : log.status === 'failed'
                                    ? 'bg-rose-100 text-rose-700'
                                    : 'bg-amber-100 text-amber-800'
                                }`}
                              >
                                {log.status}
                              </span>
                            </td>
                            <td className="px-5 py-3.5 text-xs text-slate-400 whitespace-nowrap">{formatDateTime(log.createdAt)}</td>
                            <td className="px-5 py-3.5 text-right">
                              {log.waLink && (
                                <a
                                  href={log.waLink}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#25D366] hover:bg-[#1ebe5d] text-white text-[11px] font-bold transition"
                                >
                                  Send on WhatsApp <ExternalLink className="w-3 h-3" />
                                </a>
                              )}
                            </td>
                          </tr>
                        ))}
                        {waLogs.length === 0 && (
                          <tr>
                            <td colSpan={6} className="px-5 py-12 text-center text-slate-400">
                              No WhatsApp reminders queued yet. Click <strong>Send Saturday Blast Now</strong> above to test!
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </main>

      {/* Order Management Modal */}
      <Modal
        open={Boolean(selectedOrder)}
        onClose={() => setSelectedOrder(null)}
        title={`Manage Order ${selectedOrder?.orderNumber || ''}`}
        subtitle={`${selectedOrder?.userName || ''} • ${selectedOrder?.userEmail || ''}`}
        maxWidth="max-w-2xl"
      >
        {selectedOrder && (
          <div className="space-y-5">
            <StatusStepper status={selectedOrder.status} compact />

            {/* Pipeline Jump Buttons */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                Update Workflow Stage
              </label>
              <div className="flex flex-wrap gap-1.5">
                {STATUS_STEPS.map((s) => (
                  <button
                    key={s.key}
                    disabled={updatingOrderId === selectedOrder._id}
                    onClick={() => handleAdvanceStatus(selectedOrder, s.key, statusNote)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition active:scale-95 cursor-pointer ${
                      selectedOrder.status === s.key
                        ? 'bg-cyan-600 text-white border-cyan-500 shadow-sm'
                        : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 hover:border-cyan-400'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
              <input
                placeholder="Optional note for customer timeline (e.g. 'Stain completely lifted!')"
                value={statusNote}
                onChange={(e) => setStatusNote(e.target.value)}
                className="w-full mt-2.5 px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              />
            </div>

            {/* Driver & Payment */}
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Assigned Driver
                </label>
                <select
                  value={selectedOrder.assignedDriver || 'Unassigned'}
                  onChange={(e) => handleAssignDriver(selectedOrder._id, e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                >
                  {DRIVERS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Payment Status ({selectedOrder.paymentMethod})
                  {selectedOrder.paymentRef ? ` • Ref: ${selectedOrder.paymentRef}` : ''}
                </label>
                <select
                  value={selectedOrder.paymentStatus}
                  onChange={(e) => handlePaymentStatus(selectedOrder._id, e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                >
                  <option value="pending">Pending</option>
                  <option value="paid">Paid</option>
                  <option value="refunded">Refunded</option>
                </select>
              </div>
            </div>

            {/* Items & Address */}
            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 p-4 space-y-2 text-sm">
              <div className="text-xs text-slate-500 mb-1">
                <strong>Address:</strong> {selectedOrder.pickupAddress?.street},{' '}
                {selectedOrder.pickupAddress?.city} {selectedOrder.pickupAddress?.zip}
              </div>
              {(selectedOrder.items || []).map((i, idx) => (
                <div key={idx} className="flex justify-between">
                  <span>{i.quantity}× {i.name}</span>
                  <span className="font-semibold tabular-nums">{formatMoney(i.subtotal)}</span>
                </div>
              ))}
              <div className="flex justify-between font-display font-extrabold text-base pt-2 border-t border-slate-200 dark:border-slate-700">
                <span>Total</span>
                <span className="text-cyan-700 dark:text-cyan-400">
                  {formatMoney(selectedOrder.total)}
                </span>
              </div>
            </div>

            {/* History */}
            <div className="max-h-36 overflow-y-auto space-y-1.5 text-xs">
              {(selectedOrder.statusHistory || []).map((h, idx) => (
                <div key={idx} className="flex justify-between gap-2 text-slate-500">
                  <span className="text-slate-700 dark:text-slate-200">{h.note || h.status}</span>
                  <span className="whitespace-nowrap">{formatDateTime(h.timestamp)}</span>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
              <InteractiveButton
                size="xs"
                variant="danger"
                icon={Trash2}
                onClick={() => handleDeleteOrder(selectedOrder._id)}
              >
                Delete Order
              </InteractiveButton>
              <div className="flex gap-2">
                {selectedOrder.status !== 'cancelled' && (
                  <InteractiveButton
                    size="xs"
                    variant="secondary"
                    onClick={() => handleAdvanceStatus(selectedOrder, 'cancelled', 'Cancelled by admin')}
                  >
                    Mark Cancelled
                  </InteractiveButton>
                )}
                <InteractiveButton size="sm" variant="primary" onClick={() => setSelectedOrder(null)}>
                  Done
                </InteractiveButton>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Service Create/Edit Modal */}
      <Modal
        open={serviceModalOpen}
        onClose={() => setServiceModalOpen(false)}
        title={editingService ? 'Edit Laundry Service' : 'Create New Service'}
      >
        <form onSubmit={handleSaveService} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Service Name</label>
              <input
                required
                value={serviceForm.name}
                onChange={(e) => setServiceForm({ ...serviceForm, name: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Category</label>
              <select
                value={serviceForm.category}
                onChange={(e) => setServiceForm({ ...serviceForm, category: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
              >
                {SERVICE_CATEGORIES.filter((c) => c !== 'All').map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">Description</label>
            <textarea
              required
              rows={2}
              value={serviceForm.description}
              onChange={(e) => setServiceForm({ ...serviceForm, description: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Price (base unit)</label>
              <input
                required
                type="number"
                step="0.01"
                min="0"
                value={serviceForm.price}
                onChange={(e) => setServiceForm({ ...serviceForm, price: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Unit</label>
              <select
                value={serviceForm.unit}
                onChange={(e) => setServiceForm({ ...serviceForm, unit: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
              >
                <option value="item">item</option>
                <option value="kg">kg</option>
                <option value="set">set</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Hours</label>
              <input
                type="number"
                min="6"
                value={serviceForm.turnaroundHours}
                onChange={(e) => setServiceForm({ ...serviceForm, turnaroundHours: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
              />
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Badge Tag</label>
              <input
                placeholder="e.g. Best Value, New"
                value={serviceForm.tag}
                onChange={(e) => setServiceForm({ ...serviceForm, tag: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Icon</label>
              <select
                value={serviceForm.icon}
                onChange={(e) => setServiceForm({ ...serviceForm, icon: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
              >
                {ICON_OPTIONS.map((i) => (
                  <option key={i} value={i}>{i}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <InteractiveButton variant="ghost" onClick={() => setServiceModalOpen(false)}>
              Cancel
            </InteractiveButton>
            <InteractiveButton type="submit" variant="indigo">
              {editingService ? 'Save Changes' : 'Create Service'}
            </InteractiveButton>
          </div>
        </form>
      </Modal>

      {/* Create Promo Modal */}
      <Modal
        open={promoModalOpen}
        onClose={() => setPromoModalOpen(false)}
        title="Create Promo Code"
      >
        <form onSubmit={handleCreatePromo} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Code</label>
              <input
                required
                placeholder="SPRING25"
                value={promoForm.code}
                onChange={(e) => setPromoForm({ ...promoForm, code: e.target.value.toUpperCase() })}
                className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-mono uppercase"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Discount Type</label>
              <select
                value={promoForm.discountType}
                onChange={(e) => setPromoForm({ ...promoForm, discountType: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
              >
                <option value="percent">Percent (%)</option>
                <option value="fixed">Fixed</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">Description</label>
            <input
              required
              placeholder="25% off orders over ₹1,500"
              value={promoForm.description}
              onChange={(e) => setPromoForm({ ...promoForm, description: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Value</label>
              <input
                required
                type="number"
                min="1"
                value={promoForm.value}
                onChange={(e) => setPromoForm({ ...promoForm, value: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Min Order</label>
              <input
                type="number"
                min="0"
                value={promoForm.minOrder}
                onChange={(e) => setPromoForm({ ...promoForm, minOrder: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Max Off</label>
              <input
                type="number"
                min="1"
                value={promoForm.maxDiscount}
                onChange={(e) => setPromoForm({ ...promoForm, maxDiscount: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <InteractiveButton variant="ghost" onClick={() => setPromoModalOpen(false)}>
              Cancel
            </InteractiveButton>
            <InteractiveButton type="submit" variant="indigo">
              Create Promo
            </InteractiveButton>
          </div>
        </form>
      </Modal>
      {/* Email HTML Preview Modal */}
      <Modal
        open={Boolean(previewEmail)}
        onClose={() => setPreviewEmail(null)}
        title={previewEmail?.subject || 'Email Preview'}
        subtitle={`To: ${previewEmail?.to || ''} • Status: ${previewEmail?.status || ''} (${previewEmail?.provider || ''})`}
        maxWidth="max-w-3xl"
      >
        {previewEmail && (
          <div className="space-y-4">
            {previewEmail.error && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 text-xs font-medium">
                Error: {previewEmail.error}
              </div>
            )}
            <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100">
              <iframe
                title="Email HTML Preview"
                srcDoc={previewEmail.html}
                sandbox=""
                className="w-full h-[520px] bg-white"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              {previewEmail.previewUrl ? (
                <a
                  href={previewEmail.previewUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-cyan-600 dark:text-cyan-400 hover:underline"
                >
                  Open live Ethereal inbox message <ExternalLink className="w-3.5 h-3.5" />
                </a>
              ) : (
                <span className="text-xs text-slate-400">Stored in MongoDB emaillogs collection</span>
              )}
              <InteractiveButton size="sm" variant="primary" onClick={() => setPreviewEmail(null)}>
                Close Preview
              </InteractiveButton>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
