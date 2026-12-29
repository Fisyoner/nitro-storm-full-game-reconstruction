import en from './en.js';
import tr from './tr.js';
import { PACKS } from './chapters/index.js';
const packs = { en: { ...en }, tr: { ...tr } };
/** Chapter packs hold [English, Turkish] pairs; lines also carry their speaker: [who, English, Turkish]. */
export const LINES = new Map();
for (const p of PACKS) { for (const [k, [a, b]] of Object.entries(p.text)) { packs.en[k] = a; packs.tr[k] = b; } for (const [k, [who, a, b]] of Object.entries(p.lines)) { packs.en[`line.${k}`] = a; packs.tr[`line.${k}`] = b; LINES.set(k, who); } } let cur = 'en';
export const LANGS = { en: 'English', tr: 'Türkçe' };
export function setLang(l) { cur = packs[l] ? l : 'en'; document.documentElement.lang = cur; }
export const detectLang = () => ((navigator.language || 'en').toLowerCase().startsWith('tr') ? 'tr' : 'en');
export const lang = () => cur;
export function t(k, v) { let s = packs[cur][k] ?? en[k] ?? k; if (v) for (const [a, b] of Object.entries(v)) s = s.replaceAll(`{${a}}`, b); return s; }
export const hasText = (k) => k in en || k in packs.en;
