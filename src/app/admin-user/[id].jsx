import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { GradientButton, GradientHeader, ProgressBar } from '../../components/ui';
import { lessons } from '../../data/lessons';
import { PACKET_IDS } from '../../data/packets';
import { quizzes } from '../../data/quizzes';
import { describeLog, getSnapshot, loadSnapshot, profileOf, timeAgo } from '../../lib/adminData';
import { useAuth } from '../../lib/auth';
import { LEVEL_INFO, LEVEL_ORDER } from '../../lib/exam';
import { experimentById } from '../../data/labs';
import { useTheme } from '../../theme';

const Card = ({ children, className = '' }) => (
  <View className={`mb-3 rounded-3xl border border-line bg-card p-5 dark:border-line-dk dark:bg-card-dk ${className}`}>{children}</View>
);
const Heading = ({ children }) => <Text className="mb-3 text-xs font-bold uppercase tracking-[2px] text-muted">{children}</Text>;
const Row = ({ k, v }) => (
  <View className="mb-1.5 flex-row justify-between">
    <Text className="text-[13px] text-muted">{k}</Text>
    <Text className="ml-4 flex-1 text-right text-[13px] font-semibold text-ink dark:text-ink-dk" numberOfLines={2}>{v}</Text>
  </View>
);
const when = (ms) => (ms ? new Date(ms).toLocaleString() : 'never');

export default function AdminUser() {
  useTheme();
  const { id } = useLocalSearchParams();
  const { user: me, isCloud, setUserActive, setUserSection, resetUserPassword, removeUser } = useAuth();
  const [snap, setSnap] = useState(getSnapshot());
  const [section, setSection] = useState('');
  const [newPass, setNewPass] = useState('');
  const [note, setNote] = useState({ text: '', ok: false });
  const [confirmDel, setConfirmDel] = useState(false);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/admin'));
  const refresh = async () => {
    try {
      setSnap(await loadSnapshot());
    } catch {
      setNote({ text: 'Could not refresh the data.', ok: false });
    }
  };
  useEffect(() => {
    if (me?.role === 'admin' && !snap) refresh();
  }, []);

  if (me?.role !== 'admin')
    return (
      <View className="flex-1 items-center justify-center bg-page p-8 dark:bg-page-dk">
        <Ionicons name="lock-closed" size={40} color="#8a96a3" />
        <Text className="mt-3 text-base font-bold text-ink dark:text-ink-dk">Admins only</Text>
      </View>
    );
  const p = snap ? profileOf(snap, id) : null;
  if (!p)
    return (
      <View className="flex-1 items-center justify-center bg-page p-8 dark:bg-page-dk">
        <Text className="mb-4 text-ink dark:text-ink-dk">{snap ? 'User not found.' : 'Loading...'}</Text>
        <GradientButton label="BACK" onPress={back} />
      </View>
    );

  const u = p.user;
  const isSelf = u.id === me.id;
  const say = (text, ok = false) => setNote({ text, ok });
  const act = async (fn, okText) => {
    const err = await fn();
    if (err) return say(typeof err === 'string' ? err : err.error ?? 'Failed.');
    say(okText ?? 'Done.', true);
    refresh();
  };

  return (
    <ScrollView className="flex-1 bg-page dark:bg-page-dk" showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 32 }}>
      <GradientHeader eyebrow={u.role === 'admin' ? 'Administrator' : 'Student'} title={u.name}>
        <Text className="mt-1 text-[13px] text-white/85" numberOfLines={1}>{u.email || `@${u.username}`}</Text>
        <Text className="text-xs text-white/70">{[u.section, u.studentNumber && `ID ${u.studentNumber}`].filter(Boolean).join('  -  ') || 'No section yet'}</Text>
        <View className="mt-3 flex-row items-center gap-2">
          <Pressable onPress={back} hitSlop={10} className="flex-row items-center gap-1.5 rounded-full bg-white/20 px-3.5 py-2 active:scale-95">
            <Ionicons name="arrow-back" size={16} color="#fff" />
            <Text className="text-[13px] font-semibold text-white">Back</Text>
          </Pressable>
          <View className={`rounded-full px-3 py-1.5 ${u.active ? 'bg-emerald-500/30' : 'bg-red-500/40'}`}>
            <Text className="text-[11px] font-bold text-white">{u.active ? 'ACTIVE' : 'DEACTIVATED'}</Text>
          </View>
        </View>
      </GradientHeader>

      <View className="-mt-7 px-4">
        <Card>
          <Heading>Account</Heading>
          <Row k="Created" v={u.createdAt ? new Date(u.createdAt).toLocaleDateString() : 'unknown'} />
          <Row k="Last login" v={when(u.lastLogin)} />
          <Row k="Last active day" v={p.stats.lastDay || 'never'} />
          <Row k="User ID" v={u.id} />
        </Card>

        <Card>
          <Heading>Level and rewards</Heading>
          <View className="mb-3 flex-row">
            {[
              [`Lv ${p.sum.level}`, 'Level'],
              [p.sum.xp, 'XP'],
              [p.sum.streak, 'Streak'],
              [p.sum.bestStreak, 'Best streak'],
            ].map(([v, l]) => (
              <View key={l} className="flex-1 items-center">
                <Text className="text-[20px] font-extrabold text-[#6a5ae0]">{v}</Text>
                <Text className="text-[11px] text-muted">{l}</Text>
              </View>
            ))}
          </View>
          <Text className="mb-1 text-xs text-muted">Badges ({p.badges.length})</Text>
          {p.badges.length === 0 ? <Text className="text-[13px] text-muted">None yet.</Text> : (
            <View className="flex-row flex-wrap gap-2">
              {p.badges.map((b) => (
                <View key={b.id} className="flex-row items-center gap-1.5 rounded-full px-3 py-1.5" style={{ backgroundColor: `${b.color}22` }}>
                  <Ionicons name={b.icon} size={13} color={b.color} />
                  <Text className="text-[11px] font-bold" style={{ color: b.color }}>{b.title}</Text>
                </View>
              ))}
            </View>
          )}
        </Card>

        <Card>
          <Heading>Learning progress</Heading>
          <View className="mb-1 flex-row justify-between"><Text className="text-[13px] text-ink dark:text-ink-dk">Modules</Text><Text className="text-[13px] font-bold text-ink dark:text-ink-dk">{p.modules}/{lessons.length}</Text></View>
          <ProgressBar value={(p.modules / lessons.length) * 100} color="#6a5ae0" height={7} />
          <View className="mb-1 mt-3 flex-row justify-between"><Text className="text-[13px] text-ink dark:text-ink-dk">Packets</Text><Text className="text-[13px] font-bold text-ink dark:text-ink-dk">{p.packets}/{PACKET_IDS.length}</Text></View>
          <ProgressBar value={(p.packets / PACKET_IDS.length) * 100} color="#14b8a6" height={7} />
        </Card>

        <Card>
          <Heading>Where this student needs help</Heading>
          {p.needs.length === 0 ? <Text className="text-[13px] text-muted">Nothing stands out right now.</Text> : p.needs.map((n) => (
            <View key={n} className="mb-1.5 flex-row gap-2">
              <Ionicons name="alert-circle-outline" size={16} color="#f59e0b" style={{ marginTop: 1 }} />
              <Text className="flex-1 text-[13px] leading-5 text-ink dark:text-ink-dk">{n}</Text>
            </View>
          ))}
        </Card>

        <Card>
          <Heading>Exam scores (best per difficulty)</Heading>
          {quizzes.map((q) => (
            <View key={q.id} className="mb-2 flex-row items-center">
              <Text className="w-14 text-[12px] font-bold text-ink dark:text-ink-dk">Quiz {q.id}</Text>
              {LEVEL_ORDER.map((lv) => (
                <View key={lv} className="flex-1 items-center">
                  <Text className="text-[10px]" style={{ color: LEVEL_INFO[lv].color }}>{LEVEL_INFO[lv].label}</Text>
                  <Text className="text-[13px] font-bold text-ink dark:text-ink-dk">{p.levels?.[q.id]?.[lv] === undefined ? '--' : `${p.levels[q.id][lv]}%`}</Text>
                </View>
              ))}
            </View>
          ))}
          <Text className="mb-2 mt-3 text-xs text-muted">Recent attempts ({p.attempts.length})</Text>
          {p.attempts.length === 0 && <Text className="text-[13px] text-muted">No attempts yet.</Text>}
          {p.attempts.slice(0, 8).map((a) => (
            <View key={a.id} className="mb-1.5 flex-row items-center justify-between">
              <Text className="flex-1 text-[13px] text-ink dark:text-ink-dk">Quiz {a.quiz}, {LEVEL_INFO[a.level]?.label}</Text>
              <Text className={`text-[13px] font-bold ${a.passed ? 'text-ok dark:text-ok-dk' : 'text-danger dark:text-danger-dk'}`}>{a.pct}%</Text>
              <Text className="w-[78px] text-right text-[11px] text-muted">{timeAgo(a.createdAt)}</Text>
            </View>
          ))}
        </Card>

        <Card>
          <Heading>Lab projects ({p.projects.length})</Heading>
          {p.projects.length === 0 && <Text className="text-[13px] text-muted">No saved projects.</Text>}
          {p.projects.map((x) => (
            <View key={x.id} className="mb-2">
              <Text className="text-[14px] font-bold text-ink dark:text-ink-dk">{x.name}</Text>
              <Text className="text-xs text-muted">{experimentById(x.experiment).title}  -  {x.completed ? 'Completed' : 'In progress'}  -  {timeAgo(x.updatedAt)}</Text>
            </View>
          ))}
        </Card>

        <Card>
          <Heading>Recent activity</Heading>
          {p.logs.length === 0 && <Text className="text-[13px] text-muted">No activity recorded.</Text>}
          {p.logs.slice(0, 15).map((l) => (
            <View key={l.id} className="mb-2">
              <Text className="text-[13px] text-ink dark:text-ink-dk">{describeLog(l)}</Text>
              <Text className="text-[11px] text-muted">{timeAgo(l.createdAt)}</Text>
            </View>
          ))}
        </Card>

        {u.role === 'student' && !isSelf && (
          <Card>
            <Heading>Admin actions</Heading>
            {!!note.text && <Text className={`mb-3 text-[13px] ${note.ok ? 'text-ok dark:text-ok-dk' : 'text-danger dark:text-danger-dk'}`}>{note.text}</Text>}

            <Text className="mb-1 text-xs font-semibold text-muted">Section</Text>
            <View className="mb-4 flex-row gap-2">
              <TextInput value={section} onChangeText={setSection} placeholder={u.section || 'e.g. BSIT 3-7'} placeholderTextColor="#9aa4b2" autoCapitalize="characters" className="flex-1 rounded-xl border border-line bg-page px-3 py-2.5 text-[14px] text-ink dark:border-line-dk dark:bg-page-dk dark:text-ink-dk" />
              <Pressable onPress={() => section.trim() && act(() => setUserSection(u.id, section), 'Section saved.')} className="items-center justify-center rounded-xl bg-[#6a5ae0] px-4 active:opacity-80">
                <Text className="text-[12px] font-bold text-white">SAVE</Text>
              </Pressable>
            </View>

            {!isCloud && (
              <View className="mb-4 flex-row gap-2">
                <TextInput value={newPass} onChangeText={setNewPass} placeholder="New password (min 6)" placeholderTextColor="#9aa4b2" secureTextEntry autoCapitalize="none" className="flex-1 rounded-xl border border-line bg-page px-3 py-2.5 text-[14px] text-ink dark:border-line-dk dark:bg-page-dk dark:text-ink-dk" />
                <Pressable onPress={async () => { const r = await resetUserPassword(u.id, newPass); r.error ? say(r.error) : (say('Password reset.', true), setNewPass('')); }} className="items-center justify-center rounded-xl bg-line px-4 active:opacity-80 dark:bg-line-dk">
                  <Text className="text-[12px] font-bold text-ink dark:text-ink-dk">RESET</Text>
                </Pressable>
              </View>
            )}

            <View className="flex-row flex-wrap gap-2">
              {isCloud && (
                <Pressable onPress={async () => { const r = await resetUserPassword(u.id); r.error ? say(r.error) : say(r.message, true); }} className="flex-row items-center gap-1.5 rounded-full bg-line px-4 py-2.5 active:scale-95 dark:bg-line-dk">
                  <Ionicons name="mail" size={14} color="#8a96a3" />
                  <Text className="text-[12px] font-semibold text-ink dark:text-ink-dk">Email reset link</Text>
                </Pressable>
              )}
              <Pressable onPress={() => act(() => setUserActive(u.id, !u.active), u.active ? 'Account deactivated.' : 'Account activated.')} className="flex-row items-center gap-1.5 rounded-full bg-line px-4 py-2.5 active:scale-95 dark:bg-line-dk">
                <Ionicons name={u.active ? 'ban' : 'checkmark-circle'} size={14} color="#8a96a3" />
                <Text className="text-[12px] font-semibold text-ink dark:text-ink-dk">{u.active ? 'Deactivate' : 'Activate'}</Text>
              </Pressable>
              <Pressable
                onPress={async () => {
                  if (!confirmDel) return setConfirmDel(true);
                  const err = await removeUser(u.id);
                  if (err) return say(err);
                  await refresh();
                  back();
                }}
                className="flex-row items-center gap-1.5 rounded-full bg-red-500/12 px-4 py-2.5 active:scale-95"
              >
                <Ionicons name="trash" size={14} color="#ef4444" />
                <Text className="text-[12px] font-semibold text-danger dark:text-danger-dk">{confirmDel ? 'Tap again to delete' : 'Delete'}</Text>
              </Pressable>
            </View>
            <Text className="mt-3 text-[11px] text-muted">Every action here is saved in the audit log. Passwords are never shown to anyone.</Text>
          </Card>
        )}
      </View>
    </ScrollView>
  );
}
