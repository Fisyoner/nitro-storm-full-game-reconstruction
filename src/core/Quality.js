// Rendering tiers. "auto" picks one from the device; the engine then scales resolution to hold frame rate.
export const TIERS = {
  low: { maxDpr: 1, shadow: 1024, liveShadows: false, bloom: false, moonRings: [120, 168], moonTex: '_lo', stars: 1400, dust: 60, tendrils: 16, aniso: 2 },
  medium: { maxDpr: 1.5, shadow: 1024, liveShadows: false, bloom: false, moonRings: [170, 240], moonTex: '', stars: 2400, dust: 120, tendrils: 22, aniso: 4 },
  high: { maxDpr: 2, shadow: 2048, liveShadows: true, bloom: true, moonRings: [220, 320], moonTex: '', stars: 3600, dust: 200, tendrils: 26, aniso: 8 },
};
export function detectTier() {
  const mobile = matchMedia('(pointer: coarse)').matches;
  const mem = navigator.deviceMemory || 4, cores = navigator.hardwareConcurrency || 4;
  if (mobile) return mem <= 4 || cores <= 4 ? 'low' : 'medium';
  return cores >= 8 ? 'high' : 'medium';
}
export const resolveTier = (setting) => (TIERS[setting] ? setting : detectTier());
