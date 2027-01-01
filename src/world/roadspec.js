// class ids: 0 motorway 1 trunk 2 primary 3 secondary 4 tertiary 5 unclassified 6 residential 7 living 8 service
export const CLS = ['Otoyol', 'Bölünmüş yol', 'Ana yol', 'İl yolu', 'Ara yol', 'Köy yolu', 'Sokak', 'Yaşam sokağı', 'Servis yolu'];
// [half width one-way, half width two-way, lanes one-way, lanes two-way (total), shoulder]
const S = [[7.7, 11.5, 3, 6, 1.9], [5.1, 6.6, 2, 2, 1.5], [4.6, 5.6, 2, 2, 1.0], [4.0, 4.5, 2, 2, .6], [3.3, 3.7, 1, 2, .3], [2.7, 3.0, 1, 2, .15], [2.9, 3.6, 1, 2, .1], [2.6, 3.0, 1, 2, .1], [2.4, 2.7, 1, 2, .05]];
export function roadSpec(cls, flag) {
  const s = S[cls] || S[6], ow = flag & 1;
  if (flag & 8 && cls < 4) return { hw: ow ? 3.4 : 4.6, lanes: ow ? 1 : 2, sh: .8, oneway: !!ow };
  return { hw: ow ? s[0] : s[1], lanes: ow ? s[2] : s[3], sh: s[4], oneway: !!ow };
}
// lateral offset (right of travel direction) of a lane centre. lane 0 = rightmost
export function laneOffset(sp, lane = 0) {
  const use = sp.hw - sp.sh;
  if (sp.oneway) { const w = (2 * use) / sp.lanes; return use - w * (lane + .5); }
  const n = sp.lanes / 2, w = use / n; return use - w * (Math.min(lane, n - 1) + .5);
}
export const F_ONEWAY = 1, F_BRIDGE = 2, F_TUNNEL = 4, F_LINK = 8;
