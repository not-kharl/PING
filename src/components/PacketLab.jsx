import { Ionicons } from '@expo/vector-icons';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { experimentById } from '../data/labs';
import { useAuth } from '../lib/auth';
import backend from '../lib/backend';
import { defaultSession, promptFor, runCommand } from '../lib/cli';
import { addressesOf, newIfaces, pingCheck } from '../lib/network';
import { firstFreePort, shortPort } from '../lib/ports';
import { useStats } from '../lib/stats';
import { useTheme } from '../theme';
import { ExperimentsSheet, ProjectForm, ProjectsSheet } from './LabSheets';

// Packet Tracer-style lab: device bar at the bottom, workspace on top,
// tap a device to open its Config / CLI panel, animated packets on ping.

const SIZE = 60;
const MONO = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'Consolas, monospace' });
const META = {
  pc: { icon: 'desktop', prefix: 'PC', label: 'PC', color: '#3b82f6' },
  switch: { icon: 'swap-horizontal', prefix: 'SW', label: 'Switch', color: '#14b8a6' },
  router: { icon: 'radio', prefix: 'R', label: 'Router', color: '#f4511e' },
};
const CHIPS = {
  pc: ['ipconfig', 'ipconfig 192.168.1.2 255.255.255.0', 'ping 192.168.1.3', 'help'],
  switch: ['enable', 'configure terminal', 'show running-config', 'help'],
  router: ['enable', 'configure terminal', 'interface g0/0/0', 'ip address 192.168.1.1 255.255.255.0', 'no shutdown', 'end', 'show ip interface brief'],
};
const INTRO = ['Tap a device, then open the CLI tab to type commands.', 'Type "help" to see what works.'];
const ERR = /^%|invalid|incorrect|error|not a valid|unknown/i;

// ---------- canvas pieces ----------
function Cable({ a, b, color, thick = 4 }) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.sqrt(dx * dx + dy * dy);
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: (a.x + b.x) / 2 - len / 2,
        top: (a.y + b.y) / 2 - thick / 2,
        width: len,
        height: thick,
        borderRadius: thick,
        backgroundColor: color,
        transform: [{ rotate: `${Math.atan2(dy, dx)}rad` }],
      }}
    />
  );
}

const lerp = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

function LinkDot({ at, up }) {
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: at.x - 6,
        top: at.y - 6,
        width: 12,
        height: 12,
        borderRadius: 6,
        backgroundColor: up ? '#10b981' : '#ef4444',
        borderWidth: 2,
        borderColor: '#fff',
      }}
    />
  );
}

const DeviceNode = memo(function DeviceNode(props) {
  const { device, selected, pending } = props;
  const latest = useRef(props);
  latest.current = props;
  const start = useRef({ x: 0, y: 0 });
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        start.current = { x: latest.current.device.x, y: latest.current.device.y };
      },
      onPanResponderMove: (_, g) => {
        const { device, tool, onMove, onCableDrag, scaleRef } = latest.current;
        const z = scaleRef?.current ?? 1; // screen pixels -> workspace units
        if (tool === 'select') {
          if (Math.hypot(g.dx, g.dy) > 6) onMove(device.id, start.current.x + g.dx / z, start.current.y + g.dy / z);
        } else if (tool === 'cable' && Math.hypot(g.dx, g.dy) > 8)
          onCableDrag(device.id, { x: start.current.x + SIZE / 2 + g.dx / z, y: start.current.y + SIZE / 2 + g.dy / z });
      },
      onPanResponderRelease: (_, g) => {
        const { device, tool, onTap, onCableEnd, onDragEnd, scaleRef } = latest.current;
        const z = scaleRef?.current ?? 1;
        onDragEnd?.();
        if (Math.hypot(g.dx, g.dy) < 8) onTap(device.id);
        else if (tool === 'cable')
          onCableEnd(device.id, { x: start.current.x + SIZE / 2 + g.dx / z, y: start.current.y + SIZE / 2 + g.dy / z });
      },
    })
  ).current;

  const m = META[device.kind];
  const ip = device.kind === 'pc' ? device.ip : device.kind === 'router' ? addressesOf(device)[0]?.ip : '';
  return (
    <View {...pan.panHandlers} style={{ position: 'absolute', left: 0, top: 0, width: SIZE, alignItems: 'center', transform: [{ translateX: device.x }, { translateY: device.y }] }}>
      <View
        style={{
          width: SIZE,
          height: SIZE,
          borderRadius: 18,
          backgroundColor: m.color,
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: 3,
          borderColor: pending ? '#10b981' : selected ? '#fbbf24' : 'rgba(255,255,255,0.9)',
                    ...(Platform.OS === 'web'
            ? { shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 6, shadowOffset: { width: 0, height: 3 } }
            : {}),
        }}
      >
        <Ionicons name={m.icon} size={26} color="#fff" />
      </View>
      <View style={{ width: 110, alignItems: 'center', marginTop: 4 }}>
        <Text className="text-xs font-bold text-ink dark:text-ink-dk">{device.name}</Text>
        {!!ip && <Text className="text-[10px] text-muted">{ip}</Text>}
      </View>
    </View>
  );
}, (a, b) => a.device === b.device && a.selected === b.selected && a.pending === b.pending && a.tool === b.tool);

const Grid = memo(function Grid({ w, h, color }) {
  const step = 64;
  const cols = Math.ceil(w / step);
  const rows = Math.ceil(h / step);
  return (
    <View
      pointerEvents="none"
      renderToHardwareTextureAndroid
      shouldRasterizeIOS
      style={{ position: 'absolute', left: 0, top: 0, width: w, height: h }}
    >
      {Array.from({ length: cols }).map((_, i) => (
        <View key={`v${i}`} style={{ position: 'absolute', left: i * step, top: 0, bottom: 0, width: 1, backgroundColor: color }} />
      ))}
      {Array.from({ length: rows }).map((_, i) => (
        <View key={`h${i}`} style={{ position: 'absolute', top: i * step, left: 0, right: 0, height: 1, backgroundColor: color }} />
      ))}
    </View>
  );
});

// one cable + its two link lights; only re-renders when its own ends move
const LinkView = memo(function LinkView({ ax, ay, bx, by, up }) {
  const a = { x: ax, y: ay };
  const b = { x: bx, y: by };
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0 }}>
      <Cable a={a} b={b} color={up ? '#475569' : '#ef4444'} />
      <LinkDot at={lerp(a, b, 0.28)} up={up} />
      <LinkDot at={lerp(a, b, 0.72)} up={up} />
    </View>
  );
});

function ToolBtn({ icon, label, active, color = '#ea580c', onPress, danger }) {
  return (
    <Pressable
      onPress={onPress}
      className={`mx-1 w-[60px] items-center rounded-2xl py-2 active:scale-90 ${active ? '' : 'bg-transparent'}`}
      style={active ? { backgroundColor: `${color}26` } : null}
    >
      <Ionicons name={icon} size={22} color={danger ? '#ef4444' : active ? color : '#8a96a3'} />
      <Text className="mt-0.5 text-[10px] font-semibold" style={{ color: danger ? '#ef4444' : active ? color : '#8a96a3' }}>
        {label}
      </Text>
    </Pressable>
  );
}

// ---------- device panel ----------
function Field({ label, ...p }) {
  return (
    <View className="mb-3">
      <Text className="mb-1 text-xs font-semibold text-muted">{label}</Text>
      <TextInput
        className="rounded-xl border border-line bg-page px-3 py-2.5 text-[15px] text-ink dark:border-line-dk dark:bg-page-dk dark:text-ink-dk"
        placeholderTextColor="#9aa4b2"
        autoCapitalize="none"
        autoCorrect={false}
        {...p}
      />
    </View>
  );
}

function PortRow({ port, iface, onApply }) {
  const [ip, setIp] = useState(iface?.ip ?? '');
  const [mask, setMask] = useState(iface?.mask ?? '');
  const [up, setUp] = useState(!!iface?.up);
  return (
    <View className="mb-3 rounded-2xl border border-line p-3 dark:border-line-dk">
      <View className="mb-2 flex-row items-center justify-between">
        <Text className="text-[13px] font-bold text-ink dark:text-ink-dk">{shortPort(port)}</Text>
        <Pressable onPress={() => setUp(!up)} className={`rounded-full px-3 py-1 ${up ? 'bg-emerald-500/20' : 'bg-red-500/15'}`}>
          <Text className={`text-xs font-bold ${up ? 'text-emerald-600' : 'text-red-500'}`}>{up ? 'ON' : 'OFF'}</Text>
        </Pressable>
      </View>
      <View className="flex-row gap-2">
        <View className="flex-1">
          <Field label="IP address" value={ip} onChangeText={setIp} placeholder="192.168.1.1" keyboardType="numbers-and-punctuation" />
        </View>
        <View className="flex-1">
          <Field label="Subnet mask" value={mask} onChangeText={setMask} placeholder="255.255.255.0" keyboardType="numbers-and-punctuation" />
        </View>
      </View>
      <Pressable onPress={() => onApply(port, ip, mask, up)} className="items-center rounded-xl bg-[#ea580c] py-2.5 active:opacity-80">
        <Text className="text-xs font-bold tracking-[1.5px] text-white">APPLY</Text>
      </Pressable>
    </View>
  );
}

const DevicePanel = memo(function DevicePanel({ device, links, devices, tab, setTab, log, input, setInput, onSubmit, onClose, onDelete, onApplyPc, onApplyPort, onRename, onRemoveLink }) {
  const m = META[device.kind];
  const [name, setName] = useState(device.name);
  const [ip, setIp] = useState(device.ip ?? '');
  const [mask, setMask] = useState(device.mask ?? '');
  const [gw, setGw] = useState(device.gateway ?? '');
  const [note, setNote] = useState(null);
  const termRef = useRef(null);
  const mine = links.map((l, i) => ({ l, i })).filter(({ l }) => l.a === device.id || l.b === device.id);
  const nameOf = (id) => devices.find((d) => d.id === id)?.name ?? id;

  const report = (out, okText) => setNote(out.some((x) => ERR.test(x)) ? { ok: false, text: out.join(' ') } : { ok: true, text: okText });

  return (
    <View className="rounded-t-[28px] border-t border-line bg-card dark:border-line-dk dark:bg-card-dk" style={{ maxHeight: 360, minHeight: 300 }}>
      <View className="flex-row items-center gap-3 px-4 pb-2 pt-3">
        <View className="h-9 w-9 items-center justify-center rounded-xl" style={{ backgroundColor: m.color }}>
          <Ionicons name={m.icon} size={18} color="#fff" />
        </View>
        <View className="flex-1">
          <Text className="text-base font-extrabold text-ink dark:text-ink-dk">{device.name}</Text>
          <Text className="text-xs text-muted">{m.label}</Text>
        </View>
        <Pressable onPress={onDelete} hitSlop={8} className="h-9 w-9 items-center justify-center rounded-full bg-red-500/10 active:scale-90">
          <Ionicons name="trash" size={16} color="#ef4444" />
        </Pressable>
        <Pressable onPress={onClose} hitSlop={8} className="h-9 w-9 items-center justify-center rounded-full bg-line active:scale-90 dark:bg-line-dk">
          <Ionicons name="close" size={18} color="#8a96a3" />
        </Pressable>
      </View>

      <View className="mx-4 mb-2 flex-row rounded-xl bg-line p-1 dark:bg-line-dk">
        {['config', 'cli'].map((t) => (
          <Pressable key={t} onPress={() => setTab(t)} className={`flex-1 items-center rounded-lg py-2 ${tab === t ? 'bg-card dark:bg-card-dk' : ''}`}>
            <Text className={`text-[13px] font-bold ${tab === t ? 'text-[#ea580c]' : 'text-muted'}`}>{t === 'config' ? 'Config' : 'CLI'}</Text>
          </Pressable>
        ))}
      </View>

      {tab === 'config' ? (
        <ScrollView className="px-4" keyboardShouldPersistTaps="handled" nestedScrollEnabled>
          <Field label="Device name" value={name} onChangeText={setName} onEndEditing={() => name !== device.name && onRename(device, name)} />

          {device.kind === 'pc' && (
            <>
              <Field label="IP address" value={ip} onChangeText={setIp} placeholder="192.168.1.2" keyboardType="numbers-and-punctuation" />
              <Field label="Subnet mask" value={mask} onChangeText={setMask} placeholder="255.255.255.0" keyboardType="numbers-and-punctuation" />
              <Field label="Default gateway (optional)" value={gw} onChangeText={setGw} placeholder="192.168.1.1" keyboardType="numbers-and-punctuation" />
              <Pressable
                onPress={() => report(onApplyPc(device, ip, mask, gw), 'Settings applied.')}
                className="mb-3 items-center rounded-xl bg-[#ea580c] py-3 active:opacity-80"
              >
                <Text className="text-[13px] font-bold tracking-[1.5px] text-white">APPLY</Text>
              </Pressable>
            </>
          )}

          {device.kind === 'router' &&
            Object.keys(device.ifaces).map((p) => (
              <PortRow
                key={p + JSON.stringify(device.ifaces[p])}
                port={p}
                iface={device.ifaces[p]}
                onApply={(port, i, mk, up) => report(onApplyPort(device, port, i, mk, up), `${shortPort(port)} updated.`)}
              />
            ))}

          {device.kind === 'switch' && (
            <Text className="mb-3 text-[13px] leading-5 text-muted">A switch needs no IP address. Connect PCs to it with cables so they can talk to each other.</Text>
          )}

          {!!note && (
            <Text className={`mb-3 text-[13px] ${note.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-danger dark:text-danger-dk'}`}>{note.text}</Text>
          )}

          <Text className="mb-1 text-xs font-bold uppercase tracking-[1.5px] text-muted">Cables</Text>
          {mine.length === 0 && <Text className="mb-4 text-[13px] text-muted">No cables yet. Use the Cable tool.</Text>}
          {mine.map(({ l, i }) => {
            const mineIsA = l.a === device.id;
            return (
              <View key={i} className="mb-2 flex-row items-center justify-between rounded-xl bg-page px-3 py-2 dark:bg-page-dk">
                <Text className="flex-1 text-[13px] text-ink dark:text-ink-dk">
                  {shortPort(mineIsA ? l.aPort : l.bPort)} to {nameOf(mineIsA ? l.b : l.a)} {shortPort(mineIsA ? l.bPort : l.aPort)}
                </Text>
                <Pressable onPress={() => onRemoveLink(i)} hitSlop={8}>
                  <Ionicons name="unlink" size={18} color="#ef4444" />
                </Pressable>
              </View>
            );
          })}
          <View style={{ height: 16 }} />
        </ScrollView>
      ) : (
        <View className="flex-1 px-4 pb-3">
          <View className="flex-1 rounded-2xl bg-[#0a0f14] p-3" style={{ minHeight: 160 }}>
            <ScrollView ref={termRef} nestedScrollEnabled onContentSizeChange={() => termRef.current?.scrollToEnd({ animated: false })}>
              {log.map((line, i) => (
                <Text key={i} style={{ fontFamily: MONO }} className="text-[12px] leading-[18px] text-[#7cfc9a]">
                  {line}
                </Text>
              ))}
            </ScrollView>
            <View className="mt-2 flex-row items-center gap-2 border-t border-white/10 pt-2">
              <Text style={{ fontFamily: MONO }} className="text-[12px] text-[#7cfc9a]">
                {promptFor(device, device.session ?? defaultSession)}
              </Text>
              <TextInput
                style={{ fontFamily: MONO, outlineStyle: 'none' }}
                className="flex-1 py-1 text-[13px] text-white"
                value={input}
                onChangeText={setInput}
                onSubmitEditing={onSubmit}
                submitBehavior="submit"
                autoCapitalize="none"
                autoCorrect={false}
                spellCheck={false}
                placeholder="type a command"
                placeholderTextColor="#4b5b6b"
              />
              <Pressable onPress={onSubmit} hitSlop={8}>
                <Ionicons name="return-down-back" size={20} color="#7cfc9a" />
              </Pressable>
            </View>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mt-2 max-h-9" keyboardShouldPersistTaps="handled">
            {CHIPS[device.kind].map((c) => (
              <Pressable key={c} onPress={() => setInput(c)} className="mr-2 justify-center rounded-full bg-line px-3 py-1.5 active:opacity-70 dark:bg-line-dk">
                <Text style={{ fontFamily: MONO }} className="text-[11px] text-ink dark:text-ink-dk">{c}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      )}
    </View>
  );
}, (_prev, next) => next.dragging);

// ---------- main ----------
// ---------- main ----------
const WORLD = { w: 1400, h: 1000 }; // the workspace is bigger than the screen: zoom and pan to move around
const MIN_Z = 0.5;
const MAX_Z = 2.2;
const MAX_PROJECTS = 20;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const clone = (x) => JSON.parse(JSON.stringify(x));

function HeaderBtn({ icon, onPress, disabled, dot, label }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={label}
      className="h-10 w-10 items-center justify-center rounded-full bg-line active:scale-90 dark:bg-line-dk"
      style={{ opacity: disabled ? 0.35 : 1 }}
    >
      <Ionicons name={icon} size={19} color="#8a96a3" />
      {dot && <View className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-amber-500" />}
    </Pressable>
  );
}

function ZoomBtn({ icon, onPress, label }) {
  return (
    <Pressable onPress={onPress} accessibilityLabel={label} className="h-10 w-10 items-center justify-center rounded-full bg-card/95 active:scale-90 dark:bg-card-dk/95" style={{ shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 4, elevation: 3 }}>
      <Ionicons name={icon} size={19} color="#ea580c" />
    </Pressable>
  );
}

export default function PacketLab() {
  const { dark } = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const uid = user?.id;
  const stats = useStats();

  // ----- workspace -----
  const [devices, setDevices] = useState([]);
  const [links, setLinks] = useState([]);
  const [tool, setTool] = useState('select'); // select | cable | ping | delete
  const [pending, setPending] = useState(null);
  const [drag, setDrag] = useState(null);
  const [size, setSize] = useState({ w: 320, h: 400 });
  const [selectedId, setSelectedId] = useState(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const [tab, setTab] = useState('config');
  const [sessions, setSessions] = useState({});
  const [log, setLog] = useState(INTRO);
  const [input, setInput] = useState('');
  const [message, setMessage] = useState('Tap the flask for guided experiments, or add devices from the bar below.');
  const [dragging, setDragging] = useState(false);
  const [pkt, setPkt] = useState(null);
  const pktPos = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;

  // ----- undo / redo -----
  const undoRef = useRef([]);
  const redoRef = useRef([]);
  const [hist, setHist] = useState({ u: 0, r: 0 });
  const [dirty, setDirty] = useState(false);

  // ----- project and experiment -----
  const [proj, setProj] = useState({ id: null, name: '', description: '', createdRaw: null, versions: [] });
  const [expId, setExpId] = useState('sandbox');
  const [expDone, setExpDone] = useState(false);
  const [pings, setPings] = useState([]);
  const [hintOpen, setHintOpen] = useState(false);
  const [sheet, setSheet] = useState(null); // 'projects' | 'experiments'
  const [form, setForm] = useState(null); // { mode, project? }
  const [projects, setProjects] = useState([]);
  const [loadingP, setLoadingP] = useState(false);
  const [projErr, setProjErr] = useState('');
  const [formErr, setFormErr] = useState('');
  const [saving, setSaving] = useState(false);

  // ----- zoom and pan (Animated values, so moving the view does not re-render the lab) -----
  const tx = useRef(new Animated.Value(0)).current;
  const ty = useRef(new Animated.Value(0)).current;
  const sc = useRef(new Animated.Value(1)).current;
  const viewRef = useRef({ x: 0, y: 0, scale: 1 });
  const scaleRef = useRef(1);
  const origin = useRef({ x: 0, y: 0 });
  const canvasRef = useRef(null);
  const gest = useRef({ x0: 0, y0: 0, pinch: null });
  const [zoomPct, setZoomPct] = useState(100);

  const counters = useRef({ pc: 0, switch: 0, router: 0 });
  const draggingRef = useRef(false);
  const moveRef = useRef(null);
  const rafRef = useRef(0);
  const tapRef = useRef(null);
  const cableEndRef = useRef(null);
  const devicesRef = useRef(devices);
  devicesRef.current = devices;
  const linksRef = useRef(links);
  linksRef.current = links;
  const sizeRef = useRef(size);
  sizeRef.current = size;
  const prevDone = useRef(0);

  const selected = devices.find((d) => d.id === selectedId) ?? null;
  const center = (d) => ({ x: d.x + SIZE / 2, y: d.y + SIZE / 2 });
  const experiment = experimentById(expId);

  // ===================== view =====================
  const setView = (x, y, scale) => {
    viewRef.current = { x, y, scale };
    scaleRef.current = scale;
    tx.setValue(x);
    ty.setValue(y);
    sc.setValue(scale);
  };
  const syncZoom = () => setZoomPct(Math.round(viewRef.current.scale * 100));
  const zoomBy = (factor) => {
    const v = viewRef.current;
    const ns = clamp(v.scale * factor, MIN_Z, MAX_Z);
    const cx = sizeRef.current.w / 2;
    const cy = sizeRef.current.h / 2;
    const wx = (cx - v.x) / v.scale;
    const wy = (cy - v.y) / v.scale;
    setView(cx - wx * ns, cy - wy * ns, ns);
    syncZoom();
  };
  // show every device on screen
  const fitView = () => {
    const ds = devicesRef.current;
    const { w, h } = sizeRef.current;
    if (!ds.length) {
      setView(0, 0, 1);
      return syncZoom();
    }
    const minX = Math.min(...ds.map((d) => d.x)) - 30;
    const maxX = Math.max(...ds.map((d) => d.x + SIZE)) + 30;
    const minY = Math.min(...ds.map((d) => d.y)) - 30;
    const maxY = Math.max(...ds.map((d) => d.y + SIZE + 30)) + 30;
    const s = clamp(Math.min(w / (maxX - minX), h / (maxY - minY)), MIN_Z, 1.5);
    setView((w - (maxX - minX) * s) / 2 - minX * s, (h - (maxY - minY) * s) / 2 - minY * s, s);
    syncZoom();
  };
  const visibleCenter = () => {
    const v = viewRef.current;
    return { x: (sizeRef.current.w / 2 - v.x) / v.scale, y: (sizeRef.current.h / 2 - v.y) / v.scale };
  };

  // one finger on empty space = pan, two fingers = pinch to zoom
  const bg = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        const v = viewRef.current;
        gest.current = { x0: v.x, y0: v.y, pinch: null };
        canvasRef.current?.measure?.((_x, _y, _w, _h, px, py) => {
          origin.current = { x: px, y: py };
        });
      },
      onPanResponderMove: (e, g) => {
        const t = e.nativeEvent.touches;
        if (t && t.length >= 2) {
          const dist = Math.hypot(t[0].pageX - t[1].pageX, t[0].pageY - t[1].pageY);
          const fx = (t[0].pageX + t[1].pageX) / 2 - origin.current.x;
          const fy = (t[0].pageY + t[1].pageY) / 2 - origin.current.y;
          const v = viewRef.current;
          if (!gest.current.pinch) gest.current.pinch = { d0: dist || 1, s0: v.scale, wx: (fx - v.x) / v.scale, wy: (fy - v.y) / v.scale };
          const p = gest.current.pinch;
          const ns = clamp((p.s0 * dist) / p.d0, MIN_Z, MAX_Z);
          setView(fx - p.wx * ns, fy - p.wy * ns, ns);
        } else {
          if (gest.current.pinch) {
            gest.current.pinch = null; // one finger left: keep panning smoothly
            gest.current.x0 = viewRef.current.x - g.dx;
            gest.current.y0 = viewRef.current.y - g.dy;
          }
          setView(gest.current.x0 + g.dx, gest.current.y0 + g.dy, viewRef.current.scale);
        }
      },
      onPanResponderRelease: () => syncZoom(),
    })
  ).current;

  // ===================== undo / redo =====================
  const currentDoc = () => clone({ devices: devicesRef.current, links: linksRef.current, counters: counters.current });
  const pushHistory = (doc) => {
    undoRef.current.push(doc);
    if (undoRef.current.length > 60) undoRef.current.shift();
    redoRef.current = [];
    setHist({ u: undoRef.current.length, r: 0 });
    setDirty(true);
  };
  const snap = () => pushHistory(currentDoc());
  const applyDoc = (doc) => {
    setDevices(doc.devices);
    setLinks(doc.links);
    counters.current = doc.counters ?? { pc: 0, switch: 0, router: 0 };
    if (selectedId && !doc.devices.some((d) => d.id === selectedId)) {
      setSelectedId(null);
      setPanelOpen(false);
    }
    setPending(null);
  };
  const undo = () => {
    const prev = undoRef.current.pop();
    if (!prev) return;
    redoRef.current.push(currentDoc());
    applyDoc(prev);
    setHist({ u: undoRef.current.length, r: redoRef.current.length });
    setDirty(true);
    setMessage('Undone.');
  };
  const redo = () => {
    const next = redoRef.current.pop();
    if (!next) return;
    undoRef.current.push(currentDoc());
    applyDoc(next);
    setHist({ u: undoRef.current.length, r: redoRef.current.length });
    setDirty(true);
    setMessage('Redone.');
  };

  // replace the whole workspace (new project, open, experiment start). History starts fresh.
  const loadWorkspace = (doc, { project, exp = 'sandbox', done = false, note } = {}) => {
    setDevices(doc.devices ?? []);
    setLinks(doc.links ?? []);
    counters.current = doc.counters ?? { pc: 0, switch: 0, router: 0 };
    undoRef.current = [];
    redoRef.current = [];
    setHist({ u: 0, r: 0 });
    setDirty(false);
    setSessions({});
    setSelectedId(null);
    setPanelOpen(false);
    setPending(null);
    setPings([]);
    setExpId(exp);
    setExpDone(done);
    prevDone.current = 0;
    setLog(INTRO);
    setProj(project ?? { id: null, name: '', description: '', createdRaw: null, versions: [] });
    setView(0, 0, 1);
    syncZoom();
    if (note) setMessage(note);
  };

  const changeTool = (t) => {
    setTool(t);
    setPending(null);
    setDrag(null);
    setPanelOpen(false);
    setMessage(
      t === 'select' ? 'Drag devices to move them. Drag empty space to pan, pinch to zoom. Tap a device for its panel.'
        : t === 'cable' ? 'Tap two devices (or drag from one to another) to connect them.'
        : t === 'ping' ? 'Tap the source device, then the destination.'
        : 'Tap a device to delete it.'
    );
  };

  // ===================== devices =====================
  const addDevice = (kind) => {
    snap();
    let n = counters.current[kind] + 1;
    const taken = (nm) => devices.some((d) => d.name.toLowerCase() === nm.toLowerCase());
    while (taken(`${META[kind].prefix}${n}`)) n += 1;
    counters.current[kind] = n;
    const c = visibleCenter();
    const k = devices.length;
    const device = {
      id: `${kind}${n}`,
      kind,
      name: `${META[kind].prefix}${n}`,
      x: clamp(c.x - SIZE / 2 + ((k % 3) - 1) * 80, 0, WORLD.w - SIZE),
      y: clamp(c.y - SIZE / 2 + ((Math.floor(k / 3) % 3) - 1) * 90, 0, WORLD.h - SIZE - 30),
      ifaces: newIfaces(kind),
    };
    setDevices([...devices, device]);
    setSelectedId(device.id);
    setTool('select');
    setLog((p) => [...p, `--- Console: ${device.name} ---`]);
    setMessage(`${device.name} added. Drag it where you want it.`);
  };

  // Called many times per second while dragging, so update at most once per frame
  const moveDevice = useCallback((id, x, y) => {
    moveRef.current = { id, x: clamp(x, 0, WORLD.w - SIZE), y: clamp(y, 0, WORLD.h - SIZE - 30) };
    if (!draggingRef.current) {
      draggingRef.current = true;
      pushHistory(currentDoc()); // one undo step for the whole drag
      setDragging(true);
    }
    if (!rafRef.current) {
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = 0;
        const m = moveRef.current;
        if (m) setDevices((prev) => prev.map((d) => (d.id === m.id ? { ...d, x: m.x, y: m.y } : d)));
      });
    }
  }, []);

  const endDrag = useCallback(() => {
    if (draggingRef.current) {
      draggingRef.current = false;
      setDragging(false);
    }
  }, []);
const cableRafRef = useRef(0);
const cableDragRef = useRef(null);

const onCableDrag = useCallback((id, to) => {
  cableDragRef.current = { from: id, to };
  if (!cableRafRef.current) {
    cableRafRef.current = requestAnimationFrame(() => {
      cableRafRef.current = 0;
      if (cableDragRef.current) setDrag(cableDragRef.current);
    });
  }
}, []);
  const tapProxy = useCallback((id) => tapRef.current?.(id), []);
  const cableEndProxy = useCallback((id, pt) => cableEndRef.current?.(id, pt), []);

  const deleteDevice = (id) => {
    const dev = devicesRef.current.find((d) => d.id === id);
    if (!dev) return;
    snap();
    setDevices((p) => p.filter((d) => d.id !== id));
    setLinks((p) => p.filter((l) => l.a !== id && l.b !== id));
    setSessions((s) => {
      const n = { ...s };
      delete n[id];
      return n;
    });
    if (selectedId === id) {
      setSelectedId(null);
      setPanelOpen(false);
    }
    setLog((p) => [...p, `--- ${dev.name} deleted ---`]);
    setMessage(`${dev.name} deleted along with its cables. You can undo this.`);
  };

  // Reset the workspace (you can still undo it)
  const clearAll = () => {
    if (!devicesRef.current.length && !linksRef.current.length) return setMessage('The workspace is already empty.');
    snap();
    setDevices([]);
    setLinks([]);
    setSessions({});
    setSelectedId(null);
    setPanelOpen(false);
    setPending(null);
    counters.current = { pc: 0, switch: 0, router: 0 };
    setLog(INTRO);
    setView(0, 0, 1);
    syncZoom();
    setMessage('Workspace reset. Tap undo to bring it back.');
  };

  // ===================== cables =====================
  const connect = (fromId, toId) => {
    const a = devicesRef.current.find((d) => d.id === fromId);
    const b = devicesRef.current.find((d) => d.id === toId);
    if (!a || !b || a.id === b.id) return;
    if (linksRef.current.some((l) => (l.a === a.id && l.b === b.id) || (l.a === b.id && l.b === a.id)))
      return setMessage('Those devices are already connected.');
    const aPort = firstFreePort(a, linksRef.current);
    const bPort = firstFreePort(b, linksRef.current);
    if (!aPort) return setMessage(`${a.name} has no free port left.`);
    if (!bPort) return setMessage(`${b.name} has no free port left.`);
    snap();
    setLinks([...linksRef.current, { a: a.id, b: b.id, aPort, bPort }]);
    setMessage(`Connected ${a.name} ${shortPort(aPort)} to ${b.name} ${shortPort(bPort)}.`);
  };

  const endCable = (fromId, pt) => {
    setDrag(null);
    const target = devicesRef.current.find(
      (d) => d.id !== fromId && pt.x >= d.x && pt.x <= d.x + SIZE && pt.y >= d.y && pt.y <= d.y + SIZE
    );
    if (!target) return setMessage('Drop the cable onto another device.');
    connect(fromId, target.id);
  };

  const linkUp = (l) =>
    [[l.a, l.aPort], [l.b, l.bPort]].every(([id, port]) => {
      const d = devices.find((x) => x.id === id);
      return !d || d.kind !== 'router' || !!d.ifaces[port]?.up;
    });

  // ===================== commands =====================
  const runBatch = (dev, cmds) => {
    const before = currentDoc();
    let sess = defaultSession;
    let devs = devicesRef.current;
    let cur = dev;
    const out = [];
    for (const c of cmds) {
      if (!c) continue;
      const res = runCommand(c, cur, sess, devs, linksRef.current);
      devs = res.devices;
      sess = res.session;
      out.push(...res.out);
      cur = devs.find((d) => d.id === dev.id) ?? cur;
    }
    if (JSON.stringify(devs) !== JSON.stringify(before.devices)) pushHistory(before);
    setDevices(devs);
    setSessions((s) => ({ ...s, [dev.id]: sess }));
    return out;
  };

  const applyPc = (dev, ip, mask, gw) => {
    if (!ip.trim() || !mask.trim()) return ['% Enter an IP address and a subnet mask.'];
    return runBatch(dev, [`ipconfig ${ip.trim()} ${mask.trim()}${gw.trim() ? ` ${gw.trim()}` : ''}`]);
  };
  const applyPort = (dev, port, ip, mask, up) =>
    runBatch(dev, ['enable', 'configure terminal', `interface ${port}`, ip.trim() && mask.trim() ? `ip address ${ip.trim()} ${mask.trim()}` : '', up ? 'no shutdown' : 'shutdown', 'end']);
  const rename = (dev, name) => {
    if (!name.trim()) return;
    const cmds = dev.kind === 'pc' ? [`hostname ${name.trim()}`] : ['enable', 'configure terminal', `hostname ${name.trim()}`, 'end'];
    const out = runBatch(dev, cmds);
    setMessage(out.some((x) => ERR.test(x)) ? out.join(' ') : `Renamed to ${name.trim()}.`);
  };

  const exec = (dev, cmd) => {
    const sess = sessions[dev.id] ?? defaultSession;
    const line = `${promptFor(dev, sess)} ${cmd}`;
    if (!cmd.trim()) return setLog((p) => [...p, line]);
    const res = runCommand(cmd, dev, sess, devices, links);
    if (JSON.stringify(res.devices) !== JSON.stringify(devices)) snap();
    setDevices(res.devices);
    setSessions((s) => ({ ...s, [dev.id]: res.session }));
    setLog((p) => (res.clear ? [] : [...p, line, ...res.out]));
  };
  const submit = () => {
    if (!selected) return;
    exec(selected, input);
    setInput('');
  };

  // ===================== ping with an animated packet =====================
  const pathBetween = (srcId, dstId) => {
    const prev = { [srcId]: null };
    const q = [srcId];
    while (q.length) {
      const cur = q.shift();
      if (cur === dstId) break;
      links.forEach((l) => {
        const nx = l.a === cur ? l.b : l.b === cur ? l.a : null;
        if (nx && !(nx in prev)) {
          prev[nx] = cur;
          q.push(nx);
        }
      });
    }
    if (!(dstId in prev)) return null;
    const ids = [];
    for (let c = dstId; c; c = prev[c]) ids.unshift(c);
    return ids;
  };

  const animatePacket = (pts, ok) => {
    if (pts.length < 2) return;
    pktPos.setValue(pts[0]);
    setPkt({ state: 'moving' });
    Animated.sequence(pts.slice(1).map((p) => Animated.timing(pktPos, { toValue: p, duration: 550, useNativeDriver: false }))).start(() => {
      setPkt({ state: ok ? 'ok' : 'fail' });
      setTimeout(() => setPkt(null), 1600);
    });
  };

  const sendPing = (srcId, dstId) => {
    const src = devices.find((d) => d.id === srcId);
    const dst = devices.find((d) => d.id === dstId);
    if (!src || !dst) return;
    if (src.kind === 'switch') return setMessage('A switch cannot send a ping. Pick a PC or a router.');
    const ip = addressesOf(dst)[0]?.ip;
    if (!ip) return setMessage(`${dst.name} has no active IP address. Set one in its Config tab.`);
    exec(src, `ping ${ip}`);
    const r = pingCheck(src, ip, devices, links);
    setPings((p) => [...p, { from: src.id, to: dst.id, ok: r.ok }].slice(-30));
    const ids = pathBetween(src.id, dst.id);
    if (ids) {
      const pts = ids.map((id) => center(devices.find((d) => d.id === id)));
      if (r.ok) animatePacket([...pts, ...pts.slice(0, -1).reverse()], true);
      else animatePacket(pts.slice(0, Math.min(pts.length, 2)), false);
    } else {
      const c = center(src);
      animatePacket([c, { x: c.x + 36, y: c.y }], false);
    }
    if (r.ok) stats.award(['lab_ping', ...(ids && ids.length >= 3 ? ['lab_network'] : [])], { lab: expId });
    setMessage(r.ok ? `Ping ${src.name} to ${dst.name}: reply received. Success!` : `Ping ${src.name} to ${dst.name} failed. ${r.hint}`);
  };

  // ===================== taps =====================
  const onTap = (id) => {
    if (tool === 'select') {
      setSelectedId(id);
      setPanelOpen(true);
      const d = devices.find((x) => x.id === id);
      if (d) setLog((p) => (p[p.length - 1] === `--- Console: ${d.name} ---` ? p : [...p, `--- Console: ${d.name} ---`]));
      return;
    }
    if (tool === 'delete') return deleteDevice(id);
    if (!pending) {
      setPending(id);
      const d = devices.find((x) => x.id === id);
      return setMessage(`${d?.name} selected. Now tap the ${tool === 'cable' ? 'other device' : 'destination'}.`);
    }
    if (pending === id) {
      setPending(null);
      return setMessage('Cancelled.');
    }
    if (tool === 'cable') connect(pending, id);
    else sendPing(pending, id);
    setPending(null);
  };
  tapRef.current = onTap;
  cableEndRef.current = endCable;

  // ===================== experiments =====================
   const stepFlags = useMemo(() => {
    if (!experiment.steps.length) return [];
    const ctx = { devices, links, pings };
    return experiment.steps.map((s) => {
      try {
        return !!s.test(ctx);
      } catch {
        return false;
      }
    });
  }, [dragging ? null : devices, links, pings, expId]);
  const doneCount = stepFlags.filter(Boolean).length;
  const nextStep = experiment.steps[stepFlags.findIndex((f) => !f)];

  useEffect(() => {
    if (!experiment.steps.length) return;
    if (doneCount > prevDone.current) setMessage(`Step ${doneCount} of ${experiment.steps.length} complete!`);
    prevDone.current = doneCount;
    if (doneCount === experiment.steps.length && !expDone) {
      setExpDone(true);
      stats.award(experiment.awardKey, { lab: expId });
      stats.log('lab_complete', { experiment: expId });
      setMessage(`Experiment complete: ${experiment.title}! Save your project to keep it.`);
    }
  }, [doneCount, expId]);
  useEffect(() => setHintOpen(false), [doneCount, expId]);

  const startExperiment = (e) => {
    const doc = e.start ? e.start() : { devices: [], links: [], counters: { pc: 0, switch: 0, router: 0 } };
    loadWorkspace(doc, { exp: e.id, note: e.steps.length ? `Experiment: ${e.title}. Follow the steps at the top.` : 'Free build. Create anything you like.' });
    stats.log('lab_start', { experiment: e.id });
  };
  const loadExample = () => {
    loadWorkspace(
      {
        devices: [
          { id: 'pc1', kind: 'pc', name: 'PC1', x: 30, y: 80, ifaces: {}, ip: '192.168.1.2', mask: '255.255.255.0' },
          { id: 'switch1', kind: 'switch', name: 'SW1', x: 130, y: 190, ifaces: {} },
          { id: 'pc2', kind: 'pc', name: 'PC2', x: 230, y: 80, ifaces: {}, ip: '192.168.1.3', mask: '255.255.255.0' },
        ],
        links: [
          { a: 'pc1', b: 'switch1', aPort: 'FastEthernet0', bPort: 'FastEthernet0/1' },
          { a: 'pc2', b: 'switch1', aPort: 'FastEthernet0', bPort: 'FastEthernet0/2' },
        ],
        counters: { pc: 2, switch: 1, router: 0 },
      },
      { note: 'Example loaded. Choose the Ping tool, tap PC1 then PC2.' }
    );
  };

  // ===================== projects =====================
  const refreshProjects = async () => {
    if (!uid) return [];
    setLoadingP(true);
    setProjErr('');
    try {
      const list = await backend.listProjects(uid);
      setProjects(list);
      return list;
    } catch {
      setProjErr('Could not load your projects. Check your connection.');
      return [];
    } finally {
      setLoadingP(false);
    }
  };
  const openSheet = (name) => {
    setSheet(name);
    if (name === 'projects') refreshProjects();
  };

  const save = async ({ id, name, description, createdRaw, versions, asNew }) => {
    const stateJson = JSON.stringify({ devices: devicesRef.current, links: linksRef.current, counters: counters.current });
    const at = new Date().toISOString();
    const nextVersions = [...(asNew ? [] : versions ?? []), { at, note: asNew ? 'First save' : 'Saved', stateJson }].slice(-10);
    const saved = await backend.saveProject(uid, {
      id: asNew ? null : id,
      name,
      description,
      experiment: expId,
      completed: expDone,
      stateJson,
      versions: nextVersions,
      createdRaw: asNew ? null : createdRaw,
    });
    setProj({ id: saved.id, name: saved.name, description: saved.description, createdRaw: saved.createdRaw, versions: saved.versions });
    setDirty(false);
    stats.log('lab_save', { experiment: expId });
    return saved;
  };

  const onSavePress = async () => {
    if (!proj.id) return setForm({ mode: 'save' });
    setSaving(true);
    try {
      await save({ ...proj });
      setMessage(`Saved "${proj.name}".`);
    } catch (e) {
      stats.reportError('save_project', e);
      setMessage('Could not save. Check your connection and try again.');
    }
    setSaving(false);
  };

  const onFormConfirm = async (name, description) => {
    if (!name) return setFormErr('Please give your project a name.');
    setSaving(true);
    setFormErr('');
    try {
      if (form.mode === 'rename') {
        const p = form.project;
        const saved = await backend.saveProject(uid, { ...p, name, description, createdRaw: p.createdRaw });
        if (proj.id === p.id) setProj((x) => ({ ...x, name: saved.name, description: saved.description, createdRaw: saved.createdRaw }));
        await refreshProjects();
      } else {
        const list = projects.length ? projects : await refreshProjects();
        if (list.length >= MAX_PROJECTS) {
          setFormErr(`You can keep up to ${MAX_PROJECTS} projects. Delete one first.`);
          setSaving(false);
          return;
        }
        await save({ name, description, asNew: true });
        setMessage(`Saved "${name}".`);
      }
      setForm(null);
    } catch {
      setFormErr('Could not save. Check your connection and try again.');
    }
    setSaving(false);
  };

  const openProject = (p) => {
    try {
      const doc = JSON.parse(p.stateJson);
      loadWorkspace(doc, {
        project: { id: p.id, name: p.name, description: p.description, createdRaw: p.createdRaw, versions: p.versions ?? [] },
        exp: p.experiment ?? 'sandbox',
        done: !!p.completed,
        note: `Opened "${p.name}".`,
      });
      stats.log('lab_open', { experiment: p.experiment });
    } catch {
      setMessage('This project could not be opened.');
    }
  };
  const duplicateProject = async (p) => {
    try {
      await backend.saveProject(uid, { ...p, id: null, createdRaw: null, name: `${p.name} (copy)`.slice(0, 60), completed: false, versions: [] });
      await refreshProjects();
    } catch {
      setProjErr('Could not duplicate the project.');
    }
  };
  const deleteProject = async (p) => {
    try {
      await backend.deleteProject(uid, p.id);
      if (proj.id === p.id) {
        setProj({ id: null, name: '', description: '', createdRaw: null, versions: [] });
        setDirty(true);
      }
      await refreshProjects();
    } catch {
      setProjErr('Could not delete the project.');
    }
  };
  const restoreVersion = (p, v) => {
    try {
      const doc = JSON.parse(v.stateJson);
      if (proj.id !== p.id) {
        // a version of another project: open that project with this version's content
        loadWorkspace(doc, {
          project: { id: p.id, name: p.name, description: p.description, createdRaw: p.createdRaw, versions: p.versions ?? [] },
          exp: p.experiment ?? 'sandbox',
          done: !!p.completed,
        });
      } else {
        pushHistory(currentDoc());
        applyDoc(doc);
      }
      setDirty(true);
      setMessage('Version restored. Save to keep it' + (proj.id === p.id ? ', or undo to go back.' : '.'));
    } catch {
      setMessage('That version could not be restored.');
    }
  };

  // ===================== render =====================
  const gridColor = dark ? '#1b2738' : '#dde5f0';
  const dragFrom = drag ? center(devices.find((d) => d.id === drag.from) ?? { x: 0, y: 0 }) : null;

  return (
    <View className="flex-1 bg-page dark:bg-page-dk" style={{ paddingTop: insets.top }}>
      {/* Top bar */}
      <View className="flex-row items-center justify-between px-4 pb-2 pt-3">
        <View className="flex-1 pr-2">
          <Text className="text-xs font-bold uppercase tracking-[2px] text-orange">{experiment.id === 'sandbox' ? 'Simulator' : experiment.title}</Text>
          <Text className="text-[20px] font-extrabold text-ink dark:text-ink-dk" numberOfLines={1}>
            {proj.name || 'Untitled project'}
            {dirty ? ' *' : ''}
          </Text>
        </View>
        <View className="flex-row gap-1.5">
          <HeaderBtn icon="arrow-undo" label="Undo" onPress={undo} disabled={hist.u === 0} />
          <HeaderBtn icon="arrow-redo" label="Redo" onPress={redo} disabled={hist.r === 0} />
          <HeaderBtn icon="save" label="Save" onPress={onSavePress} disabled={saving} dot={dirty} />
          <HeaderBtn icon="folder-open" label="Projects" onPress={() => openSheet('projects')} />
          <HeaderBtn icon="flask" label="Experiments" onPress={() => openSheet('experiments')} />
        </View>
      </View>

      {/* Workspace */}
      <View
        ref={canvasRef}
        {...bg.panHandlers}
        className="mx-3 flex-1 overflow-hidden rounded-3xl border border-line bg-[#eef3fa] dark:border-line-dk dark:bg-[#0f1823]"
        onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
        style={Platform.OS === 'web' ? { userSelect: 'none' } : null}
      >
        <Animated.View
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: WORLD.w,
            height: WORLD.h,
            transformOrigin: '0px 0px',
            transform: [{ translateX: tx }, { translateY: ty }, { scale: sc }],
          }}
        >
          <Grid w={WORLD.w} h={WORLD.h} color={gridColor} />

          {links.map((l, i) => {
            const a = devices.find((d) => d.id === l.a);
            const b = devices.find((d) => d.id === l.b);
            if (!a || !b) return null;
            return <LinkView key={`${l.a}-${l.b}-${i}`} ax={a.x + SIZE / 2} ay={a.y + SIZE / 2} bx={b.x + SIZE / 2} by={b.y + SIZE / 2} up={linkUp(l)} />;
          })}
          {drag && dragFrom && <Cable a={dragFrom} b={drag.to} color="#ea580c" thick={3} />}

          {devices.map((d) => (
            <DeviceNode
              key={d.id}
              device={d}
              tool={tool}
              scaleRef={scaleRef}
              selected={d.id === selectedId && panelOpen}
              pending={d.id === pending}
              onTap={tapProxy}
              onMove={moveDevice}
              onDragEnd={endDrag}
              onCableDrag={onCableDrag}
              onCableEnd={cableEndProxy}
            />
          ))}

          {pkt && (
            <Animated.View
              pointerEvents="none"
              style={{
                position: 'absolute',
                left: Animated.subtract(pktPos.x, 15),
                top: Animated.subtract(pktPos.y, 15),
                width: 30,
                height: 30,
                borderRadius: 15,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: pkt.state === 'ok' ? '#10b981' : pkt.state === 'fail' ? '#ef4444' : '#fbbf24',
                borderWidth: 2,
                borderColor: '#fff',
              }}
            >
              <Ionicons name={pkt.state === 'ok' ? 'checkmark' : pkt.state === 'fail' ? 'close' : 'mail'} size={16} color="#fff" />
            </Animated.View>
          )}
        </Animated.View>

        {devices.length === 0 && expId === 'sandbox' && (
          <View pointerEvents="none" className="absolute inset-0 items-center justify-center px-10">
            <Ionicons name="git-network-outline" size={44} color="#8a96a3" />
            <Text className="mt-3 text-center text-base font-bold text-ink dark:text-ink-dk">Your workspace is empty</Text>
            <Text className="mt-1 text-center text-[13px] text-muted">Add a PC, Switch or Router from the bar below, or tap the flask for a guided experiment.</Text>
          </View>
        )}

        {/* experiment card */}
        {experiment.steps.length > 0 && (
          <View className="absolute left-3 right-14 top-3 rounded-2xl bg-card/95 p-3 dark:bg-card-dk/95" style={{ shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 6, elevation: 4 }}>
            <View className="mb-1.5 flex-row items-center justify-between">
              <Text className="text-[11px] font-bold uppercase tracking-[1.5px]" style={{ color: experiment.color }}>
                {experiment.title}  {doneCount}/{experiment.steps.length}
              </Text>
              <Pressable onPress={() => setExpId('sandbox')} hitSlop={8}>
                <Text className="text-[11px] font-bold text-muted">Exit</Text>
              </Pressable>
            </View>
            <View className="mb-2 flex-row gap-1">
              {stepFlags.map((f, i) => (
                <View key={i} className="h-1.5 flex-1 rounded-full" style={{ backgroundColor: f ? '#10b981' : '#8a96a340' }} />
              ))}
            </View>
            {nextStep ? (
              <>
                <Text className="text-[13px] font-bold text-ink dark:text-ink-dk">{doneCount + 1}. {nextStep.title}</Text>
                <Text className="mt-0.5 text-[12px] leading-[17px] text-muted">{nextStep.text}</Text>
                {hintOpen ? (
                  <Text className="mt-1.5 text-[12px] font-semibold text-amber-600">Hint: {nextStep.hint}</Text>
                ) : (
                  <Pressable onPress={() => setHintOpen(true)} className="mt-1.5 self-start flex-row items-center gap-1">
                    <Ionicons name="bulb" size={13} color="#f59e0b" />
                    <Text className="text-[12px] font-bold text-amber-600">Show hint</Text>
                  </Pressable>
                )}
              </>
            ) : (
              <View className="flex-row items-center gap-2">
                <Ionicons name="trophy" size={18} color="#10b981" />
                <Text className="flex-1 text-[13px] font-bold text-ok dark:text-ok-dk">Experiment complete! +{experiment.xp} XP</Text>
              </View>
            )}
          </View>
        )}

        {/* zoom controls */}
        <View className="absolute right-3 top-3 gap-2">
          <ZoomBtn icon="add" label="Zoom in" onPress={() => zoomBy(1.25)} />
          <ZoomBtn icon="remove" label="Zoom out" onPress={() => zoomBy(0.8)} />
          <ZoomBtn icon="scan" label="Fit all devices" onPress={fitView} />
          <ZoomBtn icon="refresh" label="Reset workspace" onPress={clearAll} />
          <Text className="text-center text-[10px] font-bold text-muted">{zoomPct}%</Text>
        </View>

        {/* status */}
        <View pointerEvents="none" className="absolute bottom-3 left-3 right-3 rounded-2xl bg-black/70 px-3 py-2">
          <Text className="text-[12px] leading-4 text-white" numberOfLines={3}>{message}</Text>
        </View>
      </View>

      {/* Device panel */}
      {panelOpen && selected && (
        <DevicePanel
          key={selected.id}
          device={{ ...selected, session: sessions[selected.id] }}
          devices={devices}
          links={links}
          dragging={dragging}
          tab={tab}
          setTab={setTab}
          log={log}
          input={input}
          setInput={setInput}
          onSubmit={submit}
          onClose={() => setPanelOpen(false)}
          onDelete={() => deleteDevice(selected.id)}
          onApplyPc={applyPc}
          onApplyPort={applyPort}
          onRename={rename}
          onRemoveLink={(i) => {
            snap();
            setLinks((p) => p.filter((_, idx) => idx !== i));
          }}
        />
      )}

      {/* Device bar */}
      <View className="border-t border-line bg-card dark:border-line-dk dark:bg-card-dk" style={{ paddingBottom: 6 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 8, paddingVertical: 8, alignItems: 'center' }}>
          {['pc', 'switch', 'router'].map((k) => (
            <ToolBtn key={k} icon={META[k].icon} label={`+ ${META[k].label}`} color={META[k].color} onPress={() => addDevice(k)} />
          ))}
          <View className="mx-2 h-9 w-px bg-line dark:bg-line-dk" />
          <ToolBtn icon="move" label="Select" active={tool === 'select'} onPress={() => changeTool('select')} />
          <ToolBtn icon="link" label="Cable" active={tool === 'cable'} onPress={() => changeTool('cable')} />
          <ToolBtn icon="paper-plane" label="Ping" active={tool === 'ping'} color="#10b981" onPress={() => changeTool('ping')} />
          <ToolBtn icon="trash" label="Delete" active={tool === 'delete'} danger onPress={() => changeTool('delete')} />
        </ScrollView>
      </View>

            {/* Sheets */}
      {sheet === 'projects' && (
        <ProjectsSheet
          visible
          onClose={() => setSheet(null)}
          projects={projects}
          loading={loadingP}
          currentId={proj.id}
          dirty={dirty}
          error={projErr}
          onOpen={openProject}
          onNew={() => loadWorkspace({ devices: [], links: [], counters: { pc: 0, switch: 0, router: 0 } }, { note: 'New project. Add devices from the bar below.' })}
          onSaveAs={() => setForm({ mode: 'saveas' })}
          onDuplicate={duplicateProject}
          onRename={(p) => setForm({ mode: 'rename', project: p })}
          onDelete={deleteProject}
          onRestoreVersion={restoreVersion}
        />
      )}
      {sheet === 'experiments' && (
        <ExperimentsSheet
          visible
          onClose={() => setSheet(null)}
          current={expId}
          awarded={stats.stats.awarded}
          dirty={dirty}
          onStart={startExperiment}
          onExample={loadExample}
        />
      )}
      {!!form && (
        <ProjectForm
          key={`${form.mode}-${form.project?.id ?? 'new'}`}
          visible
          title={form.mode === 'rename' ? 'Rename project' : form.mode === 'saveas' ? 'Save as a new project' : 'Save project'}
          initialName={form.mode === 'rename' ? form.project.name : form.mode === 'saveas' ? `${proj.name || 'Project'} copy`.slice(0, 60) : proj.name}
          initialDesc={form.mode === 'rename' ? form.project.description : proj.description}
          busy={saving}
          error={formErr}
          onCancel={() => { setForm(null); setFormErr(''); }}
          onConfirm={onFormConfirm}
        />
      )}
    </View>
  );
}