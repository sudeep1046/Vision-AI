// hooks/useUsageLimits.ts
import { useState, useEffect } from 'react';
import {
  doc, onSnapshot
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { UserService } from '../lib/userService';

export const DAILY_FREE_LIMIT_MINUTES = 30;
export const DAILY_PRO_LIMIT_MINUTES  = 1440; // 24 hours

export interface UsageData {
  minutesUsedToday: number;
  totalSessions:    number;
  plan:             'free' | 'pro';
  lastReset:        string; 
}

export function useUsageLimits(uid: string | null) {
  const [usage,    setUsage]    = useState<UsageData | null>(null);
  const [loading,  setLoading]  = useState(true);
  const [canStart, setCanStart] = useState(true);

  useEffect(() => {
    if (!uid) { setUsage(null); setLoading(false); return; }

    const ref = doc(db, 'users', uid);
    
    // Ensure user record exists first (idempotent)
    UserService.ensureUserDoc(uid, null, null);

    const unsub = onSnapshot(ref, (snap) => {
      if (!snap.exists()) return;
      
      const data = snap.data() as UsageData;
      setUsage(data);
      
      const limit = data.plan === 'pro' ? DAILY_PRO_LIMIT_MINUTES : DAILY_FREE_LIMIT_MINUTES;
      setCanStart(data.minutesUsedToday < limit);
      setLoading(false);
    }, (err) => {
      console.error("[useUsageLimits] Listener error:", err);
      setLoading(false);
    });

    return unsub;
  }, [uid]);

  const recordSessionMinute = async (): Promise<boolean> => {
    if (!uid) return false;
    return await UserService.recordMinute(uid);
  };

  const recordSessionStart = async () => {
    if (!uid) return;
    await UserService.recordSessionStart(uid);
  };

  const minutesRemaining = () => {
    if (!usage) return 0;
    const limit = (usage.plan === 'pro') ? DAILY_PRO_LIMIT_MINUTES : DAILY_FREE_LIMIT_MINUTES;
    return Math.max(0, limit - usage.minutesUsedToday);
  };

  return { usage, loading, canStart, minutesRemaining, recordSessionMinute, recordSessionStart };
}
