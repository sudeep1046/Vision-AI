// components/UserProfile.tsx
import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { signOut, updateProfile } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { User, LogOut, Crown, Clock, Zap, X, ChevronRight, Camera, Pencil, Check } from 'lucide-react';
import { UsageData, DAILY_FREE_LIMIT_MINUTES } from '../hooks/useUsageLimits';

interface UserProfileProps {
  user:    { displayName: string | null; email: string | null; photoURL: string | null; uid: string };
  usage:   UsageData | null;
  onClose: () => void;
}

export const UserProfile: React.FC<UserProfileProps> = ({ user, usage, onClose }) => {
  const [loggingOut,  setLoggingOut]  = useState(false);
  const [imgError,    setImgError]    = useState(false);

  // Display name editing
  const [editing,     setEditing]     = useState(false);
  const [nameInput,   setNameInput]   = useState(user.displayName ?? '');
  const [savingName,  setSavingName]  = useState(false);

  // Photo upload
  const [localPhoto,  setLocalPhoto]  = useState<string | null>(null);
  const [savingPhoto, setSavingPhoto] = useState(false);
  const fileRef  = useRef<HTMLInputElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);

  // Focus trap + Escape to close
  useEffect(() => {
    const el = modalRef.current;
    if (!el) return;

    const FOCUSABLE = 'a[href], button:not([disabled]), textarea, input:not([type="hidden"]), select, [tabindex]:not([tabindex="-1"])';

    // Focus the first interactive element when the modal opens
    const initial = el.querySelectorAll<HTMLElement>(FOCUSABLE);
    initial[0]?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { onClose(); return; }
      if (e.key !== 'Tab') return;

      // Re-query each time because edit-mode toggles change which elements are visible
      const els   = Array.from(el.querySelectorAll<HTMLElement>(FOCUSABLE));
      const first = els[0];
      const last  = els[els.length - 1];

      if (e.shiftKey) {
        if (document.activeElement === first) { e.preventDefault(); (last  as HTMLElement)?.focus(); }
      } else {
        if (document.activeElement === last)  { e.preventDefault(); (first as HTMLElement)?.focus(); }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  // Toast
  const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null);
  const showToast = (msg: string, ok: boolean) => {
    setToast({ msg, ok });
    setTimeout(() => setToast(null), 3000);
  };

  const handleSignOut = async () => {
    setLoggingOut(true);
    await signOut(auth);
  };

  const handleSaveName = async () => {
    if (!nameInput.trim()) return;
    setSavingName(true);
    try {
      const cu = auth.currentUser;
      if (cu) await updateProfile(cu, { displayName: nameInput.trim() });
      showToast('Name updated!', true);
      setEditing(false);
    } catch {
      showToast('Could not update name.', false);
    } finally {
      setSavingName(false);
    }
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSavingPhoto(true);
    const reader = new FileReader();
    reader.onload = async (ev) => {
      const dataUrl = ev.target?.result as string;
      setLocalPhoto(dataUrl);
      setImgError(false);
      try {
        const cu = auth.currentUser;
        if (cu) await updateProfile(cu, { photoURL: dataUrl });
        showToast('Photo updated!', true);
      } catch {
        showToast('Could not save photo.', false);
      } finally {
        setSavingPhoto(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const usedMin  = usage?.minutesUsedToday ?? 0;
  const limitMin = usage?.plan === 'pro' ? 999 : DAILY_FREE_LIMIT_MINUTES;
  const pct      = Math.min(100, (usedMin / limitMin) * 100);
  const isPro    = usage?.plan === 'pro';
  const proPending = true; // Set to true to show "Coming Soon" status
  const photoSrc = localPhoto ?? user.photoURL;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <motion.div
        ref={modalRef}
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        onClick={e => e.stopPropagation()}
        className="w-full max-w-sm bg-[#111118] border border-white/8 rounded-[2rem] overflow-hidden shadow-2xl"
      >
        {/* Header */}
        <div className="relative h-24 bg-gradient-to-br from-purple-900/60 to-pink-900/40">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_50%,rgba(168,85,247,0.2),transparent)]" />
          <button onClick={onClose} aria-label="Close profile" className="absolute top-4 right-4 text-white/40 hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Avatar with camera overlay */}
        <div className="px-6 -mt-10 mb-4">
          <div className="relative w-16 h-16 group">
            <div className="w-16 h-16 rounded-2xl overflow-hidden border-2 border-[#111118] shadow-xl bg-gradient-to-br from-purple-600 to-pink-500 flex items-center justify-center">
              {photoSrc && !imgError
                ? <img src={photoSrc} alt="avatar" className="w-full h-full object-cover" onError={() => setImgError(true)} />
                : <User className="w-8 h-8 text-white" />}
            </div>
            <button
              onClick={() => fileRef.current?.click()}
              disabled={savingPhoto}
              aria-label="Change profile photo"
              className="absolute inset-0 rounded-2xl bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer disabled:cursor-wait"
            >
              {savingPhoto
                ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                : <Camera className="w-5 h-5 text-white" />}
            </button>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handlePhotoChange} />
          </div>
        </div>

        <div className="px-6 pb-6">
          {/* Toast */}
          <AnimatePresence>
            {toast && (
              <motion.p
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className={`text-xs px-3 py-2 rounded-lg border mb-4 ${
                  toast.ok
                    ? 'text-green-400 bg-green-500/10 border-green-500/20'
                    : 'text-red-400 bg-red-500/10 border-red-500/20'
                }`}
              >
                {toast.msg}
              </motion.p>
            )}
          </AnimatePresence>

          {/* Name & plan badge */}
          <div className="flex items-start justify-between mb-6">
            <div className="flex-1 mr-3">
              {editing ? (
                <div className="flex items-center gap-2">
                  <input
                    autoFocus
                    value={nameInput}
                    onChange={e => setNameInput(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') handleSaveName();
                      if (e.key === 'Escape') { setEditing(false); setNameInput(user.displayName ?? ''); }
                    }}
                    className="flex-1 min-w-0 bg-white/5 border border-white/15 rounded-lg px-2.5 py-1.5 text-white text-sm focus:outline-none focus:border-purple-500/60 transition-all"
                  />
                  <button
                    onClick={handleSaveName}
                    disabled={savingName}
                    aria-label="Save display name"
                    className="shrink-0 text-green-400 hover:text-green-300 transition-colors disabled:opacity-50"
                  >
                    {savingName
                      ? <div className="w-3.5 h-3.5 border-2 border-green-400/30 border-t-green-400 rounded-full animate-spin" />
                      : <Check className="w-4 h-4" />}
                  </button>
                  <button
                    onClick={() => { setEditing(false); setNameInput(user.displayName ?? ''); }}
                    aria-label="Cancel editing name"
                    className="shrink-0 text-white/30 hover:text-white/60 transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 group/name">
                  <h3 className="text-white font-bold text-lg leading-tight">
                    {user.displayName ?? 'Anonymous User'}
                  </h3>
                  <button
                    onClick={() => { setEditing(true); setNameInput(user.displayName ?? ''); }}
                    aria-label="Edit display name"
                    className="text-white/20 hover:text-white/60 transition-colors opacity-0 group-hover/name:opacity-100"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
              <p className="text-white/40 text-sm mt-0.5">{user.email}</p>
            </div>
            <span className={`shrink-0 flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full
              ${isPro ? 'bg-gradient-to-r from-purple-600 to-pink-500 text-white' : 'bg-white/8 text-white/50'}`}>
              {isPro && <Crown className="w-3 h-3" />}
              {isPro ? 'Pro' : (proPending ? 'Pro coming soon' : 'Free')}
            </span>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 gap-3 mb-6">
            <div className="bg-white/5 rounded-2xl p-4 border border-white/5">
              <Zap className="w-4 h-4 text-[#00D1FF] mb-2" />
              <p className="text-white font-bold text-xl">{usage?.totalSessions ?? 0}</p>
              <p className="text-white/40 text-xs">Total Sessions</p>
            </div>
            <div className="bg-white/5 rounded-2xl p-4 border border-white/5">
              <Clock className="w-4 h-4 text-purple-400 mb-2" />
              <p className="text-white font-bold text-xl">{usedMin}m</p>
              <p className="text-white/40 text-xs">Used Today</p>
            </div>
          </div>

          {/* Usage bar */}
          {!isPro && (
            <div className="mb-6">
              <div className="flex justify-between items-center mb-2">
                <span className="text-white/40 text-xs">Daily Limit</span>
                <span className={`text-xs font-bold ${pct > 80 ? 'text-red-400' : 'text-white/60'}`}>
                  {usedMin}/{limitMin} min
                </span>
              </div>
              <div className="h-1.5 bg-white/8 rounded-full overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${pct}%` }}
                  transition={{ duration: 0.8, ease: 'easeOut' }}
                  className={`h-full rounded-full ${pct > 80 ? 'bg-red-500' : 'bg-gradient-to-r from-purple-500 to-pink-500'}`}
                />
              </div>
            </div>
          )}

          {/* Upgrade CTA */}
          {!isPro && (
            <div className="relative group">
              <button 
                disabled={proPending}
                className={`w-full flex items-center justify-between border rounded-2xl px-4 py-3 mb-4 transition-all
                  ${proPending 
                    ? 'bg-white/5 border-white/10 opacity-60 cursor-not-allowed' 
                    : 'bg-gradient-to-r from-purple-600/20 to-pink-600/20 border-purple-500/20 hover:from-purple-600/30 hover:to-pink-600/30'}`}
              >
                <div className="flex items-center gap-2">
                  <Crown className={`w-4 h-4 ${proPending ? 'text-white/40' : 'text-purple-400'}`} />
                  <span className="text-white/80 text-sm font-semibold">
                    {proPending ? 'Pro Plan: PR Pending' : 'Upgrade to Pro'}
                  </span>
                </div>
                {!proPending && <ChevronRight className="w-4 h-4 text-white/30 group-hover:text-white/60 transition-colors" />}
              </button>
              {proPending && (
                <div className="absolute -top-2 -right-1 bg-[#00D1FF] text-black text-[9px] font-black px-2 py-0.5 rounded-full rotate-12 shadow-lg tracking-tighter uppercase">
                  Coming Soon
                </div>
              )}
            </div>
          )}

          {/* Sign out */}
          <button
            onClick={handleSignOut}
            disabled={loggingOut}
            className="w-full flex items-center justify-center gap-2 bg-white/5 border border-white/8 rounded-2xl py-3 text-white/50 hover:text-red-400 hover:border-red-500/20 hover:bg-red-500/5 transition-all text-sm font-medium disabled:opacity-50"
          >
            {loggingOut
              ? <div className="w-4 h-4 border-2 border-white/20 border-t-white/60 rounded-full animate-spin" />
              : <LogOut className="w-4 h-4" />}
            Sign Out
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
};

export default UserProfile;
