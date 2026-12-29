// Rendering tiers. "auto" picks one from the device; the engine then scales resolution to hold frame rate.
export const TIERS = {
  low: { maxDpr: 1, shadow: 1024, liveShadows: false, moonRings: [120, 168], moonTex: '_lo', stars: 1400, dust: 60, tendrils: 16, aniso: 2 },
  medium: { maxDpr: 1.5, shadow: 1024, liveShadows: false, moonRings: [170, 240], moonTex: '', stars: 2400, dust: 120, tendrils: 22, aniso: 4 },
  // fill is the soft light from everywhere, key the lamps and the sun: less of one and more of the other gives depth.
  // From here on the frame goes through core/Cinema.js. ao / ssr / air are sample counts, 0 = off.
  high: { maxDpr: 2, shadow: 2048, liveShadows: true, lampShadows: 0, fill: 0.85, key: 1, moonRings: [220, 320], moonTex: '', stars: 3600, dust: 200, tendrils: 26, aniso: 8, film: { ao: 8, ssr: 0, air: 0, shaft: 0, bloom: 0.14, sharp: 0, vig: 0.12, grain: 0, ca: 0, con: 0.08, sat: 1.02, tint: 0.5 } },
  ultra: { maxDpr: 2, shadow: 4096, liveShadows: true, lampShadows: 2, fill: 0.55, key: 1.08, moonRings: [280, 400], moonTex: '', stars: 5200, dust: 280, tendrils: 32, aniso: 16, film: { ao: 14, ssr: 30, air: 18, shaft: 1, bloom: 0.17, sharp: 0.1, vig: 0.2, grain: 0, ca: 0, con: 0.14, sat: 1.05, tint: 1 } },
  cinematic: { maxDpr: 2, shadow: 4096, liveShadows: true, lampShadows: 3, fill: 0.42, key: 1.12, moonRings: [320, 460], moonTex: '', stars: 6000, dust: 320, tendrils: 36, aniso: 16, film: { ao: 20, ssr: 44, air: 28, shaft: 1.25, bloom: 0.22, sharp: 0.12, vig: 0.42, grain: 0.026, ca: 0.006, con: 0.24, sat: 0.98, tint: 1.7 } },
};
export function detectTier() {
  const mobile = matchMedia('(pointer: coarse)').matches;
  const mem = navigator.deviceMemory || 4, cores = navigator.hardwareConcurrency || 4;
  if (mobile) return mem <= 4 || cores <= 4 ? 'low' : 'medium';
  return cores >= 8 ? 'high' : 'medium';
}
export const resolveTier = (setting) => (TIERS[setting] ? setting : detectTier());
