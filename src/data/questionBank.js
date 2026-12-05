// Question bank for the exam system: 5 modules x 3 difficulties x 10 questions.
// Answers are written as "correct first" and shuffled by the exam engine.
// Types: mcq, tf (true/false), identify (type the answer), scenario, application.

const mc = (type) => (q, right, wrong, why) => ({ type, q, options: [right, ...wrong], answer: 0, explain: why });
const m = mc('mcq');
const s = mc('scenario');
const a = mc('application');
const t = (q, value, why) => ({ type: 'tf', q, options: ['True', 'False'], answer: value ? 0 : 1, explain: why });
const i = (q, accept, why) => ({ type: 'identify', q, accept, explain: why });

const set = (module, diff, rows) =>
  rows.map((r, n) => ({ ...r, id: `${module}${diff[0]}${n + 1}`, module, level: diff }));

const B = {};

// ---------------- Module 1: Introduction ----------------
B['1'] = {
  beginner: set('1', 'beginner', [
    m('What is each device on a network called?', 'A node', ['A packet', 'A port', 'A gateway'], 'Each device on a network is a node, and every node has its own unique address.'),
    m('What does a DNS server translate?', 'Readable names into numeric addresses', ['Packets into frames', 'Ports into IP addresses', 'Cables into signals'], 'DNS turns a name that people remember into the numeric address a computer needs.'),
    m('Which part of a packet holds the source and destination addresses?', 'The header', ['The data area', 'The port', 'The backbone'], 'The header carries the addresses and sequencing information. The data area carries the message part.'),
    m('A network that covers a building or a group of nearby buildings is a...', 'LAN', ['WAN', 'Backbone', 'Gateway'], 'A LAN covers a building or nearby buildings. A WAN covers cities, countries and continents.'),
    t('True or false: every node on a network has its own unique address.', true, 'Unique addresses let data reach the right device.'),
    t('True or false: a port number identifies a whole computer.', false, 'An IP address identifies the machine. A port identifies one application on it.'),
    i('Type the port number used by Telnet.', ['23'], 'Telnet uses port 23.'),
    s('You type a website name and the page opens. Which service turned the name into a numeric address?', 'A DNS server', ['A bridge', 'A switch', 'A backbone'], 'DNS servers translate readable names into numeric addresses.'),
    s('A large message is sent over a network in pieces. How does the receiver put it back in order?', 'It uses the sequencing information in the headers', ['It guesses the order', 'It asks for everything again', 'It uses a bridge'], 'Each packet header carries sequencing information, so the pieces can be reassembled.'),
    a('You need to connect two different networks. Which device do you use?', 'A router', ['A port', 'A header', 'A node'], 'A router connects different networks. A bridge links two similar LANs.'),
  ]),
  intermediate: set('1', 'intermediate', [
    m('In the address 136.102.233.49, the first part identifies the...', 'Network', ['Host only', 'Port', 'Protocol'], 'The first part of the address identifies the network and the rest identifies the host.'),
    m('Which port number does SMTP (email sending) use?', '25', ['80', '110', '23'], 'SMTP uses port 25. POP3 uses 110 and HTTP uses 80.'),
    m('Which is an example of a WAN technology?', 'ATM', ['Token ring', 'FDDI', 'Ethernet on a shared bus'], 'ATM and ISDN are WAN examples. The others are LAN examples.'),
    m('A bridge links two LANs that use...', 'The same protocol', ['Different protocols', 'No protocol', 'Only fiber'], 'A bridge links similar LANs. A gateway translates between different protocols.'),
    t('True or false: FTP uses ports 20 and 21.', true, 'FTP uses ports 20 and 21.'),
    t('True or false: in packet switching, all packets of a message must take the same path.', false, 'Packets are independent units. The receiver reorders them with the header information.'),
    i('Type the port number used by POP3 email.', ['110'], 'POP3 uses port 110.'),
    s('A company must link its Ethernet LAN to a network that uses a different protocol. Which device translates between them?', 'A gateway', ['A bridge', 'A backbone', 'A port'], 'A gateway connects two different systems by translating between their protocols.'),
    s('Packets of one file arrive out of order. What lets the receiver fix this?', 'Sequencing information in the headers', ['A faster port', 'A bigger cable', 'DNS'], 'Headers contain sequencing information used to rebuild the message.'),
    a('When is a network topology diagram most useful?', 'When you need to see where the LANs, WANs and connecting devices are', ['When you translate names', 'When you count packets', 'When you change a port'], 'A topology diagram shows the layout of LANs, WANs and the devices that join them.'),
  ]),
  advanced: set('1', 'advanced', [
    m('Which statement about a bridge/router is correct?', 'It does the job of both a bridge and a router', ['It only repeats signals', 'It only translates protocols', 'It assigns domain names'], 'A bridge/router combines the two jobs: linking similar LANs and connecting different networks.'),
    m('An IP address identifies a machine. What identifies one specific application on it?', 'A port number', ['A DNS name', 'A header', 'A backbone'], 'Port numbers identify applications such as HTTP (80).'),
    m('What is a backbone?', 'A high-capacity network that links smaller ones', ['A cable between two PCs', 'A type of port', 'An email protocol'], 'A backbone is a high-capacity network that connects smaller networks.'),
    m('Which of these is NOT a LAN technology?', 'ATM', ['Token ring', 'FDDI', 'Ethernet on a shared bus'], 'ATM is a WAN example.'),
    t('True or false: DNS exists because computers cannot work with numeric addresses.', false, 'Computers work easily with numbers. DNS exists because people find names easier.'),
    t('True or false: HTTP, Telnet and SMTP all use the same port number.', false, 'HTTP uses 80, Telnet 23 and SMTP 25.'),
    i('Type the one-word name for a small unit of data that has a header and a data area.', ['packet', 'packets'], 'Messages are split into packets, each with a header and a data area.'),
    s('Two LANs that use the same protocol are in neighboring buildings. What is the simplest device to link them?', 'A bridge', ['A gateway', 'A backbone', 'A DNS server'], 'A bridge links two similar LANs that use the same protocol.'),
    s('A user can reach a website by its number but not by its name. Which service is most likely failing?', 'DNS', ['The backbone', 'The bridge', 'Port 80'], 'Name-to-number translation is DNS work.'),
    a('You are drawing a network diagram. What must it show?', 'Where the LANs and WANs are and which devices join them', ['Only the cable colors', 'Only the PC names', 'The email addresses of users'], 'A topology diagram shows locations, LANs, WANs and connecting devices such as routers, bridges and gateways.'),
  ]),
};

// ---------------- Module 2: Protocols ----------------
B['2'] = {
  beginner: set('2', 'beginner', [
    m('What is a protocol?', 'A set of rules for how two computers communicate', ['A type of cable', 'A kind of computer', 'A web page'], 'A protocol is a set of rules that governs how computers on a network communicate.'),
    m('Which SMTP command names the sender of an email?', 'MAIL FROM', ['RCPT TO', 'DATA', '250'], 'MAIL FROM names the sender, RCPT TO names the recipient and DATA starts the message body.'),
    m('What does RFC stand for?', 'Request For Comments', ['Remote File Copy', 'Rapid Frame Check', 'Reliable Format Code'], 'An RFC publishes the specification of an Internet protocol.'),
    m('Which of these is a job of protocols?', 'Detecting and recovering from errors', ['Painting the screen', 'Cooling the CPU', 'Choosing wallpaper'], 'Protocols handle addressing, routing, errors and the order and flow of data.'),
    t('True or false: a protocol is a set of rules.', true, 'Protocols are rules that computers follow to communicate.'),
    t('True or false: protocols are designed in layers.', true, 'Layered design splits the work, as in the OSI model.'),
    i('Type the SMTP status code that means OK.', ['250'], 'The server answers 250 when it accepts a command.'),
    s('Two computers must agree on how to take turns when sending messages. What provides this agreement?', 'A protocol', ['A monitor', 'A mouse', 'A power supply'], 'A protocol is the shared set of rules.'),
    s('A server answers every command with a number like 250. What is that number?', 'A status code', ['A port', 'An IP address', 'A header size'], 'SMTP servers reply with status codes.'),
    a('You want to read exactly how an Internet protocol must behave. Where do you look?', 'In the RFC that describes it', ['In a cable catalog', 'In a keyboard manual', 'In a monitor review'], 'RFCs publish protocol specifications.'),
  ]),
  intermediate: set('2', 'intermediate', [
    m('Which part of a protocol defines the formats of messages?', 'Syntax', ['Semantics', 'Topology', 'Backbone'], 'Syntax defines the kinds and formats of the messages.'),
    m('Which part defines what each side does when specific events happen?', 'Semantics', ['Syntax', 'Gateway', 'Port'], 'Semantics define the actions taken on events.'),
    m('Which SMTP command names the recipient?', 'RCPT TO', ['MAIL FROM', 'DATA', '250'], 'RCPT TO identifies the recipient.'),
    m('Which protocol, used between browsers and web servers, is an example of syntax and semantics?', 'HTTP', ['FDDI', 'ATM', 'ISDN'], 'HTTP is the protocol between web browsers and web servers.'),
    t('True or false: in a layered design, a layer works with the layer directly below it.', true, 'Each layer uses the services of the layer below.'),
    t('True or false: syntax and semantics mean the same thing.', false, 'Syntax is about formats. Semantics is about meaning and actions.'),
    i('Type the abbreviation of the document type that publishes an Internet protocol specification.', ['rfc'], 'RFC means Request For Comments.'),
    s('A mail client sends MAIL FROM, RCPT TO and DATA. How does it know each step worked?', 'The server replies with status codes such as 250', ['It guesses', 'The cable lights up', 'The router replies'], 'Each side answers step by step following the protocol.'),
    s('Two programs send correctly formatted messages but react wrongly when an error happens. Which part of the protocol is faulty?', 'The semantics', ['The syntax', 'The RFC number', 'The port'], 'Actions on events are semantics.'),
    a('You list the message types and their fields for a new protocol. Which part are you defining?', 'The syntax', ['The semantics', 'Only the ports', 'Only the layers'], 'Message kinds and formats are syntax.'),
  ]),
  advanced: set('2', 'advanced', [
    m('What happens to a layer\'s data unit as it moves to the layer below?', 'It becomes the data of the lower layer\'s unit, and a header is added', ['It is deleted', 'It is sent unchanged', 'It becomes a port number'], 'Each layer adds its own header, so one layer\'s unit becomes the data of the next.'),
    m('Which is NOT something protocols commonly handle?', 'Choosing the color of the screen', ['Addressing and routing', 'Error detection and recovery', 'Order and flow of data'], 'Protocols deal with communication, not display colors.'),
    m('RFC 821 describes the conversation between...', 'An SMTP client and server', ['A browser and DNS', 'Two bridges', 'A router and a gateway'], 'RFC 821 specifies SMTP.'),
    m('Why are protocols built in layers?', 'Each layer solves one job using the layer below it', ['To make messages longer', 'To avoid using headers', 'To remove the need for addresses'], 'Layering splits a big problem into smaller ones.'),
    t('True or false: each layer adds or removes its own header as data passes through.', true, 'Layers add headers when sending and remove them when receiving.'),
    t('True or false: the semantics of a protocol define the format of each message field.', false, 'Formats are syntax. Semantics define the actions and meaning.'),
    i('Type the SMTP command that begins the message body.', ['data'], 'After MAIL FROM and RCPT TO, DATA starts the message.'),
    s('A new protocol needs exact message formats and rules for what to do on a timeout. Which two parts must its specification contain?', 'Syntax and semantics', ['Backbone and gateway', 'Ports and DNS', 'Bridge and router'], 'Formats are syntax, actions are semantics.'),
    s('A student says the sender removes headers and the receiver adds them. What is wrong?', 'The sender adds headers and the receiver removes them', ['Nothing is wrong', 'Headers are never used', 'Only routers use headers'], 'Headers are added going down the layers and removed going up.'),
    a('In an SMTP capture, the server answered 250 after RCPT TO. What does this tell you?', 'The recipient was accepted', ['The email reached the screen', 'The connection was closed', 'The sender is blocked'], '250 means the command was accepted.'),
  ]),
};

// ---------------- Module 3: Protocol Layers ----------------
B['3'] = {
  beginner: set('3', 'beginner', [
    m('How many layers does the OSI model have?', '7', ['4', '5', '3'], 'OSI has seven layers.'),
    m('How many layers does the TCP/IP model use?', '4', ['7', '5', '2'], 'TCP/IP uses four: Application, Transport, Internet and Network.'),
    m('Which OSI layer holds the programs the user works with?', 'Application', ['Physical', 'Network', 'Data link'], 'The Application layer is the top layer.'),
    m('Which OSI layer deals with the electrical and physical side of sending bits?', 'Physical', ['Session', 'Transport', 'Presentation'], 'The Physical layer is layer 1.'),
    t('True or false: OSI stands for Open Systems Interconnection.', true, 'OSI is an ISO standard.'),
    t('True or false: in TCP/IP, the Internet layer uses the Internet Protocol (IP).', true, 'IP moves data from place A to place B.'),
    i('Type the name of the OSI layer that carries packets from a source to a destination.', ['network'], 'The Network layer carries packets from source to destination.'),
    s('When data is sent, in which direction do the layers add their headers?', 'Going down, from top to bottom', ['Going up', 'Only at the router', 'Never'], 'Each layer from top to bottom adds its own header.'),
    s('A program compresses and encrypts data and uses a standard format. Which OSI layer does this?', 'Presentation', ['Physical', 'Network', 'Data link'], 'The Presentation layer handles formats, compression and encryption.'),
    a('Which TCP/IP layer includes HTTP, FTP and SMTP?', 'Application', ['Transport', 'Internet', 'Network'], 'The Application layer combines the OSI application, presentation and session layers.'),
  ]),
  intermediate: set('3', 'intermediate', [
    m('Which OSI layer manages sessions between applications?', 'Session', ['Transport', 'Network', 'Physical'], 'The Session layer is layer 5.'),
    m('Which OSI layer gives end-to-end delivery with error detection and correction?', 'Transport', ['Network', 'Data link', 'Presentation'], 'Transport is layer 4.'),
    m('Which TCP/IP layer is the heart of TCP/IP?', 'Internet', ['Application', 'Network', 'Transport'], 'The Internet layer uses IP to move data.'),
    m('The TCP/IP Transport layer is built on which two main protocols?', 'TCP and UDP', ['HTTP and FTP', 'IP and DNS', 'ATM and ISDN'], 'TCP and UDP work at the Transport layer.'),
    t('True or false: the TCP/IP Application layer combines the OSI application, presentation and session layers.', true, 'Yes, three OSI layers become one.'),
    t('True or false: when data is received, headers are removed in the same order they were added.', false, 'They are removed in reverse order.'),
    i('Type the layer number of the OSI Transport layer.', ['4', 'four'], 'Transport is layer 4.'),
    s('Data must be packaged for the physical network and moved safely across it. Which OSI layer does this?', 'Data link', ['Network', 'Session', 'Application'], 'The Data link layer packages data and moves it across the physical network.'),
    s('Which TCP/IP layer maps IP addresses to physical addresses?', 'Network', ['Internet', 'Transport', 'Application'], 'The Network layer maps IP addresses to physical addresses.'),
    a('You suspect bad cabling. At which OSI layer is the fault?', 'Physical', ['Presentation', 'Session', 'Application'], 'Cables belong to the Physical layer.'),
  ]),
  advanced: set('3', 'advanced', [
    m('Which list shows the OSI layers from bottom to top?', 'Physical, Data link, Network, Transport, Session, Presentation, Application', ['Application, Presentation, Session, Transport, Network, Data link, Physical', 'Physical, Network, Data link, Session, Transport, Application, Presentation', 'Network, Physical, Data link, Transport, Application, Session, Presentation'], 'Layer 1 is Physical and layer 7 is Application.'),
    m('Which OSI layers are merged into the TCP/IP Application layer?', 'Application, Presentation and Session', ['Physical, Data link and Network', 'Network, Transport and Session', 'Transport, Session and Presentation'], 'The top three OSI layers become one.'),
    m('Where in OSI are compression and encryption handled?', 'Presentation', ['Network', 'Data link', 'Physical'], 'The Presentation layer provides standard formats, compression and encryption.'),
    m('Which statement about the TCP/IP Network layer is correct?', 'It wraps IP datagrams in a format the physical network understands', ['It chooses ports', 'It translates names to addresses', 'It provides email'], 'The Network layer maps addresses and wraps datagrams.'),
    t('True or false: the TCP/IP Transport layer offers both TCP and UDP.', true, 'Both protocols live at the Transport layer.'),
    t('True or false: the OSI Session layer is responsible for encryption.', false, 'Encryption belongs to the Presentation layer.'),
    i('Type the TCP/IP layer that uses IP to move data from place A to place B.', ['internet'], 'The Internet layer is the heart of TCP/IP.'),
    s('A packet arrives at a host. In what order are headers removed as it goes up the layers?', 'In reverse order of how they were added', ['In the same order', 'Randomly', 'All at once at the router'], 'The last header added is the first one removed.'),
    s('A request is wrapped as data, segment, packet, frame, bits. Which layer creates the packet?', 'Network', ['Transport', 'Data link', 'Physical'], 'The Network layer creates packets with IP addresses.'),
    a('A port number is wrong. At which layer should you look first?', 'Transport', ['Physical', 'Data link', 'Network'], 'Ports belong to the Transport layer (TCP and UDP).'),
  ]),
};

// ---------------- Module 4: Network Interconnection and the Internet ----------------
B['4'] = {
  beginner: set('4', 'beginner', [
    m('Which protocol gives every network and host a unique address so networks can be joined?', 'IP', ['FTP', 'SNMP', 'Telnet'], 'The Internet Protocol (IP) provides the common addressing.'),
    m('Which protocol transfers files between two machines?', 'FTP', ['SMTP', 'SNMP', 'NNTP'], 'FTP is the File Transfer Protocol.'),
    m('Which protocol provides basic email service?', 'SMTP', ['Telnet', 'NNTP', 'FTP'], 'SMTP is the Simple Mail Transfer Protocol.'),
    m('Which protocol is reliable and connection-oriented?', 'TCP', ['UDP', 'IP', 'SNMP'], 'TCP detects errors and delivers data in order.'),
    t('True or false: IP guarantees that every packet is delivered.', false, 'IP is connectionless and does not guarantee delivery.'),
    t('True or false: UDP is very fast because it does little verification.', true, 'No connection and no error checking means less work.'),
    i('Type the four-letter protocol used to manage a network.', ['snmp'], 'SNMP is used to manage the network.'),
    s('You must connect to a remote computer in terminal mode. Which protocol do you use?', 'Telnet', ['FTP', 'NNTP', 'SMTP'], 'Telnet connects to a remote host in terminal mode.'),
    s('A program sends tiny repeated messages and speed matters more than perfect delivery. Which protocol fits?', 'UDP', ['TCP', 'FTP', 'Telnet'], 'UDP suits small, repeated messages.'),
    a('Which protocol would you use to read newsgroups?', 'NNTP', ['SMTP', 'FTP', 'SNMP'], 'NNTP supports newsgroups.'),
  ]),
  intermediate: set('4', 'intermediate', [
    m('What is an IP datagram?', 'A packet of a standard size that IP routes to the destination', ['A kind of cable', 'A web page', 'A TCP handshake'], 'IP splits data into datagrams and reassembles them at the destination.'),
    m('How does a TCP connection start?', 'With a handshake: SYN, SYN-ACK, ACK', ['With a FIN message', 'With a UDP broadcast', 'With a DNS lookup only'], 'TCP opens a connection with a three-step handshake.'),
    m('How many ports does TCP offer?', '65,536', ['256', '1,024', '80'], 'TCP and UDP each offer 65,536 ports.'),
    m('Which fields are in an IP header?', '32-bit source and destination addresses, a checksum and options', ['Only the data', 'Only a port', 'Only a name'], 'The header holds the control fields before the data.'),
    t('True or false: packets of the same message can take different paths.', true, 'Each datagram is routed on its own.'),
    t('True or false: TCP is connectionless.', false, 'TCP is connection-oriented. UDP and IP are connectionless.'),
    i('Type the three-letter message that closes a TCP connection.', ['fin'], 'TCP closes a connection with FIN.'),
    s('An IP packet reaches a gateway on its way to the destination. What does the gateway do?', 'Passes it on toward the destination', ['Deletes it', 'Converts it to UDP', 'Turns it into email'], 'Datagrams pass from gateway to gateway.'),
    s('A download must arrive complete and in order. Which transport protocol does that work?', 'TCP', ['UDP', 'SNMP', 'NNTP'], 'TCP numbers the packets and reassembles them.'),
    a('Which protocols do FTP, Telnet, NNTP, SMTP and SNMP run on?', 'TCP or UDP over IP', ['Only ATM', 'Only token ring', 'Only DNS'], 'They are all application protocols running over TCP or UDP.'),
  ]),
  advanced: set('4', 'advanced', [
    m('Why can IP alone not guarantee order?', 'It is connectionless and packets may take different paths', ['It uses too many ports', 'It always deletes packets', 'It only works for email'], 'Without a connection or numbering, order is not protected.'),
    m('Roughly how long can an IP packet be at most?', 'About 64 KB', ['About 64 bytes', 'About 64 MB', 'About 640 KB'], 'An IP packet can be at most about 64 KB.'),
    m('How many sets of ports does every machine have?', 'Two: one for TCP and one for UDP', ['One', 'Three', 'Four'], 'TCP and UDP each have their own 65,536 ports.'),
    m('What did early networks such as ARPANET lead to?', 'The idea of joining networks with a common protocol, IP', ['The OSI model', 'The bridge', 'DNS only'], 'IP gave networks a common protocol above their local ones.'),
    t('True or false: UDP sets up a connection with a handshake before sending.', false, 'UDP is connectionless. TCP uses the handshake.'),
    t('True or false: TCP can split a long stream into numbered packets that are reassembled on arrival.', true, 'Numbering is how TCP keeps the order.'),
    i('Type the second step of the TCP handshake (SYN followed by a dash and another word).', ['syn-ack', 'synack', 'syn ack'], 'The steps are SYN, SYN-ACK, ACK.'),
    s('You must pick TCP or UDP for a bank transfer record. Which and why?', 'TCP, because delivery and order must be guaranteed', ['UDP, because errors are fine', 'UDP, because it has more ports', 'TCP, because it is connectionless'], 'Important data needs reliable delivery.'),
    s('A tool must monitor and manage devices on a network. Which protocol is built for that?', 'SNMP', ['NNTP', 'FTP', 'Telnet'], 'SNMP is used to manage the network.'),
    a('You send small repeated time updates and want the least delay. Which protocol suits this best?', 'UDP', ['TCP', 'FTP', 'Telnet'], 'UDP is fast and suits small, repeated messages like time information.'),
  ]),
};

// ---------------- Module 5: Cisco Networking ----------------
B['5'] = {
  beginner: set('5', 'beginner', [
    m('Which device connects devices in the same LAN?', 'A switch', ['A router', 'A monitor', 'A keyboard'], 'A switch connects devices in the same LAN.'),
    m('Which of these is an end device?', 'A PC', ['A switch', 'A router', 'A cable'], 'PCs, laptops and phones are end devices.'),
    m('A cable that connects a PC to a switch is usually...', 'Straight-through', ['Crossover', 'A power cable', 'A phone cable'], 'Straight-through cables connect unlike devices.'),
    m('What must every PC have so it can be reached?', 'Its own IP address', ['A copy of the router', 'A second keyboard', 'A bridge'], 'Each device needs a unique IP address.'),
    t('True or false: two devices on the same network can share the same IP address.', false, 'Two devices must never share the same address.'),
    t('True or false: a router connects different networks.', true, 'Routers decide the best path between networks.'),
    i('Type the Cisco command that moves you from User EXEC to Privileged EXEC.', ['enable', 'en'], 'enable enters Privileged EXEC mode.'),
    s('You want PC1 and PC2 to talk inside one LAN. What do you add?', 'A switch connected to both', ['Another keyboard', 'A printer', 'Nothing'], 'A switch joins devices in the same LAN.'),
    s('PC1 pings PC2 and gets "Request timed out". The two PCs are not cabled together. What is wrong?', 'There is no cable connecting them', ['DNS is off', 'The mouse is broken', 'The font is wrong'], 'Ping needs cables (through switches) between the devices.'),
    a('Which command gives PC1 the address 192.168.1.2 and mask 255.255.255.0 in the Lab?', 'ipconfig 192.168.1.2 255.255.255.0', ['ping 192.168.1.2', 'enable', 'show ip interface brief'], 'ipconfig followed by the address and mask sets them.'),
  ]),
  intermediate: set('5', 'intermediate', [
    m('Which cable connects a switch directly to another switch?', 'Crossover', ['Straight-through', 'A power cable', 'A phone cable'], 'Crossover cables connect like devices.'),
    m('What does the subnet mask tell a device?', 'Which part of the address is the network and which is the host', ['The cable color', 'The name of the router', 'The speed of the PC'], 'The mask splits the address into network and host.'),
    m('What is the default gateway?', 'The router\'s IP address on the PC\'s own network', ['The PC\'s own address', 'The switch\'s MAC address', 'A DNS server name'], 'PCs send traffic for other networks to the default gateway.'),
    m('Which prompt shows Privileged EXEC mode?', 'Router#', ['Router>', 'Router(config)#', 'Router(config-if)#'], '# means Privileged EXEC.'),
    t('True or false: with mask 255.255.255.0, 192.168.1.2 and 192.168.1.3 are on the same network.', true, 'They share 192.168.1.x.'),
    t('True or false: a switch sends every frame out of every port.', false, 'A switch learns MAC addresses and forwards only to the port that needs the data.'),
    i('Type the command that enters global configuration mode (you may shorten it).', ['configure terminal', 'conf t', 'config t'], 'configure terminal, or conf t.'),
    s('PC1 is 192.168.1.2 and PC2 is 192.168.1.3, mask 255.255.255.0, both cabled to a switch. Will ping work?', 'Yes, they are cabled and on the same network', ['No, they need a router', 'No, they need a crossover cable', 'Only after typing enable'], 'Same network plus cables means ping succeeds.'),
    s('PC1 is 192.168.1.2 and PC2 is 192.168.2.3 (mask 255.255.255.0) with only a switch between them. Why does ping fail?', 'They are on different networks and no router joins them', ['The switch is broken', 'IP addresses cannot start with 192', 'The cable is too short'], 'Different networks need a router.'),
    a('Which command shows a quick table of a router\'s ports and their status?', 'show ip interface brief', ['ipconfig', 'ping', 'hostname'], 'show ip interface brief lists interfaces and their state.'),
  ]),
  advanced: set('5', 'advanced', [
    m('To reach a device on another network, a PC sends its traffic to...', 'Its default gateway', ['The nearest PC', 'The switch\'s MAC table', 'The keyboard'], 'The gateway is the router on the PC\'s own network.'),
    m('Which prompt appears after you type interface g0/0/0?', 'Router(config-if)#', ['Router>', 'Router#', 'Router(config)#'], 'Interface configuration mode shows config-if.'),
    m('What does a switch learn?', 'The MAC address of each connected device', ['The router\'s password', 'DNS names', 'Server port numbers'], 'It uses MAC addresses to forward data only where needed.'),
    m('Which conditions make a ping succeed?', 'Valid IP addresses, cables connecting the devices, and the same network or a correctly set router', ['Only a router', 'Only a crossover cable', 'Only valid names'], 'All three pieces must be right.'),
    t('True or false: Cisco IOS commands can be shortened, like en for enable.', true, 'Commands can be abbreviated, like en or conf t.'),
    t('True or false: two PCs on different networks can ping each other with only a switch.', false, 'They need a router and correct gateways.'),
    i('Type the Cisco command that turns an interface on (three words, or the short form).', ['no shutdown', 'no shut'], 'no shutdown brings the interface up.'),
    s('R1 g0/0/0 is 192.168.1.1 and g0/0/1 is 192.168.2.1. Which gateway should PC2 (192.168.2.2) use?', '192.168.2.1', ['192.168.1.1', '192.168.2.2', '255.255.255.0'], 'The gateway is the router address on the PC\'s own network.'),
    s('PC1 can ping PC2 on its own network but not 192.168.2.2. The router interfaces are up. What is the likely missing setting on PC1?', 'The default gateway', ['A longer cable', 'A new keyboard', 'The DNS cache'], 'Without a gateway, PC1 cannot send traffic to another network.'),
    a('After configuring R1, which command lets you check that both interfaces are up?', 'show ip interface brief', ['hostname R1', 'ipconfig', 'exit'], 'It lists each interface and whether it is up.'),
  ]),
};

export const BANK = B;
export const LEVELS = ['beginner', 'intermediate', 'advanced'];
export const allQuestions = () => Object.values(B).flatMap((m) => LEVELS.flatMap((l) => m[l]));
export const questionById = (id) => allQuestions().find((q) => q.id === id);
