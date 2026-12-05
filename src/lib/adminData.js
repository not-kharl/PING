import { lessons } from '../data/lessons';
import { PACKET_IDS, packetById } from '../data/packets';
import { questionById } from '../data/questionBank';
import { quizzes } from '../data/quizzes';
import backend from './backend';
import { BADGES, EMPTY_STATS, dayKey, summarize } from './gamification';
import { LEVEL_INFO, LEVEL_ORDER } from './exam';

// ---------- loading (one snapshot is kept in memory so screens share it) ----------
let cache = null;
export const getSnapshot = () => cache;

export async function loadSnapshot() {
  const raw = await backend.adminLoadAll();
  cache = { ...raw, loadedAt: Date.now() };
  return cache;
}

const DAY = 86400000;
const MODULES = lessons.map((l) => l.id);

// ---------- small helpers ----------
export const studentsOf = (snap) => snap.users.filter((u) => u.role === 'student');
export const statsOf = (snap, uid) => ({ ...EMPTY_STATS, ...(snap.stats[uid] ?? {}) });
const modulesDone = (p) => MODULES.filter((m) => p?.[`lesson${m}`]).length;
const packetsDone = (p) => PACKET_IDS.filter((id) => p?.packets?.[id]?.done).length;
const avg = (list) => (list.length ? Math.round(list.reduce((n, x) => n + x, 0) / list.length) : null);
export const daysAgo = (ms) => (ms ? Math.floor((Date.now() - ms) / DAY) : null);
export const dayKeyAgo = (days) => dayKey(new Date(Date.now() - days * DAY));

// one row of the user list
export function studentRow(snap, u) {
  const st = statsOf(snap, u.id);
  const sum = summarize(st);
  const attempts = snap.attempts.filter((a) => a.uid === u.id);
  return {
    user: u,
    xp: sum.xp,
    level: sum.level,
    streak: sum.streak,
    modules: modulesDone(snap.progress[u.id]),
    packets: packetsDone(snap.progress[u.id]),
    attempts: attempts.length,
    avgScore: avg(attempts.map((a) => a.pct)),
    lastDay: st.lastDay || '',
  };
}

// ---------- overview numbers ----------
export function overview(snap) {
  const students = studentsOf(snap);
  const today = dayKey();
  const month = dayKeyAgo(30);
  const week = dayKeyAgo(7);
  const stats = students.map((s) => statsOf(snap, s.id));
  const rows = students.map((s) => studentRow(snap, s));

  const studentIds = new Set(students.map((s) => s.id));
  const attempts = snap.attempts.filter((a) => studentIds.has(a.uid));

  // quiz performance by quiz and difficulty
  const perQuiz = quizzes.map((q) => ({
    quiz: q,
    levels: LEVEL_ORDER.map((lv) => {
      const list = attempts.filter((a) => a.quiz === q.id && a.level === lv);
      return { level: lv, count: list.length, avg: avg(list.map((a) => a.pct)), pass: list.length ? Math.round((list.filter((a) => a.passed).length / list.length) * 100) : null };
    }),
  }));

  // questions that most students still need practice on
  const miss = {};
  students.forEach((s) => Object.entries(snap.progress[s.id]?.qmiss ?? {}).forEach(([id, n]) => (miss[id] = (miss[id] ?? 0) + (n > 0 ? 1 : 0))));
  const mostMissed = Object.entries(miss)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([id, count]) => ({ id, count, q: questionById(id) }))
    .filter((x) => x.q);

  // lab
  const labProjects = snap.projects.filter((p) => studentIds.has(p.uid));
  const labCount = (key) => stats.filter((s) => s.awarded?.[key]).length;

  // activity in the last 7 days, by kind
  const recent = snap.logs.filter((l) => l.createdAt >= Date.now() - 7 * DAY);
  const byType = {};
  recent.forEach((l) => (byType[l.type] = (byType[l.type] ?? 0) + 1));

  return {
    total: students.length,
    accountsActive: students.filter((s) => s.active).length,
    dau: stats.filter((s) => s.lastDay === today).length,
    wau: stats.filter((s) => s.lastDay >= week && s.lastDay).length,
    mau: stats.filter((s) => s.lastDay >= month && s.lastDay).length,
    modulesCompleted: students.reduce((n, s) => n + modulesDone(snap.progress[s.id]), 0),
    modulesPossible: students.length * MODULES.length,
    packetsCompleted: students.reduce((n, s) => n + packetsDone(snap.progress[s.id]), 0),
    avgScore: avg(attempts.map((a) => a.pct)),
    attempts: attempts.length,
    passRate: attempts.length ? Math.round((attempts.filter((a) => a.passed).length / attempts.length) * 100) : null,
    avgXp: avg(rows.map((r) => r.xp)),
    avgStreak: avg(rows.map((r) => r.streak)),
    avgLevel: avg(rows.map((r) => r.level)),
    perQuiz,
    mostMissed,
    lab: {
      projects: labProjects.length,
      completed: labProjects.filter((p) => p.completed).length,
      ping: labCount('lab_ping'),
      ex1: labCount('lab_ex1'),
      ex2: labCount('lab_ex2'),
      ex3: labCount('lab_ex3'),
    },
    byType: Object.entries(byType).sort((a, b) => b[1] - a[1]),
    top: [...rows].sort((a, b) => b.xp - a.xp).slice(0, 5),
    counts: {
      users: snap.users.length,
      progress: Object.keys(snap.progress).length,
      achievements: Object.keys(snap.stats).length,
      quizAttempts: snap.attempts.length,
      labProjects: snap.projects.length,
      activityLogs: snap.logs.length,
      adminLogs: snap.adminLogs.length,
    },
  };
}

// ---------- suspicious activity (signals only, an admin decides what they mean) ----------
export const LIMITS = { attemptsPerDay: 8, fastSeconds: 45, fastPct: 90, errors: 5 };

export function suspicious(snap) {
  const out = [];
  const dayAgo = Date.now() - DAY;
  studentsOf(snap).forEach((u) => {
    const reasons = [];
    const mine = snap.attempts.filter((a) => a.uid === u.id);
    const lastDay = mine.filter((a) => a.createdAt >= dayAgo).length;
    if (lastDay >= LIMITS.attemptsPerDay) reasons.push(`${lastDay} exam attempts in 24 hours`);
    const fast = mine.filter((a) => a.seconds > 0 && a.seconds < LIMITS.fastSeconds && a.pct >= LIMITS.fastPct).length;
    if (fast) reasons.push(`${fast} exam${fast > 1 ? 's' : ''} finished in under ${LIMITS.fastSeconds}s with ${LIMITS.fastPct}%+`);
    const errors = snap.logs.filter((l) => l.uid === u.id && l.type === 'error').length;
    if (errors >= LIMITS.errors) reasons.push(`${errors} failed operations`);
    if (reasons.length) out.push({ user: u, reasons });
  });
  return out;
}

// ---------- one student ----------
export function profileOf(snap, uid) {
  const user = snap.users.find((u) => u.id === uid);
  if (!user) return null;
  const st = statsOf(snap, uid);
  const sum = summarize(st);
  const p = snap.progress[uid] ?? {};
  const attempts = snap.attempts.filter((a) => a.uid === uid).sort((a, b) => b.createdAt - a.createdAt);
  const projects = snap.projects.filter((x) => x.uid === uid);
  const logs = snap.logs.filter((l) => l.uid === uid).sort((a, b) => b.createdAt - a.createdAt).slice(0, 40);

  // where the student needs help
  const needs = [];
  quizzes.forEach((q) => {
    const best = LEVEL_ORDER.map((lv) => p.levels?.[q.id]?.[lv]).filter((x) => x !== undefined);
    if (best.length && Math.max(...best) < q.passPercent) needs.push(`Quiz ${q.id}: best score is only ${Math.max(...best)}%`);
  });
  const byModule = {};
  Object.entries(p.qmiss ?? {}).forEach(([id, n]) => n > 0 && (byModule[id[0]] = (byModule[id[0]] ?? 0) + 1));
  Object.entries(byModule).forEach(([m, n]) => n >= 3 && needs.push(`Module ${m}: ${n} exam questions still need practice`));
  PACKET_IDS.forEach((id) => {
    const pk = p.packets?.[id];
    if (pk && !pk.done && (pk.misses ?? 0) >= 2) needs.push(`Packet ${id} (${packetById(id)?.title}): missed ${pk.misses} times`);
  });
  const idle = st.lastDay ? Math.floor((Date.now() - new Date(st.lastDay).getTime()) / DAY) : null;
  if (idle !== null && idle >= 7) needs.push(`No activity for ${idle} days`);
  if (!st.lastDay) needs.push('Has not started yet');

  return {
    user,
    sum,
    stats: st,
    badges: BADGES.filter((b) => st.badges?.[b.id]),
    progress: p,
    modules: modulesDone(p),
    packets: packetsDone(p),
    attempts,
    projects,
    logs,
    needs,
    levels: p.levels ?? {},
  };
}

// ---------- CSV export of the class ----------
export function classCsv(snap) {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const head = ['Name', 'Email', 'Student number', 'Section', 'Status', 'Level', 'XP', 'Streak', 'Modules done', 'Packets done', 'Exam attempts', 'Average exam %', 'Last active day'];
  const lines = studentsOf(snap).map((u) => {
    const r = studentRow(snap, u);
    return [u.name, u.email, u.studentNumber, u.section, u.active ? 'Active' : 'Deactivated', r.level, r.xp, r.streak, r.modules, r.packets, r.attempts, r.avgScore ?? '', r.lastDay].map(esc).join(',');
  });
  return [head.map(esc).join(','), ...lines].join('\n');
}

export { LEVEL_INFO };

// ---------- small display helpers for the admin screens ----------
export const nameOf = (snap, uid) => snap.users.find((u) => u.id === uid)?.name ?? 'Unknown user';

export function timeAgo(ms) {
  if (!ms) return 'never';
  const s = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}

export function describeLog(l) {
  const m = l.meta ?? {};
  switch (l.type) {
    case 'login': return 'Signed in';
    case 'award': return `Reward earned (${m.key})`;
    case 'exam_start': return `Started exam: quiz ${m.quiz}, ${m.level}`;
    case 'exam_submit': return `Submitted exam: quiz ${m.quiz}, ${m.level}, ${m.score}/10${m.timedOut ? ' (time ran out)' : ''}`;
    case 'quiz_attempt': return `Quiz ${m.quiz} attempt: ${m.score}/${m.total}`;
    case 'packet_open': return `Opened packet ${m.packet}`;
    case 'packet_complete': return `Finished packet ${m.packet}`;
    case 'daily_challenge': return 'Finished the daily challenge';
    case 'lab_start': return `Started experiment ${m.experiment}`;
    case 'lab_complete': return `Completed experiment ${m.experiment}`;
    case 'lab_save': return 'Saved a lab project';
    case 'lab_open': return 'Opened a lab project';
    case 'error': return `Failed operation: ${m.where ?? 'unknown'} (${m.code ?? '?'})`;
    default: return l.type;
  }
}

export const ADMIN_ACTIONS = {
  user_activated: 'Activated an account',
  user_deactivated: 'Deactivated an account',
  section_changed: 'Changed a section',
  password_reset: 'Sent a password reset',
  user_deleted: 'Deleted a user',
};
