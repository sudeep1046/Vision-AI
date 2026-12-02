// lib/userService.ts
import { 
  doc, updateDoc, setDoc, getDoc, increment, serverTimestamp 
} from 'firebase/firestore';
import { db } from './firebase';

export interface UserStats {
  minutesUsedToday: number;
  totalSessions:    number;
  plan:             'free' | 'pro';
  lastReset:        string;
  updatedAt?:       any;
}

/**
 * Production-grade User Service (Internal API)
 * Handles atomic updates, document creation, and state integrity.
 */
export const UserService = {
  /**
   * Refreshes or creates the user record with default stats.
   */
  async ensureUserDoc(uid: string, email: string | null, name: string | null) {
    try {
      const ref = doc(db, 'users', uid);
      const snap = await getDoc(ref);
      const today = new Date().toISOString().slice(0, 10);

      if (!snap.exists()) {
        await setDoc(ref, {
          email,
          displayName: name,
          createdAt:        serverTimestamp(),
          plan:             'free',
          minutesUsedToday: 0,
          totalSessions:    0,
          lastReset:        today,
          onboardingDone:   false
        });
      } else {
        const data = snap.data();
        if (data && data.lastReset !== today) {
          // Robust 24h reset: If day changed, clear minutes and update lastReset date
          await updateDoc(ref, { 
            minutesUsedToday: 0, 
            lastReset: today,
            updatedAt: serverTimestamp()
          });
        }
      }
    } catch (err) {
      console.warn('[UserService] Offline mode: bypass doc check', err);
    }
  },

  /**
   * Check if onboarding is complete for a user.
   */
  async isOnboardingDone(uid: string): Promise<boolean> {
    try {
      const snap = await getDoc(doc(db, 'users', uid));
      return snap.exists() && snap.data()?.onboardingDone === true;
    } catch (err) {
      console.warn("[UserService] onboarding check failed:", err);
      return true; // Default to true to not block the user if firestore is down
    }
  },

  /**
   * Mark onboarding as complete.
   */
  async completeOnboarding(uid: string) {
    const ref = doc(db, 'users', uid);
    await setDoc(ref, { onboardingDone: true, updatedAt: serverTimestamp() }, { merge: true });
    localStorage.setItem(`onboarding_${uid}`, 'true');
  },

  /**
   * Increment session count atomically.
   */
  async recordSessionStart(uid: string) {
    const ref = doc(db, 'users', uid);
    try {
      const today = new Date().toISOString().slice(0, 10);
      const snap = await getDoc(ref);
      
      // If day changed during session start, reset first
      if (snap.exists() && snap.data()?.lastReset !== today) {
        await updateDoc(ref, { 
          minutesUsedToday: 0, 
          lastReset: today,
          totalSessions: increment(1),
          updatedAt: serverTimestamp() 
        });
      } else {
        await setDoc(ref, { 
          totalSessions: increment(1),
          updatedAt: serverTimestamp() 
        }, { merge: true });
      }
    } catch (err) {
      console.error("[UserService] Failed to record session start:", err);
    }
  },

  /**
   * Increment minutes used atomically.
   */
  async recordMinute(uid: string) {
    const ref = doc(db, 'users', uid);
    try {
      const today = new Date().toISOString().slice(0, 10);
      const snap = await getDoc(ref);
      
      // If day changed during active session, reset first
      if (snap.exists() && snap.data()?.lastReset !== today) {
        await updateDoc(ref, { 
          minutesUsedToday: 1, // Start fresh for new day
          lastReset: today,
          updatedAt: serverTimestamp() 
        });
        return true; // Signal reset happened
      } else {
        await setDoc(ref, { 
          minutesUsedToday: increment(1),
          updatedAt: serverTimestamp()
        }, { merge: true });
        return false;
      }
    } catch (err) {
      console.error("[UserService] Failed to record minute:", err);
      return false;
    }
  },

  /**
   * Update plan status.
   */
  async updatePlan(uid: string, plan: 'free' | 'pro') {
    const ref = doc(db, 'users', uid);
    await updateDoc(ref, { plan, updatedAt: serverTimestamp() });
  }
};
