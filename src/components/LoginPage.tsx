// v2
import React, { useEffect, useState } from 'react';
import { ArrowLeft, KeyRound, Mail, RefreshCw, ShieldAlert } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';

interface LoginPageProps {
  onBackToShop: () => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onBackToShop }) => {
  const { t, lang } = useLanguage();
  const { user, role, signIn, signOut, sendReset, resendVerification, refreshAuthRole } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [forgotMode, setForgotMode] = useState(false);

  useEffect(() => {
    if (!user || role !== 'unverified_admin') return;
    const onFocus = () => {
      void refreshAuthRole();
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [user, role, refreshAuthRole]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    if (!email.trim() || !password) {
      setErrorMsg(lang === 'ur' ? 'ای میل اور پاس ورڈ دونوں درج کریں۔' : 'Please enter both email and password.');
      return;
    }
    setBusy(true);
    try {
      await signIn(email, password);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('invalid-credential') || msg.includes('wrong-password') || msg.includes('user-not-found')) {
        setErrorMsg(lang === 'ur' ? 'ای میل یا پاس ورڈ غلط ہے۔' : 'Invalid email or password.');
      } else if (msg.includes('operation-not-allowed')) {
        setErrorMsg('Email/Password sign-in is not enabled yet in Firebase Authentication Console.');
      } else {
        setErrorMsg(msg || 'Sign-in failed.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    if (!email.trim()) {
      setErrorMsg(lang === 'ur' ? 'پہلے اپنا ای میل لکھیں۔' : 'Enter your email address first.');
      return;
    }
    setBusy(true);
    try {
      await sendReset(email);
      setInfoMsg(t.resetSent);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to send reset email.');
    } finally {
      setBusy(false);
    }
  };

  if (user && role === 'unverified_admin') {
    return (
      <div className="max-w-md mx-auto py-12 px-4">
        <div className="bg-white rounded-3xl border border-stone-200 p-6 sm:p-8 shadow-sm space-y-5">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-700 flex items-center justify-center">
            <Mail className="w-6 h-6" />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-extrabold text-[#1A201C]">Verify Admin Email</h1>
            <p className="text-sm text-[#5C665F]">
              {lang === 'ur' ? (
                <>
                  آپ <span className="font-semibold text-[#1A201C]">{user.email}</span> سے لاگ ان ہیں۔ سیکیورٹی کے لیے ایڈمن ای میل کی تصدیق ضروری ہے۔
                </>
              ) : (
                <>
                  Signed in as <span className="font-semibold text-[#1A201C]">{user.email}</span>. For security, Firestore
                  requires your admin email to be verified before accessing business records.
                </>
              )}
            </p>
          </div>
          {infoMsg && <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-[#15803d]">{infoMsg}</div>}
          {errorMsg && <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700">{errorMsg}</div>}
          <div className="space-y-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setErrorMsg(null);
                setBusy(true);
                try {
                  await resendVerification();
                  setInfoMsg(
                    lang === 'ur'
                      ? 'تصدیقی ای میل بھیج دی گئی ہے! ان باکس میں لنک کھول کر نیچے والا بٹن دبائیں۔'
                      : 'Verification email sent! Open the link in your inbox, then tap "I Verified — Continue".'
                  );
                } catch (err) {
                  setErrorMsg(err instanceof Error ? err.message : 'Could not send verification email.');
                } finally {
                  setBusy(false);
                }
              }}
              className="w-full min-h-[46px] rounded-xl bg-[#15803d] text-white text-sm font-semibold hover:bg-[#166534] transition disabled:opacity-60"
            >
              {lang === 'ur' ? 'تصدیقی ای میل بھیجیں' : 'Send Verification Email'}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setErrorMsg(null);
                setBusy(true);
                try {
                  await refreshAuthRole();
                } catch (err) {
                  setErrorMsg(err instanceof Error ? err.message : 'Could not refresh verification status.');
                } finally {
                  setBusy(false);
                }
              }}
              className="w-full min-h-[46px] rounded-xl border border-stone-300 bg-white text-sm font-semibold text-[#1A201C] flex items-center justify-center gap-2 hover:bg-stone-50 disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} />
              <span>{lang === 'ur' ? 'تصدیق ہو گئی — آگے بڑھیں' : 'I Verified — Continue'}</span>
            </button>
            <button
              type="button"
              onClick={signOut}
              className="w-full min-h-[40px] text-xs font-semibold text-[#5C665F] hover:text-[#1A201C]"
            >
              {t.signOut}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (user && role === 'unauthorized') {
    return (
      <div className="max-w-md mx-auto py-12 px-4">
        <div className="bg-white rounded-3xl border border-stone-200 p-6 sm:p-8 shadow-sm space-y-4 text-center">
          <ShieldAlert className="w-10 h-10 text-red-600 mx-auto" />
          <h1 className="text-xl font-bold text-[#1A201C]">
            {lang === 'ur' ? 'یہ اکاؤنٹ مجاز نہیں ہے' : 'Account Not Authorized'}
          </h1>
          <p className="text-sm text-[#5C665F]">
            <span className="font-semibold">{user.email}</span>{' '}
            {lang === 'ur'
              ? 'ایڈمن یا فعال رائیڈر کے طور پر رجسٹرڈ نہیں ہے۔'
              : 'is not registered as the admin or an active rider.'}
          </p>
          <button
            type="button"
            onClick={signOut}
            className="w-full min-h-[46px] rounded-xl bg-stone-900 text-white text-sm font-semibold"
          >
            {t.signOut}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto py-10 px-4">
      <button
        type="button"
        onClick={onBackToShop}
        className="inline-flex items-center gap-2 text-sm font-semibold text-[#5C665F] hover:text-[#1A201C] mb-5 min-h-[40px]"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>{t.backToShop}</span>
      </button>

      <div className="bg-white rounded-3xl border border-stone-200 p-6 sm:p-8 shadow-sm space-y-6">
        <div className="space-y-1.5">
          <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-[#15803d] flex items-center justify-center mb-3">
            <KeyRound className="w-5 h-5" />
          </div>
          <h1 className="text-2xl font-extrabold text-[#1A201C]">{t.loginTitle}</h1>
          <p className="text-sm text-[#5C665F]">{t.loginSubtitle}</p>
        </div>

        {forgotMode ? (
          <form onSubmit={handleForgot} className="space-y-4">
            <div>
              <label htmlFor="reset-email" className="block text-xs font-semibold text-[#5C665F] mb-1">
                {t.email}
              </label>
              <input
                id="reset-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full min-h-[46px] rounded-xl border border-stone-300 px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#15803d]"
              />
            </div>

            {errorMsg && <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700">{errorMsg}</div>}
            {infoMsg && <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-[#15803d]">{infoMsg}</div>}

            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-[48px] rounded-xl bg-[#15803d] text-white text-sm font-bold hover:bg-[#166534] transition disabled:opacity-60"
            >
              {lang === 'ur' ? 'ری سیٹ لنک بھیجیں' : 'Send Password Reset Email'}
            </button>

            <button
              type="button"
              onClick={() => {
                setForgotMode(false);
                setErrorMsg(null);
                setInfoMsg(null);
              }}
              className="w-full text-xs font-semibold text-[#5C665F] hover:text-[#1A201C] py-2"
            >
              {lang === 'ur' ? 'لاگ ان پر واپس جائیں' : 'Back to Sign In'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label htmlFor="staff-email" className="block text-xs font-semibold text-[#5C665F] mb-1">
                {t.email}
              </label>
              <input
                id="staff-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full min-h-[46px] rounded-xl border border-stone-300 px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#15803d]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="staff-password" className="text-xs font-semibold text-[#5C665F]">
                  {t.password}
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setForgotMode(true);
                    setErrorMsg(null);
                    setInfoMsg(null);
                  }}
                  className="text-xs font-semibold text-[#15803d] hover:underline"
                >
                  {t.forgotPassword}
                </button>
              </div>
              <input
                id="staff-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full min-h-[46px] rounded-xl border border-stone-300 px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#15803d]"
              />
            </div>

            {errorMsg && <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700">{errorMsg}</div>}

            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-[48px] rounded-xl bg-[#15803d] text-white text-sm font-bold hover:bg-[#166534] transition disabled:opacity-60"
            >
              {busy ? (lang === 'ur' ? 'لاگ ان ہو رہا ہے...' : 'Signing In...') : t.signIn}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
