import React, { useState, useEffect } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { auth } from './lib/firebase';
import Auth from './components/Auth';
import Dashboard from './components/Dashboard';
import LandingPage from './components/LandingPage';

type Screen = 'landing' | 'auth' | 'dashboard';

import { UserService } from './lib/userService';

const App: React.FC = () => {
  const [screen,   setScreen]   = useState<Screen>('landing');
  const [fireUser, setFireUser] = useState<User | null>(null);
  const [loading,  setLoading]  = useState(true);

  // Persistence side-effect
  useEffect(() => {
    if (fireUser && screen === 'dashboard') {
      localStorage.setItem(`visionai_screen_${fireUser.uid}`, screen);
    }
  }, [screen, fireUser]);

  // Listen for Firebase auth state (Stable)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setFireUser(u);
      if (u) {
        // Sync user doc in background
        UserService.ensureUserDoc(u.uid, u.email, u.displayName).catch(e => console.warn('[App] Sync fail:', e));
        setScreen('dashboard');
      } else {
        setScreen('landing');
      }
      setLoading(false);
    });
    return unsub;
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0A0A0F] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-white/10 border-t-white/60 rounded-full animate-spin" />
      </div>
    );
  }

  const user = fireUser ? {
    displayName: fireUser.displayName,
    email:       fireUser.email,
    photoURL:    fireUser.photoURL,
    uid:         fireUser.uid,
  } : null;

  const handleSuccess = () => {
    // This is a direct fallback for the observer
    if (!fireUser) return;
    setScreen('dashboard');
  };

  if (screen === 'landing') {
    return <LandingPage user={user} onLaunch={() => setScreen('auth')} onDashboard={() => setScreen('dashboard')} />;
  }
  if (screen === 'auth') {
    return <Auth onBack={() => setScreen('landing')} onSuccess={handleSuccess} />;
  }
  if (screen === 'dashboard' && user) {
    return (
      <Dashboard user={user} onExit={() => setScreen('landing')} />
    );
  }

  // Fallback
  return <LandingPage user={user} onLaunch={() => setScreen('auth')} onDashboard={() => setScreen('dashboard')} />;
};

export default App;
