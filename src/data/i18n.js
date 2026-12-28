import en from './en.js';
import tr from './tr.js';
const packs = { en, tr }; let cur = 'en';
export const LANGS = { en: 'English', tr: 'Türkçe' };
export function setLang(l) { cur = packs[l] ? l : 'en'; document.documentElement.lang = cur; }
export const detectLang = () => ((navigator.language || 'en').toLowerCase().startsWith('tr') ? 'tr' : 'en');
export const lang = () => cur;
export function t(k, v) { let s = packs[cur][k] ?? en[k] ?? k; if (v) for (const [a, b] of Object.entries(v)) s = s.replace(`{${a}}`, b); return s; }
