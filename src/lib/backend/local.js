import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { Platform } from 'react-native';
import { attemptStatus, nextAttemptCounts } from '../exam';

const USERS_KEY = 'ping.users';
const SESSION_KEY = 'ping.session';
const progressKey = (id) => `ping.progress.v2.${id}`;

// Session lives for the browser tab only (same behavior as before).
const sessionStore = {
  get() {
    try {
      if (Platform.OS === 'web' && typeof sessionStorage !== 'undefined')
        return sessionStorage.getItem(SESSION_KEY);
    } catch {}
    return null;
  },
  set(v) {
    try {
      if (Platform.OS === 'web' && typeof sessionStorage !== 'undefined')
        sessionStorage.setItem(SESSION_KEY, v);
    } catch {}
  },
  remove() {
    try {
      if (Platform.OS === 'web' && typeof sessionStorage !== 'undefined')
        sessionStorage.removeItem(SESSION_KEY);
    } catch {}
  },
};

const hash = (salt, pw) =>
  Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, salt + pw);

const PERSIST_KEY = 'ping.session.persist';

const toUser = (u) => ({
  id: u.id,
  firstName: u.firstName ?? '',
  middleInitial: u.middleInitial ?? '',
  lastName: u.lastName ?? '',
  studentNumber: u.studentNumber ?? '',
  yearLevel: u.yearLevel ?? '',
  username: u.username,
  name: u.name,
  email: u.email ?? '',
  role: u.role,
  section: u.section ?? '',
  active: u.active !== false,
  createdAt: u.createdAt ?? null,
  lastLogin: u.lastLogin ? new Date(u.lastLogin).getTime() : null,
});

async function makeUser({ name, username, email = '', password, role, firstName = '', middleInitial = '', lastName = '', studentNumber = '', yearLevel = '', section = '' }) {
  const salt = Crypto.randomUUID();
  return {
    id: Crypto.randomUUID(),
    username: username.trim().toLowerCase(),
    name: name.trim(),
    email: email.trim(),
    firstName,
    middleInitial,
    lastName,
    studentNumber,
    yearLevel,
    role,
    section,
    active: true,
    createdAt: new Date().toISOString(),
    salt,
    hash: await hash(salt, password),
  };
}

async function readUsers() {
  let list = JSON.parse((await AsyncStorage.getItem(USERS_KEY)) ?? '[]');
  if (list.length === 0) {
    list = [await makeUser({ name: 'Administrator', username: 'admin', password: 'admin123', role: 'admin' })];
    await AsyncStorage.setItem(USERS_KEY, JSON.stringify(list));
  }
  return list;
}
const writeUsers = (list) => AsyncStorage.setItem(USERS_KEY, JSON.stringify(list));

const local = {
  mode: 'local',

  // Returns { user, users }
  async init() {
    const list = await readUsers();
    const sid = sessionStore.get() ?? (await AsyncStorage.getItem(PERSIST_KEY).catch(() => null));
    const me = list.find((u) => u.id === sid && u.active !== false);
    return { user: me ? toUser(me) : null, users: list.map(toUser) };
  },

  async listUsers() {
    return (await readUsers()).map(toUser);
  },

  async signIn(username, password) {
    const list = await readUsers();
    const key = username.trim().toLowerCase();
    const found = list.find((u) => u.username === key || (u.email ?? '').toLowerCase() === key);
    if (!found || (await hash(found.salt, password)) !== found.hash)
      return { error: 'Wrong username or password.' };
    if (found.active === false) return { error: 'This account has been deactivated. Ask your instructor.' };
    sessionStore.set(found.id);
    await AsyncStorage.setItem(PERSIST_KEY, found.id).catch(() => {});
    found.lastLogin = new Date().toISOString();
    await writeUsers(list).catch(() => {});
    this.logActivity(found.id, { type: 'login', meta: {} }).catch(() => {});
    return { user: toUser(found) };
  },

  async signUp(form) {
    const list = await readUsers();
    const uname = form.username.trim().toLowerCase();
    const mail = form.email.trim().toLowerCase();
    if (list.some((u) => u.username === uname)) return { error: 'That username is taken.' };
    if (list.some((u) => (u.email ?? '').toLowerCase() === mail)) return { error: 'That email is already registered.' };
    const created = await makeUser({ ...form, username: uname, role: 'student' });
    await writeUsers([...list, created]);
    sessionStore.set(created.id);
    await AsyncStorage.setItem(PERSIST_KEY, created.id).catch(() => {});
    return { user: toUser(created) };
  },

  // Local mode cannot send emails, so there is nothing to verify
  async checkVerified() { return { verified: true }; },
  async resendVerification() { return { error: 'Email verification needs cloud mode (Firebase).' }; },
  async cancelVerification() {},

  async signOut() {
    sessionStore.remove();
    await AsyncStorage.removeItem(PERSIST_KEY).catch(() => {});
  },

  async updateUser(id, patch) {
    const allowed = ['name', 'email', 'section', 'active'];
    const list = await readUsers();
    const next = list.map((u) => {
      if (u.id !== id) return u;
      const copy = { ...u };
      allowed.forEach((k) => patch[k] !== undefined && (copy[k] = patch[k]));
      return copy;
    });
    await writeUsers(next);
    const hit = next.find((u) => u.id === id);
    return hit ? toUser(hit) : null;
  },

  async deleteUser(id) {
    await writeUsers((await readUsers()).filter((u) => u.id !== id));
    await AsyncStorage.removeItem(progressKey(id)).catch(() => {});
  },

  async changePassword(id, current, next) {
    const list = await readUsers();
    const u = list.find((x) => x.id === id);
    if (!u || (await hash(u.salt, current)) !== u.hash) return { error: 'Current password is wrong.' };
    const salt = Crypto.randomUUID();
    const h = await hash(salt, next);
    await writeUsers(list.map((x) => (x.id === id ? { ...x, salt, hash: h } : x)));
    return {};
  },

  // Local mode has no email, so the admin sets a new password.
  async adminResetPassword(id, next) {
    const salt = Crypto.randomUUID();
    const h = await hash(salt, next);
    await writeUsers((await readUsers()).map((x) => (x.id === id ? { ...x, salt, hash: h } : x)));
    return {};
  },

  async recoverPassword() {
    return { error: 'Offline mode cannot send emails. Ask your instructor to reset your password.' };
  },

  async loadProgress(id) {
    const raw = await AsyncStorage.getItem(progressKey(id));
    return raw ? JSON.parse(raw) : null;
  },
  async saveProgress(id, data) {
    await AsyncStorage.setItem(progressKey(id), JSON.stringify(data));
  },
  // ---- admin dashboard (local mode only sees what is on this device) ----
  async adminLoadAll() {
    const users = (await readUsers()).map(toUser);
    const ids = users.map((u) => u.id);
    const stats = await this.loadAllStats(ids);
    const progress = await this.loadAllProgress(ids);
    const attempts = [];
    const projects = [];
    const logs = [];
    for (const id of ids) {
      (await this.loadAttempts(id)).forEach((a) => attempts.push({ ...a, id: `${id}-${a.createdAt}` }));
      (await this.listProjects(id)).forEach((p) => projects.push({ ...p, uid: id }));
      JSON.parse((await AsyncStorage.getItem(`ping.activity.${id}`)) ?? '[]').forEach((l, i) =>
        logs.push({ ...l, uid: id, id: `${id}-${i}`, createdAt: new Date(l.createdAt).getTime() })
      );
    }
    const adminLogs = JSON.parse((await AsyncStorage.getItem('ping.adminlogs')) ?? '[]');
    const clean = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v));
    return {
      users,
      progress: clean(progress),
      stats: clean(stats),
      attempts: attempts.sort((a, b) => b.createdAt - a.createdAt),
      projects,
      logs: logs.sort((a, b) => b.createdAt - a.createdAt).slice(0, 400),
      adminLogs: adminLogs.sort((a, b) => b.createdAt - a.createdAt),
    };
  },
  async writeAdminLog(admin, entry) {
    const key = 'ping.adminlogs';
    const list = JSON.parse((await AsyncStorage.getItem(key)) ?? '[]');
    list.push({ adminUid: admin.id, adminEmail: admin.email ?? '', ...entry, createdAt: Date.now() });
    await AsyncStorage.setItem(key, JSON.stringify(list.slice(-200)));
  },

  // ---- lab projects (saved on this device) ----
  async listProjects(uid) {
    const list = JSON.parse((await AsyncStorage.getItem(`ping.labs.${uid}`)) ?? '[]');
    return list.sort((a, b) => b.updatedAt - a.updatedAt);
  },
  async saveProject(uid, p) {
    const key = `ping.labs.${uid}`;
    const list = JSON.parse((await AsyncStorage.getItem(key)) ?? '[]');
    const now = Date.now();
    const fields = {
      name: p.name,
      description: p.description ?? '',
      experiment: p.experiment,
      completed: !!p.completed,
      stateJson: p.stateJson,
      versions: p.versions ?? [],
    };
    let saved = null;
    if (p.id) {
      const i = list.findIndex((x) => x.id === p.id);
      if (i >= 0) {
        saved = { ...list[i], ...fields, updatedAt: now };
        list[i] = saved;
      }
    }
    if (!saved) {
      saved = { id: Crypto.randomUUID(), uid, ...fields, createdAt: now, updatedAt: now, createdRaw: null };
      list.push(saved);
    }
    await AsyncStorage.setItem(key, JSON.stringify(list));
    return saved;
  },
  async deleteProject(uid, id) {
    const key = `ping.labs.${uid}`;
    const list = JSON.parse((await AsyncStorage.getItem(key)) ?? '[]');
    await AsyncStorage.setItem(key, JSON.stringify(list.filter((x) => x.id !== id)));
  },
  async loadAllProjects() {
    return [];
  },

  // ---- exam attempts (limits are kept on this device) ----
  async getAttemptState(uid, quiz, level) {
    const raw = await AsyncStorage.getItem(`ping.attempt.${uid}.${quiz}.${level}`);
    return raw ? JSON.parse(raw) : null;
  },
  async startAttempt(uid, quiz, level) {
    const cur = await this.getAttemptState(uid, quiz, level);
    const st = attemptStatus(cur);
    if (st.cooldownUntil) return { ok: false, until: st.cooldownUntil };
    const now = Date.now();
    const n = nextAttemptCounts(cur, now);
    const next = {
      count: n.count,
      total: n.total,
      windowStart: n.resetting ? now : cur.windowStart,
      cooldownStart: n.startCooldown ? now : null,
    };
    await AsyncStorage.setItem(`ping.attempt.${uid}.${quiz}.${level}`, JSON.stringify(next));
    return { ok: true, remaining: Math.max(0, 3 - n.count) };
  },
  async saveAttempt(uid, result) {
    const key = `ping.attempts.${uid}`;
    const list = JSON.parse((await AsyncStorage.getItem(key)) ?? '[]');
    list.push({ ...result, uid, createdAt: Date.now() });
    await AsyncStorage.setItem(key, JSON.stringify(list.slice(-60)));
  },
  async loadAttempts(uid) {
    const list = JSON.parse((await AsyncStorage.getItem(`ping.attempts.${uid}`)) ?? '[]');
    return list.sort((a, b) => b.createdAt - a.createdAt);
  },
  async loadAllAttempts() {
    return [];
  },

  // ---- gamification stats + activity log (kept on this device) ----
  async loadStats(id) {
    const raw = await AsyncStorage.getItem(`ping.stats.${id}`);
    return raw ? JSON.parse(raw) : null;
  },
  async saveStats(id, data) {
    await AsyncStorage.setItem(`ping.stats.${id}`, JSON.stringify(data));
  },
  async loadAllStats(ids) {
    const out = {};
    const pairs = await AsyncStorage.multiGet(ids.map((i) => `ping.stats.${i}`));
    pairs.forEach(([, raw], i) => {
      try {
        out[ids[i]] = raw ? JSON.parse(raw) : null;
      } catch {
        out[ids[i]] = null;
      }
    });
    return out;
  },
  async logActivity(id, entry) {
    const key = `ping.activity.${id}`;
    const list = JSON.parse((await AsyncStorage.getItem(key)) ?? '[]');
    list.push({ ...entry, createdAt: new Date().toISOString() });
    await AsyncStorage.setItem(key, JSON.stringify(list.slice(-200)));
  },

  async loadAllProgress(ids) {
    const out = {};
    const pairs = await AsyncStorage.multiGet(ids.map(progressKey));
    pairs.forEach(([k, raw], i) => {
      try {
        out[ids[i]] = raw ? JSON.parse(raw) : null;
      } catch {
        out[ids[i]] = null;
      }
    });
    return out;
  },
};

export default local;
