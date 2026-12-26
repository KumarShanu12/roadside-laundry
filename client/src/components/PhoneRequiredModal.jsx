import { useState } from 'react';
import toast from 'react-hot-toast';
import { Phone, ArrowRight, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../context/LanguageContext';
import { api } from '../api';
import InteractiveButton from './InteractiveButton';

/**
 * Non-dismissible prompt shown to any signed-in customer who does not yet have
 * a 10-digit mobile / WhatsApp number saved (e.g. first-time Google sign-in).
 */
export default function PhoneRequiredModal() {
  const { user, setUser } = useAuth();
  const { t } = useLang();
  const [phone, setPhone] = useState('');
  const [saving, setSaving] = useState(false);

  const digitsOnAccount = String(user?.phone || '').replace(/\D/g, '');
  const needsPhone = user && user.role === 'user' && digitsOnAccount.length < 10;

  if (!needsPhone) return null;

  const handleSave = async (e) => {
    e.preventDefault();
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 10) {
      return toast.error('Please enter a valid 10-digit mobile / WhatsApp number.');
    }
    setSaving(true);
    try {
      const { data } = await api.patch('/auth/phone', { phone: digits });
      setUser(data.user);
      toast.success('Mobile / WhatsApp number saved! 🙏');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl p-6 sm:p-7 space-y-5">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 flex items-center justify-center shrink-0">
            <Phone className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white">
              {t('phoneModalTitle')}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
              {t('phoneModalSub')}
            </p>
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              {t('authPhoneLabel')}
            </label>
            <div className="flex items-center rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 overflow-hidden focus-within:ring-2 focus-within:ring-cyan-500/40">
              <span className="px-3 py-2.5 text-sm font-bold text-slate-600 dark:text-slate-300 border-r border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/80">
                🇮🇳 +91
              </span>
              <input
                type="tel"
                required
                autoFocus
                maxLength={12}
                placeholder="98765 43210"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="flex-1 px-3.5 py-2.5 bg-transparent text-sm font-medium focus:outline-none"
              />
            </div>
            <p className="text-[11px] text-slate-400 mt-1.5 flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
              {t('authPhoneHint')}
            </p>
          </div>

          <InteractiveButton
            type="submit"
            variant="primary"
            size="lg"
            className="w-full"
            loading={saving}
            iconRight={ArrowRight}
          >
            {t('phoneSaveBtn')}
          </InteractiveButton>
        </form>
      </div>
    </div>
  );
}
