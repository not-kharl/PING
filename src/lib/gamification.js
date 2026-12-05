// Pure helpers for XP, levels, streaks and badges. No storage or UI in here.
//
// How XP stays honest without a server (Spark plan):
//   XP is never stored. It is calculated from what a student has earned:
//   XP = sum of the points of every award key + 5 per active day.
//   Firestore rules only accept a fixed list of award keys, one per achievement,
//   and only one new "active day" per 20 hours, so XP cannot be inflated.

import { PACKET_IDS } from '../data/packets';

export const MODULE_IDS = ['1', '2', '3', '4', '5'];

// points for each kind of award. Keys look like "module_read:3" or "lab_ping"
export const XP = {
  packet_done: 10,
  activity_packetflow: 15,
  module_read: 20,
  quiz_pass: 50, // passing the beginner exam
  quiz_pass_i: 30, // passing the intermediate exam
  quiz_pass_a: 50, // passing the advanced exam
  quiz_perfect: 30,
  lab_ex1: 30,
  lab_ex2: 40,
  lab_ex3: 50,
  lab_ping: 15,
  lab_network: 25,
};
export const XP_PER_DAY = 5;
export const XP_PER_CHALLENGE = 15; // one daily challenge per day

const LABELS = {
  packet_done: 'Packet completed',
  activity_packetflow: 'Packet Flow demo finished',
  module_read: 'Module completed',
  quiz_pass: 'Beginner exam passed',
  quiz_pass_i: 'Intermediate exam passed',
  quiz_pass_a: 'Advanced exam passed',
  quiz_perfect: 'Perfect score',
  lab_ex1: 'Experiment complete: First ping',
  lab_ex2: 'Experiment complete: Two networks',
  lab_ex3: 'Experiment complete: Fix the network',
  lab_ping: 'First successful ping',
  lab_network: 'Network built',
};

export const awardType = (key) => key.split(':')[0];
export const awardPoints = (key) => XP[awardType(key)] ?? 0;
export const awardLabel = (key) => LABELS[awardType(key)] ?? 'Achievement';

// every award key the app can give (firestore.rules uses the same list)
export const AWARD_KEYS = [
  ...PACKET_IDS.map((i) => `packet_done:${i}`),
  'activity_packetflow',
  ...MODULE_IDS.map((i) => `module_read:${i}`),
  ...MODULE_IDS.map((i) => `quiz_pass:${i}`),
  ...MODULE_IDS.map((i) => `quiz_pass_i:${i}`),
  ...MODULE_IDS.map((i) => `quiz_pass_a:${i}`),
  ...MODULE_IDS.map((i) => `quiz_perfect:${i}`),
  'lab_ping',
  'lab_network',
  'lab_ex1',
  'lab_ex2',
  'lab_ex3',
];

// ---- levels: level 2 at 60 XP, 3 at 240, 4 at 540, 5 at 960 ...
export const xpForLevel = (level) => 60 * (level - 1) ** 2;
export const levelFromXp = (xp) => 1 + Math.floor(Math.sqrt(xp / 60));

// ---- days and streaks (day = local calendar date)
export const dayKey = (d = new Date()) => {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};
const yesterdayKey = () => {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return dayKey(d);
};

export const EMPTY_STATS = {
  awarded: {},
  badges: {},
  days: 0,
  streak: 0,
  bestStreak: 0,
  lastDay: '',
  challenges: 0, // daily challenges completed (one per day)
  challengeDay: '',
};

// Returns the fields to change when a new day starts, or null if already counted today
export function dayUpdate(stats, today = dayKey()) {
  if (stats.lastDay === today) return null;
  const streak = stats.lastDay === yesterdayKey() ? stats.streak + 1 : 1;
  return {
    days: stats.days + 1,
    streak,
    bestStreak: Math.max(stats.bestStreak, streak),
    lastDay: today,
  };
}

// ---- numbers shown in the UI
export function summarize(stats) {
  const keys = Object.keys(stats.awarded ?? {});
  const xp = keys.reduce((n, k) => n + awardPoints(k), 0) + (stats.days ?? 0) * XP_PER_DAY + (stats.challenges ?? 0) * XP_PER_CHALLENGE;
  const level = levelFromXp(xp);
  const from = xpForLevel(level);
  const to = xpForLevel(level + 1);
  const count = (t) => keys.filter((k) => awardType(k) === t).length;
  return {
    xp,
    level,
    levelFrom: from,
    levelTo: to,
    levelPct: Math.round(((xp - from) / (to - from)) * 100),
    packetsDone: count('packet_done'),
    flowDone: keys.includes('activity_packetflow'),
    modulesRead: count('module_read'),
    quizzesPassed: count('quiz_pass'),
    intPasses: count('quiz_pass_i'),
    advPasses: count('quiz_pass_a'),
    challenges: stats.challenges ?? 0,
    perfects: count('quiz_perfect'),
    labExperiments: keys.filter((k) => /^lab_ex\d$/.test(k)).length,
    labPing: keys.includes('lab_ping'),
    labNetwork: keys.includes('lab_network'),
    streak: stats.streak ?? 0,
    bestStreak: stats.bestStreak ?? 0,
  };
}

// ---- badges
export const BADGES = [
  { id: 'packet_rookie', title: 'Packet Rookie', desc: 'Complete your first packet', icon: 'cube', color: '#0ea5e9', test: (s) => s.packetsDone >= 1 },
  { id: 'packet_master', title: 'Packet Master', desc: 'Complete every packet', icon: 'layers', color: '#8b5cf6', test: (s) => s.packetsDone >= PACKET_IDS.length },
  { id: 'flow_explorer', title: 'Flow Explorer', desc: 'Finish the Packet Flow demo', icon: 'paper-plane', color: '#14b8a6', test: (s) => s.flowDone },
  { id: 'first_steps', title: 'First Steps', desc: 'Complete your first module', icon: 'footsteps', color: '#3b82f6', test: (s) => s.modulesRead >= 1 },
  { id: 'bookworm', title: 'Bookworm', desc: 'Complete all 5 modules', icon: 'library', color: '#8b5cf6', test: (s) => s.modulesRead >= MODULE_IDS.length },
  { id: 'challenger', title: 'Challenger', desc: 'Finish a daily challenge', icon: 'calendar', color: '#f59e0b', test: (s) => s.challenges >= 1 },
  { id: 'daily_7', title: 'Daily Grinder', desc: 'Finish 7 daily challenges', icon: 'medal', color: '#ef4444', test: (s) => s.challenges >= 7 },
  { id: 'advanced_clear', title: 'Advanced Clear', desc: 'Pass an advanced exam', icon: 'rocket', color: '#ec4899', test: (s) => s.advPasses >= 1 },
  { id: 'quiz_passer', title: 'Quiz Passer', desc: 'Pass your first quiz', icon: 'checkmark-done', color: '#10b981', test: (s) => s.quizzesPassed >= 1 },
  { id: 'perfectionist', title: 'Perfectionist', desc: 'Get a perfect quiz score', icon: 'star', color: '#f59e0b', test: (s) => s.perfects >= 1 },
  { id: 'quiz_master', title: 'Quiz Master', desc: 'Pass all 5 quizzes', icon: 'trophy', color: '#f4511e', test: (s) => s.quizzesPassed >= MODULE_IDS.length },
  { id: 'streak_3', title: 'On a Roll', desc: '3-day learning streak', icon: 'flame', color: '#ef4444', test: (s) => s.bestStreak >= 3 },
  { id: 'streak_7', title: 'Unstoppable', desc: '7-day learning streak', icon: 'rocket', color: '#ec4899', test: (s) => s.bestStreak >= 7 },
  { id: 'level_3', title: 'Rising Star', desc: 'Reach level 3', icon: 'trending-up', color: '#14b8a6', test: (s) => s.level >= 3 },
  { id: 'level_5', title: 'Network Pro', desc: 'Reach level 5', icon: 'ribbon', color: '#6a5ae0', test: (s) => s.level >= 5 },
  { id: 'experimenter', title: 'Experimenter', desc: 'Complete a lab experiment', icon: 'flask', color: '#0ea5e9', test: (s) => s.labExperiments >= 1 },
  { id: 'lab_master', title: 'Lab Master', desc: 'Complete all 3 experiments', icon: 'medal', color: '#f4511e', test: (s) => s.labExperiments >= 3 },
  { id: 'lab_rookie', title: 'Lab Rookie', desc: 'Send a successful ping', icon: 'paper-plane', color: '#0ea5e9', test: (s) => s.labPing },
  { id: 'architect', title: 'Architect', desc: 'Build a working network', icon: 'git-network', color: '#84cc16', test: (s) => s.labNetwork },
];
export const BADGE_IDS = BADGES.map((b) => b.id);

// badge ids that are newly earned, given the current stats
export function newBadges(stats) {
  const s = summarize(stats);
  return BADGES.filter((b) => !stats.badges?.[b.id] && b.test(s));
}
