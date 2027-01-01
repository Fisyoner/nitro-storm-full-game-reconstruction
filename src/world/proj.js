// Lambert conformal conic (sphere) shared with tools/geo/common.py
const R = 6371000, rad = Math.PI / 180;
const P1 = 37.5 * rad, P2 = 40.5 * rad, P0 = 39 * rad, L0 = 35.5 * rad;
const N = Math.log(Math.cos(P1) / Math.cos(P2)) / Math.log(Math.tan(Math.PI / 4 + P2 / 2) / Math.tan(Math.PI / 4 + P1 / 2));
const F = (Math.cos(P1) * Math.tan(Math.PI / 4 + P1 / 2) ** N) / N;
const R0 = (R * F) / Math.tan(Math.PI / 4 + P0 / 2) ** N;
export const OX = 909312, OZ = 450560, TILE = 8192, PACK = 16, NX = 222, NZ = 110, CHUNK = 512;
export const WORLD_W = NX * TILE, WORLD_H = NZ * TILE;
export function fwd(lon, lat) {
  const rho = (R * F) / Math.tan(Math.PI / 4 + (lat * rad) / 2) ** N, th = N * (lon * rad - L0);
  return [rho * Math.sin(th) + OX, -(R0 - rho * Math.cos(th)) + OZ];
}
export function inv(x, z) {
  x -= OX; const y = -(z - OZ), rho = Math.hypot(x, R0 - y), th = Math.atan2(x, R0 - y);
  return [(th / N + L0) / rad, (2 * Math.atan(((R * F) / rho) ** (1 / N)) - Math.PI / 2) / rad];
}
// angle of true north relative to grid north (rad)
export const convergence = (lon) => N * (lon * rad - L0);
