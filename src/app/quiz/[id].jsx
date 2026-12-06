import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import ExamReview from '../../components/ExamReview';
import LabChallenge from '../../components/LabChallenge';
import { FadeIn, GradientButton, GradientHeader, ProgressBar } from '../../components/ui';
import { lessons } from '../../data/lessons';
import { questionById } from '../../data/questionBank';
import { quizzes } from '../../data/quizzes';
import { useAuth } from '../../lib/auth';
import backend from '../../lib/backend';
import {
  EXAM_SIZE,
  LEVEL_INFO,
  LEVEL_ORDER,
  TYPE_LABEL,
  attemptStatus,
  buildExam,
  isCorrect,
  levelUnlocked,
} from '../../lib/exam';
import { useProgress } from '../../lib/progress';
import { useStats } from '../../lib/stats';
import { useTheme } from '../../theme';

const LETTERS = ['A', 'B', 'C', 'D', 'E'];
const mmss = (ms) => {
  const t = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
};

const Card = ({ children, className = '' }) => (
  <View className={`mb-3 rounded-3xl border border-line bg-card p-5 dark:border-line-dk dark:bg-card-dk ${className}`}>{children}</View>
);

export default function ExamScreen() {
  useTheme();
  const { id } = useLocalSearchParams();
  const quiz = quizzes.find((q) => q.id === id);
  const { user } = useAuth();
  const uid = user?.id;
  const { data, ready, isUnlocked, mark, recordExam } = useProgress();
  const stats = useStats();

  const [stage, setStage] = useState('loading'); // loading | intro | exam | result | review | lab
  const [session, setSession] = useState(null);
  const [status, setStatus] = useState({}); // attempt status per level
  const [history, setHistory] = useState([]);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [confirm, setConfirm] = useState(false);
  const [result, setResult] = useState(null);
  const [reviewItems, setReviewItems] = useState([]);
  const submitting = useRef(false);

  const sessKey = `ping.exam.${uid}.${id}`;
  const exit = () => (router.canGoBack() ? router.back() : router.replace('/quizzes'));

  // ---------- load attempt status, history and any exam in progress ----------
  const refresh = useCallback(async () => {
    if (!uid || !quiz) return;
    const next = {};
    for (const lv of LEVEL_ORDER) {
      try {
        next[lv] = attemptStatus(await backend.getAttemptState(uid, quiz.id, lv));
      } catch {
        next[lv] = { remaining: 3, cooldownUntil: null };
      }
    }
    setStatus(next);
    backend.loadAttempts(uid).then((l) => setHistory(l.filter((a) => a.quiz === quiz.id).slice(0, 5))).catch(() => {});
  }, [uid, quiz?.id]);

  useEffect(() => {
    if (!ready || !uid || !quiz) return;
    (async () => {
      await refresh();
      try {
        const raw = await AsyncStorage.getItem(sessKey);
        if (raw) {
          const sess = JSON.parse(raw);
          setSession(sess);
          setStage('exam'); // resume (an expired exam is submitted by the timer below)
          return;
        }
      } catch {}
      setStage('intro');
    })();
  }, [ready, uid, quiz?.id]);

  // ---------- timer ----------
  useEffect(() => {
    if (stage !== 'exam') return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [stage]);
  useEffect(() => {
    if (stage === 'exam' && session && Date.now() >= session.endsAt) submit(true);
  }, [now, stage]);

  const saveSession = (next) => {
    setSession(next);
    AsyncStorage.setItem(sessKey, JSON.stringify(next)).catch(() => {});
  };

  // ---------- start ----------
  const start = async (level) => {
    if (busy) return;
    setBusy(true);
    setMsg('');
    const res = await backend.startAttempt(uid, quiz.id, level);
    if (!res.ok) {
      setMsg(res.until ? `Attempt limit reached. Try again in ${Math.max(1, Math.ceil((res.until - Date.now()) / 60000))} min.` : res.error ?? 'Could not start the exam.');
      await refresh();
      setBusy(false);
      return;
    }
    const completed = lessons.filter((l) => data[`lesson${l.id}`]).map((l) => l.id);
    const questions = buildExam({ moduleId: quiz.lessonId, level, completedModules: completed, qmiss: data.qmiss });
    const sess = { level, questions, answers: {}, flags: {}, current: 0, startedAt: Date.now(), endsAt: Date.now() + LEVEL_INFO[level].minutes * 60000 };
    saveSession(sess);
    stats.log('exam_start', { quiz: quiz.id, level });
    setNow(Date.now());
    setStage('exam');
    setBusy(false);
  };

  // ---------- submit (only once) ----------
  const submit = async (timedOut = false) => {
    if (submitting.current || !session) return;
    submitting.current = true;
    setConfirm(false);

    const items = session.questions.map((q) => {
      const a = session.answers[q.id];
      const ok = isCorrect(q, a);
      const picked = a === undefined || a === '' ? '' : q.type === 'identify' ? String(a) : q.options[a];
      return { id: q.id, picked, ok };
    });
    const score = items.filter((i) => i.ok).length;
    const pct = Math.round((score / EXAM_SIZE) * 100);
    const passed = pct >= quiz.passPercent;
    const level = session.level;
    const seconds = Math.min(Math.round((Date.now() - session.startedAt) / 1000), LEVEL_INFO[level].minutes * 60);
    const wasUnlockedNext = level !== 'advanced' && levelUnlocked(data.levels, quiz.id, LEVEL_ORDER[LEVEL_ORDER.indexOf(level) + 1], quiz.passPercent);

    recordExam(quiz.id, level, score, EXAM_SIZE, items.filter((i) => !i.ok).map((i) => i.id), items.filter((i) => i.ok).map((i) => i.id));
    backend.saveAttempt(uid, { quiz: quiz.id, level, score, total: EXAM_SIZE, pct, passed, seconds, timedOut, items }).catch((e) => stats.reportError('save_attempt', e));

    const keys = [];
    if (passed) keys.push(level === 'beginner' ? `quiz_pass:${quiz.id}` : level === 'intermediate' ? `quiz_pass_i:${quiz.id}` : `quiz_pass_a:${quiz.id}`);
    if (score === EXAM_SIZE) keys.push(`quiz_perfect:${quiz.id}`);
    if (keys.length) stats.award(keys, { quiz: quiz.id, level });
    stats.log('exam_submit', { quiz: quiz.id, level, score, timedOut });
    if (passed && !quiz.lab) mark(`quiz${quiz.id}`);

    AsyncStorage.removeItem(sessKey).catch(() => {});
    setResult({ items, score, pct, passed, seconds, timedOut, level, unlocksNext: passed && !wasUnlockedNext && level !== 'advanced' });
    setSession(null);
    setStage('result');
    submitting.current = false;
    refresh();
  };

  // ---------- helpers for the screens ----------
  const Message = ({ icon, title, text, button }) => (
    <View className="flex-1 items-center justify-center bg-page p-8 dark:bg-page-dk">
      <View className="mb-4 h-20 w-20 items-center justify-center rounded-full bg-[#ea580c]/15">
        <Ionicons name={icon} size={38} color="#ea580c" />
      </View>
      <Text className="text-xl font-extrabold text-ink dark:text-ink-dk">{title}</Text>
      {!!text && <Text className="mb-6 mt-2 text-center text-sm leading-5 text-muted">{text}</Text>}
      {button}
    </View>
  );

  if (!quiz) return <Message icon="help-circle" title="Quiz not found" button={<GradientButton label="GO BACK" onPress={exit} />} />;
  if (!ready || stage === 'loading') return <Message icon="hourglass" title="Loading..." />;
  if (!isUnlocked(quiz.id))
    return (
      <Message
        icon="lock-closed"
        title="This quiz is locked"
        text={`Finish all packets of Module ${quiz.lessonId} first, then come back to take the exam.`}
        button={<GradientButton label={`GO TO MODULE ${quiz.lessonId}`} icon="book" onPress={() => router.replace({ pathname: '/lesson/[id]', params: { id: quiz.lessonId } })} />}
      />
    );

  const title = quiz.title.replace(/^Quiz \d+\s*-\s*/, '');
  const BackPill = ({ label = 'Back' }) => (
    <Pressable onPress={exit} hitSlop={10} className="mt-4 flex-row items-center gap-1.5 self-start rounded-full bg-white/20 px-3.5 py-2 active:scale-95">
      <Ionicons name="arrow-back" size={16} color="#fff" />
      <Text className="text-[13px] font-semibold text-white">{label}</Text>
    </Pressable>
  );

  // =============== INTRO ===============
  if (stage === 'intro')
    return (
      <ScrollView className="flex-1 bg-page dark:bg-page-dk" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 32 }}>
        <GradientHeader eyebrow={`Exam - Quiz ${quiz.id}`} title={title} subtitle={`${EXAM_SIZE} questions. Choose a difficulty.`}>
          <BackPill />
        </GradientHeader>
        <View className="-mt-7 px-4">
          <FadeIn>
            <Card>
              <Text className="mb-2 text-xs font-bold uppercase tracking-[2px] text-muted">How it works</Text>
              <Text className="text-[13px] leading-5 text-ink dark:text-ink-dk">
                {`- ${EXAM_SIZE} questions with a countdown timer.\n- You can go back and change answers before you submit.\n- Starting an exam uses 1 attempt, even if you close the app.\n- 3 attempts per difficulty, then a 30-minute break.\n- Pass with ${quiz.passPercent}% to unlock the next difficulty.`}
              </Text>
            </Card>
          </FadeIn>

          {!!msg && (
            <View className="mb-3 flex-row items-center gap-2 rounded-2xl bg-red-500/10 p-3">
              <Ionicons name="alert-circle" size={16} color="#ef4444" />
              <Text className="flex-1 text-[13px] text-danger dark:text-danger-dk">{msg}</Text>
            </View>
          )}

          {LEVEL_ORDER.map((lv, i) => {
            const info = LEVEL_INFO[lv];
            const open = levelUnlocked(data.levels, quiz.id, lv, quiz.passPercent);
            const best = data.levels?.[quiz.id]?.[lv];
            const st = status[lv] ?? { remaining: 3, cooldownUntil: null };
            const cool = st.cooldownUntil && st.cooldownUntil > Date.now();
            const canStart = open && !cool && !busy;
            return (
              <FadeIn key={lv} delay={60 + i * 60}>
                <Pressable
                  disabled={!canStart}
                  onPress={() => start(lv)}
                  className={`mb-3 rounded-3xl border border-line bg-card p-4 active:scale-[0.98] dark:border-line-dk dark:bg-card-dk ${open ? '' : 'opacity-55'}`}
                >
                  <View className="flex-row items-center gap-4">
                    <View className="h-14 w-14 items-center justify-center rounded-2xl" style={{ backgroundColor: `${info.color}22` }}>
                      <Ionicons name={open ? info.icon : 'lock-closed'} size={26} color={open ? info.color : '#8a96a3'} />
                    </View>
                    <View className="flex-1">
                      <Text className="text-[17px] font-bold text-ink dark:text-ink-dk">{info.label}</Text>
                      <Text className="text-xs text-muted">
                        {EXAM_SIZE} questions - {info.minutes} min
                      </Text>
                      <Text className="mt-0.5 text-xs font-semibold" style={{ color: !open ? '#8a96a3' : cool ? '#ef4444' : info.color }}>
                        {!open
                          ? `Pass ${LEVEL_INFO[LEVEL_ORDER[i - 1]].label} with ${quiz.passPercent}% to unlock`
                          : cool
                          ? `Break: try again in ${Math.max(1, Math.ceil((st.cooldownUntil - Date.now()) / 60000))} min`
                          : `${st.remaining} attempt${st.remaining === 1 ? '' : 's'} left`}
                      </Text>
                    </View>
                    <View className="items-end">
                      {best !== undefined ? (
                        <Text className="text-[16px] font-extrabold text-ink dark:text-ink-dk">{best}%</Text>
                      ) : (
                        <Text className="text-xs text-muted">--</Text>
                      )}
                      <Text className="text-[10px] text-muted">best</Text>
                    </View>
                  </View>
                  {canStart && (
                    <View className="mt-3 items-center rounded-full py-2.5" style={{ backgroundColor: `${info.color}1f` }}>
                      <Text className="text-[13px] font-bold tracking-[1.5px]" style={{ color: info.color }}>START EXAM</Text>
                    </View>
                  )}
                </Pressable>
              </FadeIn>
            );
          })}

          {history.length > 0 && (
            <>
              <Text className="mb-3 mt-3 text-xs font-bold uppercase tracking-[2px] text-muted">Your recent attempts</Text>
              {history.map((h) => (
                <Pressable
                  key={h.id ?? h.createdAt}
                  onPress={() => {
                    setReviewItems(h.items ?? []);
                    setStage('review');
                  }}
                  className="mb-2 flex-row items-center gap-3 rounded-2xl border border-line bg-card p-3.5 active:scale-[0.98] dark:border-line-dk dark:bg-card-dk"
                >
                  <Ionicons name={h.passed ? 'checkmark-circle' : 'close-circle'} size={22} color={h.passed ? '#10b981' : '#ef4444'} />
                  <View className="flex-1">
                    <Text className="text-[14px] font-bold text-ink dark:text-ink-dk">
                      {LEVEL_INFO[h.level]?.label} - {h.pct}%
                    </Text>
                    <Text className="text-xs text-muted">{new Date(h.createdAt).toLocaleString()}</Text>
                  </View>
                  <Text className="text-xs font-semibold text-[#ea580c]">Review</Text>
                </Pressable>
              ))}
            </>
          )}
        </View>
      </ScrollView>
    );

  // =============== EXAM ===============
  if (stage === 'exam' && session) {
    const qs = session.questions;
    const q = qs[session.current];
    const answered = qs.filter((x) => session.answers[x.id] !== undefined && session.answers[x.id] !== '').length;
    const left = session.endsAt - now;
    const flagged = qs.filter((x) => session.flags[x.id]).length;
    const setAnswer = (val) => saveSession({ ...session, answers: { ...session.answers, [q.id]: val } });
    const go = (n) => saveSession({ ...session, current: Math.max(0, Math.min(qs.length - 1, n)) });
    const info = LEVEL_INFO[session.level];

    return (
      <View className="flex-1 bg-page dark:bg-page-dk">
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>
          <GradientHeader
            eyebrow={`${info.label} exam`}
            title={`Question ${session.current + 1} of ${qs.length}`}
            right={
              <View className={`flex-row items-center gap-1.5 rounded-full px-3 py-2 ${left < 60000 ? 'bg-red-500' : 'bg-white/20'}`}>
                <Ionicons name="time" size={16} color="#fff" />
                <Text className="text-[15px] font-extrabold text-white">{mmss(left)}</Text>
              </View>
            }
          >
            <View className="mt-4">
              <ProgressBar value={(answered / qs.length) * 100} color="#ffffff" height={8} trackClass="bg-white/25" />
              <Text className="mt-1.5 text-xs text-white/80">{answered} of {qs.length} answered</Text>
            </View>
          </GradientHeader>

          <View className="-mt-7 px-4">
            {/* question number strip */}
            <View className="mb-3 flex-row flex-wrap justify-center gap-1.5 rounded-2xl border border-line bg-card p-3 dark:border-line-dk dark:bg-card-dk">
              {qs.map((x, n) => {
                const has = session.answers[x.id] !== undefined && session.answers[x.id] !== '';
                const cur = n === session.current;
                return (
                  <Pressable
                    key={x.id}
                    onPress={() => go(n)}
                    className={`h-9 w-9 items-center justify-center rounded-xl border-2 ${cur ? 'border-[#ea580c]' : session.flags[x.id] ? 'border-amber-500' : 'border-transparent'} ${has ? 'bg-[#ea580c]' : 'bg-line dark:bg-line-dk'}`}
                  >
                    <Text className={`text-[13px] font-bold ${has ? 'text-white' : 'text-muted'}`}>{n + 1}</Text>
                  </Pressable>
                );
              })}
            </View>

            <FadeIn key={q.id}>
              <Card>
                <View className="mb-2 flex-row items-center justify-between">
                  <Text className="text-[11px] font-bold uppercase tracking-[1.5px]" style={{ color: info.color }}>{TYPE_LABEL[q.type]}</Text>
                  <Pressable onPress={() => saveSession({ ...session, flags: { ...session.flags, [q.id]: !session.flags[q.id] } })} hitSlop={8} className="flex-row items-center gap-1">
                    <Ionicons name={session.flags[q.id] ? 'flag' : 'flag-outline'} size={16} color={session.flags[q.id] ? '#f59e0b' : '#8a96a3'} />
                    <Text className="text-xs text-muted">{session.flags[q.id] ? 'Flagged' : 'Flag'}</Text>
                  </Pressable>
                </View>
                <Text className="text-[18px] font-bold leading-[26px] text-ink dark:text-ink-dk">{q.q}</Text>
              </Card>

              {q.type === 'identify' ? (
                <TextInput
                  value={String(session.answers[q.id] ?? '')}
                  onChangeText={setAnswer}
                  autoCapitalize="none"
                  autoCorrect={false}
                  placeholder="Type your answer"
                  placeholderTextColor="#9aa4b2"
                  className="mb-3 rounded-2xl border-2 border-line bg-card px-4 py-3.5 text-[16px] text-ink dark:border-line-dk dark:bg-card-dk dark:text-ink-dk"
                />
              ) : (
                q.options.map((opt, i) => {
                  const on = session.answers[q.id] === i;
                  return (
                    <Pressable
                      key={i}
                      onPress={() => setAnswer(i)}
                      className={`mb-3 flex-row items-center gap-3 rounded-2xl border-2 p-4 active:scale-[0.98] ${on ? 'border-[#ea580c] bg-[#ea580c]/10' : 'border-line bg-card dark:border-line-dk dark:bg-card-dk'}`}
                    >
                      <View className="h-8 w-8 items-center justify-center rounded-full" style={{ backgroundColor: on ? '#ea580c' : `${info.color}22` }}>
                        <Text className="text-[13px] font-extrabold" style={{ color: on ? '#fff' : info.color }}>{q.type === 'tf' ? (i === 0 ? 'T' : 'F') : LETTERS[i]}</Text>
                      </View>
                      <Text className="flex-1 text-[15px] leading-[22px] text-ink dark:text-ink-dk">{opt}</Text>
                    </Pressable>
                  );
                })
              )}
            </FadeIn>

            <View className="mt-1 flex-row gap-3">
              <Pressable onPress={() => go(session.current - 1)} disabled={session.current === 0} className="items-center justify-center rounded-full border border-line px-6 active:scale-95 dark:border-line-dk" style={{ opacity: session.current === 0 ? 0.4 : 1 }}>
                <Ionicons name="arrow-back" size={20} color="#8a96a3" />
              </Pressable>
              <View className="flex-1">
                {session.current < qs.length - 1 ? (
                  <GradientButton label="NEXT" icon="arrow-forward" onPress={() => go(session.current + 1)} />
                ) : (
                  <GradientButton label="REVIEW AND SUBMIT" icon="send" onPress={() => setConfirm(true)} />
                )}
              </View>
            </View>
            <Pressable onPress={() => setConfirm(true)} className="mt-4 items-center py-2">
              <Text className="text-sm font-bold text-[#ea580c]">Submit exam</Text>
            </Pressable>
            <Pressable onPress={exit} className="items-center py-1">
              <Text className="text-xs text-muted">Leave for now (the timer keeps running)</Text>
            </Pressable>
          </View>
        </ScrollView>

        {/* confirm before submitting */}
        <Modal transparent animationType="fade" visible={confirm} onRequestClose={() => setConfirm(false)}>
          <View className="flex-1 items-center justify-center bg-black/60 p-6">
            <View className="w-full max-w-[420px] rounded-3xl bg-card p-6 dark:bg-card-dk">
              <Text className="mb-2 text-[20px] font-extrabold text-ink dark:text-ink-dk">Submit your exam?</Text>
              <Text className="mb-1 text-[14px] text-ink dark:text-ink-dk">{answered} of {qs.length} questions answered.</Text>
              {answered < qs.length && <Text className="mb-1 text-[14px] font-semibold text-danger dark:text-danger-dk">{qs.length - answered} unanswered will count as wrong.</Text>}
              {flagged > 0 && <Text className="mb-1 text-[14px] text-amber-600">{flagged} flagged for review.</Text>}
              <Text className="mb-5 mt-1 text-xs text-muted">You cannot change your answers after submitting.</Text>
              <View className="gap-3">
                <GradientButton label="SUBMIT" icon="send" onPress={() => submit(false)} />
                <Pressable onPress={() => setConfirm(false)} className="items-center py-2">
                  <Text className="text-sm font-bold text-[#ea580c]">Keep working</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>
      </View>
    );
  }

  // =============== RESULT ===============
  if (stage === 'result' && result) {
    const info = LEVEL_INFO[result.level];
    const missed = result.items.filter((i) => !i.ok);
    const byType = {};
    missed.forEach((i) => {
      const t = questionById(i.id)?.type;
      if (t) byType[t] = (byType[t] ?? 0) + 1;
    });
    const weakest = Object.entries(byType).sort((a, b) => b[1] - a[1])[0];
    const labTodo = result.passed && quiz.lab && !data[`quiz${quiz.id}`];
    return (
      <ScrollView className="flex-1 bg-page dark:bg-page-dk" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 32 }}>
        <GradientHeader eyebrow={`${info.label} exam`} title={result.passed ? 'Great job!' : 'Keep going!'}>
          <BackPill label="Quizzes" />
        </GradientHeader>
        <View className="-mt-7 px-4">
          <FadeIn>
            <Card className="items-center">
              <View className="h-36 w-36 items-center justify-center rounded-full border-[10px]" style={{ borderColor: result.passed ? '#10b981' : '#ef4444' }}>
                <Text className="text-[34px] font-extrabold text-ink dark:text-ink-dk">{result.pct}%</Text>
                <Text className="text-xs text-muted">{result.score} of {EXAM_SIZE}</Text>
              </View>
              <Text className={`mt-4 text-center text-[16px] font-bold ${result.passed ? 'text-ok dark:text-ok-dk' : 'text-danger dark:text-danger-dk'}`}>
                {result.passed ? 'You passed!' : `You need ${quiz.passPercent}% to pass.`}
              </Text>
              <Text className="mt-1 text-xs text-muted">
                Time used: {mmss(result.seconds * 1000)}
                {result.timedOut ? '  (time ran out)' : ''}
              </Text>
              {result.unlocksNext && (
                <View className="mt-3 flex-row items-center gap-2 rounded-2xl bg-[#ea580c]/12 px-4 py-2.5">
                  <Ionicons name="lock-open" size={16} color="#ea580c" />
                  <Text className="text-[13px] font-bold text-[#ea580c]">{LEVEL_INFO[LEVEL_ORDER[LEVEL_ORDER.indexOf(result.level) + 1]].label} unlocked!</Text>
                </View>
              )}
            </Card>
          </FadeIn>

          {missed.length > 0 && (
            <FadeIn delay={80}>
              <Card>
                <Text className="mb-2 text-xs font-bold uppercase tracking-[2px] text-muted">Where to improve</Text>
                <Text className="mb-3 text-[14px] leading-5 text-ink dark:text-ink-dk">
                  You missed {missed.length} question{missed.length === 1 ? '' : 's'}.
                  {weakest ? ` Most were ${TYPE_LABEL[weakest[0]].toLowerCase()} questions.` : ''} Review the packets of Module {quiz.lessonId}, then try again. Missed questions come back in your next exam.
                </Text>
                <Pressable onPress={() => router.push({ pathname: '/lesson/[id]', params: { id: quiz.lessonId } })} className="self-start rounded-full bg-[#ea580c]/12 px-4 py-2 active:scale-95">
                  <Text className="text-[13px] font-bold text-[#ea580c]">Review Module {quiz.lessonId}</Text>
                </Pressable>
              </Card>
            </FadeIn>
          )}

          <View className="gap-3">
            {labTodo && <GradientButton label="CONTINUE TO THE LAB" icon="construct" onPress={() => setStage('lab')} />}
            <GradientButton label="REVIEW ANSWERS" icon="list" onPress={() => { setReviewItems(result.items); setStage('review'); }} />
            <Pressable onPress={() => { setResult(null); setStage('intro'); }} className="items-center py-2">
              <Text className="text-sm font-bold text-[#ea580c]">Back to difficulty choices</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    );
  }

  // =============== REVIEW ===============
  if (stage === 'review')
    return (
      <ScrollView className="flex-1 bg-page dark:bg-page-dk" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 32 }}>
        <GradientHeader eyebrow="Review" title="Your answers" subtitle="Learn from each one. Missed questions will come back.">
          <Pressable onPress={() => setStage(result ? 'result' : 'intro')} hitSlop={10} className="mt-4 flex-row items-center gap-1.5 self-start rounded-full bg-white/20 px-3.5 py-2 active:scale-95">
            <Ionicons name="arrow-back" size={16} color="#fff" />
            <Text className="text-[13px] font-semibold text-white">Back</Text>
          </Pressable>
        </GradientHeader>
        <View className="-mt-7 px-4">
          <ExamReview items={reviewItems} />
        </View>
      </ScrollView>
    );

  // =============== LAB (quiz 5) ===============
  return (
    <ScrollView className="flex-1 bg-page dark:bg-page-dk" keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 32 }}>
      <GradientHeader eyebrow="Part 2" title="Hands-on lab" subtitle="Build the network step by step. Each step unlocks after the one before it.">
        <Pressable onPress={() => setStage('result')} hitSlop={10} className="mt-4 flex-row items-center gap-1.5 self-start rounded-full bg-white/20 px-3.5 py-2 active:scale-95">
          <Ionicons name="arrow-back" size={16} color="#fff" />
          <Text className="text-[13px] font-semibold text-white">Back to result</Text>
        </Pressable>
      </GradientHeader>
      <View className="-mt-7 px-4">
        <LabChallenge onComplete={() => { mark(`quiz${quiz.id}`); stats.award(['lab_network']); }} />
        {data[`quiz${quiz.id}`] && (
          <Card className="mt-4">
            <Text className="mb-4 text-center text-[15px] font-bold text-ok dark:text-ok-dk">Quiz complete! Your progress has been updated.</Text>
            <GradientButton label="BACK TO QUIZZES" icon="checkmark-circle" onPress={() => router.replace('/quizzes')} />
          </Card>
        )}
      </View>
    </ScrollView>
  );
}
