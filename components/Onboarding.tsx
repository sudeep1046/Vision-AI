// components/Onboarding.tsx
import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Camera, Mic, MessageCircle, ArrowRight, CheckCircle } from 'lucide-react';
import { doc, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';

interface OnboardingProps {
  user:    { displayName: string | null; email: string | null; photoURL: string | null; uid: string };
  onDone:  () => void;
}

const steps = [
  {
    icon:  Camera,
    color: 'from-blue-500 to-cyan-400',
    glow:  'rgba(6,182,212,0.3)',
    title: 'Allow Camera Access',
    desc:  'VisionAI sees through your camera in real-time. Grant access when your browser asks — your video is never recorded or stored.',
    action: 'Allow Camera',
    check:  'Camera ready',
  },
  {
    icon:  Mic,
    color: 'from-purple-500 to-pink-400',
    glow:  'rgba(168,85,247,0.3)',
    title: 'Allow Microphone',
    desc:  'Speak naturally — VisionAI listens and responds with voice. Grant mic access when prompted.',
    action: 'Allow Microphone',
    check:  'Mic ready',
  },
  {
    icon:  MessageCircle,
    color: 'from-green-500 to-emerald-400',
    glow:  'rgba(16,185,129,0.3)',
    title: 'Say Hello',
    desc:  'Just speak naturally once connected. Try: "What do you see?" or "Describe what\'s in front of me." The AI responds in real-time.',
    action: 'Got it, Launch!',
    check:  "You're all set",
  },
];

export const Onboarding: React.FC<OnboardingProps> = ({ user, onDone }) => {
  const [step,     setStep]     = useState(0);
  const [checked,  setChecked]  = useState<boolean[]>([false, false, false]);
  const [leaving,  setLeaving]  = useState(false);

  const current = steps[step];
  const Icon    = current.icon;

  const handleAction = async () => {
    // Mark step as done
    setChecked(prev => { const n = [...prev]; n[step] = true; return n; });

    if (step < steps.length - 1) {
      setTimeout(() => setStep(s => s + 1), 400);
    } else {
      // Persist onboarding complete to Firestore
      setLeaving(true);
      try {
        await setDoc(doc(db, 'users', user.uid), { onboardingDone: true }, { merge: true });
      } catch (err) {
        console.error('Failed to update onboarding:', err);
      }
      setTimeout(onDone, 600);
    }
  };

  return (
    <div className="min-h-screen bg-[#0A0A0F] flex flex-col items-center justify-center p-6 relative overflow-hidden">
      {/* Background */}
      <div className="absolute inset-0 pointer-events-none">
        <motion.div
          animate={{ background: `radial-gradient(circle at 50% 40%, ${current.glow}, transparent 60%)` }}
          transition={{ duration: 0.8 }}
          className="absolute inset-0"
        />
      </div>

      {/* Step dots */}
      <div className="flex gap-2 mb-12 relative z-10">
        {steps.map((s, i) => (
          <motion.div key={s.title}
            animate={{ width: i === step ? 24 : 8, opacity: i <= step ? 1 : 0.3 }}
            className="h-2 rounded-full bg-white"
          />
        ))}
      </div>

      {/* Card */}
      <AnimatePresence mode="wait">
        <motion.div
          key={step}
          initial={{ opacity: 0, y: 30, scale: 0.96 }}
          animate={{ opacity: leaving ? 0 : 1, y: 0, scale: leaving ? 1.02 : 1 }}
          exit={{ opacity: 0, y: -20, scale: 0.96 }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
          className="relative z-10 w-full max-w-md"
        >
          <div className="bg-[#111118] border border-white/8 rounded-[2rem] p-10 text-center shadow-2xl">
            {/* Icon */}
            <div className="flex justify-center mb-8">
              <div className={`w-20 h-20 rounded-[1.5rem] bg-gradient-to-br ${current.color} flex items-center justify-center shadow-2xl`}>
                {checked[step]
                  ? <CheckCircle className="w-10 h-10 text-white" />
                  : <Icon className="w-10 h-10 text-white" />}
              </div>
            </div>

            <p className="text-white/30 text-xs font-bold uppercase tracking-[0.2em] mb-3">
              Step {step + 1} of {steps.length}
            </p>
            <h2 className="text-2xl font-bold text-white mb-4">{current.title}</h2>
            <p className="text-white/50 text-sm leading-relaxed mb-10 max-w-xs mx-auto">
              {current.desc}
            </p>

            <motion.button
              onClick={handleAction}
              whileTap={{ scale: 0.97 }}
              className={`w-full flex items-center justify-center gap-2 bg-gradient-to-r ${current.color}
                text-white py-4 rounded-2xl font-bold hover:shadow-xl transition-all group`}
            >
              {checked[step] ? <CheckCircle className="w-5 h-5" /> : null}
              {current.action}
              {!checked[step] && <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />}
            </motion.button>

            {step > 0 && (
              <button onClick={() => setStep(s => s - 1)} className="mt-4 text-white/25 hover:text-white/50 text-sm transition-colors">
                ← Back
              </button>
            )}
          </div>
        </motion.div>
      </AnimatePresence>

      {/* Skip */}
      <button onClick={onDone} className="mt-8 text-white/20 hover:text-white/40 text-xs transition-colors relative z-10">
        Skip tutorial
      </button>
    </div>
  );
};

export default Onboarding;
