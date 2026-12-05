import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { EXPERIMENTS, experimentById } from '../data/labs';
import { GradientButton } from './ui';

const BRAND = '#6a5ae0';

function Sheet({ visible, onClose, title, children }) {
  return (
    <Modal transparent animationType="slide" visible={visible} onRequestClose={onClose}>
      <View className="flex-1 justify-end bg-black/55">
        <Pressable className="flex-1" onPress={onClose} />
        <View className="rounded-t-[28px] bg-page px-4 pb-6 pt-4 dark:bg-page-dk" style={{ maxHeight: '82%' }}>
          <View className="mb-3 flex-row items-center justify-between">
            <Text className="text-[20px] font-extrabold text-ink dark:text-ink-dk">{title}</Text>
            <Pressable onPress={onClose} hitSlop={10} className="h-9 w-9 items-center justify-center rounded-full bg-line active:scale-90 dark:bg-line-dk">
              <Ionicons name="close" size={18} color="#8a96a3" />
            </Pressable>
          </View>
          {children}
        </View>
      </View>
    </Modal>
  );
}

const when = (t) => {
  try {
    return new Date(t).toLocaleString();
  } catch {
    return '';
  }
};
const countDevices = (p) => {
  try {
    return JSON.parse(p.stateJson)?.devices?.length ?? 0;
  } catch {
    return 0;
  }
};

const Mini = ({ icon, label, onPress, danger }) => (
  <Pressable onPress={onPress} className={`flex-row items-center gap-1.5 rounded-full px-3 py-2 active:scale-95 ${danger ? 'bg-red-500/12' : 'bg-line dark:bg-line-dk'}`}>
    <Ionicons name={icon} size={14} color={danger ? '#ef4444' : '#8a96a3'} />
    <Text className={`text-xs font-semibold ${danger ? 'text-danger dark:text-danger-dk' : 'text-ink dark:text-ink-dk'}`}>{label}</Text>
  </Pressable>
);

// ---------------- saved projects ----------------
export function ProjectsSheet({ visible, onClose, projects, loading, currentId, dirty, error, onOpen, onNew, onSaveAs, onDuplicate, onRename, onDelete, onRestoreVersion }) {
  const [confirm, setConfirm] = useState(null); // `${action}:${id}`
  const [histFor, setHistFor] = useState(null);

  const ask = (key, run) => {
    if (confirm === key) {
      setConfirm(null);
      run();
    } else setConfirm(key);
  };
  const close = () => {
    setConfirm(null);
    setHistFor(null);
    onClose();
  };
  const hist = histFor ? projects.find((p) => p.id === histFor) : null;

  return (
    <Sheet visible={visible} onClose={close} title={hist ? 'Saved versions' : 'My projects'}>
      {hist ? (
        <ScrollView showsVerticalScrollIndicator={false}>
          <Pressable onPress={() => setHistFor(null)} className="mb-3 flex-row items-center gap-1.5 self-start active:opacity-70">
            <Ionicons name="arrow-back" size={16} color={BRAND} />
            <Text className="text-[13px] font-bold text-[#6a5ae0]">{hist.name}</Text>
          </Pressable>
          {(hist.versions ?? []).length === 0 && <Text className="text-sm text-muted">No older versions yet. Every time you save, a version is kept (the last 10).</Text>}
          {[...(hist.versions ?? [])].reverse().map((v, i) => (
            <View key={v.at + i} className="mb-2 flex-row items-center justify-between rounded-2xl border border-line bg-card p-3.5 dark:border-line-dk dark:bg-card-dk">
              <View className="flex-1">
                <Text className="text-[14px] font-bold text-ink dark:text-ink-dk">{v.note || 'Saved'}</Text>
                <Text className="text-xs text-muted">{when(v.at)}</Text>
              </View>
              <Mini icon="arrow-undo" label="Restore" onPress={() => { onRestoreVersion(hist, v); close(); }} />
            </View>
          ))}
        </ScrollView>
      ) : (
        <ScrollView showsVerticalScrollIndicator={false}>
          <View className="mb-3 flex-row gap-2">
            <Mini icon="add-circle" label="New project" onPress={() => { onNew(); close(); }} />
            <Mini icon="copy" label="Save a copy as..." onPress={() => { close(); onSaveAs(); }} />
          </View>
          {dirty && <Text className="mb-3 text-xs text-amber-600">You have unsaved changes. Opening a project will replace them (tap twice to confirm).</Text>}
          {!!error && <Text className="mb-3 text-xs text-danger dark:text-danger-dk">{error}</Text>}
          {loading && <Text className="text-sm text-muted">Loading...</Text>}
          {!loading && projects.length === 0 && (
            <View className="items-center py-8">
              <Ionicons name="folder-open-outline" size={40} color="#8a96a3" />
              <Text className="mt-2 text-center text-sm text-muted">No saved projects yet. Build something and tap the save button.</Text>
            </View>
          )}
          {projects.map((p) => {
            const exp = experimentById(p.experiment);
            return (
              <View key={p.id} className={`mb-3 rounded-3xl border bg-card p-4 dark:bg-card-dk ${p.id === currentId ? 'border-[#6a5ae0]' : 'border-line dark:border-line-dk'}`}>
                <View className="flex-row items-start justify-between">
                  <View className="flex-1 pr-2">
                    <Text className="text-[16px] font-extrabold text-ink dark:text-ink-dk" numberOfLines={1}>{p.name}</Text>
                    {!!p.description && <Text className="mt-0.5 text-[13px] text-muted" numberOfLines={2}>{p.description}</Text>}
                    <Text className="mt-1 text-xs text-muted">{exp.title}  -  {countDevices(p)} devices  -  {when(p.updatedAt)}</Text>
                  </View>
                  <View className={`rounded-full px-2.5 py-1 ${p.completed ? 'bg-emerald-500/15' : 'bg-line dark:bg-line-dk'}`}>
                    <Text className={`text-[10px] font-bold ${p.completed ? 'text-emerald-600' : 'text-muted'}`}>{p.completed ? 'COMPLETED' : 'IN PROGRESS'}</Text>
                  </View>
                </View>
                <View className="mt-3 flex-row flex-wrap gap-2">
                  <Mini icon="open" label={confirm === `open:${p.id}` ? 'Discard changes?' : p.id === currentId ? 'Reload' : 'Open'} onPress={() => (dirty ? ask(`open:${p.id}`, () => { onOpen(p); close(); }) : (onOpen(p), close()))} />
                  <Mini icon="copy-outline" label="Duplicate" onPress={() => onDuplicate(p)} />
                  <Mini icon="create-outline" label="Rename" onPress={() => { close(); onRename(p); }} />
                  <Mini icon="time-outline" label="History" onPress={() => setHistFor(p.id)} />
                  <Mini icon="trash-outline" label={confirm === `del:${p.id}` ? 'Tap to delete' : 'Delete'} danger onPress={() => ask(`del:${p.id}`, () => onDelete(p))} />
                </View>
              </View>
            );
          })}
        </ScrollView>
      )}
    </Sheet>
  );
}

// ---------------- name + description form (save, save as, rename) ----------------
export function ProjectForm({ visible, title, initialName = '', initialDesc = '', busy, error, onCancel, onConfirm }) {
  const [name, setName] = useState(initialName);
  const [desc, setDesc] = useState(initialDesc);
  return (
    <Modal transparent animationType="fade" visible={visible} onRequestClose={onCancel}>
      <View className="flex-1 items-center justify-center bg-black/60 p-6">
        <View className="w-full max-w-[420px] rounded-3xl bg-card p-6 dark:bg-card-dk">
          <Text className="mb-4 text-[20px] font-extrabold text-ink dark:text-ink-dk">{title}</Text>
          <Text className="mb-1 text-xs font-semibold text-muted">Project name</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            maxLength={60}
            placeholder="My first network"
            placeholderTextColor="#9aa4b2"
            className="mb-3 rounded-xl border border-line bg-page px-3 py-3 text-[15px] text-ink dark:border-line-dk dark:bg-page-dk dark:text-ink-dk"
          />
          <Text className="mb-1 text-xs font-semibold text-muted">Description (optional)</Text>
          <TextInput
            value={desc}
            onChangeText={setDesc}
            maxLength={300}
            multiline
            placeholder="What are you building?"
            placeholderTextColor="#9aa4b2"
            className="mb-3 min-h-[70px] rounded-xl border border-line bg-page px-3 py-3 text-[15px] text-ink dark:border-line-dk dark:bg-page-dk dark:text-ink-dk"
            style={{ textAlignVertical: 'top' }}
          />
          {!!error && <Text className="mb-3 text-[13px] text-danger dark:text-danger-dk">{error}</Text>}
          <View className="gap-3">
            <GradientButton label={busy ? 'SAVING...' : 'SAVE'} icon="save" disabled={busy} onPress={() => onConfirm(name.trim(), desc.trim())} />
            <Pressable onPress={onCancel} className="items-center py-2">
              <Text className="text-sm font-bold text-[#6a5ae0]">Cancel</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

// ---------------- guided experiments ----------------
export function ExperimentsSheet({ visible, onClose, current, awarded, dirty, onStart, onExample }) {
  const [confirm, setConfirm] = useState(null);
  const go = (id, run) => {
    if (dirty && confirm !== id) return setConfirm(id);
    setConfirm(null);
    run();
    onClose();
  };
  return (
    <Sheet visible={visible} onClose={() => { setConfirm(null); onClose(); }} title="Experiments">
      <ScrollView showsVerticalScrollIndicator={false}>
        {dirty && <Text className="mb-3 text-xs text-amber-600">You have unsaved changes. Starting something new will replace them (tap twice to confirm).</Text>}
        {EXPERIMENTS.map((e) => {
          const done = e.awardKey && awarded?.[e.awardKey];
          return (
            <Pressable key={e.id} onPress={() => go(e.id, () => onStart(e))} className={`mb-3 rounded-3xl border bg-card p-4 active:scale-[0.98] dark:bg-card-dk ${current === e.id ? 'border-[#6a5ae0]' : 'border-line dark:border-line-dk'}`}>
              <View className="flex-row items-center gap-3">
                <View className="h-12 w-12 items-center justify-center rounded-2xl" style={{ backgroundColor: `${e.color}22` }}>
                  <Ionicons name={e.icon} size={24} color={e.color} />
                </View>
                <View className="flex-1">
                  <Text className="text-[11px] font-bold uppercase tracking-[1.5px]" style={{ color: e.color }}>{e.level}</Text>
                  <Text className="text-[16px] font-bold text-ink dark:text-ink-dk">{e.title}</Text>
                  <Text className="text-xs text-muted">{e.summary}</Text>
                </View>
                {done ? (
                  <Ionicons name="checkmark-circle" size={24} color="#10b981" />
                ) : e.xp ? (
                  <View className="rounded-full bg-amber-500/15 px-2.5 py-1">
                    <Text className="text-[11px] font-bold text-amber-600">+{e.xp} XP</Text>
                  </View>
                ) : null}
              </View>
              {confirm === e.id && <Text className="mt-2 text-xs font-bold text-amber-600">Tap again to discard your changes and start.</Text>}
            </Pressable>
          );
        })}
        <Pressable onPress={() => go('example', onExample)} className="mb-2 flex-row items-center gap-3 rounded-3xl border border-line bg-card p-4 active:scale-[0.98] dark:border-line-dk dark:bg-card-dk">
          <View className="h-12 w-12 items-center justify-center rounded-2xl bg-[#6a5ae0]/15">
            <Ionicons name="flash" size={22} color={BRAND} />
          </View>
          <View className="flex-1">
            <Text className="text-[16px] font-bold text-ink dark:text-ink-dk">Quick example</Text>
            <Text className="text-xs text-muted">Two PCs and a switch, already connected</Text>
          </View>
        </Pressable>
      </ScrollView>
    </Sheet>
  );
}
