import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { useAuth } from './auth';
import { packetsOf } from '../data/packets';
import backend from './backend';

// 5 modules: each has a lesson and a quiz, worth 10% each
const KEYS = [
  'lesson1', 'quiz1',
  'lesson2', 'quiz2',
  'lesson3', 'quiz3',
  'lesson4', 'quiz4',
  'lesson5', 'quiz5',
];
const EMPTY = {
  ...Object.fromEntries(KEYS.map((k) => [k, false])),
  scores: {},
  missed: {},
  packets: {}, // { '1.1': { done, opens, misses } }
  last: null, // { module, packet } = where the student left off
  levels: {}, // best % per quiz and difficulty: { '1': { beginner: 80 } }
  qmiss: {}, // questions missed and not yet answered right: { '1b3': 2 }
};

const ProgressContext = createContext(null);

export function useProgress() {
  const ctx = useContext(ProgressContext);
  if (!ctx) throw new Error('useProgress must be used inside <ProgressProvider>');
  return ctx;
}

export function ProgressProvider({ children }) {
  const { user } = useAuth();
  const userId = user?.id;
  const [data, setData] = useState(EMPTY);
  const [ready, setReady] = useState(false);
  const ref = useRef(EMPTY);
  const readyRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    readyRef.current = false;
    setReady(false);
    ref.current = EMPTY;
    setData(EMPTY);
    if (!userId) return;
    (async () => {
      let loaded = EMPTY;
      try {
        const saved = await backend.loadProgress(userId);
        if (saved) loaded = { ...EMPTY, ...saved };
      } catch {
        // storage unavailable: start from zero
      }
      if (cancelled) return;
      ref.current = loaded;
      setData(loaded);
      readyRef.current = true;
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const commit = useCallback(
    (next) => {
      ref.current = next;
      setData(next);
      if (userId) backend.saveProgress(userId, next).catch(() => {});
    },
    [userId]
  );

  const mark = useCallback(
    (key) => {
      if (!readyRef.current) return;
      if (!KEYS.includes(key)) return;
      if (ref.current[key]) return;
      commit({ ...ref.current, [key]: true });
    },
    [commit]
  );

  const saveScore = useCallback(
    (quizId, score, total, missed = []) => {
      if (!readyRef.current) return;
      const best = ref.current.scores[quizId];
      const scores =
        best && best.score >= score
          ? ref.current.scores
          : { ...ref.current.scores, [quizId]: { score, total } };
      // missed = question numbers answered wrong in the latest attempt (for admin analytics)
      commit({
        ...ref.current,
        scores,
        missed: { ...(ref.current.missed ?? {}), [quizId]: missed },
      });
    },
    [commit]
  );

  // Opening a packet: remember where the student is and how often they come back
  const touchPacket = useCallback(
    (moduleId, packetId) => {
      if (!readyRef.current) return;
      const cur = ref.current.packets?.[packetId] ?? {};
      commit({
        ...ref.current,
        packets: { ...ref.current.packets, [packetId]: { ...cur, opens: (cur.opens ?? 0) + 1 } },
        last: { module: moduleId, packet: packetId },
      });
    },
    [commit]
  );

  // A wrong answer on a packet's knowledge check
  const recordMiss = useCallback(
    (packetId) => {
      if (!readyRef.current) return;
      const cur = ref.current.packets?.[packetId] ?? {};
      commit({
        ...ref.current,
        packets: { ...ref.current.packets, [packetId]: { ...cur, misses: (cur.misses ?? 0) + 1 } },
      });
    },
    [commit]
  );

  // Finishing a packet. When it was the last one of its module, the module is marked done
  // (this is what unlocks the quiz and the next module). Returns { moduleDone }.
  const completePacket = useCallback(
    (moduleId, packetId) => {
      if (!readyRef.current) return { moduleDone: false };
      const cur = ref.current.packets?.[packetId] ?? {};
      const packets = { ...ref.current.packets, [packetId]: { ...cur, done: true } };
      const moduleDone = packetsOf(moduleId).every((p) => packets[p.id]?.done);
      const next = { ...ref.current, packets };
      if (moduleDone) next[`lesson${moduleId}`] = true;
      commit(next);
      return { moduleDone };
    },
    [commit]
  );

  // Save the result of an exam: best % per difficulty, and which questions need more practice
  const recordExam = useCallback(
    (quizId, level, score, total, missedIds, correctIds) => {
      if (!readyRef.current) return;
      const pct = Math.round((score / total) * 100);
      const cur = ref.current;
      const levels = { ...(cur.levels ?? {}), [quizId]: { ...(cur.levels?.[quizId] ?? {}), [level]: Math.max(pct, cur.levels?.[quizId]?.[level] ?? 0) } };
      const qmiss = { ...(cur.qmiss ?? {}) };
      missedIds.forEach((id) => (qmiss[id] = (qmiss[id] ?? 0) + 1));
      correctIds.forEach((id) => {
        if (qmiss[id]) qmiss[id] -= 1;
        if (qmiss[id] <= 0) delete qmiss[id];
      });
      const best = cur.scores?.[quizId];
      const scores = !best || (best.score / best.total) * 100 < pct ? { ...cur.scores, [quizId]: { score, total } } : cur.scores;
      commit({ ...cur, levels, qmiss, scores });
    },
    [commit]
  );

  const done = KEYS.filter((k) => data[k]).length;
  const percent = Math.round((done / KEYS.length) * 100);
  
  const isUnlocked = (quizId) =>
    user?.role === 'admin' || !!data[`lesson${quizId}`];

  return (
    <ProgressContext.Provider
      value={{ data, ready, percent, mark, saveScore, isUnlocked, touchPacket, recordMiss, completePacket, recordExam }}
    >
      {children}
    </ProgressContext.Provider>
  );
}