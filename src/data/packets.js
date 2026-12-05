import { lessons } from './lessons';

// Each module is split into short "packets": a few lesson cards plus one knowledge check.
// `sections` are indexes into lessons[module].sections.
// Check types: 'mcq' (multiple choice), 'tf' (true or false), 'scenario' (multiple choice with a
// situation), 'identify' (type the answer; `accept` lists the answers that count).

export const MODULE_META = {
  '1': {
    level: 'Beginner',
    objectives: [
      'Explain what a network and a node are',
      'Describe IP addresses, domain names (DNS) and ports',
      'Explain how packet switching moves data',
      'Tell LANs, WANs and connecting devices apart',
    ],
    outcomes: ['I can describe how a message travels as packets', 'I can pick the right device to connect two networks'],
  },
  '2': {
    level: 'Beginner',
    objectives: ['Define a protocol and say what protocols do', 'Explain syntax and semantics', 'Read a simple SMTP conversation', 'Explain why protocols are built in layers'],
    outcomes: ['I can explain what a protocol and an RFC are', 'I can follow the steps of a simple protocol conversation'],
  },
  '3': {
    level: 'Intermediate',
    objectives: ['Name the 7 OSI layers in order', 'Describe the 4 TCP/IP layers', 'Compare the OSI and TCP/IP models'],
    outcomes: ['I can place a protocol in the correct layer', 'I can explain how headers are added and removed'],
  },
  '4': {
    level: 'Intermediate',
    objectives: ['Explain how IP joins different networks', 'Compare TCP and UDP', 'Name the common Internet application protocols'],
    outcomes: ['I can choose TCP or UDP for a situation', 'I can explain what an IP packet contains'],
  },
  '5': {
    level: 'Advanced',
    objectives: ['Build a LAN with a switch and cables', 'Set an IP address, mask and gateway', 'Use Cisco IOS modes and commands', 'Troubleshoot a failed ping'],
    outcomes: ['I can build and test a two-network lab in Ping!', 'I can explain why a ping succeeds or fails'],
  },
};

export const packets = [
  {
    id: '1.1', module: '1', title: 'Networks, addresses and names', sections: [0, 1, 2], minutes: 4,
    check: {
      type: 'mcq',
      q: 'What does a DNS server do?',
      options: ['Stores your files', 'Translates a readable name into a numeric address', 'Connects two LANs', 'Encrypts your messages'],
      answer: 1,
      explain: 'DNS turns a readable name (like a website address) into the numeric address a computer needs.',
      hint: 'Think of a phone book: you look up a name and get a number.',
      extra: 'DNS is the contacts list of the Internet. You tap a name, and the phone dials the number for you.',
    },
  },
  {
    id: '1.2', module: '1', title: 'Ports and packet switching', sections: [3, 4], minutes: 3,
    check: {
      type: 'identify',
      q: 'Which port number does HTTP use?',
      accept: ['80'],
      explain: 'HTTP uses port 80. The IP address finds the machine and the port finds the application on it.',
      hint: 'It is a two-digit number in the list of common ports.',
      extra: 'Think of the IP address as a building address and the port as the apartment number inside it.',
    },
  },
  {
    id: '1.3', module: '1', title: 'LANs, WANs and connecting devices', sections: [5, 6, 7], minutes: 4,
    check: {
      type: 'scenario',
      q: 'Your school has two LANs that use different protocols. Which device should translate between them?',
      options: ['Repeater', 'Bridge', 'Gateway', 'Backbone'],
      answer: 2,
      explain: 'A gateway connects two different systems by translating between their protocols. A bridge only links similar LANs.',
      hint: 'Which device is described as translating protocols?',
      extra: 'A bridge is a door between two rooms that speak the same language. A gateway is a translator for rooms that speak different languages.',
    },
  },
  {
    id: '2.1', module: '2', title: 'Protocol basics', sections: [0, 1, 2], minutes: 3,
    check: {
      type: 'tf',
      q: 'True or false: the syntax of a protocol defines what each side does when specific events happen.',
      options: ['True', 'False'],
      answer: 1,
      explain: 'That describes semantics. Syntax defines the kinds and formats of the messages.',
      hint: 'One word is about how a message looks, the other is about what it means.',
      extra: 'Syntax is the grammar of a message. Semantics is its meaning, and what you do about it.',
    },
  },
  {
    id: '2.2', module: '2', title: 'SMTP, RFCs and layers', sections: [3, 4, 5], minutes: 4,
    check: {
      type: 'identify',
      q: 'In SMTP, which status code does the server send to say a command was OK?',
      accept: ['250'],
      explain: 'The server answers 250 when it accepts a command.',
      hint: 'It is a three-digit number mentioned in the lesson.',
      extra: 'Status codes are like thumbs-up replies in a chat. 250 means "Got it, go on".',
    },
  },
  {
    id: '3.1', module: '3', title: 'The OSI model', sections: [0, 1], minutes: 5,
    check: {
      type: 'mcq',
      q: 'Which OSI layer provides end-to-end delivery with error detection and correction?',
      options: ['Network', 'Transport', 'Session', 'Data link'],
      answer: 1,
      explain: 'The Transport layer (layer 4) handles end-to-end delivery. TCP works at this layer.',
      hint: 'It is layer 4 of 7.',
      extra: 'Think of a courier company. The Network layer picks the route. The Transport layer makes sure the whole parcel arrives complete.',
    },
  },
  {
    id: '3.2', module: '3', title: 'The TCP/IP model', sections: [2, 3], minutes: 3,
    check: {
      type: 'tf',
      q: 'True or false: the TCP/IP model has seven layers.',
      options: ['True', 'False'],
      answer: 1,
      explain: 'TCP/IP uses four layers: Application, Transport, Internet and Network. OSI is the one with seven.',
      hint: 'Count the layers listed in the lesson.',
      extra: 'TCP/IP is the shorter, practical version. It merges the top three OSI layers into one Application layer.',
    },
  },
  {
    id: '4.1', module: '4', title: 'Joining networks with IP', sections: [0, 1, 2, 3], minutes: 5,
    check: {
      type: 'scenario',
      q: 'Packets of one email take different paths and arrive out of order. Which protocol puts them back in order?',
      options: ['IP, because it guarantees delivery', 'TCP, because it numbers packets and reassembles them', 'UDP, because it checks for errors', 'DNS, because it names hosts'],
      answer: 1,
      explain: 'IP is connectionless and does not guarantee order. TCP numbers the packets and rebuilds the stream.',
      hint: 'Which protocol is reliable and connection-oriented?',
      extra: 'IP delivers loose pages. TCP numbers each page so the receiver can stack them back in order.',
    },
  },
  {
    id: '4.2', module: '4', title: 'TCP and UDP', sections: [4, 5], minutes: 4,
    check: {
      type: 'mcq',
      q: 'Which protocol opens a connection with SYN, SYN-ACK and ACK?',
      options: ['UDP', 'IP', 'TCP', 'SNMP'],
      answer: 2,
      explain: 'TCP uses a three-step handshake before it sends any data.',
      hint: 'It is the reliable, connection-oriented one.',
      extra: 'The handshake is like a phone call: "Hello?" (SYN), "Hello, I hear you" (SYN-ACK), "Great, let us talk" (ACK).',
    },
  },
  {
    id: '4.3', module: '4', title: 'Internet application protocols', sections: [6], minutes: 2,
    check: {
      type: 'identify',
      q: 'Which protocol provides basic email service? (type its name)',
      accept: ['smtp'],
      explain: 'SMTP sends email. FTP moves files, Telnet gives remote terminal access and SNMP manages the network.',
      hint: 'Four letters, starts with S.',
      extra: 'Remember it as Simple Mail Transfer Protocol: it simply transfers mail.',
    },
  },
  {
    id: '5.1', module: '5', title: 'Devices and cables', sections: [0, 1, 2, 3], minutes: 4,
    check: {
      type: 'mcq',
      q: 'Which cable connects a PC directly to another PC?',
      options: ['Straight-through', 'Crossover', 'Console only', 'Fiber backbone'],
      answer: 1,
      explain: 'Crossover cables connect like devices (PC to PC, switch to switch). Straight-through cables connect unlike devices.',
      hint: 'Two PCs are like devices.',
      extra: 'Rule of thumb: same with same needs a crossover. Different with different uses straight-through.',
    },
  },
  {
    id: '5.2', module: '5', title: 'IP address, mask and gateway', sections: [4, 5, 6], minutes: 5,
    check: {
      type: 'scenario',
      q: 'PC1 is 192.168.1.2 and PC2 is 192.168.2.3, both with mask 255.255.255.0. Can they talk directly without a router?',
      options: ['Yes, they share the same network', 'No, they are on different networks', 'Yes, if they use the same cable', 'No, because the mask is wrong'],
      answer: 1,
      explain: '192.168.1.x and 192.168.2.x are different networks, so traffic has to go through a router (the default gateway).',
      hint: 'Look at the third number of each address.',
      extra: 'With mask 255.255.255.0 the first three numbers name the network. A different third number means a different network.',
    },
  },
  {
    id: '5.3', module: '5', title: 'Ping and Cisco IOS', sections: [7, 8, 9], minutes: 5,
    check: {
      type: 'identify',
      q: 'Which command moves a Cisco device from User EXEC (>) to Privileged EXEC (#)?',
      accept: ['enable', 'en'],
      explain: 'enable enters Privileged EXEC mode. Commands can be shortened, so en works too.',
      hint: 'It is an English word that means "turn on".',
      extra: 'IOS modes are like access passes. User EXEC is a visitor pass. Typing enable switches to the manager pass (#).',
    },
  },
  {
    id: '5.4', module: '5', title: 'Try it: build two labs', sections: [10, 11], minutes: 8,
    check: {
      type: 'scenario',
      q: 'PC1 and PC2 were pinging fine. You change PC2 to 192.168.2.3 and the ping fails. Why?',
      options: ['The switch broke', 'PC2 is now on a different network from PC1', 'Ping only works once', 'The cable became a crossover cable'],
      answer: 1,
      explain: 'With mask 255.255.255.0 the two PCs no longer share a network. Put PC2 back on 192.168.1.x, or add a router and gateways.',
      hint: 'What changed? Only the IP address.',
      extra: 'To fix it you can move PC2 back to 192.168.1.x, or add a router and set each PC\'s default gateway.',
    },
  },
];

export const LEVEL_COLOR = { Beginner: '#10b981', Intermediate: '#f59e0b', Advanced: '#ef4444' };
export const PACKET_IDS = packets.map((p) => p.id);
export const packetById = (id) => packets.find((p) => p.id === id);
export const packetsOf = (moduleId) => packets.filter((p) => p.module === moduleId);
export const moduleMinutes = (moduleId) => packetsOf(moduleId).reduce((n, p) => n + p.minutes, 0);
// the lesson cards of a packet
export const packetCards = (packet) => {
  const lesson = lessons.find((l) => l.id === packet.module);
  return packet.sections.map((i) => lesson.sections[i]).filter(Boolean);
};
