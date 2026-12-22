import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import {
  Sparkles,
  User,
  ShieldCheck,
  Mail,
  Lock,
  Phone,
  Eye,
  EyeOff,
  ArrowRight,
  CheckCircle2,
  Zap,
  ArrowLeft,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import InteractiveButton from '../components/InteractiveButton';
import Modal from '../components/Modal';

const GoogleLogo = () => (
  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#EA4335"
      d="M12 10.2v3.9h5.5c-.2 1.3-1.6 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.2.8 3.9 1.5l2.7-2.6C16.9 3.3 14.7 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12s4.3 9.6 9.6 9.6c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-1.6H12z"
    />
    <path
      fill="#34A853"
      d="M3.5 7.4l3.2 2.3C7.6 7.9 9.6 6.4 12 6.4c1.9 0 3.2.8 3.9 1.5l2.7-2.6C16.9 3.3 14.7 2.4 12 2.4c-3.7 0-6.9 2.1-8.5 5z"
      opacity="0.01"
    />
  </svg>
);

const FacebookLogo = () => (
  <svg className="w-4 h-4 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M22 12c0-5.52-4.48-10-10-10S2 6.48 2 12c0 4.99 3.66 9.13 8.44 9.88v-6.99H7.9V12h2.54V9.8c0-2.5 1.49-3.89 3.78-3.89 1.09 0 2.24.2 2.24.2v2.46h-1.26c-1.24 0-1.63.77-1.63 1.56V12h2.78l-.44 2.89h-2.34v6.99C18.34 21.13 22 16.99 22 12z" />
  </svg>
);

const InstagramLogo = () => (
  <svg className="w-4 h-4 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 2.2c3.2 0 3.58.01 4.85.07 1.17.05 1.8.25 2.22.41.56.22.96.48 1.38.9.42.42.68.82.9 1.38.16.42.36 1.05.41 2.22.06 1.27.07 1.65.07 4.85s-.01 3.58-.07 4.85c-.05 1.17-.25 1.8-.41 2.22-.22.56-.48.96-.9 1.38-.42.42-.82.68-1.38.9-.42.16-1.05.36-2.22.41-1.27.06-1.65.07-4.85.07s-3.58-.01-4.85-.07c-1.17-.05-1.8-.25-2.22-.41a3.7 3.7 0 0 1-1.38-.9 3.7 3.7 0 0 1-.9-1.38c-.16-.42-.36-1.05-.41-2.22C2.21 15.58 2.2 15.2 2.2 12s.01-3.58.07-4.85c.05-1.17.25-1.8.41-2.22.22-.56.48-.96.9-1.38.42-.42.82-.68 1.38-.9.42-.16 1.05-.36 2.22-.41C8.42 2.21 8.8 2.2 12 2.2m0-2.2C8.74 0 8.33.01 7.05.07 5.78.13 4.9.33 4.14.63a5.88 5.88 0 0 0-2.13 1.38A5.88 5.88 0 0 0 .63 4.14C.33 4.9.13 5.78.07 7.05.01 8.33 0 8.74 0 12s.01 3.67.07 4.95c.06 1.27.26 2.15.56 2.91.31.79.72 1.46 1.38 2.13a5.88 5.88 0 0 0 2.13 1.38c.76.3 1.64.5 2.91.56C8.33 23.99 8.74 24 12 24s3.67-.01 4.95-.07c1.27-.06 2.15-.26 2.91-.56a5.88 5.88 0 0 0 2.13-1.38 5.88 5.88 0 0 0 1.38-2.13c.3-.76.5-1.64.56-2.91.06-1.28.07-1.69.07-4.95s-.01-3.67-.07-4.95c-.06-1.27-.26-2.15-.56-2.91a5.88 5.88 0 0 0-1.38-2.13A5.88 5.88 0 0 0 19.86.63c-.76-.3-1.64-.5-2.91-.56C15.67.01 15.26 0 12 0zm0 5.84A6.16 6.16 0 1 0 18.16 12 6.16 6.16 0 0 0 12 5.84zm0 10.16A4 4 0 1 1 16 12a4 4 0 0 1-4 4zm7.85-10.4a1.44 1.44 0 1 1-1.44-1.44 1.44 1.44 0 0 1 1.44 1.44z" />
  </svg>
);

const SOCIAL_META = {
  google: {
    label: 'Google (Gmail)',
    placeholder: 'you@gmail.com',
    accent: 'from-red-500 to-amber-500',
    buttonClass:
      'bg-white dark:bg-slate-800 text-slate-800 dark:text-white border border-slate-200 dark:border-slate-700 hover:border-red-300 hover:shadow-md',
    Logo: GoogleLogo,
  },
  facebook: {
    label: 'Facebook',
    placeholder: 'you@facebook.com',
    accent: 'from-[#1877F2] to-blue-700',
    buttonClass:
      'bg-[#1877F2] text-white border border-[#1877F2] hover:bg-[#166FE5] shadow-sm hover:shadow-md',
    Logo: FacebookLogo,
  },
  instagram: {
    label: 'Instagram',
    placeholder: 'handle@gmail.com',
    accent: 'from-[#F58529] via-[#DD2A7B] to-[#8134AF]',
    buttonClass:
      'bg-gradient-to-r from-[#F58529] via-[#DD2A7B] to-[#8134AF] text-white border border-transparent hover:brightness-110 shadow-sm hover:shadow-md',
    Logo: InstagramLogo,
  },
};

export default function AuthPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { user, login, register, socialLogin } = useAuth();

  const [role, setRole] = useState(params.get('role') === 'admin' ? 'admin' : 'user');
  const [mode, setMode] = useState(
    params.get('mode') === 'register' && params.get('role') !== 'admin' ? 'register' : 'login'
  );
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
  });

  // Social sign-in modal state
  const [socialModal, setSocialModal] = useState(null); // 'google' | 'facebook' | 'instagram' | null
  const [socialForm, setSocialForm] = useState({ name: '', email: '' });
  const [socialLoading, setSocialLoading] = useState(false);

  useEffect(() => {
    if (user) {
      navigate(user.role === 'admin' ? '/admin' : '/dashboard', { replace: true });
    }
  }, [user, navigate]);

  const handleRoleSwitch = (nextRole) => {
    setRole(nextRole);
    if (nextRole === 'admin') setMode('login');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (mode === 'register') {
        const created = await register({
          name: form.name,
          email: form.email,
          password: form.password,
          phone: form.phone,
        });
        toast.success(`Welcome to Roadside Laundry, ${created.name}! +50 bonus pts 🎉`);
        navigate('/dashboard');
      } else {
        const loggedIn = await login(form.email, form.password, role);
        toast.success(`Welcome back, ${loggedIn.name}!`);
        navigate(loggedIn.role === 'admin' ? '/admin' : '/dashboard');
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSocialSubmit = async (e) => {
    e.preventDefault();
    if (!socialModal) return;
    setSocialLoading(true);
    try {
      const res = await socialLogin({
        provider: socialModal,
        email: socialForm.email,
        name: socialForm.name,
      });
      const label = SOCIAL_META[socialModal].label;
      toast.success(
        res.isNew
          ? `Signed up with ${label}! Welcome ${res.user.name} (+50 pts)`
          : `Signed in with ${label} as ${res.user.name}!`
      );
      setSocialModal(null);
      setSocialForm({ name: '', email: '' });
      navigate('/dashboard');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSocialLoading(false);
    }
  };

  const handleQuickDemo = async (targetRole) => {
    setSubmitting(true);
    try {
      const creds =
        targetRole === 'admin'
          ? { email: 'admin@freshfold.com', password: 'admin123' }
          : { email: 'maya@freshfold.com', password: 'user123' };
      const loggedIn = await login(creds.email, creds.password, targetRole);
      toast.success(`Signed in as demo ${targetRole === 'admin' ? 'Admin' : 'Customer'}: ${loggedIn.name}`);
      navigate(loggedIn.role === 'admin' ? '/admin' : '/dashboard');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const activeSocial = socialModal ? SOCIAL_META[socialModal] : null;

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-slate-50 dark:bg-slate-950">
      {/* Left Brand Showcase */}
      <div className="hidden lg:flex lg:col-span-5 relative overflow-hidden bg-animated-hero text-white p-12 flex-col justify-between">
        <div className="relative z-10">
          <Link to="/" className="inline-flex items-center gap-2.5 group">
            <div className="w-10 h-10 rounded-xl bg-white/15 border border-white/25 glass-card flex items-center justify-center group-hover:scale-105 transition">
              <Sparkles className="w-5 h-5 text-cyan-300" />
            </div>
            <div>
              <div className="font-display font-extrabold text-xl tracking-tight">
                Roadside<span className="text-cyan-300"> Laundry</span>
              </div>
              <div className="text-[10px] uppercase tracking-[0.18em] text-cyan-200/80">
                Smart Laundry Suite
              </div>
            </div>
          </Link>
        </div>

        <div className="relative z-10 space-y-6">
          <h2 className="font-display font-extrabold text-4xl leading-tight tracking-tight">
            {role === 'admin' ? (
              <>
                Command every wash, driver &amp; order in{' '}
                <span className="text-cyan-300">real time.</span>
              </>
            ) : (
              <>
                Crisp, fresh laundry delivered while you{' '}
                <span className="text-emerald-300">live your life.</span>
              </>
            )}
          </h2>
          <p className="text-slate-300 leading-relaxed max-w-md">
            {role === 'admin'
              ? 'Manage live order pipelines, pricing catalogs, customer accounts, email logs, promo codes, and revenue analytics from one console.'
              : 'Sign in with Email, Gmail, Facebook, or Instagram — book pickups in 60 seconds and track every wash live.'}
          </p>

          <div className="space-y-3 pt-2">
            {(role === 'admin'
              ? [
                  'One-click order status pipeline updates',
                  'Real-time revenue charts & Email Logs',
                  'Full services, promo codes & customer CRUD',
                ]
              : [
                  'Sign in with Gmail, Facebook, or Instagram',
                  'Live 7-stage wash & fold tracking timeline',
                  'Welcome & order thank-you email alerts',
                ]
            ).map((feat) => (
              <div key={feat} className="flex items-center gap-3 text-sm text-cyan-50/90">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                {feat}
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between text-xs text-slate-400">
          <span>Roadside Laundry MERN Platform</span>
          <span>Encrypted JWT Auth</span>
        </div>
      </div>

      {/* Right Auth Form Panel */}
      <div className="lg:col-span-7 flex flex-col justify-center px-6 sm:px-12 py-10">
        <div className="w-full max-w-md mx-auto">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-cyan-600 dark:text-slate-400 dark:hover:text-cyan-300 mb-6 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" /> Back to home
          </Link>

          <div className="mb-6">
            <h1 className="font-display font-extrabold text-3xl text-slate-900 dark:text-white tracking-tight">
              {role === 'admin'
                ? 'Admin Sign In'
                : mode === 'register'
                ? 'Create your account'
                : 'Welcome back'}
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5">
              {role === 'admin'
                ? 'Access the Roadside Laundry operations console.'
                : mode === 'register'
                ? 'Start booking effortless laundry pickups today.'
                : 'Sign in to schedule pickups and track live orders.'}
            </p>
          </div>

          {/* Animated Role Switcher */}
          <div className="grid grid-cols-2 p-1.5 rounded-2xl bg-slate-200/70 dark:bg-slate-800/80 mb-5">
            {[
              { id: 'user', label: 'Customer', icon: User },
              { id: 'admin', label: 'Admin', icon: ShieldCheck },
            ].map((item) => {
              const active = role === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleRoleSwitch(item.id)}
                  className={`relative flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold transition-all cursor-pointer ${
                    active
                      ? 'text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="rolePill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className={`absolute inset-0 rounded-xl shadow-md ${
                        item.id === 'admin'
                          ? 'bg-gradient-to-r from-indigo-600 to-violet-600'
                          : 'bg-gradient-to-r from-cyan-600 to-teal-600'
                      }`}
                    />
                  )}
                  <item.icon className="w-4 h-4 relative z-10" />
                  <span className="relative z-10">{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Form Card */}
          <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl shadow-slate-200/50 dark:shadow-none p-6 sm:p-7 space-y-4">
            {/* Social Login Buttons (Customer) */}
            {role === 'user' && (
              <>
                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => setSocialModal('google')}
                    className={`w-full flex items-center justify-center gap-2.5 py-2.5 px-4 rounded-xl text-sm font-semibold transition-all active:scale-[0.98] cursor-pointer ${SOCIAL_META.google.buttonClass}`}
                  >
                    <GoogleLogo />
                    Continue with Google (Gmail)
                  </button>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setSocialModal('facebook')}
                      className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-sm font-semibold transition-all active:scale-[0.98] cursor-pointer ${SOCIAL_META.facebook.buttonClass}`}
                    >
                      <FacebookLogo />
                      Facebook
                    </button>
                    <button
                      type="button"
                      onClick={() => setSocialModal('instagram')}
                      className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-sm font-semibold transition-all active:scale-[0.98] cursor-pointer ${SOCIAL_META.instagram.buttonClass}`}
                    >
                      <InstagramLogo />
                      Instagram
                    </button>
                  </div>
                </div>

                <div className="relative flex items-center py-1">
                  <div className="flex-grow border-t border-slate-200 dark:border-slate-700" />
                  <span className="shrink-0 mx-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Or with email
                  </span>
                  <div className="flex-grow border-t border-slate-200 dark:border-slate-700" />
                </div>
              </>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <AnimatePresence mode="wait">
                {mode === 'register' && role === 'user' && (
                  <motion.div
                    key="reg-fields"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="space-y-4 overflow-hidden"
                  >
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                        Full Name
                      </label>
                      <div className="relative">
                        <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          required
                          placeholder="Alex Morgan"
                          value={form.name}
                          onChange={(e) => setForm({ ...form, name: e.target.value })}
                          className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500/40 focus:border-cyan-500 transition"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                        Phone Number
                      </label>
                      <div className="relative">
                        <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="tel"
                          placeholder="+1 (555) 123-4567"
                          value={form.phone}
                          onChange={(e) => setForm({ ...form, phone: e.target.value })}
                          className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500/40 focus:border-cyan-500 transition"
                        />
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    placeholder={role === 'admin' ? 'admin@freshfold.com' : 'you@gmail.com'}
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500/40 focus:border-cyan-500 transition"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPass ? 'text' : 'password'}
                    required
                    minLength={6}
                    placeholder="••••••••"
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    className="w-full pl-10 pr-11 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500/40 focus:border-cyan-500 transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  >
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <InteractiveButton
                type="submit"
                variant={role === 'admin' ? 'indigo' : 'primary'}
                size="lg"
                className="w-full mt-2"
                loading={submitting}
                iconRight={ArrowRight}
              >
                {role === 'admin'
                  ? 'Sign In to Admin Console'
                  : mode === 'register'
                  ? 'Create Account (+50 pts)'
                  : 'Sign In to Roadside Laundry'}
              </InteractiveButton>

              {role === 'user' && (
                <p className="text-center text-sm text-slate-500 dark:text-slate-400 pt-1">
                  {mode === 'register' ? 'Already have an account?' : "Don't have an account?"}{' '}
                  <button
                    type="button"
                    onClick={() => setMode(mode === 'register' ? 'login' : 'register')}
                    className="font-bold text-cyan-600 dark:text-cyan-400 hover:underline cursor-pointer"
                  >
                    {mode === 'register' ? 'Sign In' : 'Sign Up Free'}
                  </button>
                </p>
              )}
            </form>
          </div>

          {/* One-Click Demo Login Panel */}
          <div className="mt-5 rounded-2xl border border-dashed border-cyan-400/60 bg-cyan-50/70 dark:bg-cyan-500/5 p-4">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-cyan-800 dark:text-cyan-300 mb-3">
              <Zap className="w-3.5 h-3.5" /> Instant One-Click Demo Access
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <InteractiveButton
                variant="secondary"
                size="sm"
                icon={User}
                loading={submitting}
                onClick={() => handleQuickDemo('user')}
              >
                Demo Customer
              </InteractiveButton>
              <InteractiveButton
                variant="secondary"
                size="sm"
                icon={ShieldCheck}
                loading={submitting}
                onClick={() => handleQuickDemo('admin')}
              >
                Demo Admin
              </InteractiveButton>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2.5 text-center">
              Customer: <code className="font-mono">maya@freshfold.com</code> / <code className="font-mono">user123</code> &bull; Admin: <code className="font-mono">admin@freshfold.com</code> / <code className="font-mono">admin123</code>
            </p>
          </div>
        </div>
      </div>

      {/* Social OAuth Modal */}
      <Modal
        open={Boolean(socialModal)}
        onClose={() => setSocialModal(null)}
        title={activeSocial ? `Continue with ${activeSocial.label}` : ''}
        subtitle="Creates or signs into your Roadside Laundry account in MongoDB Atlas."
      >
        {activeSocial && (
          <form onSubmit={handleSocialSubmit} className="space-y-4">
            <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-xs text-amber-800 dark:text-amber-200 leading-relaxed">
              <strong>Demo OAuth mode:</strong> Live {activeSocial.label} redirect keys aren&apos;t added to{' '}
              <code className="font-mono">server/.env</code> yet. Enter your details below to sign in right away — the user is saved directly in MongoDB Atlas with{' '}
              <code className="font-mono">authProvider: &quot;{socialModal}&quot;</code> and receives a Welcome Email.
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Full Name
              </label>
              <input
                type="text"
                required
                placeholder="Kumar Shanu"
                value={socialForm.name}
                onChange={(e) => setSocialForm({ ...socialForm, name: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                {activeSocial.label} Email
              </label>
              <input
                type="email"
                required
                placeholder={activeSocial.placeholder}
                value={socialForm.email}
                onChange={(e) => setSocialForm({ ...socialForm, email: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <InteractiveButton variant="ghost" onClick={() => setSocialModal(null)}>
                Cancel
              </InteractiveButton>
              <InteractiveButton
                type="submit"
                variant="primary"
                loading={socialLoading}
                iconRight={ArrowRight}
              >
                Continue with {activeSocial.label}
              </InteractiveButton>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
