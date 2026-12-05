// Guided lab experiments. Each step has a test that looks at the workspace,
// so the lab can tell the student when a step is really done.
//   ctx = { devices, links, pings }   pings = [{ from, to, ok }] (pings sent in this session)

const valid = (ip) => /^\d{1,3}(\.\d{1,3}){3}$/.test(ip ?? '');
const num = (ip) => ip.split('.').reduce((n, p) => n * 256 + Number(p), 0);
export const netOf = (ip, mask) => (valid(ip) && valid(mask) ? (num(ip) & num(mask)) >>> 0 : null);
const sameNet = (a, b) => {
  const x = netOf(a?.ip, a?.mask);
  const y = netOf(b?.ip, b?.mask);
  return x !== null && x === y;
};

const of = (devices, kind) => devices.filter((d) => d.kind === kind);
const joined = (links, a, b) => links.some((l) => (l.a === a.id && l.b === b.id) || (l.a === b.id && l.b === a.id));
const cabledTo = (links, devices, pc, kind) => of(devices, kind).some((o) => joined(links, pc, o));
const byId = (devices, id) => devices.find((d) => d.id === id);
const pcPing = (ctx, wantOk, needDifferentNets = false) =>
  ctx.pings.some((p) => {
    const a = byId(ctx.devices, p.from);
    const b = byId(ctx.devices, p.to);
    if (!a || !b || a.kind !== 'pc' || b.kind !== 'pc' || p.ok !== wantOk) return false;
    return needDifferentNets ? !sameNet(a, b) : true;
  });

export const EXPERIMENTS = [
  {
    id: 'sandbox',
    title: 'Free build',
    level: 'Open',
    color: '#6a5ae0',
    icon: 'cube',
    xp: 0,
    summary: 'No goals. Build anything you like and try commands.',
    steps: [],
  },
  {
    id: 'ex1',
    title: 'First ping',
    level: 'Beginner',
    color: '#10b981',
    icon: 'leaf',
    xp: 30,
    awardKey: 'lab_ex1',
    summary: 'Connect two PCs with a switch and make them talk.',
    steps: [
      {
        title: 'Add 2 PCs and 1 switch',
        text: 'Use the + PC and + Switch buttons in the bar below.',
        hint: 'Tap + PC two times and + Switch once.',
        test: ({ devices }) => of(devices, 'pc').length >= 2 && of(devices, 'switch').length >= 1,
      },
      {
        title: 'Cable both PCs to the switch',
        text: 'Choose the Cable tool, tap a PC, then tap the switch. Do it for both PCs.',
        hint: 'Each PC needs its own cable to the switch.',
        test: ({ devices, links }) => {
          const pcs = of(devices, 'pc');
          return pcs.length >= 2 && pcs.slice(0, 2).every((p) => cabledTo(links, devices, p, 'switch'));
        },
      },
      {
        title: 'Give both PCs an address on the same network',
        text: 'Tap a PC, open Config and set an IP address and mask. Try 192.168.1.2 and 192.168.1.3 with mask 255.255.255.0.',
        hint: 'The first three numbers must match, the last one must be different.',
        test: ({ devices }) => {
          const pcs = of(devices, 'pc');
          return pcs.length >= 2 && sameNet(pcs[0], pcs[1]) && pcs[0].ip !== pcs[1].ip;
        },
      },
      {
        title: 'Ping from one PC to the other',
        text: 'Choose the Ping tool, tap the first PC, then the second one.',
        hint: 'If the ping fails, check the cables and the addresses.',
        test: (ctx) => pcPing(ctx, true),
      },
    ],
  },
  {
    id: 'ex2',
    title: 'Two networks, one router',
    level: 'Intermediate',
    color: '#f59e0b',
    icon: 'flame',
    xp: 40,
    awardKey: 'lab_ex2',
    summary: 'Join two different networks with a router and ping across them.',
    steps: [
      {
        title: 'Add 2 PCs and 1 router',
        text: 'Use + PC two times and + Router once.',
        hint: 'The router is what connects different networks.',
        test: ({ devices }) => of(devices, 'pc').length >= 2 && of(devices, 'router').length >= 1,
      },
      {
        title: 'Cable each PC to the router',
        text: 'Use the Cable tool from PC1 to the router, and from PC2 to the router.',
        hint: 'Each PC uses its own router port.',
        test: ({ devices, links }) => {
          const pcs = of(devices, 'pc');
          return pcs.length >= 2 && pcs.slice(0, 2).every((p) => cabledTo(links, devices, p, 'router'));
        },
      },
      {
        title: 'Set up two router interfaces on different networks',
        text: 'Tap the router, open Config. Give one interface 192.168.1.1 / 255.255.255.0 and another 192.168.2.1 / 255.255.255.0, set both ON, and Apply each one.',
        hint: 'Each interface is its own network. The third number must be different.',
        test: ({ devices }) => {
          const r = of(devices, 'router')[0];
          if (!r) return false;
          const up = Object.values(r.ifaces ?? {}).filter((i) => i?.up && valid(i.ip));
          return up.length >= 2 && new Set(up.map((i) => netOf(i.ip, i.mask))).size >= 2;
        },
      },
      {
        title: 'Set each PC\'s address and default gateway',
        text: 'PC1: 192.168.1.2 / 255.255.255.0, gateway 192.168.1.1. PC2: 192.168.2.2 / 255.255.255.0, gateway 192.168.2.1.',
        hint: 'The gateway is the router interface on the same network as the PC.',
        test: ({ devices }) => {
          const r = of(devices, 'router')[0];
          const pcs = of(devices, 'pc').slice(0, 2);
          if (!r || pcs.length < 2) return false;
          const ifs = Object.values(r.ifaces ?? {}).filter((i) => i?.up && valid(i.ip));
          return (
            pcs.every((p) => ifs.some((i) => i.ip === p.gateway && netOf(i.ip, i.mask) === netOf(p.ip, p.mask))) &&
            !sameNet(pcs[0], pcs[1])
          );
        },
      },
      {
        title: 'Ping from PC1 to PC2 across the router',
        text: 'Use the Ping tool: PC1 first, then PC2.',
        hint: 'If it fails, check that both router interfaces are ON and the gateways match.',
        test: (ctx) => pcPing(ctx, true, true),
      },
    ],
  },
  {
    id: 'ex3',
    title: 'Fix the broken network',
    level: 'Advanced',
    color: '#ef4444',
    icon: 'rocket',
    xp: 50,
    awardKey: 'lab_ex3',
    summary: 'This network is broken. Find the problem and repair it.',
    // starts with a ready-made network that does not work
    start: () => ({
      devices: [
        { id: 'pc1', kind: 'pc', name: 'PC1', x: 30, y: 80, ifaces: {}, ip: '192.168.1.2', mask: '255.255.255.0' },
        { id: 'switch1', kind: 'switch', name: 'SW1', x: 130, y: 190, ifaces: {} },
        { id: 'pc2', kind: 'pc', name: 'PC2', x: 230, y: 80, ifaces: {}, ip: '192.168.2.3', mask: '255.255.255.0' },
      ],
      links: [
        { a: 'pc1', b: 'switch1', aPort: 'FastEthernet0', bPort: 'FastEthernet0/1' },
        { a: 'pc2', b: 'switch1', aPort: 'FastEthernet0', bPort: 'FastEthernet0/2' },
      ],
      counters: { pc: 2, switch: 1, router: 0 },
    }),
    steps: [
      {
        title: 'Ping PC1 to PC2 and watch it fail',
        text: 'Choose the Ping tool, tap PC1, then PC2. Read the message at the bottom.',
        hint: 'The cables look fine. Read what the failed ping says.',
        test: (ctx) => pcPing(ctx, false),
      },
      {
        title: 'Fix PC2 so both PCs share one network',
        text: 'Tap PC2, open Config and change its IP address. Compare it with PC1.',
        hint: 'PC1 is 192.168.1.2. PC2 should start with 192.168.1 as well.',
        test: ({ devices }) => {
          const pcs = of(devices, 'pc');
          return pcs.length >= 2 && sameNet(pcs[0], pcs[1]) && pcs[0].ip !== pcs[1].ip;
        },
      },
      {
        title: 'Ping again and see it work',
        text: 'Repeat the ping from PC1 to PC2.',
        hint: 'Use the Ping tool again.',
        test: (ctx) => pcPing(ctx, true),
      },
    ],
  },
];

export const experimentById = (id) => EXPERIMENTS.find((e) => e.id === id) ?? EXPERIMENTS[0];
