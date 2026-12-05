import { Ionicons } from '@expo/vector-icons';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Animated, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from './auth';
import backend from './backend';
import {
  AWARD_KEYS,
  EMPTY_STATS,
  awardLabel,
  awardPoints,
  dayKey,
  dayUpdate,
  newBadges,
  summarize,
} from './gamification';

const StatsContext = createContext(null);

export function useStats() {
  const ctx = useContext(StatsContext);
  if (!ctx) throw new Error('useStats must be used inside <StatsProvider>');
  return ctx;
}

// Small banner that slides in from the top ("+20 XP  Module read")
function RewardToast({ toast }) {
  const insets = useSafeAreaInsets();
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!toast) return;
    v.setValue(0);
    Animated.sequence([
      Animated.spring(v, { toValue: 1, useNativeDriver: true, friction: 7 }),
      Animated.delay(2600),
      Animated.timing(v, { toValue: 0, duration: 250, useNativeDriver: true }),
    ]).start();
  }, [toast?.id]);
  if (!toast) return null;
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: 16,
        right: 16,
        top: insets.top + 8,
        opacity: v,
        transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [-30, 0] }) }],
      }}
    >
      <View style={{ backgroundColor: '#1c2b3d', borderRadius: 18, padding: 14, gap: 6, shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 10, elevation: 10 }}>
        {toast.lines.map((l, i) => (
          <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Ionicons name={l.icon} size={20} color={l.color} />
            <Text style={{ color: '#fff', fontWeight: '700', fontSize: 14, flex: 1 }}>{l.text}</Text>
          </View>
        ))}
      </View>
    </Animated.View>
  );
}

export function StatsProvider({ children }) {
  const { user } = useAuth();
  const uid = user?.id;
  const [stats, setStats] = useState(EMPTY_STATS);
  const [ready, setReady] = useState(false);
  const [toast, setToast] = useState(null);
  const ref = useRef(EMPTY_STATS);
  const readyRef = useRef(false);
  const hasDoc = useRef(false);

  const persist = useCallback(
    async (next, { dayChanged = false, challengeChanged = false } = {}) => {
      ref.current = next;
      setStats(next);
      if (!uid) return;
      try {
        await backend.saveStats(uid, next, { created: !hasDoc.current, dayChanged, challengeChanged });
        hasDoc.current = true;
      } catch (e) {
        // offline or rejected by the rules: the local copy still shows the reward.
        // Tell the admin dashboard (a failed operation), without any private data.
        backend.logActivity(uid, { type: 'error', meta: { where: 'save_stats', code: String(e?.code ?? 'unknown').slice(0, 40) } }).catch(() => {});
      }
    },
    [uid]
  );

  // Load stats, then count today as an active day (updates the streak)
  useEffect(() => {
    let cancelled = false;
    readyRef.current = false;
    setReady(false);
    ref.current = EMPTY_STATS;
    setStats(EMPTY_STATS);
    hasDoc.current = false;
    if (!uid) return;
    (async () => {
      let loaded = EMPTY_STATS;
      try {
        const saved = await backend.loadStats(uid);
        if (saved) {
          loaded = { ...EMPTY_STATS, ...saved };
          hasDoc.current = true;
        }
      } catch {
        // start from zero
      }
      if (cancelled) return;
      ref.current = loaded;
      setStats(loaded);
      readyRef.current = true;
      setReady(true);
      const today = dayUpdate(loaded);
      if (today) {
        await persist({ ...loaded, ...today }, { dayChanged: true });
        if (!cancelled && today.streak > 1)
          setToast({ id: Date.now(), lines: [{ icon: 'flame', color: '#f59e0b', text: `${today.streak}-day streak! Keep it going.` }] });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [uid, persist]);

  // Give rewards once. Accepts one key or a list. Returns true if anything was new.
  const award = useCallback(
    (keys, meta = {}) => {
      if (!readyRef.current) return false;
      const cur = ref.current;
      const list = [].concat(keys).filter((k) => AWARD_KEYS.includes(k) && !cur.awarded[k]);
      if (!list.length) return false;

      const before = summarize(cur);
      let next = { ...cur, awarded: { ...cur.awarded, ...Object.fromEntries(list.map((k) => [k, true])) } };
      const earned = newBadges(next);
      if (earned.length) next = { ...next, badges: { ...next.badges, ...Object.fromEntries(earned.map((b) => [b.id, true])) } };
      const after = summarize(next);

      const lines = list.map((k) => ({ icon: 'flash', color: '#fbbf24', text: `+${awardPoints(k)} XP  ${awardLabel(k)}` }));
      if (after.level > before.level) lines.push({ icon: 'arrow-up-circle', color: '#10b981', text: `Level up! You are now level ${after.level}` });
      earned.forEach((b) => lines.push({ icon: b.icon, color: b.color, text: `Badge unlocked: ${b.title}` }));
      setToast({ id: Date.now(), lines });

      persist(next);
      if (uid) list.forEach((key) => backend.logActivity(uid, { type: 'award', meta: { key, ...meta } }).catch(() => {}));
      return true;
    },
    [persist, uid]
  );

  // Daily challenge: gives XP once per calendar day. Returns true if today's reward was new.
  const completeChallenge = useCallback(() => {
    if (!readyRef.current) return false;
    const cur = ref.current;
    const today = dayKey();
    if (cur.challengeDay === today) return false;
    const before = summarize(cur);
    let next = { ...cur, challenges: (cur.challenges ?? 0) + 1, challengeDay: today };
    const earned = newBadges(next);
    if (earned.length) next = { ...next, badges: { ...next.badges, ...Object.fromEntries(earned.map((b) => [b.id, true])) } };
    const after = summarize(next);
    const lines = [{ icon: 'flash', color: '#fbbf24', text: '+15 XP  Daily challenge complete' }];
    if (after.level > before.level) lines.push({ icon: 'arrow-up-circle', color: '#10b981', text: `Level up! You are now level ${after.level}` });
    earned.forEach((b) => lines.push({ icon: b.icon, color: b.color, text: `Badge unlocked: ${b.title}` }));
    setToast({ id: Date.now(), lines });
    persist(next, { challengeChanged: true });
    if (uid) backend.logActivity(uid, { type: 'daily_challenge', meta: {} }).catch(() => {});
    return true;
  }, [persist, uid]);

  // Report a failed operation for the admin dashboard (never include personal data)
  const reportError = useCallback(
    (where, e) => {
      if (uid) backend.logActivity(uid, { type: 'error', meta: { where, code: String(e?.code ?? e?.message ?? 'unknown').slice(0, 40) } }).catch(() => {});
    },
    [uid]
  );

  // Record something that happened (shown to admins later). Small and anonymous of private data.
  const log = useCallback(
    (type, meta = {}) => {
      if (uid) backend.logActivity(uid, { type, meta }).catch(() => {});
    },
    [uid]
  );

  return (
    <StatsContext.Provider value={{ stats, summary: summarize(stats), ready, award, log, completeChallenge, reportError }}>
      {children}
      <RewardToast toast={toast} />
    </StatsContext.Provider>
  );
}
