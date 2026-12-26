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
import { useLang, LANGUAGES } from '../context/LanguageContext';
import { api } from '../api';
import InteractiveButton from '../components/InteractiveButton';
import Modal from '../components/Modal';
import { useSeo } from '../utils/useSeo';

const GoogleLogo = () => (
  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#EA4335"
      d="M12 10.2v3.9h5.5c-.2 1.3-1.6 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.2.8 3.9 1.5l2.7-2.6C16.9 3.3 14.7 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12s4.3 9.6 9.6 9.6c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-1.6H12z"
    />
  </svg>
);

export default function AuthPage() {
  useSeo({
    title: 'Sign In — Roadside Laundry',
    description: 'Sign in with Google (Gmail) or email to schedule laundry pickups and track orders live.',
    robots: 'index, follow',
  });
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, login, register, socialLogin, refreshUser } = useAuth();
  const { lang, setLang, t } = useLang();

  const [role, setRole] = useState(params.get('role') === 'admin' ? 'admin' : 'user');
  const [mode, setMode] = useState(
    params.get('mode') === 'register' && params.get('role') !== 'admin' ? 'register' : 'login'
  );
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleLive, setGoogleLive] = useState(false);
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
  });

  // Fallback modal if Google OAuth keys aren't set
  const [googleModalOpen, setGoogleModalOpen] = useState(false);
  const [googleForm, setGoogleForm] = useState({ name: '', email: '' });
  const [googleLoading, setGoogleLoading] = useState(false);

  useEffect(() => {
    api
      .get('/auth/providers')
      .then(({ data }) => setGoogleLive(Boolean(data.google)))
      .catch(() => {});
  }, []);

  // Handle Google OAuth callback redirect (?token=... or ?oauth_error=...)
  useEffect(() => {
    const token = params.get('token');
    const oauthError = params.get('oauth_error');
    const isNew = params.get('new') === '1';

    if (oauthError) {
      toast.error(oauthError);
      setParams({}, { replace: true });
      return;
    }

    if (token) {
      localStorage.setItem('freshfold_token', token);
      refreshUser().then((hydrated) => {
        if (hydrated) {
          toast.success(
            isNew
              ? `Welcome to Roadside Laundry, ${hydrated.name}! (+50 bonus pts via Google)`
              : `Signed in with Google as ${hydrated.name}!`
          );
          navigate(hydrated.role === 'admin' ? '/admin' : '/dashboard', { replace: true });
        }
      });
    }
  }, [params, setParams, refreshUser, navigate]);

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

  const handleGoogleFallbackSubmit = async (e) => {
    e.preventDefault();
    setGoogleLoading(true);
    try {
      const res = await socialLogin({
        provider: 'google',
        email: googleForm.email,
        name: googleForm.name,
      });
      toast.success(
        res.isNew
          ? `Signed up with Google! Welcome ${res.user.name} (+50 pts)`
          : `Signed in with Google as ${res.user.name}!`
      );
      setGoogleModalOpen(false);
      setGoogleForm({ name: '', email: '' });
      navigate('/dashboard');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setGoogleLoading(false);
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
              : 'Sign in with Google (Gmail) or your email — book pickups in 60 seconds and track every wash live.'}
          </p>

          <div className="space-y-3 pt-2">
            {(role === 'admin'
              ? [
                  'One-click order status pipeline updates',
                  'Real-time revenue charts & Email Logs',
                  'Full services, promo codes & customer CRUD',
                ]
              : [
                  'One-tap verified Google (Gmail) Sign-In',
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
          <div className="flex items-center justify-between mb-6">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-cyan-600 dark:text-slate-400 dark:hover:text-cyan-300 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" /> Back to home
            </Link>
            <div className="inline-flex items-center p-0.5 rounded-xl bg-slate-200/70 dark:bg-slate-800">
              {LANGUAGES.map((l) => (
                <button
                  key={l.code}
                  type="button"
                  onClick={() => setLang(l.code)}
                  className={`px-2 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                    lang === l.code
                      ? 'bg-cyan-600 text-white shadow-sm'
                      : 'text-slate-500 dark:text-slate-300'
                  }`}
                >
                  {l.label}
                </button>
              ))}
            </div>
          </div>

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
            {/* Google Sign-In Button (Customer) */}
            {role === 'user' && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    if (googleLive) {
                      window.location.href = '/api/auth/google';
                    } else {
                      setGoogleModalOpen(true);
                    }
                  }}
                  className="w-full flex items-center justify-center gap-2.5 py-2.5 px-4 rounded-xl text-sm font-semibold bg-white dark:bg-slate-800 text-slate-800 dark:text-white border border-slate-200 dark:border-slate-700 hover:border-red-300 hover:shadow-md transition-all active:scale-[0.98] cursor-pointer"
                >
                  <GoogleLogo />
                  {t('authGoogle')}
                  {googleLive && (
                    <span className="ml-1 text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                      LIVE
                    </span>
                  )}
                </button>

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
                        {t('authPhoneLabel')}
                      </label>
                      <div className="flex items-center rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 overflow-hidden focus-within:ring-2 focus-within:ring-cyan-500/40">
                        <span className="px-3 py-2.5 text-xs font-bold text-slate-600 dark:text-slate-300 border-r border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/80">
                          🇮🇳 +91
                        </span>
                        <input
                          type="tel"
                          required
                          minLength={10}
                          placeholder="98765 43210"
                          value={form.phone}
                          onChange={(e) => setForm({ ...form, phone: e.target.value })}
                          className="flex-1 px-3 py-2.5 bg-transparent text-sm focus:outline-none"
                        />
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1">{t('authPhoneHint')}</p>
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

      {/* Fallback Google modal (only used if GOOGLE_CLIENT_ID is missing) */}
      <Modal
        open={googleModalOpen}
        onClose={() => setGoogleModalOpen(false)}
        title="Continue with Google (Gmail)"
        subtitle="Creates or signs into your Roadside Laundry account in MongoDB Atlas."
      >
        <form onSubmit={handleGoogleFallbackSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Full Name
            </label>
            <input
              type="text"
              required
              placeholder="Kumar Shanu"
              value={googleForm.name}
              onChange={(e) => setGoogleForm({ ...googleForm, name: e.target.value })}
              className="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Gmail Address
            </label>
            <input
              type="email"
              required
              placeholder="you@gmail.com"
              value={googleForm.email}
              onChange={(e) => setGoogleForm({ ...googleForm, email: e.target.value })}
              className="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <InteractiveButton variant="ghost" onClick={() => setGoogleModalOpen(false)}>
              Cancel
            </InteractiveButton>
            <InteractiveButton type="submit" variant="primary" loading={googleLoading} iconRight={ArrowRight}>
              Continue
            </InteractiveButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
