import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import backend, { isCloud } from './backend';

const AuthContext = createContext(null);
const REMEMBER_KEY = 'ping.remember';

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pendingEmail, setPendingEmail] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        // "Remember me" was off last time: start signed out
        if ((await AsyncStorage.getItem(REMEMBER_KEY)) === '0') await backend.signOut();
        const res = await backend.init();
        setUser(res.user);
        setUsers(res.users);
      } catch {
        // storage / network unavailable: start signed out
      }
      setLoading(false);
    })();
  }, []);

  const refreshUsers = useCallback(async () => {
    try {
      setUsers(await backend.listUsers());
    } catch {
      // keep the previous list
    }
  }, []);

  const signIn = async (username, password, remember = true) => {
    if (!username.trim() || !password) return 'Enter your username/email and password.';
    const res = await backend.signIn(username, password);
    if (res.error) return res.error;
    AsyncStorage.setItem(REMEMBER_KEY, remember ? '1' : '0').catch(() => {});
    if (res.pending) {
      setPendingEmail(res.email);
      return null;
    }
    setUser(res.user);
    if (res.user.role === 'admin') refreshUsers();
    else setUsers([res.user]);
    return null;
  };

  // form: { firstName, lastName, studentNumber, section, email, password, confirm }
  const CVSU_EMAIL = /^[^\s@]+@cvsu\.edu\.ph$/i;
  const signUp = async (form) => {
    const f = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v]));
    if (!f.firstName) return 'Please enter your first name.';
    if (!f.lastName) return 'Please enter your last name.';
    if (f.studentNumber.length < 5) return 'Please enter your student number.';
    if (!f.section) return 'Please enter your section (example: BSIT 3-7).';
    if (!CVSU_EMAIL.test(f.email)) return 'Please use your CvSU email (name@cvsu.edu.ph).';
    if (form.password.length < 8 || !/[A-Za-z]/.test(form.password) || !/\d/.test(form.password))
      return 'Password needs at least 8 characters with a letter and a number.';
    if (form.password !== form.confirm) return 'Passwords do not match.';

    // username is taken from the email, so students only log in with their CvSU email
    const username = f.email.split('@')[0].toLowerCase().replace(/[^a-z0-9_.]/g, '_');
    const res = await backend.signUp({
      name: `${f.firstName} ${f.lastName}`,
      firstName: f.firstName,
      lastName: f.lastName,
      studentNumber: f.studentNumber,
      section: f.section.toUpperCase(),
      username,
      email: f.email.toLowerCase(),
      password: form.password,
    });
    if (res.error) return res.error;
    AsyncStorage.setItem(REMEMBER_KEY, '1').catch(() => {});
    if (res.pending) {
      setPendingEmail(res.email);
      return null;
    }
    setUser(res.user);
    setUsers([res.user]);
    return null;
  };

  // ---- email verification ----
  const checkVerified = async () => {
    const res = await backend.checkVerified();
    if (res.verified) {
      setPendingEmail(null);
      setUser(res.user ?? null);
      if (res.user) setUsers([res.user]);
    }
    return res;
  };
  const resendVerification = () => backend.resendVerification();
  const cancelVerification = async () => {
    await backend.cancelVerification();
    setPendingEmail(null);
  };

  const signOut = async () => {
    await backend.signOut();
    setUser(null);
    setUsers([]);
  };

  // ---- profile ----
  const updateProfile = async (patch) => {
    if (!user) return 'Not signed in.';
    if (patch.name !== undefined && !patch.name.trim()) return 'Name cannot be empty.';
    try {
      const updated = await backend.updateUser(user.id, {
        name: patch.name?.trim(),
        email: patch.email?.trim(),
      });
      if (updated) setUser(updated);
      return null;
    } catch (e) {
      return e?.message ?? 'Could not save changes.';
    }
  };

  const changePassword = async (current, next) => {
    if (next.length < 6) return 'New password must be at least 6 characters.';
    const res = await backend.changePassword(user.id, current, next);
    return res.error ?? null;
  };

  const recoverPassword = async (email) => {
    const res = await backend.recoverPassword(email);
    return { error: res.error ?? null, message: res.message ?? null };
  };

  // ---- admin ----
  // every admin action is written to the audit log
  const audit = (action, target, meta = {}) => backend.writeAdminLog({ id: user.id, email: user.email }, { action, target, meta }).catch(() => {});
  const requireAdmin = () => (user?.role === 'admin' ? null : 'Only admins can do that.');

  const setUserActive = async (id, active) => {
    const denied = requireAdmin();
    if (denied) return denied;
    if (id === user.id) return "You can't deactivate your own account.";
    await backend.updateUser(id, { active });
    audit(active ? 'user_activated' : 'user_deactivated', id);
    await refreshUsers();
    return null;
  };

  const setUserSection = async (id, section) => {
    const denied = requireAdmin();
    if (denied) return denied;
    await backend.updateUser(id, { section: section.trim() });
    audit('section_changed', id, { section: section.trim() });
    await refreshUsers();
    return null;
  };

  const resetUserPassword = async (id, newPassword) => {
    const denied = requireAdmin();
    if (denied) return { error: denied };
    if (!isCloud && (!newPassword || newPassword.length < 6))
      return { error: 'New password must be at least 6 characters.' };
    audit('password_reset', id);
    return backend.adminResetPassword(id, newPassword);
  };

  const removeUser = async (id) => {
    const denied = requireAdmin();
    if (denied) return denied;
    if (id === user.id) return "You can't delete your own account.";
    await backend.deleteUser(id);
    audit('user_deleted', id);
    await refreshUsers();
    return null;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        users,
        loading,
        isCloud,
        pendingEmail,
        checkVerified,
        resendVerification,
        cancelVerification,
        signIn,
        signUp,
        signOut,
        updateProfile,
        changePassword,
        recoverPassword,
        refreshUsers,
        setUserActive,
        setUserSection,
        resetUserPassword,
        removeUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
