import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, Text, View } from 'react-native';
import { colors, themedStyles, useTheme } from '../theme';

// Devices along the path (x = position 0..1 across the track)
const NODES = [
  { key: 'pc', label: 'PC1', sub: '192.168.1.10', x: 0 },
  { key: 'sw', label: 'Switch', sub: 'Layer 2', x: 0.37 },
  { key: 'rt', label: 'Router', sub: 'Layer 3', x: 0.68 },
  { key: 'srv', label: 'Server', sub: '10.0.0.5', x: 1 },
];

// Each step: which node the packet is at, the PDU name, and what happens
const STEPS = [
  { at: 0, pdu: 'Data', layer: 'L7 Application', text: 'You open a web page. The browser (HTTP) creates the request data.' },
  { at: 0, pdu: 'Data', layer: 'L6 Presentation', text: 'Data is formatted/encrypted (for example TLS) so both ends understand it.' },
  { at: 0, pdu: 'Data', layer: 'L5 Session', text: 'A session is opened to keep the conversation between PC1 and the server organized.' },
  { at: 0, pdu: 'Segment', layer: 'L4 Transport', text: 'TCP splits the data into segments and adds source/destination PORTS (e.g. 52000 -> 80).' },
  { at: 0, pdu: 'Packet', layer: 'L3 Network', text: 'IP adds source and destination IP ADDRESSES (192.168.1.10 -> 10.0.0.5). Now it is a packet.' },
  { at: 0, pdu: 'Frame', layer: 'L2 Data Link', text: 'The NIC adds MAC addresses (next hop = the router) and a trailer. Now it is a frame.' },
  { at: 0, pdu: 'Bits', layer: 'L1 Physical', text: 'The frame is converted into bits (electrical signals) and sent through the cable.' },
  { at: 1, pdu: 'Frame', layer: 'Switch - L2', text: 'The switch reads the destination MAC, looks at its MAC table, and forwards the frame out the right port only.' },
  { at: 2, pdu: 'Packet', layer: 'Router - L3', text: 'The router removes the frame, reads the destination IP, picks the best route, then wraps the packet in a NEW frame for the next hop.' },
  { at: 3, pdu: 'Frame', layer: 'Server - L2', text: 'The server receives the frame and checks that the MAC address is its own.' },
  { at: 3, pdu: 'Packet', layer: 'Server - L3', text: 'The frame header is removed (decapsulation). The IP address matches, so the packet goes up.' },
  { at: 3, pdu: 'Segment', layer: 'Server - L4', text: 'The IP header is removed. TCP reads the port (80) and hands the data to the web service.' },
  { at: 3, pdu: 'Data', layer: 'Server - L7', text: 'The web server finally reads the request and prepares a reply. The same trip happens in reverse.' },
];

const PDU_COLOR = {
  Data: '#2e9b57',
  Segment: '#1c6bd6',
  Packet: colors.orange,
  Frame: '#8e44ad',
  Bits: '#555555',
};

export default function PacketFlow({ onFinish }) {
  useTheme();
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [trackW, setTrackW] = useState(300);
  const pos = useRef(new Animated.Value(0)).current;
  const s = STEPS[step];

  useEffect(() => {
    Animated.timing(pos, {
      toValue: NODES[s.at].x,
      duration: 600,
      useNativeDriver: false,
    }).start();
  }, [step]);

  // reaching the last step counts as finishing the demo
  useEffect(() => {
    if (step === STEPS.length - 1) onFinish?.();
  }, [step]);

  useEffect(() => {
    if (!playing) return;
    if (step >= STEPS.length - 1) {
      setPlaying(false);
      return;
    }
    const t = setTimeout(() => setStep((n) => n + 1), 2600);
    return () => clearTimeout(t);
  }, [playing, step]);

  const left = pos.interpolate({ inputRange: [0, 1], outputRange: [0, Math.max(trackW - 64, 0)] });

  return (
    <View style={{ gap: 14 }}>
      <View style={styles.card}>
        <Text style={styles.heading}>Packet flow demo</Text>
        <Text style={styles.sub}>Follow one web request from PC1 to a server, step by step.</Text>

        <View style={styles.track} onLayout={(e) => setTrackW(e.nativeEvent.layout.width)}>
          <View style={styles.line} />
          {NODES.map((n, i) => (
            <View
              key={n.key}
              style={[styles.node, { left: n.x * Math.max(trackW - 64, 0) }, i === s.at && styles.nodeOn]}
            >
              <Text style={styles.nodeLabel}>{n.label}</Text>
              <Text style={styles.nodeSub}>{n.sub}</Text>
            </View>
          ))}
          <Animated.View style={[styles.packet, { left, backgroundColor: PDU_COLOR[s.pdu] }]}>
            <Text style={styles.packetText}>{s.pdu}</Text>
          </Animated.View>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.stepCount}>
          STEP {step + 1} OF {STEPS.length}
        </Text>
        <View style={[styles.tag, { backgroundColor: PDU_COLOR[s.pdu] }]}>
          <Text style={styles.tagText}>{s.layer}</Text>
        </View>
        <Text style={styles.body}>{s.text}</Text>
        <Text style={styles.pdu}>
          Unit of data here: <Text style={{ fontWeight: '800', color: PDU_COLOR[s.pdu] }}>{s.pdu}</Text>
        </Text>
      </View>

      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Pressable
          style={[styles.btn, step === 0 && { opacity: 0.4 }]}
          disabled={step === 0}
          onPress={() => {
            setPlaying(false);
            setStep((n) => Math.max(0, n - 1));
          }}
        >
          <Text style={styles.btnText}>BACK</Text>
        </Pressable>
        <Pressable
          style={[styles.btn, { backgroundColor: colors.orange }]}
          onPress={() => {
            if (step >= STEPS.length - 1) setStep(0);
            setPlaying((p) => !p);
          }}
        >
          <Text style={styles.btnText}>{playing ? 'PAUSE' : step >= STEPS.length - 1 ? 'REPLAY' : 'AUTO PLAY'}</Text>
        </Pressable>
        <Pressable
          style={[styles.btn, step >= STEPS.length - 1 && { opacity: 0.4 }]}
          disabled={step >= STEPS.length - 1}
          onPress={() => {
            setPlaying(false);
            setStep((n) => Math.min(STEPS.length - 1, n + 1));
          }}
        >
          <Text style={styles.btnText}>NEXT</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = themedStyles({
  card: { backgroundColor: colors.white, borderRadius: 6, borderWidth: 1, borderColor: colors.gray, padding: 16 },
  heading: { fontSize: 12, fontWeight: '700', color: colors.orange, letterSpacing: 2, textTransform: 'uppercase' },
  sub: { fontSize: 13, color: colors.muted, marginTop: 4 },
  track: { height: 120, marginTop: 18, justifyContent: 'center' },
  line: { position: 'absolute', left: 30, right: 30, top: 28, height: 3, backgroundColor: colors.gray },
  node: {
    position: 'absolute',
    top: 0,
    width: 64,
    height: 56,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.gray,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nodeOn: { borderColor: colors.orange },
  nodeLabel: { fontSize: 12, fontWeight: '800', color: colors.text },
  nodeSub: { fontSize: 8, color: colors.muted },
  packet: {
    position: 'absolute',
    top: 78,
    width: 64,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  packetText: { color: '#fff', fontSize: 11, fontWeight: '800' },
  stepCount: { fontSize: 11, color: colors.muted, letterSpacing: 2, fontWeight: '700' },
  tag: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 4, marginTop: 8 },
  tagText: { color: '#fff', fontWeight: '700', fontSize: 12 },
  body: { fontSize: 15, lineHeight: 22, color: colors.text, marginTop: 10 },
  pdu: { fontSize: 13, color: colors.muted, marginTop: 10 },
  btn: { flex: 1, backgroundColor: colors.navy, paddingVertical: 13, borderRadius: 4, alignItems: 'center' },
  btnText: { color: colors.white, fontWeight: '700', letterSpacing: 1.5, fontSize: 12 },
});
