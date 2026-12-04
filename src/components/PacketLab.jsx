import { Ionicons } from '@expo/vector-icons';
import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { Animated, PanResponder, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { defaultSession, promptFor, runCommand } from '../lib/cli';
import { addressesOf, newIfaces, pingCheck } from '../lib/network';
import { firstFreePort, shortPort } from '../lib/ports';
import { useTheme } from '../theme';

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
        const { device, tool, onMove, onCableDrag } = latest.current;
        if (tool === 'select') onMove(device.id, start.current.x + g.dx, start.current.y + g.dy);
        else if (tool === 'cable' && Math.hypot(g.dx, g.dy) > 8)
          onCableDrag(device.id, { x: start.current.x + SIZE / 2 + g.dx, y: start.current.y + SIZE / 2 + g.dy });
      },
      onPanResponderRelease: (_, g) => {
        const { device, tool, onTap, onCableEnd, onDragEnd } = latest.current;
        onDragEnd?.();
        if (Math.hypot(g.dx, g.dy) < 8) onTap(device.id);
        else if (tool === 'cable')
          onCableEnd(device.id, { x: start.current.x + SIZE / 2 + g.dx, y: start.current.y + SIZE / 2 + g.dy });
      },
    })
  ).current;

  const m = META[device.kind];
  const ip = device.kind === 'pc' ? device.ip : device.kind === 'router' ? addressesOf(device)[0]?.ip : '';
  return (
    <View {...pan.panHandlers} style={{ position: 'absolute', left: device.x, top: device.y, width: SIZE, alignItems: 'center' }}>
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
          shadowColor: '#000',
          shadowOpacity: 0.25,
          shadowRadius: 6,
          shadowOffset: { width: 0, height: 3 },
          elevation: 3,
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
  const cols = Math.ceil(w / 28);
  const rows = Math.ceil(h / 28);
  return (
    <>
      {Array.from({ length: cols }).map((_, i) => (
        <View key={`v${i}`} pointerEvents="none" style={{ position: 'absolute', left: i * 28, top: 0, bottom: 0, width: 1, backgroundColor: color }} />
      ))}
      {Array.from({ length: rows }).map((_, i) => (
        <View key={`h${i}`} pointerEvents="none" style={{ position: 'absolute', top: i * 28, left: 0, right: 0, height: 1, backgroundColor: color }} />
      ))}
    </>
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

function ToolBtn({ icon, label, active, color = '#6a5ae0', onPress, danger }) {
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
      <Pressable onPress={() => onApply(port, ip, mask, up)} className="items-center rounded-xl bg-[#6a5ae0] py-2.5 active:opacity-80">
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
            <Text className={`text-[13px] font-bold ${tab === t ? 'text-[#6a5ae0]' : 'text-muted'}`}>{t === 'config' ? 'Config' : 'CLI'}</Text>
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
                className="mb-3 items-center rounded-xl bg-[#6a5ae0] py-3 active:opacity-80"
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
export default function PacketLab() {
  const { dark } = useTheme();
  const insets = useSafeAreaInsets();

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
  const [message, setMessage] = useState('Load the example or add devices from the bar below.');
  const [dragging, setDragging] = useState(false);
  const [pkt, setPkt] = useState(null); // { state: 'moving' | 'ok' | 'fail' }
  const pktPos = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;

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

  const selected = devices.find((d) => d.id === selectedId) ?? null;
  const center = (d) => ({ x: d.x + SIZE / 2, y: d.y + SIZE / 2 });

  // keep devices inside the workspace when it resizes
  useEffect(() => {
    setDevices((prev) =>
      prev.map((d) => ({
        ...d,
        x: Math.max(0, Math.min(size.w - SIZE, d.x)),
        y: Math.max(0, Math.min(size.h - SIZE - 30, d.y)),
      }))
    );
  }, [size.w, size.h]);

  const changeTool = (t) => {
    setTool(t);
    setPending(null);
    setDrag(null);
    setPanelOpen(false);
    setMessage(
      t === 'select' ? 'Drag devices to move them. Tap one to open its panel.'
        : t === 'cable' ? 'Tap two devices (or drag from one to another) to connect them.'
        : t === 'ping' ? 'Tap the source device, then the destination.'
        : 'Tap a device to delete it.'
    );
  };

  // ----- devices -----
  const addDevice = (kind) => {
    let n = counters.current[kind] + 1;
    const taken = (nm) => devices.some((d) => d.name.toLowerCase() === nm.toLowerCase());
    while (taken(`${META[kind].prefix}${n}`)) n += 1;
    counters.current[kind] = n;
    const idx = devices.length;
    const perRow = Math.max(2, Math.floor((size.w - 24) / 90));
    const device = {
      id: `${kind}${n}`,
      kind,
      name: `${META[kind].prefix}${n}`,
      x: 24 + (idx % perRow) * 90,
      y: 24 + Math.floor(idx / perRow) * 100,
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
    const { w, h } = sizeRef.current;
    moveRef.current = { id, x: Math.max(0, Math.min(w - SIZE, x)), y: Math.max(0, Math.min(h - SIZE - 30, y)) };
    if (!draggingRef.current) {
      draggingRef.current = true;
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

  const onCableDrag = useCallback((id, to) => setDrag({ from: id, to }), []);
  const tapProxy = useCallback((id) => tapRef.current?.(id), []);
  const cableEndProxy = useCallback((id, pt) => cableEndRef.current?.(id, pt), []);

  const deleteDevice = (id) => {
    const dev = devicesRef.current.find((d) => d.id === id);
    if (!dev) return;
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
    setMessage(`${dev.name} deleted along with its cables.`);
  };

  const clearAll = () => {
    setDevices([]);
    setLinks([]);
    setSessions({});
    setSelectedId(null);
    setPanelOpen(false);
    setPending(null);
    setLog(INTRO);
    counters.current = { pc: 0, switch: 0, router: 0 };
    setMessage('Workspace cleared.');
  };

  const loadExample = () => {
    const { w, h } = sizeRef.current;
    const y = Math.max(60, h * 0.3);
    const pc = (n, x, ip) => ({ id: `pc${n}`, kind: 'pc', name: `PC${n}`, x, y, ifaces: {}, ip, mask: '255.255.255.0' });
    setDevices([
      pc(1, w * 0.08, '192.168.1.2'),
      { id: 'switch1', kind: 'switch', name: 'SW1', x: w / 2 - SIZE / 2, y: y + 90, ifaces: {} },
      pc(2, w - w * 0.08 - SIZE, '192.168.1.3'),
    ]);
    setLinks([
      { a: 'pc1', b: 'switch1', aPort: 'FastEthernet0', bPort: 'FastEthernet0/1' },
      { a: 'pc2', b: 'switch1', aPort: 'FastEthernet0', bPort: 'FastEthernet0/2' },
    ]);
    counters.current = { pc: 2, switch: 1, router: 0 };
    setSessions({});
    setSelectedId(null);
    setMessage('Example loaded. Choose the Ping tool, tap PC1 then PC2.');
  };

  // ----- cables -----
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

  // ----- commands -----
  const runBatch = (dev, cmds) => {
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
    setDevices(res.devices);
    setSessions((s) => ({ ...s, [dev.id]: res.session }));
    setLog((p) => (res.clear ? [] : [...p, line, ...res.out]));
  };
  const submit = () => {
    if (!selected) return;
    exec(selected, input);
    setInput('');
  };

  // ----- ping with animated packet -----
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
    const ids = pathBetween(src.id, dst.id);
    if (ids) {
      const pts = ids.map((id) => center(devices.find((d) => d.id === id)));
      if (r.ok) animatePacket([...pts, ...pts.slice(0, -1).reverse()], true);
      else animatePacket(pts.slice(0, Math.min(pts.length, 2)), false);
    } else {
      const c = center(src);
      animatePacket([c, { x: c.x + 36, y: c.y }], false);
    }
    setMessage(
      r.ok
        ? `Ping ${src.name} to ${dst.name}: reply received. Success!`
        : `Ping ${src.name} to ${dst.name} failed. ${r.hint}`
    );
  };

  // ----- taps -----
  const onTap = (id) => {
    if (tool === 'select') {
      setSelectedId(id);
      setPanelOpen(true);
      const d = devices.find((x) => x.id === id);
      if (d) setLog((p) => (p[p.length - 1] === `--- Console: ${d.name} ---` ? p : [...p, `--- Console: ${d.name} ---`]));
      return;
    }
    if (tool === 'delete') return deleteDevice(id);
    // cable + ping both use "tap source, tap destination"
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

  const gridColor = dark ? '#1b2738' : '#dde5f0';
  const dragFrom = drag ? center(devices.find((d) => d.id === drag.from) ?? { x: 0, y: 0 }) : null;

  return (
    <View className="flex-1 bg-page dark:bg-page-dk" style={{ paddingTop: insets.top }}>
      {/* Top bar */}
      <View className="flex-row items-center justify-between px-4 pb-2 pt-3">
        <View>
          <Text className="text-xs font-bold uppercase tracking-[2px] text-orange">Simulator</Text>
          <Text className="text-[22px] font-extrabold text-ink dark:text-ink-dk">Network Lab</Text>
        </View>
        <View className="flex-row gap-2">
          <Pressable onPress={loadExample} className="flex-row items-center gap-1.5 rounded-full bg-[#6a5ae0] px-3.5 py-2 active:opacity-80">
            <Ionicons name="flash" size={14} color="#fff" />
            <Text className="text-xs font-bold text-white">Example</Text>
          </Pressable>
          <Pressable onPress={clearAll} className="h-9 w-9 items-center justify-center rounded-full bg-line active:scale-90 dark:bg-line-dk">
            <Ionicons name="refresh" size={16} color="#8a96a3" />
          </Pressable>
        </View>
      </View>

      {/* Workspace */}
      <View
        className="mx-3 flex-1 overflow-hidden rounded-3xl border border-line bg-[#eef3fa] dark:border-line-dk dark:bg-[#0f1823]"
        onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
        style={Platform.OS === 'web' ? { userSelect: 'none' } : null}
      >
        <Grid w={size.w} h={size.h} color={gridColor} />

        {links.map((l, i) => {
          const a = devices.find((d) => d.id === l.a);
          const b = devices.find((d) => d.id === l.b);
          if (!a || !b) return null;
          return (
            <LinkView
              key={`${l.a}-${l.b}-${i}`}
              ax={a.x + SIZE / 2}
              ay={a.y + SIZE / 2}
              bx={b.x + SIZE / 2}
              by={b.y + SIZE / 2}
              up={linkUp(l)}
            />
          );
        })}
        {drag && dragFrom && <Cable a={dragFrom} b={drag.to} color="#6a5ae0" thick={3} />}

        {devices.map((d) => (
          <DeviceNode
            key={d.id}
            device={d}
            tool={tool}
            selected={d.id === selectedId && panelOpen}
            pending={d.id === pending}
            onTap={tapProxy}
            onMove={moveDevice}
            onDragEnd={endDrag}
            onCableDrag={onCableDrag}
            onCableEnd={cableEndProxy}
          />
        ))}

        {/* animated packet */}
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

        {devices.length === 0 && (
          <View pointerEvents="none" className="absolute inset-0 items-center justify-center px-10">
            <Ionicons name="git-network-outline" size={44} color="#8a96a3" />
            <Text className="mt-3 text-center text-base font-bold text-ink dark:text-ink-dk">Your workspace is empty</Text>
            <Text className="mt-1 text-center text-[13px] text-muted">Tap Example, or add a PC, Switch or Router from the bar below.</Text>
          </View>
        )}

        {/* status pill */}
        <View pointerEvents="none" className="absolute left-3 right-3 top-3 rounded-2xl bg-black/70 px-3 py-2">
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
          onRemoveLink={(i) => setLinks((p) => p.filter((_, idx) => idx !== i))}
        />
      )}

      {/* Device bar (like Packet Tracer's bottom palette) */}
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
    </View>
  );
}
