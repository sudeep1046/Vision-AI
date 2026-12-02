// components/Auth.tsx
import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  signInWithPopup, createUserWithEmailAndPassword,
  signInWithEmailAndPassword, sendPasswordResetEmail,
  updateProfile,
} from 'firebase/auth';
import { doc, setDoc, serverTimestamp, getDoc } from 'firebase/firestore';
import { auth, googleProvider, db } from '../lib/firebase';
import { Zap, Eye, EyeOff, Mail, Lock, ArrowRight, X, User } from 'lucide-react';

type Mode = 'login' | 'register' | 'reset';

interface AuthProps { onSuccess?: () => void; onBack?: () => void; }

const GoogleIcon = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none">
    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
  </svg>
);

export const Auth: React.FC<AuthProps> = ({ onSuccess, onBack }) => {
  const [mode,        setMode]        = useState<Mode>('login');
  const [displayName, setDisplayName] = useState('');
  const [email,       setEmail]       = useState('');
  const [password,    setPassword]    = useState('');
  const [showPass,    setShowPass]    = useState(false);
  const [loading,     setLoading]     = useState(false);
  const [error,       setError]       = useState('');
  const [success,     setSuccess]     = useState('');
  const [emailTouched, setEmailTouched] = useState(false);
  const [passTouched,  setPassTouched]  = useState(false);

  const clearMessages = () => { setError(''); setSuccess(''); };

  const isValidEmail   = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  const showEmailHint  = emailTouched && email.length > 0 && !isValidEmail;
  const showPassHint   = mode === 'register' && passTouched && password.length > 0 && password.length < 8;

  const initUserDoc = async (uid: string, email: string | null, name: string | null) => {
    const ref = doc(db, 'users', uid);
    try {
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        await setDoc(ref, {
          email,
          displayName: name,
          createdAt: serverTimestamp(),
          plan: 'free',
          minutesUsedToday: 0,
          totalSessions: 0,
          lastReset: new Date().toISOString().slice(0, 10),
          onboardingDone: false
        }, { merge: true });
      }
    } catch (e) {
      console.error('Failed to init user doc:', e);
    }
  };

  const handleGoogle = async () => {
    setLoading(true); clearMessages();
    try {
      const result = await signInWithPopup(auth, googleProvider);
      // Non-blocking initialization to speed up transitions
      initUserDoc(result.user.uid, result.user.email, result.user.displayName);
      onSuccess?.();
    } catch (e: any) {
      console.error('Google Auth Error:', e);
      if (e.code === 'auth/popup-closed-by-user') {
        setError('Login cancelled. Please try again.');
      } else {
        setError('Google login failed. Please check your connection or try another method.');
      }
    } finally {
      // Small delay ensures screen change happens before we clear loading on a stale component
      setTimeout(() => setLoading(false), 500);
    }
  };

  const getFirebaseErrorMessage = (code: string, fallback: string) => {
    switch (code) {
      case 'auth/wrong-password': return 'Incorrect password.';
      case 'auth/user-not-found': return 'No account with that email.';
      case 'auth/email-already-in-use': return 'Email already registered.';
      case 'auth/weak-password': return 'Password must be 6+ characters.';
      default: return fallback.replace('Firebase: Error ', '');
    }
  };

  const handleEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password || (mode === 'register' && !displayName)) {
      setError('Please fill in all fields.');
      return;
    }
    setLoading(true); clearMessages();
    try {
      if (mode === 'register') {
        const result = await createUserWithEmailAndPassword(auth, email, password);
        await updateProfile(result.user, { displayName: displayName.trim() });
        initUserDoc(result.user.uid, email, displayName.trim()); // Now non-blocking
      } else {
        await signInWithEmailAndPassword(auth, email, password);
      }
      onSuccess?.();
    } catch (e: any) {
      setError(getFirebaseErrorMessage(e.code, e.message ?? 'Authentication failed.'));
    } finally { 
      setTimeout(() => setLoading(false), 500); 
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) { setError('Enter your email address.'); return; }
    setLoading(true); clearMessages();
    try {
      await sendPasswordResetEmail(auth, email);
      setSuccess('Reset email sent! Check your inbox.');
    } catch (e: any) {
      console.error('Password reset failed:', e);
      setError('Could not send reset email. Check the address.');
    } finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen bg-[#0A0A0F] flex items-center justify-center p-4 relative overflow-hidden">
      {/* Background glow */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-purple-900/20 rounded-full blur-[120px]" />
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-cyan-900/20 rounded-full blur-[120px]" />
      </div>

      {/* Animated edge ring on auth panel */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="relative w-full max-w-md"
      >
        {/* Card */}
        <div className="relative bg-[#111118] border border-white/8 rounded-[2rem] p-8 shadow-2xl backdrop-blur-xl overflow-hidden">
          {onBack && (
            <button
              onClick={onBack}
              className="absolute top-6 right-6 text-white/20 hover:text-white/40 transition-colors z-[60]"
              title="Close"
            >
              <X className="w-5 h-5" />
            </button>
          )}
          {/* Top accent line */}
          <div className="absolute top-0 left-8 right-8 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent" />

          {/* Logo */}
          <div className="flex items-center justify-center gap-2.5 mb-8">
            <div className="w-9 h-9 bg-gradient-to-br from-purple-600 to-pink-500 rounded-xl flex items-center justify-center shadow-lg shadow-purple-900/50">
              <Zap className="text-white w-5 h-5" fill="currentColor" />
            </div>
            <span className="text-xl font-bold text-white tracking-tight">VisionAI</span>
          </div>

          {/* Mode tabs */}
          {mode !== 'reset' && (
            <div className="flex bg-white/5 rounded-xl p-1 mb-7">
              {(['login', 'register'] as Mode[]).map(m => (
                <button
                  key={m}
                  onClick={() => { setMode(m); clearMessages(); }}
                  className={`flex-1 py-2 rounded-lg text-sm font-semibold transition-all duration-200
                    ${mode === m ? 'bg-white/10 text-white shadow-sm' : 'text-white/40 hover:text-white/70'}`}
                >
                  {m === 'login' ? 'Sign In' : 'Create Account'}
                </button>
              ))}
            </div>
          )}

          {mode === 'reset' && (
            <div className="flex items-center gap-2 mb-7">
              <button onClick={() => { setMode('login'); clearMessages(); }} aria-label="Go back to sign in" className="text-white/40 hover:text-white transition-colors">
                <X className="w-4 h-4" />
              </button>
              <h2 className="text-white font-semibold">Reset Password</h2>
            </div>
          )}

          {/* Google */}
          {mode !== 'reset' && (
            <>
              <button
                onClick={handleGoogle}
                disabled={loading}
                className="w-full flex items-center justify-center gap-3 bg-white text-gray-900 py-3 rounded-xl font-bold text-sm hover:scale-[1.01] active:scale-[0.99] transition-all shadow-xl shadow-white/5 mb-5 disabled:opacity-50 group"
              >
                {loading ? (
                  <div className="w-5 h-5 border-2 border-gray-300 border-t-gray-900 rounded-full animate-spin" />
                ) : (
                  <>
                    <GoogleIcon />
                    <span>Continue with Google</span>
                  </>
                )}
              </button>

              <div className="flex items-center gap-3 mb-5">
                <div className="flex-1 h-px bg-white/8" />
                <span className="text-white/25 text-xs font-medium">or</span>
                <div className="flex-1 h-px bg-white/8" />
              </div>
            </>
          )}

          {/* Form */}
          <form onSubmit={mode === 'reset' ? handleReset : handleEmail} className="space-y-4">
            {/* Display Name (Only for Register) */}
            {mode === 'register' && (
              <div className="relative">
                <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/25" />
                <input
                  type="text"
                  placeholder="Full name"
                  value={displayName}
                  onChange={e => setDisplayName(e.target.value)}
                  className="w-full bg-white/5 border border-white/8 rounded-xl py-3 pl-10 pr-4 text-sm text-white placeholder-white/25 focus:outline-none focus:border-purple-500/60 focus:bg-white/8 transition-all"
                />
              </div>
            )}

            {/* Email */}
            <div className="relative">
              <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/25" />
              <input
                type="email"
                placeholder="Email address"
                value={email}
                onChange={e => { setEmail(e.target.value); setEmailTouched(true); }}
                className="w-full bg-white/5 border border-white/8 rounded-xl py-3 pl-10 pr-4 text-sm text-white placeholder-white/25 focus:outline-none focus:border-purple-500/60 focus:bg-white/8 transition-all"
              />
              {showEmailHint && (
                <p className="text-red-400 text-xs mt-1.5 px-1">Please enter a valid email address.</p>
              )}
            </div>

            {/* Password */}
            {mode !== 'reset' && (
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/25" />
                <input
                  type={showPass ? 'text' : 'password'}
                  placeholder={mode === 'register' ? 'Create password (8+ chars)' : 'Password'}
                  value={password}
                  onChange={e => { setPassword(e.target.value); setPassTouched(true); }}
                  className="w-full bg-white/5 border border-white/8 rounded-xl py-3 pl-10 pr-10 text-sm text-white placeholder-white/25 focus:outline-none focus:border-purple-500/60 focus:bg-white/8 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPass(s => !s)}
                  aria-label="Toggle password visibility"
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-white/25 hover:text-white/60 transition-colors"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
                {showPassHint && (
                  <p className="text-red-400 text-xs mt-1.5 px-1">Password must be at least 8 characters.</p>
                )}
              </div>
            )}

            {/* Error / Success */}
            <AnimatePresence>
              {error && (
                <motion.div initial={{ opacity:0,y:-4 }} animate={{ opacity:1,y:0 }} exit={{ opacity:0 }}
                  className="bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3 text-red-400 text-[11px] leading-relaxed space-y-1">
                  <p className="font-semibold flex items-center gap-1.5">
                    <span className="text-sm">⚠️</span> {error}
                  </p>
                  {error.includes('closed') && (
                    <p className="opacity-70 pl-5">Tip: Try disabling ad-blockers or ensuring popups are allowed on localhost.</p>
                  )}
                </motion.div>
              )}
              {success && (
                <motion.div initial={{ opacity:0,y:-4 }} animate={{ opacity:1,y:0 }} exit={{ opacity:0 }}
                  className="text-green-400 text-xs bg-green-500/10 border border-green-500/20 rounded-lg px-3 py-2 space-y-2">
                  <p>{success}</p>
                  {mode === 'reset' && (
                    <button onClick={() => setMode('login')} className="text-white/60 hover:text-white font-semibold flex items-center gap-1">
                      Back to Sign In <ArrowRight className="w-3 h-3" />
                    </button>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-purple-600 to-pink-600 text-white py-3 rounded-xl font-semibold text-sm hover:shadow-lg hover:shadow-purple-900/40 transition-all disabled:opacity-50 group"
            >
              {loading ? (
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  {mode === 'login' && 'Sign In'}
                  {mode === 'register' && 'Create Account'}
                  {mode === 'reset' && 'Send Reset Email'}
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                </>
              )}
            </button>
          </form>

          {/* Forgot */}
          {mode === 'login' && (
            <p className="text-center mt-4">
              <button onClick={() => { setMode('reset'); clearMessages(); }}
                className="text-xs text-white/30 hover:text-purple-400 transition-colors">
                Forgot password?
              </button>
            </p>
          )}

          {/* Bottom note */}
          <p className="text-center text-white/20 text-[11px] mt-6 leading-relaxed">
            By continuing you agree to our Terms of Service<br />and Privacy Policy.
          </p>
        </div>
      </motion.div>
    </div>
  );
};

export default Auth;
