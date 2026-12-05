import { BANK, questionById } from '../data/questionBank';

// ---- exam settings ----
export const EXAM_SIZE = 10;
export const ATTEMPT_LIMIT = 3; // attempts per window
export const WINDOW_HOURS = 2; // the window a student gets 3 attempts in
export const COOLDOWN_MIN = 30; // wait time once the limit is used up
export const LEVEL_INFO = {
  beginner: { label: 'Beginner', minutes: 15, color: '#10b981', icon: 'leaf' },
  intermediate: { label: 'Intermediate', minutes: 12, color: '#f59e0b', icon: 'flame' },
  advanced: { label: 'Advanced', minutes: 10, color: '#ef4444', icon: 'rocket' },
};
export const LEVEL_ORDER = ['beginner', 'intermediate', 'advanced'];
export const TYPE_LABEL = { mcq: 'Multiple choice', tf: 'True or false', identify: 'Identification', scenario: 'Scenario', application: 'Apply it' };

export const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// shuffle the answer options of one question (the right answer moves too)
const prepare = (q) => {
  if (!q.options || q.type === 'tf') return { ...q };
  const order = shuffle(q.options.map((text, i) => ({ text, right: i === q.answer })));
  return { ...q, options: order.map((o) => o.text), answer: order.findIndex((o) => o.right) };
};

// Build exactly 10 questions: mostly this module and level, with a few that need
// extra practice (missed before), a stretch question or two, and review questions from earlier modules.
export function buildExam({ moduleId, level, completedModules = [], qmiss = {} }) {
  const own = BANK[moduleId][level];
  const stretchLevel = level === 'beginner' ? 'intermediate' : level === 'advanced' ? 'intermediate' : Math.random() < 0.5 ? 'beginner' : 'advanced';
  const stretch = BANK[moduleId][stretchLevel];
  const review = completedModules.filter((m) => Number(m) < Number(moduleId)).flatMap((m) => BANK[m][level]);

  const chosen = [];
  const add = (list, max) => {
    shuffle(list)
      .filter((q) => !chosen.some((c) => c.id === q.id))
      .slice(0, max)
      .forEach((q) => chosen.length < EXAM_SIZE && chosen.push(q));
  };
  add(own.filter((q) => qmiss[q.id] > 0), 3); // learn from earlier mistakes
  add(review, 2); // keep older modules fresh
  add(stretch, 1 + (Math.random() < 0.5 ? 1 : 0)); // a little variety
  add(own, EXAM_SIZE); // fill the rest
  add(stretch, EXAM_SIZE); // safety
  return shuffle(chosen.slice(0, EXAM_SIZE)).map(prepare);
}

// ---- grading ----
export const normalize = (s) => String(s ?? '').trim().toLowerCase().replace(/[\s.]/g, '');
export const isCorrect = (q, answer) => {
  if (answer === undefined || answer === null || answer === '') return false;
  if (q.type === 'identify') return q.accept.some((a) => normalize(a) === normalize(answer));
  return answer === q.answer;
};
export const correctText = (q) => (q.type === 'identify' ? q.accept[0] : q.options[q.answer]);

// ---- levels unlock as the student proves understanding ----
// beginner is always open. intermediate needs a pass on beginner, advanced on intermediate.
export function levelUnlocked(levels, quizId, level, passPercent) {
  const i = LEVEL_ORDER.indexOf(level);
  if (i <= 0) return true;
  return (levels?.[quizId]?.[LEVEL_ORDER[i - 1]] ?? 0) >= passPercent;
}

// ---- attempt limits ----
// state = { count, total, windowStart (ms), cooldownStart (ms or null) }
const WINDOW = WINDOW_HOURS * 3600000;
const COOLDOWN = COOLDOWN_MIN * 60000;

export function attemptStatus(state, now = Date.now()) {
  if (!state) return { remaining: ATTEMPT_LIMIT, cooldownUntil: null };
  if (state.cooldownStart && now < state.cooldownStart + COOLDOWN)
    return { remaining: 0, cooldownUntil: state.cooldownStart + COOLDOWN };
  if (state.cooldownStart || now > state.windowStart + WINDOW) return { remaining: ATTEMPT_LIMIT, cooldownUntil: null };
  return { remaining: Math.max(ATTEMPT_LIMIT - state.count, 0), cooldownUntil: null };
}

// What a new attempt does to the state. The same rules are checked again in firestore.rules.
export function nextAttemptCounts(state, now = Date.now()) {
  const resetting = !state || !!state.cooldownStart || now > state.windowStart + WINDOW;
  const count = resetting ? 1 : state.count + 1;
  return { resetting, count, total: (state?.total ?? 0) + 1, startCooldown: count >= ATTEMPT_LIMIT };
}

export const prepareQuestion = prepare;

// 3 quick questions for the daily challenge, taken from the modules the student finished
export function dailyQuestions(completedModules) {
  const pool = completedModules.flatMap((m) => ['beginner', 'intermediate'].flatMap((l) => BANK[m][l]));
  return shuffle(pool).slice(0, 3).map(prepare);
}

export { questionById };
