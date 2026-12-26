import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Sparkles, Moon, Sun, LogOut, LayoutDashboard, ShieldCheck, Menu, X } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLang, LANGUAGES } from '../context/LanguageContext';
import InteractiveButton from './InteractiveButton';

export default function Navbar() {
  const { user, isAdmin, logout, darkMode, toggleDarkMode } = useAuth();
  const { lang, setLang, t } = useLang();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isLanding = location.pathname === '/';

  const handleLogout = () => {
    logout();
    setMobileOpen(false);
    navigate('/');
  };

  return (
    <header
      className={`sticky top-0 z-40 border-b transition-colors duration-300 ${
        isLanding
          ? 'bg-white/85 dark:bg-slate-950/80 glass-card border-slate-200/70 dark:border-slate-800/80'
          : 'bg-white/95 dark:bg-slate-900/95 glass-card border-slate-200 dark:border-slate-800'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Brand */}
        <Link to="/" className="flex items-center gap-2.5 group shrink-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-500 via-teal-600 to-sky-700 flex items-center justify-center text-white shadow-md shadow-cyan-600/25 group-hover:scale-105 group-hover:rotate-3 transition-transform">
            <Sparkles className="w-5 h-5" />
          </div>
          <div className="flex flex-col leading-none">
            <span className="font-display font-extrabold text-lg tracking-tight text-slate-900 dark:text-white">
              Roadside<span className="text-cyan-600 dark:text-cyan-400"> Laundry</span>
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
              {t('brandSub')}
            </span>
          </div>
        </Link>

        {/* Desktop Nav */}
        {isLanding && (
          <nav className="hidden md:flex items-center gap-1 bg-slate-100/80 dark:bg-slate-800/70 p-1 rounded-full border border-slate-200/60 dark:border-slate-700/60">
            {[
              { label: t('navServices'), href: '#services' },
              { label: t('navHow'), href: '#how-it-works' },
              { label: t('navReviews'), href: '#reviews' },
              { label: t('navOffers'), href: '#offers' },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="px-3.5 py-1.5 rounded-full text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-cyan-700 dark:hover:text-cyan-300 hover:bg-white dark:hover:bg-slate-900 transition-all"
              >
                {item.label}
              </a>
            ))}
          </nav>
        )}

        {/* Actions */}
        <div className="hidden md:flex items-center gap-2">
          {/* Language Switcher (English / हिन्दी / भोजपुरी) */}
          <div
            className="inline-flex items-center p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            role="group"
            aria-label="Select Language"
          >
            {LANGUAGES.map((l) => (
              <button
                key={l.code}
                type="button"
                title={l.full}
                onClick={() => setLang(l.code)}
                className={`px-2 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                  lang === l.code
                    ? 'bg-cyan-600 text-white shadow-sm'
                    : 'text-slate-500 dark:text-slate-300 hover:text-cyan-700'
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>
          <button
            onClick={toggleDarkMode}
            title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            className="w-9 h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-amber-300 flex items-center justify-center hover:border-cyan-400 hover:scale-105 active:scale-95 transition-all cursor-pointer"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {user ? (
            <>
              <InteractiveButton
                variant={isAdmin ? 'indigo' : 'primary'}
                size="sm"
                icon={isAdmin ? ShieldCheck : LayoutDashboard}
                onClick={() => navigate(isAdmin ? '/admin' : '/dashboard')}
              >
                {isAdmin ? t('adminConsole') : t('myDashboard')}
              </InteractiveButton>

              <div className="flex items-center gap-2 pl-2 border-l border-slate-200 dark:border-slate-700">
                <div
                  className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold shadow-sm"
                  style={{ backgroundColor: user.avatarColor || '#0E7490' }}
                >
                  {user.name?.charAt(0).toUpperCase()}
                </div>
                <div className="hidden lg:flex flex-col leading-tight">
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                    {user.name}
                  </span>
                  <span className="text-[10px] font-medium uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
                    {user.role === 'admin' ? 'Administrator' : `${user.rewardPoints || 0} pts`}
                  </span>
                </div>
                <button
                  onClick={handleLogout}
                  title="Sign out"
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/15 transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            </>
          ) : (
            <>
              <InteractiveButton
                variant="secondary"
                size="sm"
                onClick={() => navigate('/login?role=admin')}
                icon={ShieldCheck}
              >
                {t('adminLogin')}
              </InteractiveButton>
              <InteractiveButton
                variant="primary"
                size="sm"
                onClick={() => navigate('/login')}
              >
                {t('signInBook')}
              </InteractiveButton>
            </>
          )}
        </div>

        {/* Mobile toggle */}
        <div className="flex md:hidden items-center gap-2">
          <button
            onClick={toggleDarkMode}
            className="w-9 h-9 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-amber-300"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            onClick={() => setMobileOpen((v) => !v)}
            className="w-9 h-9 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200"
          >
            {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-4 space-y-2.5 shadow-xl">
          <div className="flex items-center gap-1.5 pb-2 border-b border-slate-100 dark:border-slate-800">
            {LANGUAGES.map((l) => (
              <button
                key={l.code}
                type="button"
                onClick={() => setLang(l.code)}
                className={`flex-1 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                  lang === l.code
                    ? 'bg-cyan-600 text-white border-cyan-500'
                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {l.full}
              </button>
            ))}
          </div>
          {isLanding && (
            <div className="flex flex-col gap-1 pb-2 border-b border-slate-100 dark:border-slate-800">
              {['Services', 'How It Works', 'Reviews', 'Offers'].map((label) => (
                <a
                  key={label}
                  href={`#${label.toLowerCase().replace(/\s+/g, '-')}`}
                  onClick={() => setMobileOpen(false)}
                  className="px-3 py-2 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  {label}
                </a>
              ))}
            </div>
          )}
          {user ? (
            <div className="flex flex-col gap-2">
              <InteractiveButton
                variant={isAdmin ? 'indigo' : 'primary'}
                className="w-full"
                onClick={() => {
                  setMobileOpen(false);
                  navigate(isAdmin ? '/admin' : '/dashboard');
                }}
              >
                Open {isAdmin ? 'Admin Console' : 'Dashboard'}
              </InteractiveButton>
              <InteractiveButton variant="danger" className="w-full" icon={LogOut} onClick={handleLogout}>
                Sign Out
              </InteractiveButton>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <InteractiveButton
                variant="primary"
                className="w-full"
                onClick={() => {
                  setMobileOpen(false);
                  navigate('/login');
                }}
              >
                Customer Sign In
              </InteractiveButton>
              <InteractiveButton
                variant="secondary"
                className="w-full"
                icon={ShieldCheck}
                onClick={() => {
                  setMobileOpen(false);
                  navigate('/login?role=admin');
                }}
              >
                Admin Login
              </InteractiveButton>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
