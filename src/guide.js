// Where the current objective is, and the next door or object on the way there.
import { ROOMS, DOORS, roomAt } from './layout.js';
const mid = (r, y = 1.3) => ({ x: ROOMS[r].x + ROOMS[r].w / 2, z: ROOMS[r].z + ROOMS[r].d / 2, y, room: r }), hyp = Math.hypot;
export function goal(S, me, V, you, ITEM) {
  const it = (id) => ITEM[id] && { x: ITEM[id].x, z: ITEM[id].z, y: ITEM[id].y, id, room: ITEM[id].room }, o = V.P[1 - you] || {}, f = S.flags, near = (l) => l.filter(Boolean).sort((a, b) => hyp(a.x - me.x, a.z - me.z) - hyp(b.x - me.x, b.z - me.z))[0] || null, here = roomAt(me.x, me.z), go = (r) => (here === r ? null : mid(r)); if (o.downed > 0) return { x: o.x, z: o.z, y: 0.9 };
  switch (S.step) {
    case 'out': return go('obs1'); case 'exp1': return S.seal.ch1 ? null : S.lever && o.hold === 'lampLever' ? it('coreA') : it('lampLever'); case 'exp1b': return it('tray'); case 'explore': return it('sorel');
    case 'gallery': return near(['fork1', 'fork2', 'fork3'].filter((k) => !S.taken.includes(k)).map(it)); case 'analyze': return it('analyzer'); case 'chair': return go('ch3'); case 'chair2': return it('seat'); case 'chair3': return me.seated ? null : it('release');
    case 'breach': return here === 'gen' || here === 'c2' ? near(['breakerA', 'breakerB'].filter((k) => o.hold !== k).map(it)) : mid('gen'); case 'power': return S.cards.includes('L2') ? go('security') : it('cardL2'); case 'security': return S.cards.includes('L3') ? it('cellRelease') : it('cardL3');
    case 'rebel': return go('admin'); case 'admin': return f.door_director ? go('director') : it('projector'); case 'vorn': return f.vorn ? it('cardL4') : it('vorn'); case 'final': return near([it('uplink'), it('keyA'), it('liftCall')]); case 'fcollapse': return go('broadcast');
    case 'fdirector': return near(['keyA', 'keyB'].filter((k) => o.hold !== k).map(it)); case 'ftogether': return go('lift'); case 'alone': return null; } return null;
}
// next visible point: the target itself when it is in this room, otherwise the first door on the path
export function wayTo(nav, me, g) {
  const here = roomAt(me.x, me.z), to = roomAt(g.x, g.z) || g.room, path = nav.path(me.x, me.z, g.x, g.z, () => true); let len = 0, px = me.x, pz = me.z, door = null; if (!path) return { ...g, len: hyp(g.x - me.x, g.z - me.z) }; for (const [x, z] of path) { const n = Math.max(1, Math.ceil(hyp(x - px, z - pz) / 0.3)); for (let i = 1; i <= n && !door && here !== to; i++) { const a = px + (x - px) * i / n, b = pz + (z - pz) * i / n; door = DOORS.find((d) => hyp(d.x - a, d.z - b) < 0.7 && (d.a === here || d.b === here)) || null; } len += hyp(x - px, z - pz); px = x; pz = z; } if (door) return { x: door.x, z: door.z, y: 1.5, door: door.id, len }; return { ...g, len };
}
