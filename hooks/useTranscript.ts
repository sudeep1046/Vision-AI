// hooks/useTranscript.ts
import { useState, useCallback, useRef } from 'react';
import {
  collection, addDoc, query, orderBy,
  limit, getDocs, serverTimestamp
} from 'firebase/firestore';
import { db } from '../lib/firebase';

export interface TranscriptEntry {
  id:        number;
  role:      'user' | 'ai' | 'system';
  text:      string;
  ts:        string;
  sessionId?: string;
}

export function useTranscript(uid: string | null) {
  const [entries,   setEntries]   = useState<TranscriptEntry[]>([]);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const idRef = useRef(0);

  /** Start a new session — returns the session doc ID */
  const startSession = useCallback(async () => {
    if (!uid) return null;
    try {
      // Use a timeout to avoid hanging if offline
      const sessionPromise = addDoc(collection(db, 'users', uid, 'sessions'), {
        startedAt: serverTimestamp(),
        entryCount: 0,
      });
      
      const timeoutPromise = new Promise<null>((_, reject) => 
        setTimeout(() => reject(new Error('Firebase connection timeout')), 3000)
      );

      const ref: any = await Promise.race([sessionPromise, timeoutPromise]);
      setSessionId(ref.id);
      setEntries([]);
      return ref.id;
    } catch (err) {
      console.warn('[useTranscript] session creation delayed/failed, using local fallback', err);
      const tempId = `local-${Date.now()}`;
      setSessionId(tempId);
      setEntries([]);
      return tempId;
    }
  }, [uid]);

  /** Add a local + remote entry */
  const addEntry = useCallback(async (
    role: TranscriptEntry['role'],
    text: string,
    sid?: string
  ) => {
    const ts = new Date().toLocaleTimeString([], {
      hour: '2-digit', minute: '2-digit', second: '2-digit'
    });
    const entry: TranscriptEntry = { id: idRef.current++, role, text, ts };
    setEntries(prev => [...prev, entry]);

    const activeSid = sid ?? sessionId;
    if (uid && activeSid && role !== 'system') {
      try {
        await addDoc(
          collection(db, 'users', uid, 'sessions', activeSid, 'messages'),
          { role, text, ts, createdAt: serverTimestamp() }
        );
      } catch (err) {
        console.warn('[useTranscript] Failed to sync message to Firestore:', { activeSid, role, err });
      }
    }
  }, [uid, sessionId]);

  /** Load last session from Firestore */
  const loadLastSession = useCallback(async () => {
    if (!uid) return;
    const sessionsRef = collection(db, 'users', uid, 'sessions');
    const q = query(sessionsRef, orderBy('startedAt', 'desc'), limit(1));
    const snap = await getDocs(q);
    if (snap.empty) return;

    const lastSid = snap.docs[0].id;
    const msgQ = query(
      collection(db, 'users', uid, 'sessions', lastSid, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(50)
    );
    const msgSnap = await getDocs(msgQ);
    const loaded: TranscriptEntry[] = msgSnap.docs.map((d, i) => ({
      id: i,
      role: d.data().role,
      text: d.data().text,
      ts:   d.data().ts,
      sessionId: lastSid,
    }));
    setEntries(loaded);
    setSessionId(lastSid);
  }, [uid]);

  const copyTranscript = useCallback(() => {
    const text = entries
      .filter(e => e.role !== 'system')
      .map(e => `[${e.ts}] ${e.role.toUpperCase()}: ${e.text}`)
      .join('\n');
    navigator.clipboard.writeText(text);
  }, [entries]);

  return {
    entries, setEntries, sessionId,
    startSession, addEntry, loadLastSession, copyTranscript,
  };
}
