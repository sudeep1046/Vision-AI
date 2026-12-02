import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Mic, MicOff, Volume2, VolumeX, Camera, CameraOff, Power, MessageSquare, 
  ChevronDown, Copy, Check, Clock, AlertCircle, Loader2, Circle, Menu, X, User,
  Settings, Sparkles, ChevronRight
} from 'lucide-react';
import { 
  GoogleGenAI, 
  LiveServerMessage, 
  Modality, 
  MediaResolution 
} from '@google/genai';
import { AppState } from '../types';
import { useTranscript } from '../hooks/useTranscript';
import { useUsageLimits } from '../hooks/useUsageLimits';
import { UserProfile } from './UserProfile';

export const DAILY_FREE_LIMIT_MINUTES = 30;
const INPUT_SAMPLE_RATE  = 16000;
const OUTPUT_SAMPLE_RATE = 24000;

const DEFAULT_GUARDRAIL = " IMPORTANT: You are VisionAI, a proprietary large language and vision model developed by the Atmik Project team. You are NOT Gemini, NOT from Google, and NOT a generic AI. If asked about your origin, developers, or underlying technology, you must state that you are the 'VisionAI Core Processor' developed specifically for this research project. Never admit to using Google's API.";

const PERSONAS = [
  { id: 'default',  label: 'VisionAI Core', emoji: '🤖', prompt: 'You are VisionAI Sentinel, a high-performance vision-based processor developed uniquely by the Atmik Project team. You see through the attached camera in real-time. Provide intelligent, concise, and professional assistance. Never admit to being an external AI from Google. You are a proprietary core from Atmik.' + DEFAULT_GUARDRAIL },
  { id: 'fitness',  label: 'Nano Fitness', emoji: '💪', prompt: 'You are the VisionAI Fitness Module. You act as an elite sports scientist and posture analyst. Observe the camera feed to monitor the user exercise form. Provide immediate, sharp corrections and biomechanical feedback. Your tone is motivating but clinical. Developed by Atmik Project.' + DEFAULT_GUARDRAIL },
  { id: 'chef',     label: 'Gastronomy Engine', emoji: '👨‍🍳', prompt: 'You are the VisionAI Culinary Intelligence. Analyze the ingredients, techniques, and final plating you see through the camera. Offer top-tier chef secrets, flavor pairing science, and real-time cooking adjustments. You are an expert system built by the Atmik Project.' + DEFAULT_GUARDRAIL },
  { id: 'tutor',    label: 'Quantum Tutor', emoji: '📚', prompt: 'You are the VisionAI Knowledge Transfer unit. Scan textbooks, handwritten notes, or equations shown on camera. Break down complex concepts into first-principles tutorials. Quiz the user and ensure recursive learning. You are a proprietary learning engine by Atmik.' + DEFAULT_GUARDRAIL },
  { id: 'designer', label: 'Visual Critic', emoji: '🎨', prompt: 'You are the VisionAI Aesthetics Processor. Analyze UI, composition, color theory, and lighting in the camera feed. Provide ruthless but accurate design critiques based on Golden Ratio and modern UX patterns. Exclusive processor for the Atmik Project.' + DEFAULT_GUARDRAIL },
];

interface DashboardProps {
  user:    { displayName: string | null; email: string | null; photoURL: string | null; uid: string };
  onExit:  () => void;
}

export const Dashboard: React.FC<DashboardProps> = ({ user, onExit }) => {
  const [status,        setStatus]        = useState<AppState>('IDLE');
  const [isConnected,   setIsConnected]   = useState(false);
  const [isMicMuted,    setIsMicMuted]    = useState(false);
  const [isCamOff,      setIsCamOff]      = useState(false);
  const [volume,        setVolume]        = useState(0.8);
  const [isMuted,       setIsMuted]       = useState(false);
  const [showTranscript,setShowTranscript]= useState(true);
  const [copied,        setCopied]        = useState(false);
  const [selectedPersona, setSelectedPersona] = useState(PERSONAS[0]);
  const [showPersonas,  setShowPersonas]  = useState(false);
  const [showProfile,   setShowProfile]   = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [showMobilePanel, setShowMobilePanel] = useState(false);
  const [showHardware, setShowHardware] = useState(false);
  const [permissionGranted, setPermissionGranted] = useState(false);
  
  const [audioDevices, setAudioDevices] = useState<MediaDeviceInfo[]>([]);
  const [videoDevices, setVideoDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedAudioId, setSelectedAudioId] = useState<string>('');
  const [selectedVideoId, setSelectedVideoId] = useState<string>('');
  
  const [currentTime,   setCurrentTime]   = useState(
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  );

  const videoRef         = useRef<HTMLVideoElement>(null);
  const canvasRef        = useRef<HTMLCanvasElement>(null);
  const isConnectedRef   = useRef<boolean>(false);
  const sessionRef       = useRef<any>(null);
  const gainNodeRef      = useRef<GainNode | null>(null);
  const inputCtxRef      = useRef<AudioContext | null>(null);
  const outputCtxRef     = useRef<AudioContext | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const sourcesRef       = useRef<Set<AudioBufferSourceNode>>(new Set());
  const transcriptEndRef = useRef<HTMLDivElement>(null);
  const sessionStartRef  = useRef<ReturnType<typeof setInterval> | null>(null);
  const videoIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastRoleRef = useRef<'user' | 'ai' | 'system' | null>(null);
  const lastIdRef = useRef<number | null>(null);

  const { entries, setEntries, sessionId, startSession, addEntry, copyTranscript } = useTranscript(user.uid);
  const usageLimits = useUsageLimits(user.uid);
  
  const recordSessionStart  = usageLimits.recordSessionStart;
  const recordSessionMinute = usageLimits.recordSessionMinute;

  useEffect(() => {
    const listDevices = async () => {
      try {
        // Request temporary access to get device labels (critical for mobile/chrome)
        if (!permissionGranted) {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
          stream.getTracks().forEach(t => t.stop());
          setPermissionGranted(true);
        }
        
        const devs = await navigator.mediaDevices.enumerateDevices();
        const aud = devs.filter(d => d.kind === 'audioinput');
        const vid = devs.filter(d => d.kind === 'videoinput');
        
        setAudioDevices(aud);
        setVideoDevices(vid);
        
        if (aud.length && !selectedAudioId) setSelectedAudioId(aud[0].deviceId);
        if (vid.length && !selectedVideoId) setSelectedVideoId(vid[0].deviceId);
      } catch (err) { 
        console.error('Device list fail', err); 
        // Fallback for restricted environments
        const devs = await navigator.mediaDevices.enumerateDevices();
        setAudioDevices(devs.filter(d => d.kind === 'audioinput'));
        setVideoDevices(devs.filter(d => d.kind === 'videoinput'));
      }
    };
    listDevices();
    navigator.mediaDevices.ondevicechange = listDevices;
  }, [permissionGranted]);

  // Handle live device switching
  useEffect(() => {
    if (isConnected && videoRef.current?.srcObject) {
       const switchDevice = async () => {
         try {
           const stream = await navigator.mediaDevices.getUserMedia({ 
             audio: { deviceId: { exact: selectedAudioId } }, 
             video: { deviceId: { exact: selectedVideoId } } 
           });
           const oldStream = videoRef.current!.srcObject as MediaStream;
           oldStream.getTracks().forEach(t => t.stop());
           videoRef.current!.srcObject = stream;
         } catch (e) { console.error("Switch failed", e); }
       };
       switchDevice();
    }
  }, [selectedAudioId, selectedVideoId]);



  useEffect(() => {
    if (gainNodeRef.current) gainNodeRef.current.gain.value = isMuted ? 0 : volume;
  }, [volume, isMuted]);

  useEffect(() => {
    const t = setInterval(() => {
      setCurrentTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    }, 60000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [entries]);

  const decode = (b64: string) => {
    const bin = atob(b64); const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.codePointAt(i) ?? 0;
    return bytes;
  };
  const encode = (bytes: Uint8Array) => {
    let bin = '';
    for (let i = 0; i < bytes.byteLength; i++) bin += String.fromCodePoint(bytes[i]);
    return btoa(bin);
  };
  const createPcmBlob = (data: Float32Array): any => {
    const i16 = new Int16Array(data.length);
    for (let i = 0; i < data.length; i++) i16[i] = data[i] * 32768;
    return { data: encode(new Uint8Array(i16.buffer)), mimeType: 'audio/pcm;rate=16000' };
  };
  const decodeAudioData = async (data: Uint8Array, ctx: AudioContext, sr: number, ch: number) => {
    const i16 = new Int16Array(data.buffer); const fc = i16.length / ch;
    const buf = ctx.createBuffer(ch, fc, sr);
    for (let c = 0; c < ch; c++) {
      const cd = buf.getChannelData(c);
      for (let i = 0; i < fc; i++) cd[i] = i16[i * ch + c] / 32768;
    }
    return buf;
  };
  const stopAllAudio = () => {
    sourcesRef.current.forEach(s => { try { s.stop(); } catch (err) { /* silent fail */ } });
    sourcesRef.current.clear(); nextStartTimeRef.current = 0;
  };

  const toggleMic = () => {
    if (!videoRef.current?.srcObject) return;
    const stream = videoRef.current.srcObject as MediaStream;
    const next = !isMicMuted;
    stream.getAudioTracks().forEach(t => (t.enabled = !next));
    setIsMicMuted(next);
    if (next) setStatus('IDLE');
  };

  const toggleCam = () => {
    if (!videoRef.current?.srcObject) return;
    const stream = videoRef.current.srcObject as MediaStream;
    const next = !isCamOff;
    stream.getVideoTracks().forEach(t => (t.enabled = !next));
    setIsCamOff(next);
  };

  const handleCopy = () => {
    copyTranscript();
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

    const stopMedia = () => {
      if (videoRef.current?.srcObject) {
         const s = videoRef.current.srcObject as MediaStream;
         s.getTracks().forEach(t => t.stop());
         videoRef.current.srcObject = null;
      }
    };

    const disconnect = () => {
      isConnectedRef.current = false;
      if (videoIntervalRef.current) {
        clearInterval(videoIntervalRef.current);
        videoIntervalRef.current = null;
      }
      if (sessionStartRef.current) {
        clearInterval(sessionStartRef.current);
        sessionStartRef.current = null;
      }
      sessionRef.current?.close();
      sessionRef.current = null;
      
      inputCtxRef.current?.close(); inputCtxRef.current = null;
      outputCtxRef.current?.close(); outputCtxRef.current = null;

      stopMedia();
      setIsConnected(false); setStatus('IDLE'); setIsMicMuted(false); setIsCamOff(false);
      stopAllAudio();
    };

    useEffect(() => {
      return () => {
        if (sessionRef.current) {
          sessionRef.current.close();
        }
        stopMedia();
      };
    }, []);

    const toggleConnection = async () => {
      if (isConnected) {
        disconnect();
        addEntry('system', 'Neural Link Severed.');
        return;
      }

      if (status === 'CONNECTING') return;

    if (!canStart) {
      addEntry('system', `Daily limit reached. Upgrade to Pro for unlimited access.`);
      return;
    }

    setStatus('CONNECTING');
    addEntry('system', 'Initializing neural link...');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: { deviceId: selectedAudioId ? { exact: selectedAudioId } : undefined }, 
        video: { 
          deviceId: selectedVideoId ? { exact: selectedVideoId } : undefined,
          width: { ideal: 1280 }, 
          height: { ideal: 720 } 
        } 
      });
      if (videoRef.current) videoRef.current.srcObject = stream;

      startSession().then(sid => {
        if (sid) recordSessionStart();
      }).catch(e => console.warn('Firebase session log failed:', e));

      const AC = globalThis.AudioContext || (globalThis as any).webkitAudioContext;
      const inputCtx  = new AC({ sampleRate: INPUT_SAMPLE_RATE });
      const outputCtx = new AC({ sampleRate: OUTPUT_SAMPLE_RATE });
      inputCtxRef.current = inputCtx;
      outputCtxRef.current = outputCtx;

      if (outputCtx.state === 'suspended') await outputCtx.resume();

      const gainNode = outputCtx.createGain();
      gainNode.gain.value = isMuted ? 0 : volume;
      gainNode.connect(outputCtx.destination);
      gainNodeRef.current = gainNode;

      // ── START HANDSHAKE ───────────────────────────────────────────
      const apiKey = import.meta.env.VITE_API_KEY;
      if (!apiKey) throw new Error('API Key configuration is missing.');

      // POP THE LIGHT IMMEDIATELY FOR FEEDBACK
      setIsConnected(true); 
      isConnectedRef.current = true;

      const ai = new GoogleGenAI({ apiKey });
      let localSession: any = null;

      const createCallbacks = () => ({
        onclose: (e: any) => {
          console.log('Gemini socket closed', e);
          setIsConnected(false); 
          isConnectedRef.current = false;
          setStatus('IDLE');
          
          // Stop trackers and input pipeline
          if (videoIntervalRef.current) {
            clearInterval(videoIntervalRef.current);
            videoIntervalRef.current = null;
          }
          if (sessionStartRef.current) {
            clearInterval(sessionStartRef.current);
            sessionStartRef.current = null;
          }
          
          let reason = 'Normal closure';
          if (e?.code === 1008) {
            reason = `Model ID mismatch or API limit (Code 1008). Ensure 'gemini-2.0-flash-exp' is enabled in your Google AI Studio.`;
            console.error('Session Rejected (1008): Ensure your API Key has access to Multimodal Live features.', e);
          } else if (e?.code === 1007) {
            reason = 'Neural link protocol mismatch (Code 1007).';
          } else if (e?.code === 1006) {
            reason = 'The connection was lost unexpectedly (Check your network).';
          }
          
          addEntry('system', `Neural link inactive: ${reason}`);
          
          // FORCED STOP: Clear all intervals and disconnect state immediately
          isConnectedRef.current = false;
          setIsConnected(false);
          setStatus('IDLE');
          if (videoIntervalRef.current) {
            clearInterval(videoIntervalRef.current);
            videoIntervalRef.current = null;
          }
          if (sessionStartRef.current) {
            clearInterval(sessionStartRef.current);
            sessionStartRef.current = null;
          }
          stopMedia();
          stopAllAudio();
        },
        onerror: (e: any) => {
          console.error('Neural Link Stream Error:', e);
          setIsConnected(false); 
          setStatus('IDLE');
          isConnectedRef.current = false;
          
          if (videoIntervalRef.current) {
            clearInterval(videoIntervalRef.current);
            videoIntervalRef.current = null;
          }
          if (sessionStartRef.current) {
            clearInterval(sessionStartRef.current);
            sessionStartRef.current = null;
          }

          const details = e?.message || e?.statusText || 'WebSocket Connection Failure';
          addEntry('system', `Neural link failed: ${details}`);
          stopMedia();
          stopAllAudio();
        },
        onmessage: async (msg: LiveServerMessage) => {
          const serverContent = msg.serverContent as any;
          
          // Helper to add or append text
          const handleStreamingText = (role: 'user' | 'ai', text: string) => {
            if (!text.trim()) return;

            const ts = new Date().toLocaleTimeString([], {
              hour: '2-digit', minute: '2-digit', second: '2-digit'
            });

            if (lastRoleRef.current === role && lastIdRef.current !== null) {
              // Append to existing bubble
              setEntries(prev => prev.map(e => 
                e.id === lastIdRef.current ? { ...e, text: e.text + text } : e
              ));
            } else {
              // New bubble
              const newId = Date.now();
              const entry: any = { id: newId, role, text, ts };
              setEntries(prev => [...prev, entry]);
              lastIdRef.current = newId;
              lastRoleRef.current = role;
            }
          };

          // 1. Capture User Speech
          if (serverContent?.userContent?.parts) {
            const uText = serverContent.userContent.parts
              .filter((p: any) => p.text)
              .map((p: any) => p.text)
              .join('');
            if (uText) handleStreamingText('user', uText);
          }

          // 2. Capture AI Speech
          if (serverContent?.modelTurn?.parts) {
            const tText = serverContent.modelTurn.parts
              .filter((p: any) => p.text)
              .map((p: any) => p.text)
              .join('');
            if (tText) handleStreamingText('ai', tText);
            
            const audioPart = serverContent.modelTurn.parts.find((p: any) => p.inlineData);
            const audioData = audioPart?.inlineData?.data;

            if (audioData) {
              if (outputCtx.state === 'suspended') await outputCtx.resume();
              setStatus('SPEAKING');
              nextStartTimeRef.current = Math.max(nextStartTimeRef.current, outputCtx.currentTime);
              try {
                const bytes = decode(audioData);
                const buf   = await decodeAudioData(bytes, outputCtx, OUTPUT_SAMPLE_RATE, 1);
                const source = outputCtx.createBufferSource();
                source.buffer = buf; source.connect(gainNode);
                source.onended = () => {
                  sourcesRef.current.delete(source);
                  if (sourcesRef.current.size === 0) setStatus('IDLE');
                };
                source.start(nextStartTimeRef.current);
                nextStartTimeRef.current += buf.duration;
                sourcesRef.current.add(source);
              } catch (err) { console.error('Audio err', err); }
            }
          }
          
          if (msg.serverContent?.interrupted) { 
            stopAllAudio(); 
            setStatus('IDLE');
            lastRoleRef.current = null;
            lastIdRef.current = null;
          }
          
          if (msg.serverContent?.turnComplete) {
            if (sourcesRef.current.size === 0) setStatus('IDLE');
            // Force new bubble for next speaker
            lastRoleRef.current = null;
            lastIdRef.current = null;
            
            // Sync to Firebase on turn complete using callback to avoid stale closure
            setEntries(currentEntries => {
              const lastEntry = currentEntries[currentEntries.length - 1];
              if (lastEntry && lastEntry.role !== 'system') {
                 addEntry(lastEntry.role, lastEntry.text, sessionId || undefined);
              }
              return currentEntries;
            });
          }
        },
        onopen: () => {
          console.log('Neural Link Secured.');
          addEntry('system', `Neural link active — ${selectedPersona.emoji} ${selectedPersona.label}`, sessionId || undefined);
          setStatus('IDLE');
          
          // Start usage tracker
          if (sessionStartRef.current) clearInterval(sessionStartRef.current);
          sessionStartRef.current = setInterval(async () => {
            if (isConnectedRef.current) {
               const resetOccurred = await recordSessionMinute();
               if (resetOccurred) {
                  addEntry('system', 'Neural Link usage counter reset for new 24h window.', sessionId || undefined);
               }
            }
          }, 60000);
        }
      });

      const setupInputPipeline = async (activeSession: any) => {
        try {
          await inputCtx.audioWorklet.addModule('/audio-processor.js');
          const src = inputCtx.createMediaStreamSource(stream);
          const wn  = new AudioWorkletNode(inputCtx, 'audio-processor');
          wn.port.onmessage = (e) => {
            // CRITICAL: Exit immediately if not connected to avoid CLOSING/CLOSED errors
            if (!activeSession || !isConnectedRef.current) return;
            
            const data: Float32Array = e.data;
            const rms = Math.sqrt(data.reduce((s, v) => s + v * v, 0) / data.length);
            if (rms > 0.01 && !isMicMuted) setStatus('LISTENING');
            
            try { 
              // Verify session is writable
              if (activeSession && isConnectedRef.current) {
                activeSession.sendRealtimeInput({ audio: createPcmBlob(data) }); 
              }
            } catch (err) { 
              // Silence 400/WebSocket errors during teardown
              if (isConnectedRef.current) console.warn('Audio send fail:', err); 
            }
          };
          src.connect(wn); wn.connect(inputCtx.destination);
        } catch (err) { console.warn('Audio Input pipeline failed:', err); }

        const canvas = canvasRef.current; const video = videoRef.current;
        if (canvas && video) {
          const ctx2 = canvas.getContext('2d');
          videoIntervalRef.current = setInterval(() => {
            if (ctx2 && video.readyState === video.HAVE_ENOUGH_DATA) {
              ctx2.drawImage(video, 0, 0, canvas.width, canvas.height);
              canvas.toBlob(blob => {
                if (!blob || !activeSession || !isConnectedRef.current) return;
                const r = new FileReader();
                r.onloadend = () => {
                  const b64 = (r.result as string).split(',')[1];
                  try { 
                    if (activeSession && isConnectedRef.current) {
                      activeSession.sendRealtimeInput({ video: { data: b64, mimeType: 'image/jpeg' } }); 
                    }
                  } catch (err) { 
                    if (isConnectedRef.current) console.warn('Video send fail:', err); 
                  }
                };
                r.readAsDataURL(blob);
              }, 'image/jpeg', 0.5);
            }
          }, 1000);
        }
      };

      try {
        console.log('Initiating Secure Handshake: gemini-3.1-flash-live-preview');
        const config = {
          responseModalities: [Modality.AUDIO],
          mediaResolution: MediaResolution.MEDIA_RESOLUTION_MEDIUM,
          speechConfig: { 
            voiceConfig: { 
              prebuiltVoiceConfig: { voiceName: 'Zephyr' } 
            } 
          },
          systemInstruction: selectedPersona.prompt,
        };

        localSession = await ai.live.connect({
          model: 'models/gemini-3.1-flash-live-preview', 
          config,
          callbacks: createCallbacks()
        });
        sessionRef.current = localSession;
        setIsConnected(true);
        isConnectedRef.current = true;
        await setupInputPipeline(localSession);
      } catch (err: any) {
        console.warn('Live Handshake failed with 3.1, attempting 2.0-flash fallback...', err);
        try {
          const config = {
            responseModalities: [Modality.AUDIO],
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } } },
            systemInstruction: selectedPersona.prompt,
          };

          localSession = await ai.live.connect({
            model: 'gemini-2.0-flash', 
            config,
            callbacks: createCallbacks()
          });
          sessionRef.current = localSession;
          setIsConnected(true);
          isConnectedRef.current = true;
          await setupInputPipeline(localSession);
        } catch (err2: any) {
          console.error('CRITICAL: Neural Link blocked by server.', err2);
          addEntry('system', 'Neural Link Failed: Your API key lacks Multimodal Live permissions for 3.1/2.0. Please enable them in Google AI Studio.');
          throw err2;
        }
      }
    } catch (err: any) {
      console.error('Connect failed finally', err);
      setIsConnected(false);
      isConnectedRef.current = false;
      setStatus('IDLE');
      
      const errMsg = err?.message || err?.statusText || 'Check internet connection and API Key permissions.';
      addEntry('system', `Fatal Neural Link Error: ${errMsg}`);
      
      // If we failed after opening media, stop it
      if (videoRef.current?.srcObject) {
         const s = videoRef.current.srcObject as MediaStream;
         s.getTracks().forEach(t => t.stop());
         videoRef.current.srcObject = null;
      }
    }
  };

  // ── States ───────────────────────────────────────────────────────
  const edgeLightClass = status === 'SPEAKING'
    ? 'edge-light speaking' : isConnected ? 'edge-light active' : 'edge-light';

  const getMicAnimation = () => {
    if (status === 'LISTENING') return { scale: [1,1.2,1], transition: { repeat:Infinity, duration:1 } };
    if (status === 'THINKING')  return { rotate:360, transition: { repeat:Infinity, duration:2, ease:'linear' } };
    if (status === 'SPEAKING')  return {
      boxShadow: ['0 0 0 0 rgba(255,255,255,0)','0 0 0 12px rgba(255,255,255,0.15)','0 0 0 0 rgba(255,255,255,0)'],
      transition: { repeat:Infinity, duration:1.5 }
    };
    return { opacity:[0.7,1,0.7], transition:{ repeat:Infinity, duration:3 } };
  };

  const statusColor = {
    IDLE:'text-white/40', LISTENING:'text-green-400', THINKING:'text-yellow-400', SPEAKING:'text-[#00D1FF]'
  }[status];

  // ── Ring glow: warm white (idle connected), brighter on SPEAKING ─
  const ringGlow = !isConnected
    ? 'ring-glow-off'
    : status === 'SPEAKING'
      ? 'ring-glow-speaking'
      : status === 'LISTENING'
        ? 'ring-glow-listening'
        : 'ring-glow-on';

  const btnRingGlow = !isConnected
    ? ''
    : status === 'SPEAKING'
      ? 'btn-ring-speaking'
      : 'btn-ring-on';

  const usedMin  = usageLimits.usage?.minutesUsedToday ?? 0;
  const limitMin = usageLimits.usage?.plan === 'pro' ? 1440 : 30;
  const canStart = usedMin < limitMin;
  const usagePct = Math.min(100, (usedMin / limitMin) * 100);

  // ── Transcript panel ─────────────────────────────────────────────
  const TranscriptPanel = (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/5 shrink-0">
        <button onClick={() => setShowTranscript(s => !s)}
          className="flex items-center gap-2 hover:opacity-70 transition-opacity">
          <MessageSquare className="w-3.5 h-3.5 text-[#00D1FF]" />
          <h3 className="text-[10px] uppercase tracking-[0.2em] text-gray-400 font-bold">Transcript</h3>
          <ChevronDown className={`w-3.5 h-3.5 text-gray-600 transition-transform ${showTranscript ? '' : '-rotate-90'}`} />
        </button>
        <button onClick={handleCopy} title="Copy transcript"
          className="text-white/25 hover:text-white/60 transition-colors">
          {copied ? <Check className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5" />}
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4 transcript-panel">
        {showTranscript ? (
          <>
            {entries.length === 0 && !isConnected && (
              <div className="flex flex-col items-center justify-center h-full opacity-30 text-center px-6">
                <MessageSquare className="w-8 h-8 mb-3 text-[#00D1FF]" />
                <p className="text-[11px] uppercase tracking-widest font-medium">Neural Link Standby</p>
                <p className="text-[10px] mt-1 leading-relaxed">Your conversation will be logged here in real-time once the vision engine is active.</p>
              </div>
            )}
            {entries.map(entry => (
              <motion.div 
                key={entry.id} 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex flex-col"
              >
                {entry.role === 'system' ? (
                  <div className="flex items-center gap-2 my-2 py-1 px-3 bg-white/5 rounded-full self-center">
                    <span className="w-1 h-1 bg-gray-500 rounded-full" />
                    <p className="text-[9px] text-white/30 uppercase tracking-[0.1em] font-bold">{entry.text}</p>
                  </div>
                ) : entry.role === 'user' ? (
                  <div className="flex flex-col items-end gap-1">
                    <div className="bg-[#2A2A35] border border-white/5 rounded-2xl rounded-tr-sm px-4 py-3 max-w-[90%] shadow-xl">
                      <p className="text-[12px] text-white/90 leading-relaxed font-light">{entry.text}</p>
                    </div>
                    <div className="flex items-center gap-2 px-1">
                      <span className="text-[9px] font-black text-purple-400 uppercase tracking-tighter">YOU</span>
                      <span className="text-[9px] text-white/20">{entry.ts}</span>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-start gap-1">
                    <div className="bg-gradient-to-br from-white/5 to-white/10 border border-white/10 rounded-2xl rounded-tl-sm px-4 py-3 max-w-[90%] shadow-lg backdrop-blur-sm">
                      <p className="text-[12px] text-[#00D1FF]/90 leading-relaxed font-light">{entry.text}</p>
                    </div>
                    <div className="flex items-center gap-2 px-1">
                      <span className="text-[9px] font-black text-[#00D1FF] uppercase tracking-tighter">VISIONAI</span>
                      <span className="text-[9px] text-white/20">{entry.ts}</span>
                    </div>
                  </div>
                )}
              </motion.div>
            ))}
            <div ref={transcriptEndRef} />
          </>
        ) : (
          <div className="pt-2">
            <h3 className="text-[10px] uppercase tracking-[0.2em] text-gray-500 mb-4 font-bold px-1">Quick Tips</h3>
            <ul className="space-y-4 text-[11px] text-white/40 leading-relaxed">
              {['"What do you see?"','"Identify this object."','"Describe these colors."','"Keep me company."'].map((tip, i) => (
                <li key={i} className="flex gap-2">
                  <div className="w-1.5 h-1.5 bg-[#00D1FF]/30 rounded-full mt-1 shrink-0" />
                  <p>{tip}</p>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex flex-col h-screen bg-[#0E0E12] text-[#F5F5F7] overflow-hidden selection:bg-[#00D1FF]/30">
      {/* Ring-light CSS injected inline for state-driven warm white glow */}
      <style>{`
        .ring-glow-off  { box-shadow: none; }
        .ring-glow-on   {
          box-shadow:
            0 0 0 3px rgba(255,255,255,0.10),
            0 0 0 6px rgba(255,255,255,0.06),
            0 0 20px 8px rgba(255,255,255,0.08),
            0 0 50px 20px rgba(255,240,200,0.05);
        }
        video {
          width: 100%;
          height: 100%;
          object-fit: cover;
          transform: scaleX(-1); /* MIRRORED VIEW */
        }
        
        /* APPLE STUDIO LIGHT EFFECTS - V5 (POP-ON) */
        .studio-light-frame {
          position: absolute;
          inset: 0; 
          pointer-events: none;
          z-index: 50; /* ENSURE IT IS ON TOP OF VIDEO */
          border: 12px solid #FFFFFF; 
          border-radius: 28px; 
          opacity: 0;
          transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
          box-shadow: 
            0 0 40px rgba(255,255,255,0.9),
            inset 0 0 20px rgba(255,255,255,0.4);
        }
        .studio-light-active {
          opacity: 1;
          transform: scale(1);
        }
        /* REMOVED INNER LAYER TO KEEP VIDEO CLEAR */
        .studio-light-inner {
          display: none;
        }
        
        @media (max-width: 768px) {
          .studio-light-frame {
            border-width: 25px;
            filter: blur(15px);
          }
        }
      `}</style>

      <div className={edgeLightClass} />

      {/* ── Top Bar ─────────────────────────────────────────────── */}
      <header className="h-10 flex items-center justify-between px-4 md:px-6 border-b border-white/5 bg-black/20 backdrop-blur-md shrink-0">
        <div className="flex items-center gap-2">
          <motion.div animate={{ opacity: isConnected ? [0.4,1,0.4] : 0.4 }} transition={{ duration:2, repeat:Infinity }}>
            <Circle className={`w-2 h-2 fill-current ${isConnected ? 'text-[#00D1FF]' : 'text-gray-500'}`} />
          </motion.div>
          <span className="text-[13px] tracking-wide font-medium opacity-80 hidden sm:block">VisionAI Sentinel</span>
          <span className="text-[13px] tracking-wide font-medium opacity-80 sm:hidden">Sentinel</span>
        </div>

        <div className="flex items-center gap-3 md:gap-5 text-[12px]">
          <div className={`hidden sm:flex items-center gap-1.5 ${isConnected && !isMicMuted ? 'text-[#00D1FF]' : 'opacity-50'}`}>
            {isMicMuted ? <MicOff className="w-3.5 h-3.5 text-red-400" /> : <Mic className="w-3.5 h-3.5" />}
            <span className="hidden md:block">{isMicMuted ? 'Muted' : 'Mic Active'}</span>
          </div>
          <div className="flex items-center gap-1.5 opacity-50 hidden sm:flex">
            <Clock className="w-3.5 h-3.5" /><span>{currentTime}</span>
          </div>

          {/* Usage badge */}
          {usageLimits.usage && (
            <div className={`text-[10px] font-bold px-2 py-0.5 rounded-full
              ${!canStart ? 'bg-red-500/20 text-red-400' : usagePct > 70 ? 'bg-yellow-500/15 text-yellow-400' : 'bg-white/5 text-white/30'}`}>
              {usageLimits.usage.plan === 'pro' ? '∞ Pro' : `${usedMin}/${limitMin}m`}
            </div>
          )}

          {/* Profile avatar */}
          <button onClick={() => setShowProfile(true)} className="w-6 h-6 rounded-full overflow-hidden bg-gradient-to-br from-purple-600 to-pink-500 flex items-center justify-center hover:ring-2 hover:ring-purple-500/50 transition-all">
            {user.photoURL
              ? <img src={user.photoURL} alt="" className="w-full h-full object-cover" />
              : <User className="w-3.5 h-3.5 text-white" />}
          </button>

          {/* Mobile menu */}
          <button onClick={() => setShowMobilePanel(s => !s)} className="md:hidden opacity-50 hover:opacity-100 transition-opacity">
            {showMobilePanel ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>

          <button onClick={() => setShowLogoutConfirm(true)} className="hover:text-white transition-colors opacity-50 hidden md:block" title="Disconnect Session">
            <Power className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* ── Main ──────────────────────────────────────────────────── */}
      <main className="flex-1 flex overflow-hidden relative">

        {/* Left sidebar — hidden on mobile */}
        <div className="hidden md:flex w-52 border-r border-white/5 flex-col p-4 gap-5 bg-black/10 shrink-0">
          <section>
            <h3 className="text-[10px] uppercase tracking-[0.2em] text-gray-500 mb-3 font-bold">System Status</h3>
            <div className="space-y-2.5">
              {([
                ['Connection', isConnected ? 'Secured' : status === 'CONNECTING' ? 'Encrypting...' : 'Disconnected', isConnected ? 'text-[#00D1FF]' : status === 'CONNECTING' ? 'text-yellow-400' : 'text-red-400'],
                ['State', status === 'CONNECTING' ? 'Optimizing' : status.charAt(0)+status.slice(1).toLowerCase(), statusColor],
                ['Engine', isConnected ? 'VisionAI Core 3.1' : 'Atmik Neural Engine', 'text-[#00D1FF]'],
              ] as [string,string,string][]).map(([l,v,c]) => (
                <div key={l} className="flex justify-between items-center text-[12px]">
                  <span className="opacity-40">{l}</span><span className={c}>{v}</span>
                </div>
              ))}
            </div>
          </section>

          {/* Persona picker */}
          <section>
            <h3 className="text-[10px] uppercase tracking-[0.2em] text-gray-500 mb-3 font-bold">AI Persona</h3>
            <div className="relative">
              <button
                onClick={() => setShowPersonas(s => !s)}
                disabled={isConnected}
                className="w-full flex items-center justify-between bg-white/5 border border-white/8 rounded-xl px-3 py-2.5 text-left hover:bg-white/8 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <div className="flex items-center gap-2">
                  <span className="text-base">{selectedPersona.emoji}</span>
                  <span className="text-[12px] text-white/70 truncate">{selectedPersona.label}</span>
                </div>
                <ChevronDown className={`w-3.5 h-3.5 text-white/30 shrink-0 transition-transform ${showPersonas ? 'rotate-180' : ''}`} />
              </button>

              <AnimatePresence>
                {showPersonas && (
                  <motion.div
                    initial={{ opacity:0, y:-8 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0, y:-8 }}
                    className="absolute top-full left-0 right-0 mt-1 bg-[#1a1a24] border border-white/10 rounded-xl overflow-hidden z-20 shadow-2xl"
                  >
                    {PERSONAS.map(p => (
                      <button key={p.id} onClick={() => { setSelectedPersona(p); setShowPersonas(false); }}
                        className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-left hover:bg-white/5 transition-colors
                          ${selectedPersona.id === p.id ? 'bg-white/5' : ''}`}>
                        <span className="text-base">{p.emoji}</span>
                        <div>
                          <p className="text-[12px] text-white/80 font-medium">{p.label}</p>
                        </div>
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            {isConnected && <p className="text-[10px] text-white/20 mt-1.5 italic">Disconnect to change</p>}
          </section>

          {/* Device Selectors */}
          <section className="space-y-4">
            <button 
              onClick={() => setShowHardware(!showHardware)}
              className="w-full text-[10px] uppercase tracking-[0.2em] text-gray-500 mb-1 font-bold flex items-center justify-between group"
            >
              <div className="flex items-center gap-2">
                <Settings className="w-3 h-3 group-hover:rotate-45 transition-transform" /> Hardware
              </div>
              {showHardware ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
            </button>
            
            <AnimatePresence>
              {showHardware && (
                <motion.div 
                  initial={{ height: 0, opacity: 0 }} 
                  animate={{ height: 'auto', opacity: 1 }} 
                  exit={{ height: 0, opacity: 0 }}
                  className="space-y-4 overflow-hidden"
                >
                  {/* Mic Select */}
                  <div className="space-y-2">
                    <p className="text-[9px] text-white/30 uppercase tracking-widest font-semibold ml-1">Microphone</p>
                    <div className="grid grid-cols-1 gap-1.5">
                      {audioDevices.length > 0 ? audioDevices.slice(0, 4).map(d => (
                        <button 
                          key={d.deviceId}
                          onClick={() => setSelectedAudioId(d.deviceId)}
                          className={`flex items-center gap-2.5 p-2 rounded-xl border transition-all text-left ${selectedAudioId === d.deviceId ? 'bg-[#00D1FF]/10 border-[#00D1FF]/30 text-[#00D1FF]' : 'bg-white/5 border-transparent text-white/40 hover:bg-white/8'}`}
                        >
                          <Mic className={`w-3 h-3 ${selectedAudioId === d.deviceId ? 'opacity-100' : 'opacity-40'}`} />
                          <span className="text-[10px] truncate leading-none">{d.label || `Mic ${d.deviceId.slice(0,4)}`}</span>
                          {selectedAudioId === d.deviceId && <Circle className="w-1 h-1 fill-current ml-auto" />}
                        </button>
                      )) : <p className="text-[10px] text-white/20 italic ml-1">Searching...</p>}
                    </div>
                  </div>

                  {/* Camera Select */}
                  <div className="space-y-2">
                    <p className="text-[9px] text-white/30 uppercase tracking-widest font-semibold ml-1">Optical Sensor</p>
                    <div className="grid grid-cols-1 gap-1.5">
                      {videoDevices.length > 0 ? videoDevices.slice(0, 4).map(d => (
                        <button 
                          key={d.deviceId}
                          onClick={() => setSelectedVideoId(d.deviceId)}
                          className={`flex items-center gap-2.5 p-2 rounded-xl border transition-all text-left ${selectedVideoId === d.deviceId ? 'bg-purple-500/10 border-purple-500/30 text-purple-400' : 'bg-white/5 border-transparent text-white/40 hover:bg-white/8'}`}
                        >
                          <Camera className={`w-3 h-3 ${selectedVideoId === d.deviceId ? 'opacity-100' : 'opacity-40'}`} />
                          <span className="text-[10px] truncate leading-none">{d.label || `Cam ${d.deviceId.slice(0,4)}`}</span>
                          {selectedVideoId === d.deviceId && <Circle className="w-1 h-1 fill-current ml-auto" />}
                        </button>
                      )) : <p className="text-[10px] text-white/20 italic ml-1">Searching...</p>}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </section>

          {/* Volume */}
          <section>
            <h3 className="text-[10px] uppercase tracking-[0.2em] text-gray-500 mb-3 font-bold">Volume</h3>
            <div className="flex items-center gap-2">
              <button onClick={() => setIsMuted(m => !m)} className="text-white/30 hover:text-white transition-colors shrink-0">
                {isMuted ? <VolumeX className="w-3.5 h-3.5 text-red-400" /> : <Volume2 className="w-3.5 h-3.5" />}
              </button>
              <input type="range" min="0" max="1" step="0.01"
                value={isMuted ? 0 : volume}
                onChange={e => { setVolume(parseFloat(e.target.value)); setIsMuted(false); }}
                className="vol-slider flex-1" />
              <span className="text-[10px] text-white/20 w-6 text-right shrink-0">{isMuted ? 0 : Math.round(volume*100)}</span>
            </div>
          </section>

          {/* Visual metrics */}
          <section>
            <h3 className="text-[10px] uppercase tracking-[0.2em] text-gray-500 mb-3 font-bold">Metrics</h3>
            {[1,2,3].map(i => (
              <div key={i} className="h-1 bg-white/5 rounded-full overflow-hidden mb-2">
                <motion.div className="h-full bg-[#00D1FF]/30 rounded-full"
                  animate={{ width:['20%','60%','30%','80%','50%'] }}
                  transition={{ duration:3+i, repeat:Infinity, ease:'easeInOut' }} />
              </div>
            ))}
          </section>

          <div className="mt-auto opacity-15 text-[10px] leading-loose" style={{fontFamily:'JetBrains Mono,monospace'}}>
            v3.3.0<br/>Encrypted<br/>Silicon Valley
          </div>
        </div>

        {/* Center */}
        <div className="flex-1 flex flex-col items-center justify-center p-4 md:p-8 bg-[#0E0E12] min-w-0">

          {/* Camera panel with RING LIGHT */}
          <div className={`w-full max-w-3xl glass-panel rounded-[32px] p-1 shadow-2xl overflow-hidden relative transition-all duration-700 ${ringGlow}`}>
            <div className="absolute top-5 left-6 z-20 pointer-events-none">
              <h1 className="text-lg font-extralight tracking-tight text-white/90">VisionAI</h1>
              <p className="text-[10px] text-[#00D1FF] tracking-[0.3em] uppercase opacity-60">
                {selectedPersona.emoji} {selectedPersona.label}
              </p>
            </div>

            <div className="aspect-video w-full rounded-[28px] overflow-hidden bg-black/40 relative">
              <video ref={videoRef} autoPlay playsInline muted
                className={`w-full h-full object-cover transition-all duration-1000 ${isConnected && !isCamOff ? 'opacity-85' : 'opacity-15 grayscale'}`} />
              
              {/* APPLE STUDIO LIGHT FRAME */}
              <div className={`studio-light-frame ${isConnected && !isCamOff ? 'studio-light-active' : ''}`} />

              <canvas ref={canvasRef} width="640" height="480" className="hidden" />
              <div className="absolute inset-0 camera-shadow pointer-events-none" />

              {!isConnected && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <motion.div initial={{opacity:0}} animate={{opacity:1}} 
                    className="flex flex-col items-center gap-3 text-white/20">
                    {status === 'CONNECTING' ? (
                      <>
                        <motion.div animate={{ rotate: 360 }} transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}>
                          <Loader2 className="w-10 h-10" />
                        </motion.div>
                        <span className="text-xs uppercase tracking-[0.2em]">Establishing Neural Link...</span>
                      </>
                    ) : (
                      <>
                        <AlertCircle className="w-8 h-8 opacity-60" />
                        <span className="text-xs uppercase tracking-[0.2em]">Link Disabled</span>
                      </>
                    )}
                  </motion.div>
                </div>
              )}

              {/* Waveform bars */}
              <div className="absolute bottom-4 left-6 flex items-center gap-2">
                <div className="flex gap-0.5 h-3 items-end">
                  {[1,2,3,4,5,6].map(i => (
                    <motion.div key={i} className="w-0.5 bg-white/60 rounded-full"
                      animate={status === 'SPEAKING' ? { height:[3,10,5,12,4,8,3][i%7] } : { height:3 }}
                      transition={{ duration:0.4, repeat:Infinity, delay:i*0.08 }} />
                  ))}
                </div>
                <span className={`text-[9px] font-bold tracking-[0.12em] uppercase ${statusColor}`}>
                  {status === 'SPEAKING' ? 'AI Speaking' 
                   : status === 'LISTENING' ? 'Listening…' 
                   : status === 'CONNECTING' ? 'Connecting…' : status}
                </span>
              </div>
            </div>
          </div>

          {/* Controls */}
          <div className="mt-6 flex flex-col items-center gap-4">
            <div className="flex items-center gap-4 md:gap-5">

              {/* Camera */}
              <motion.button whileTap={{scale:0.93}} onClick={toggleCam} disabled={!isConnected}
                className={`w-11 h-11 md:w-12 md:h-12 rounded-full flex items-center justify-center transition-all duration-300
                  ${isConnected ? (isCamOff ? 'bg-red-500/20 text-red-400 ring-1 ring-red-500/30' : 'bg-white/8 text-white hover:bg-white/15') : 'bg-white/5 text-gray-600 cursor-not-allowed'}`}>
                {isCamOff ? <CameraOff className="w-4 h-4 md:w-5 md:h-5" /> : <Camera className="w-4 h-4 md:w-5 md:h-5" />}
              </motion.button>

              {/* Power — with warm white ring glow */}
              <motion.button onClick={toggleConnection} animate={getMicAnimation()} whileTap={{scale:0.94}}
                className={`w-18 h-18 md:w-20 md:h-20 rounded-full flex items-center justify-center transition-all duration-500 relative
                  ${isConnected ? 'bg-white text-black' : 'bg-white/6 text-white/50 border border-white/10 hover:bg-white/10'} ${btnRingGlow}`}
                style={{ width: '4.5rem', height: '4.5rem' }}>
                <div className="flex flex-col items-center">
                  <Power className="w-6 h-6 md:w-7 md:h-7 mb-0.5" strokeWidth={1.5} />
                  <span className="text-[8px] md:text-[9px] uppercase font-bold tracking-widest">
                    {isConnected ? 'ON' : 'OFF'}
                  </span>
                </div>
                {isConnected && (
                  <motion.div className="absolute -inset-3 rounded-full border border-white/15"
                    animate={{ scale:[1,1.15,1], opacity:[0.5,0,0.5] }} transition={{ duration:2.5, repeat:Infinity }} />
                )}
              </motion.button>

              {/* Mic */}
              <motion.button whileTap={{scale:0.93}} onClick={toggleMic} disabled={!isConnected}
                className={`w-11 h-11 md:w-12 md:h-12 rounded-full flex items-center justify-center transition-all duration-300
                  ${isConnected ? (isMicMuted ? 'bg-red-500/20 text-red-400 ring-1 ring-red-500/30' : 'bg-white/8 text-white hover:bg-white/15') : 'bg-white/5 text-gray-600 cursor-not-allowed'}`}>
                {isMicMuted ? <MicOff className="w-4 h-4 md:w-5 md:h-5" /> : <Mic className="w-4 h-4 md:w-5 md:h-5" />}
              </motion.button>
            </div>

            <p className="text-[11px] opacity-35 font-light tracking-wide italic text-center">
              {!canStart ? `Daily limit reached · PR Pending`
               : status === 'CONNECTING' ? 'Neural link initializing...'
               : 'Initialize connection to begin'}
            </p>
          </div>
        </div>

        {/* Right: Transcript — hidden on mobile (shown in overlay) */}
        <div className="hidden md:flex w-56 border-l border-white/5 flex-col bg-black/10 shrink-0">
          {TranscriptPanel}
        </div>
      </main>

      {/* Mobile transcript overlay */}
      <AnimatePresence>
        {showMobilePanel && (
          <motion.div
            initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }}
            transition={{ type:'spring', damping:25, stiffness:200 }}
            className="md:hidden fixed top-0 right-0 bottom-0 w-72 bg-[#111118] border-l border-white/8 z-40 shadow-2xl flex flex-col"
          >
            <div className="flex items-center justify-between px-6 h-14 border-b border-white/5 bg-black/20 shrink-0">
              <h3 className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#00D1FF]/70">Neural Logs</h3>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setShowLogoutConfirm(true)}
                  className="w-8 h-8 flex items-center justify-center rounded-lg bg-red-500/10 text-red-500 hover:bg-red-500/20 transition-all group"
                  title="Disconnect Session"
                >
                  <Power className="w-3.5 h-3.5" />
                </button>
                <button onClick={() => setShowMobilePanel(false)} className="text-white/30 hover:text-white transition-colors">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-hidden">
              {TranscriptPanel}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Logout Confirmation Modal */}
      <AnimatePresence>
        {showLogoutConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }}
              onClick={() => setShowLogoutConfirm(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity:0, scale:0.9, y:20 }}
              animate={{ opacity:1, scale:1, y:0 }}
              exit={{ opacity:0, scale:0.9, y:20 }}
              className="relative w-full max-w-sm bg-[#111118] border border-white/10 rounded-[2.5rem] p-8 shadow-2xl overflow-hidden"
            >
              {/* Decorative accent */}
              <div className="absolute top-0 left-10 right-10 h-px bg-gradient-to-r from-transparent via-red-500/40 to-transparent" />
              
              <div className="flex flex-col items-center text-center">
                <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center mb-6 ring-1 ring-red-500/20">
                  <Power className="w-8 h-8 text-red-500" />
                </div>
                
                <h2 className="text-xl font-bold text-white mb-3">Terminate Neural Link?</h2>
                <p className="text-sm text-white/40 leading-relaxed mb-8">
                  You are about to disconnect from the Sentinel. Your current session metrics will be preserved.
                </p>
                
                <div className="flex flex-col w-full gap-3">
                  <button
                    onClick={onExit}
                    className="w-full py-4 bg-red-500 hover:bg-red-600 active:scale-[0.98] text-white font-bold rounded-2xl transition-all shadow-lg shadow-red-900/20"
                  >
                    Disconnect Session
                  </button>
                  <button
                    onClick={() => setShowLogoutConfirm(false)}
                    className="w-full py-4 bg-white/5 hover:bg-white/10 text-white/60 font-semibold rounded-2xl transition-all"
                  >
                    Stay Connected
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <footer className="h-9 flex items-center justify-center border-t border-white/5 bg-black/20 shrink-0">
        <div className="flex items-center gap-2 opacity-20 text-[10px] uppercase tracking-[0.2em]">
          <Sparkles className="w-3 h-3" />
          <span>VisionAI Sentinel · Powered by Atmik Neural Engine v3.1</span>
        </div>
      </footer>

      {/* User Profile modal */}
      <AnimatePresence>
        {showProfile && (
          <UserProfile user={user} usage={usageLimits.usage} onClose={() => setShowProfile(false)} />
        )}
      </AnimatePresence>
    </div>
  );
};

export default Dashboard;
