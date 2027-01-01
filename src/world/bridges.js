// Turkey's great suspension bridges: published main spans, tower heights (above water) and deck widths. Positions are the bridge centres;
// everything else (axis, deck level, carriageways) is taken from the road data itself.
import { fwd } from './proj.js';
export const BRIDGES = [
  { n: '15 Temmuz Şehitler Köprüsü', ll: [29.0343, 41.0455], span: 1074, top: 165, w: 33.4, side: 240, sag: 93, hang: 1 },
  { n: 'Fatih Sultan Mehmet Köprüsü', ll: [29.0613, 41.0912], span: 1090, top: 168, w: 39.4, side: 210, sag: 90, hang: 1 },
  { n: 'Yavuz Sultan Selim Köprüsü', ll: [29.1117, 41.2030], span: 1408, top: 322, w: 58.4, side: 360, sag: 200, hang: .45, stay: 1 },
  { n: 'Osmangazi Köprüsü', ll: [29.5155, 40.7540], span: 1550, top: 252, w: 35.9, side: 566, sag: 172, hang: 1 },
  { n: '1915 Çanakkale Köprüsü', ll: [26.6383, 40.3397], span: 2023, top: 318, w: 45.1, side: 770, sag: 225, hang: 1, red: 1 },
].map((b) => { const [x, z] = fwd(...b.ll); return { ...b, x, z }; });
// true where the deck hangs free, so that the generator puts no piers there
export const hangs = (x, z) => BRIDGES.some((b) => Math.hypot(x - b.x, z - b.z) < b.span / 2 - 4);
