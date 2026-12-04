import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { Platform, Pressable, ScrollView, Share, Text, TextInput, View } from 'react-native';
import { GradientHeader } from '../../components/ui';
import { lessons } from '../../data/lessons';
import { quizzes } from '../../data/quizzes';
import { useAuth } from '../../lib/auth';
import backend from '../../lib/backend';
import { colors, themedStyles, useTheme } from '../../theme';

const GREEN = '#2e9b57';

function completion(p) {
  const done = lessons.reduce(
    (n, l) => n + (p?.[`lesson${l.id}`] ? 1 : 0) + (p?.[`quiz${l.id}`] ? 1 : 0),
    0
  );
  return Math.round((done / (lessons.length * 2)) * 100);
}

function buildAnalytics(students, progress) {
  const rows = students.map((s) => ({ s, pct: completion(progress[s.id]) }));
  const avgCompletion = rows.length
    ? Math.round(rows.reduce((n, r) => n + r.pct, 0) / rows.length)
    : 0;

  const perQuiz = quizzes.map((q) => {
    const scores = students
      .map((s) => progress[s.id]?.scores?.[q.id])
      .filter(Boolean);
    const avg = scores.length
      ? Math.round(scores.reduce((n, x) => n + (x.score / x.total) * 100, 0) / scores.length)
      : null;
    return { id: q.id, title: q.title, attempts: scores.length, avg };
  });

  // How many students got each question wrong in their latest attempt
  const missCount = {};
  students.forEach((s) => {
    const missed = progress[s.id]?.missed ?? {};
    Object.entries(missed).forEach(([qid, idxs]) =>
      (idxs ?? []).forEach((i) => {
        const key = `${qid}:${i}`;
        missCount[key] = (missCount[key] ?? 0) + 1;
      })
    );
  });
  const topMissed = Object.entries(missCount)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([key, count]) => {
      const [qid, i] = key.split(':');
      const quiz = quizzes.find((q) => q.id === qid);
      return { quiz: quiz?.title ?? `Quiz ${qid}`, text: quiz?.questions?.[Number(i)]?.q ?? '(question removed)', count };
    });

  return { rows, avgCompletion, perQuiz, topMissed, finished: rows.filter((r) => r.pct === 100).length };
}

function toCsv(students, progress) {
  const head = ['Name', 'Username', 'Section', 'Status', 'Completion %', ...quizzes.map((q) => `Quiz ${q.id} %`)];
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = students.map((s) => {
    const p = progress[s.id];
    return [
      s.name,
      s.username,
      s.section,
      s.active ? 'Active' : 'Deactivated',
      completion(p),
      ...quizzes.map((q) => {
        const x = p?.scores?.[q.id];
        return x ? Math.round((x.score / x.total) * 100) : '';
      }),
    ].map(esc).join(',');
  });
  return [head.map(esc).join(','), ...lines].join('\n');
}

async function exportCsv(csv) {
  if (Platform.OS === 'web') {
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ping-student-report.csv';
    a.click();
    URL.revokeObjectURL(url);
  } else {
    await Share.share({ title: 'Ping! student report', message: csv });
  }
}

export default function AdminScreen() {
  useTheme();
  const { user, users, isCloud, refreshUsers, setUserActive, setUserSection, resetUserPassword, removeUser } =
    useAuth();
  const [tab, setTab] = useState('users');
  const [progress, setProgress] = useState({});
  const [note, setNote] = useState({ text: '', ok: false });
  const [confirmId, setConfirmId] = useState(null);
  const [editing, setEditing] = useState(null); // { id, kind: 'section' | 'password', value }

  useFocusEffect(
    useCallback(() => {
      if (user?.role !== 'admin') return;
      let alive = true;
      (async () => {
        await refreshUsers();
        try {
          const ids = users.filter((u) => u.role === 'student').map((u) => u.id);
          const map = await backend.loadAllProgress(ids);
          if (alive) setProgress(map);
        } catch {
          // offline: analytics will show what it has
        }
      })();
      return () => {
        alive = false;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user?.id, users.length])
  );

  if (user?.role !== 'admin') {
    return (
      <View style={styles.center}>
        <Text style={styles.denied}>Admins only.</Text>
      </View>
    );
  }

  const students = users.filter((u) => u.role === 'student');
  const say = (text, ok = false) => setNote({ text, ok });

  const onDelete = async (id) => {
    if (confirmId !== id) {
      setConfirmId(id);
      return say('Tap Delete again to confirm. This removes the profile and progress.');
    }
    setConfirmId(null);
    const err = await removeUser(id);
    err ? say(err) : say('User deleted.', true);
  };

  const onToggle = async (u) => {
    const err = await setUserActive(u.id, !u.active);
    err ? say(err) : say(u.active ? `${u.name} deactivated.` : `${u.name} reactivated.`, true);
  };

  const onSaveEdit = async () => {
    if (!editing) return;
    if (editing.kind === 'section') {
      const err = await setUserSection(editing.id, editing.value);
      err ? say(err) : say('Section saved.', true);
    } else {
      const res = await resetUserPassword(editing.id, editing.value);
      res.error ? say(res.error) : say(res.message ?? 'Password reset.', true);
    }
    setEditing(null);
  };

  const a = buildAnalytics(students, progress);

  return (
    <ScrollView style={styles.list} contentContainerStyle={{ paddingBottom: 28 }}>
      <GradientHeader eyebrow="Instructor" title="Admin" subtitle="Manage students and see how the class is doing." />
      <View style={{ padding: 16, gap: 14, marginTop: -28 }}>
      <View style={styles.seg}>
        {['users', 'analytics'].map((t) => (
          <Pressable key={t} style={[styles.segBtn, tab === t && styles.segOn]} onPress={() => setTab(t)}>
            <Text style={[styles.segText, tab === t && { color: colors.white }]}>
              {t === 'users' ? `Users (${users.length})` : 'Analytics'}
            </Text>
          </Pressable>
        ))}
      </View>

      {!!note.text && <Text style={{ color: note.ok ? GREEN : '#c62828', fontSize: 13 }}>{note.text}</Text>}

      {tab === 'users' &&
        users.map((u) => {
          const isMe = u.id === user.id;
          const isAdm = u.role === 'admin';
          const ed = editing?.id === u.id ? editing : null;
          return (
            <View key={u.id} style={[styles.row, !u.active && { opacity: 0.55 }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>
                    {u.name}
                    {isMe ? ' (you)' : ''}
                  </Text>
                  <Text style={styles.sub}>
                    @{u.username}
                    {u.section ? `  -  ${u.section}` : ''}
                    {!u.active ? '  -  DEACTIVATED' : ''}
                  </Text>
                </View>
                <View style={[styles.badge, { backgroundColor: isAdm ? colors.orange : colors.navy }]}>
                  <Text style={styles.badgeText}>{u.role.toUpperCase()}</Text>
                </View>
              </View>

              {!isMe && !isAdm && (
                <View style={styles.actions}>
                  <Pressable style={styles.chip} onPress={() => setEditing({ id: u.id, kind: 'section', value: u.section })}>
                    <Text style={styles.chipText}>Section</Text>
                  </Pressable>
                  <Pressable
                    style={styles.chip}
                    onPress={() =>
                      isCloud
                        ? resetUserPassword(u.id).then((r) => (r.error ? say(r.error) : say(r.message, true)))
                        : setEditing({ id: u.id, kind: 'password', value: '' })
                    }
                  >
                    <Text style={styles.chipText}>{isCloud ? 'Email reset link' : 'Reset password'}</Text>
                  </Pressable>
                  <Pressable style={styles.chip} onPress={() => onToggle(u)}>
                    <Text style={styles.chipText}>{u.active ? 'Deactivate' : 'Activate'}</Text>
                  </Pressable>
                  <Pressable style={[styles.chip, { borderColor: '#c62828' }]} onPress={() => onDelete(u.id)}>
                    <Text style={[styles.chipText, { color: '#c62828' }]}>{confirmId === u.id ? 'Confirm?' : 'Delete'}</Text>
                  </Pressable>
                </View>
              )}

              {ed && (
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                  <TextInput
                    style={styles.input}
                    autoFocus
                    autoCapitalize="none"
                    secureTextEntry={ed.kind === 'password'}
                    placeholder={ed.kind === 'section' ? 'e.g. BSIT 3-7' : 'New password (min 6)'}
                    placeholderTextColor={colors.muted}
                    value={ed.value}
                    onChangeText={(v) => setEditing({ ...ed, value: v })}
                    onSubmitEditing={onSaveEdit}
                  />
                  <Pressable style={styles.save} onPress={onSaveEdit}>
                    <Text style={styles.saveText}>SAVE</Text>
                  </Pressable>
                </View>
              )}
            </View>
          );
        })}

      {tab === 'analytics' && (
        <>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Stat label="Students" value={students.length} />
            <Stat label="Avg completion" value={`${a.avgCompletion}%`} />
            <Stat label="Finished all" value={a.finished} />
          </View>

          <View style={styles.row}>
            <Text style={styles.heading}>Average score per quiz</Text>
            {a.perQuiz.map((q) => (
              <View key={q.id} style={{ marginTop: 10 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={styles.sub}>{q.title}</Text>
                  <Text style={styles.sub}>{q.avg === null ? 'no attempts' : `${q.avg}%  (${q.attempts})`}</Text>
                </View>
                <View style={styles.bar}>
                  <View style={[styles.fill, { width: `${q.avg ?? 0}%` }]} />
                </View>
              </View>
            ))}
          </View>

          <View style={styles.row}>
            <Text style={styles.heading}>Most-missed questions</Text>
            {a.topMissed.length === 0 && <Text style={[styles.sub, { marginTop: 8 }]}>No quiz attempts recorded yet.</Text>}
            {a.topMissed.map((m, i) => (
              <View key={i} style={{ marginTop: 10 }}>
                <Text style={styles.name}>{m.text}</Text>
                <Text style={styles.sub}>
                  {m.quiz} - missed by {m.count} student{m.count === 1 ? '' : 's'}
                </Text>
              </View>
            ))}
          </View>

          <Pressable style={styles.save} onPress={() => exportCsv(toCsv(students, progress))}>
            <Text style={styles.saveText}>EXPORT REPORT (CSV)</Text>
          </Pressable>
          {!isCloud && (
            <Text style={styles.sub}>
              Local mode: this only includes students who registered on this device. Turn on Firebase to see every student.
            </Text>
          )}
        </>
      )}
      </View>
    </ScrollView>
  );
}

function Stat({ label, value }) {
  return (
    <View style={[styles.row, { flex: 1, alignItems: 'center', paddingVertical: 14 }]}>
      <Text style={{ fontSize: 22, fontWeight: '800', color: colors.orange }}>{value}</Text>
      <Text style={styles.sub}>{label}</Text>
    </View>
  );
}

const styles = themedStyles({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bgLight },
  denied: { fontSize: 16, color: colors.text },
  list: { flex: 1, backgroundColor: colors.bgLight },
  heading: { fontSize: 12, fontWeight: '700', color: colors.orange, letterSpacing: 2, textTransform: 'uppercase' },
  seg: { flexDirection: 'row', backgroundColor: colors.gray, borderRadius: 6, padding: 3 },
  segBtn: { flex: 1, paddingVertical: 9, alignItems: 'center', borderRadius: 4 },
  segOn: { backgroundColor: colors.navy },
  segText: { fontWeight: '700', color: colors.text, fontSize: 13 },
  row: { backgroundColor: colors.white, borderRadius: 6, borderWidth: 1, borderColor: colors.gray, padding: 14 },
  name: { fontSize: 15, fontWeight: '700', color: colors.text },
  sub: { fontSize: 12, color: colors.muted, marginTop: 2 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 3 },
  badgeText: { color: colors.white, fontSize: 10, fontWeight: '700', letterSpacing: 1 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  chip: { borderWidth: 1, borderColor: colors.muted, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 6 },
  chipText: { fontSize: 12, fontWeight: '600', color: colors.text },
  input: { flex: 1, borderWidth: 1, borderColor: colors.gray, borderRadius: 4, paddingHorizontal: 10, paddingVertical: 8, color: colors.text, backgroundColor: colors.white },
  save: { backgroundColor: colors.orange, borderRadius: 4, paddingHorizontal: 16, paddingVertical: 11, alignItems: 'center', justifyContent: 'center' },
  saveText: { color: colors.white, fontWeight: '700', letterSpacing: 1.5, fontSize: 12 },
  bar: { height: 8, backgroundColor: colors.gray, borderRadius: 4, marginTop: 4, overflow: 'hidden' },
  fill: { height: 8, backgroundColor: colors.orange, borderRadius: 4 },
});
