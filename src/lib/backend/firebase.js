import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  EmailAuthProvider,
  createUserWithEmailAndPassword,
  signOut as fbSignOut,
  getAuth,
  getReactNativePersistence,
  initializeAuth,
  reauthenticateWithCredential,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  updatePassword,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { Platform } from 'react-native';
import { firebaseConfig } from '../../config/firebaseConfig';
import { ATTEMPT_LIMIT, attemptStatus, nextAttemptCounts } from '../exam';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
let auth;
try {
  auth =
    Platform.OS === 'web'
      ? getAuth(app)
      : initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });
} catch {
  auth = getAuth(app); // already initialised (fast refresh)
}
const db = getFirestore(app);

const toUser = (id, d) => ({
  id,
  firstName: d.firstName ?? '',
  middleInitial: d.middleInitial ?? '',
  lastName: d.lastName ?? '',
  studentNumber: d.studentNumber ?? '',
  yearLevel: d.yearLevel ?? '',
  username: d.username,
  name: d.name,
  email: d.email ?? '',
  role: d.role,
  section: d.section ?? '',
  active: d.active !== false,
  createdAt: d.createdAt ?? null,
  lastLogin: d.lastLogin?.toMillis?.() ?? null,
});

const friendly = (e) => {
  const c = e?.code ?? '';
  if (c.includes('invalid-credential') || c.includes('wrong-password') || c.includes('user-not-found'))
    return 'Wrong username or password.';
  if (c.includes('email-already-in-use')) return 'That email is already registered.';
  if (c.includes('invalid-email')) return 'Please enter a valid email address.';
  if (c.includes('weak-password')) return 'Password must be at least 6 characters.';
  if (c.includes('network')) return 'No internet connection.';
  if (c.includes('too-many-requests')) return 'Too many attempts. Try again later.';
  if (c.includes('requires-recent-login')) return 'Please log in again, then retry.';
  return e?.message ?? 'Something went wrong.';
};

async function profileOf(uid) {
  const snap = await getDoc(doc(db, 'users', uid));
  return snap.exists() ? toUser(uid, snap.data()) : null;
}

const cloud = {
  mode: 'cloud',

  async init() {
    // wait for Firebase to restore a saved session
    await auth.authStateReady?.();
    const cu = auth.currentUser;
    if (!cu) return { user: null, users: [] };
    const me = await profileOf(cu.uid).catch(() => null);
    if (!me || !me.active || (!cu.emailVerified && me.role !== 'admin')) {
      await fbSignOut(auth);
      return { user: null, users: [] };
    }
    return { user: me, users: me.role === 'admin' ? await this.listUsers() : [me] };
  },

  async listUsers() {
    const snap = await getDocs(collection(db, 'users'));
    return snap.docs.map((d) => toUser(d.id, d.data()));
  },

  async signIn(username, password) {
    try {
      const key = username.trim().toLowerCase();
      let email = key;
      if (!key.includes('@')) {
        const map = await getDoc(doc(db, 'usernames', key));
        if (!map.exists()) return { error: 'Wrong username or password.' };
        email = map.data().email;
      }
      const cred = await signInWithEmailAndPassword(auth, email, password);
      const me = await profileOf(cred.user.uid);
      if (!me) {
        await fbSignOut(auth);
        return { error: 'This account no longer exists.' };
      }
      if (!me.active) {
        await fbSignOut(auth);
        return { error: 'This account has been deactivated. Ask your instructor.' };
      }
      // students must confirm their CvSU email first (admins are created by hand)
      if (!cred.user.emailVerified && me.role !== 'admin') return { pending: true, email: cred.user.email };
      // remember the login for the admin dashboard (best effort, never blocks signing in)
      updateDoc(doc(db, 'users', cred.user.uid), { lastLogin: serverTimestamp() }).catch(() => {});
      this.logActivity(cred.user.uid, { type: 'login', meta: {} }).catch(() => {});
      return { user: me };
    } catch (e) {
      return { error: friendly(e) };
    }
  },

  async signUp(form) {
    const uname = form.username.trim().toLowerCase();
    try {
      if ((await getDoc(doc(db, 'usernames', uname))).exists())
        return { error: 'That username is taken.' };
      const cred = await createUserWithEmailAndPassword(auth, form.email.trim(), form.password);
      const data = {
        username: uname,
        name: form.name.trim(),
        firstName: form.firstName ?? '',
        middleInitial: form.middleInitial ?? '',
        lastName: form.lastName ?? '',
        studentNumber: form.studentNumber ?? '',
        yearLevel: form.yearLevel ?? '',
        email: form.email.trim(),
        role: 'student',
        section: form.section ?? '',
        active: true,
        createdAt: new Date().toISOString(),
      };
      await setDoc(doc(db, 'users', cred.user.uid), data);
      await setDoc(doc(db, 'usernames', uname), { uid: cred.user.uid, email: form.email.trim() });
      await sendEmailVerification(cred.user);
      return { pending: true, email: data.email };
    } catch (e) {
      return { error: friendly(e) };
    }
  },

  // ---- email verification (Firebase sends a link to the student's email) ----
  async checkVerified() {
    const cu = auth.currentUser;
    if (!cu) return { error: 'Session expired. Please sign in again.' };
    try {
      await reload(cu);
      if (!cu.emailVerified) return { verified: false };
      const me = await profileOf(cu.uid);
      return me?.active ? { verified: true, user: me } : { error: 'This account is not available.' };
    } catch (e) {
      return { error: friendly(e) };
    }
  },
  async resendVerification() {
    try {
      await sendEmailVerification(auth.currentUser);
      return { message: 'Verification email sent again.' };
    } catch (e) {
      return { error: friendly(e) };
    }
  },
  async cancelVerification() {
    await fbSignOut(auth).catch(() => {});
  },

  async signOut() {
    await fbSignOut(auth);
  },

  async updateUser(id, patch) {
    const allowed = ['name', 'email', 'section', 'active'];
    const clean = {};
    allowed.forEach((k) => patch[k] !== undefined && (clean[k] = patch[k]));
    await updateDoc(doc(db, 'users', id), clean);
    return profileOf(id);
  },

  // Removes the profile and progress. (The sign-in itself can only be
  // removed from the Firebase console; with no profile the user can't enter.)
  async deleteUser(id) {
    const me = await profileOf(id);
    if (me) await deleteDoc(doc(db, 'usernames', me.username)).catch(() => {});
    await deleteDoc(doc(db, 'learningProgress', id)).catch(() => {});
    await deleteDoc(doc(db, 'users', id));
  },

  async changePassword(id, current, next) {
    try {
      const cu = auth.currentUser;
      await reauthenticateWithCredential(cu, EmailAuthProvider.credential(cu.email, current));
      await updatePassword(cu, next);
      return {};
    } catch (e) {
      return { error: friendly(e) };
    }
  },

  async adminResetPassword(id) {
    const me = await profileOf(id);
    if (!me?.email) return { error: 'This user has no email on file.' };
    try {
      await sendPasswordResetEmail(auth, me.email);
      return { message: `Reset link sent to ${me.email}.` };
    } catch (e) {
      return { error: friendly(e) };
    }
  },

  async recoverPassword(email) {
    try {
      await sendPasswordResetEmail(auth, email.trim());
      return { message: 'If that email is registered, a reset link has been sent.' };
    } catch (e) {
      return { error: friendly(e) };
    }
  },

  async loadProgress(id) {
    const snap = await getDoc(doc(db, 'learningProgress', id));
    return snap.exists() ? snap.data() : null;
  },
  async saveProgress(id, data) {
    await setDoc(doc(db, 'learningProgress', id), { ...data, updatedAt: new Date().toISOString() });
  },
  // ---- admin dashboard: read everything once, and keep an audit trail ----
  async adminLoadAll() {
    const ms = (t) => t?.toMillis?.() ?? null;
    const [users, progress, stats, attempts, projects, logs, adminLogs] = await Promise.all([
      getDocs(collection(db, 'users')),
      getDocs(collection(db, 'learningProgress')),
      getDocs(collection(db, 'achievements')),
      getDocs(query(collection(db, 'quizAttempts'), orderBy('createdAt', 'desc'), limit(500))),
      getDocs(query(collection(db, 'labProjects'), orderBy('updatedAt', 'desc'), limit(300))),
      getDocs(query(collection(db, 'activityLogs'), orderBy('createdAt', 'desc'), limit(400))),
      getDocs(query(collection(db, 'adminLogs'), orderBy('createdAt', 'desc'), limit(100))),
    ]);
    const byId = (snap) => Object.fromEntries(snap.docs.map((d) => [d.id, d.data()]));
    return {
      users: users.docs.map((d) => toUser(d.id, d.data())),
      progress: byId(progress),
      stats: byId(stats),
      attempts: attempts.docs.map((d) => ({ id: d.id, ...d.data(), createdAt: ms(d.data().createdAt) ?? 0 })),
      projects: projects.docs.map((d) => ({ id: d.id, ...d.data(), createdAt: ms(d.data().createdAt) ?? 0, updatedAt: ms(d.data().updatedAt) ?? 0 })),
      logs: logs.docs.map((d) => ({ id: d.id, ...d.data(), createdAt: ms(d.data().createdAt) ?? 0 })),
      adminLogs: adminLogs.docs.map((d) => ({ id: d.id, ...d.data(), createdAt: ms(d.data().createdAt) ?? 0 })),
    };
  },
  async writeAdminLog(admin, entry) {
    await addDoc(collection(db, 'adminLogs'), {
      adminUid: admin.id,
      adminEmail: admin.email ?? '',
      action: String(entry.action).slice(0, 40),
      target: entry.target ?? '',
      meta: entry.meta ?? {},
      createdAt: serverTimestamp(),
    });
  },

  // ---- lab projects (collection "labProjects") ----
  async listProjects(uid) {
    const snap = await getDocs(query(collection(db, 'labProjects'), where('uid', '==', uid)));
    return snap.docs
      .map((d) => {
        const x = d.data();
        return { id: d.id, ...x, createdRaw: x.createdAt, createdAt: x.createdAt?.toMillis?.() ?? 0, updatedAt: x.updatedAt?.toMillis?.() ?? 0 };
      })
      .sort((a, b) => b.updatedAt - a.updatedAt);
  },
  async saveProject(uid, p) {
    const base = {
      uid,
      name: p.name,
      description: p.description ?? '',
      experiment: p.experiment,
      completed: !!p.completed,
      stateJson: p.stateJson,
      versions: p.versions ?? [],
    };
    if (!p.id) {
      const ref = await addDoc(collection(db, 'labProjects'), { ...base, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
      const created = (await getDoc(ref)).data()?.createdAt ?? null; // kept exactly, later saves must not change it
      return { id: ref.id, ...base, createdRaw: created, createdAt: Date.now(), updatedAt: Date.now() };
    }
    await setDoc(doc(db, 'labProjects', p.id), { ...base, createdAt: p.createdRaw, updatedAt: serverTimestamp() });
    return { id: p.id, ...base, createdRaw: p.createdRaw, createdAt: p.createdAt, updatedAt: Date.now() };
  },
  async deleteProject(uid, id) {
    await deleteDoc(doc(db, 'labProjects', id));
  },
  async loadAllProjects() {
    const snap = await getDocs(collection(db, 'labProjects'));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  },

  // ---- exam attempts: limit + cooldown, enforced again by firestore.rules ----
  async getAttemptState(uid, quiz, level) {
    const snap = await getDoc(doc(db, 'attemptStates', `${uid}_${quiz}_${level}`));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      count: d.count,
      total: d.total,
      windowStart: d.windowStart?.toMillis?.() ?? 0,
      cooldownStart: d.cooldownStart ? d.cooldownStart.toMillis() : null,
      rawWindow: d.windowStart, // kept exactly, the rules compare it
    };
  },
  async startAttempt(uid, quiz, level) {
    try {
      const cur = await this.getAttemptState(uid, quiz, level);
      const st = attemptStatus(cur);
      if (st.cooldownUntil) return { ok: false, until: st.cooldownUntil };
      const n = nextAttemptCounts(cur);
      await setDoc(doc(db, 'attemptStates', `${uid}_${quiz}_${level}`), {
        uid,
        quiz,
        level,
        count: n.count,
        total: n.total,
        windowStart: n.resetting ? serverTimestamp() : cur.rawWindow,
        cooldownStart: n.startCooldown ? serverTimestamp() : null,
      });
      return { ok: true, remaining: Math.max(0, ATTEMPT_LIMIT - n.count) };
    } catch (e) {
      return { ok: false, error: friendly(e) };
    }
  },
  async saveAttempt(uid, r) {
    await addDoc(collection(db, 'quizAttempts'), {
      uid,
      quiz: r.quiz,
      level: r.level,
      score: r.score,
      total: r.total,
      pct: r.pct,
      passed: r.passed,
      seconds: r.seconds,
      timedOut: !!r.timedOut,
      items: r.items,
      createdAt: serverTimestamp(),
    });
  },
  async loadAttempts(uid) {
    const snap = await getDocs(query(collection(db, 'quizAttempts'), where('uid', '==', uid)));
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data(), createdAt: d.data().createdAt?.toMillis?.() ?? 0 }))
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 30);
  },
  async loadAllAttempts() {
    const snap = await getDocs(collection(db, 'quizAttempts'));
    return snap.docs.map((d) => ({ id: d.id, ...d.data(), createdAt: d.data().createdAt?.toMillis?.() ?? 0 }));
  },

  // ---- gamification stats (collection "achievements") + activity log ----
  async loadStats(id) {
    const snap = await getDoc(doc(db, 'achievements', id));
    return snap.exists() ? snap.data() : null;
  },
  // dayStamp only changes when a new active day is counted (the rules check this)
  async saveStats(id, data, { created = false, dayChanged = false, challengeChanged = false } = {}) {
    const payload = {
      awarded: data.awarded,
      badges: data.badges,
      days: data.days,
      streak: data.streak,
      bestStreak: data.bestStreak,
      lastDay: data.lastDay,
      dayStamp: created || dayChanged ? serverTimestamp() : data.dayStamp,
      challenges: data.challenges ?? 0,
      challengeDay: data.challengeDay ?? '',
      challengeStamp: challengeChanged ? serverTimestamp() : created ? null : data.challengeStamp ?? null,
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'achievements', id), payload);
  },
  async loadAllStats() {
    const snap = await getDocs(collection(db, 'achievements'));
    const out = {};
    snap.docs.forEach((d) => (out[d.id] = d.data()));
    return out;
  },
  async logActivity(id, entry) {
    await addDoc(collection(db, 'activityLogs'), {
      uid: id,
      type: String(entry.type).slice(0, 40),
      meta: entry.meta ?? {},
      createdAt: serverTimestamp(),
    });
  },

  async loadAllProgress() {
    const snap = await getDocs(collection(db, 'learningProgress'));
    const out = {};
    snap.docs.forEach((d) => (out[d.id] = d.data()));
    return out;
  },
};

export default cloud;
