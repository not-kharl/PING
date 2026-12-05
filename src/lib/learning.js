import { lessons } from '../data/lessons';
import { packetById, packets, packetsOf } from '../data/packets';
import { quizzes } from '../data/quizzes';

// Helpers that turn saved progress into "what should I do next?"
// They only read the progress data, nothing private.

export const isModuleDone = (data, moduleId) => !!data[`lesson${moduleId}`];

// a packet is done when it was completed, or its whole module is already marked done
export const isPacketDone = (data, packetId) => {
  const p = packetById(packetId);
  return !!data.packets?.[packetId]?.done || (!!p && isModuleDone(data, p.module));
};

export function moduleProgress(data, moduleId) {
  const list = packetsOf(moduleId);
  const done = list.filter((p) => isPacketDone(data, p.id)).length;
  return { done, total: list.length, pct: list.length ? Math.round((done / list.length) * 100) : 0 };
}

// Module 1 is always open. Every other module needs the one before it to be finished.
export const isModuleUnlocked = (data, moduleId, isAdmin = false) =>
  isAdmin || moduleId === '1' || isModuleDone(data, String(Number(moduleId) - 1));

export const nextPacket = (data, isAdmin = false) =>
  packets.find((p) => isModuleUnlocked(data, p.module, isAdmin) && !isPacketDone(data, p.id)) ?? null;

export const packetRoute = (id) => ({ pathname: '/packet/[id]', params: { id } });

// "Continue where you left off": the last packet opened, if it is not finished
export function continueTarget(data, isAdmin = false) {
  const last = data.last?.packet && packetById(data.last.packet);
  if (last && !isPacketDone(data, last.id) && isModuleUnlocked(data, last.module, isAdmin)) return last;
  return null;
}

// Up to 3 personal suggestions, most useful first
export function recommendations(data, isAdmin = false) {
  const out = [];

  // 1) packets the student keeps missing
  packets
    .filter((p) => !isPacketDone(data, p.id) && (data.packets?.[p.id]?.misses ?? 0) >= 2 && isModuleUnlocked(data, p.module, isAdmin))
    .forEach((p) =>
      out.push({
        key: `miss-${p.id}`,
        icon: 'refresh-circle',
        color: '#ef4444',
        title: `Review: ${p.title}`,
        reason: `You missed its check ${data.packets[p.id].misses} times. A second look will help.`,
        route: packetRoute(p.id),
      })
    );

  // 2) quizzes with weak results: send the student back to the module
  quizzes.forEach((q) => {
    const best = data.scores?.[q.id];
    const lastMissed = data.missed?.[q.id]?.length ?? 0;
    if (best && !data[`quiz${q.id}`] && best.score / best.total < 0.7) {
      const lesson = lessons.find((l) => l.id === q.lessonId);
      out.push({
        key: `quiz-${q.id}`,
        icon: 'school',
        color: '#f59e0b',
        title: `Review ${lesson?.title.replace(/^Module \d+\s*-\s*/, '') ?? 'the module'}`,
        reason: `Your best score on Quiz ${q.id} is ${Math.round((best.score / best.total) * 100)}%. Review the packets, then try again.`,
        route: { pathname: '/lesson/[id]', params: { id: q.lessonId } },
      });
    } else if (best && lastMissed >= 4 && data[`quiz${q.id}`]) {
      out.push({
        key: `weak-${q.id}`,
        icon: 'bulb',
        color: '#8b5cf6',
        title: `Sharpen Module ${q.lessonId}`,
        reason: `You still missed ${lastMissed} questions on your last try of Quiz ${q.id}.`,
        route: { pathname: '/lesson/[id]', params: { id: q.lessonId } },
      });
    }
  });

  // 3) packets started but not finished
  packets
    .filter((p) => !isPacketDone(data, p.id) && (data.packets?.[p.id]?.opens ?? 0) > 0 && !out.some((o) => o.key === `miss-${p.id}`))
    .slice(0, 1)
    .forEach((p) =>
      out.push({ key: `open-${p.id}`, icon: 'play-circle', color: '#3b82f6', title: `Finish: ${p.title}`, reason: 'You started this packet but did not finish it.', route: packetRoute(p.id) })
    );

  // 4) the next packet in order
  const np = nextPacket(data, isAdmin);
  if (np && !out.some((o) => o.route?.params?.id === np.id))
    out.push({ key: `next-${np.id}`, icon: 'arrow-forward-circle', color: '#6a5ae0', title: `Next: ${np.title}`, reason: `Module ${np.module}, about ${np.minutes} min.`, route: packetRoute(np.id) });

  return out.slice(0, 3);
}
