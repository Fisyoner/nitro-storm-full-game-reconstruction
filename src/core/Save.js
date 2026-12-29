// Versioned persistent save. Progress and settings are stored apart so "New game" never wipes preferences.
const PROGRESS = 'tmih.progress.v1', SETTINGS = 'tmih.settings.v1';
const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
export const DEFAULT_SETTINGS = { quality: 'auto', sensitivity: 1, volume: 0.9, voice: 1, subtitles: true, invertY: false, lang: null, shake: true };
export class Save {
  constructor() {
    this.settings = { ...DEFAULT_SETTINGS, ...(read(SETTINGS) || {}) };
    this.progress = read(PROGRESS);
  }
  saveSettings() { write(SETTINGS, this.settings); }
  hasProgress() { return !!this.progress?.chapter; }
  checkpoint(chapter, step, data = {}) {
    const done = this.progress?.completed || [];
    this.progress = { chapter, step, data, completed: done, savedAt: Date.now() };
    return write(PROGRESS, this.progress);
  }
  completeChapter(id, next) {
    const completed = [...new Set([...(this.progress?.completed || []), id])];
    this.progress = { chapter: next, step: null, data: { docs: this.progress?.data?.docs || [], flags: this.progress?.data?.flags || {} }, completed, savedAt: Date.now() };
    write(PROGRESS, this.progress);
  }
  /** Jump to an unlocked chapter from the chapter list. */
  openChapter(id) { this.progress = { chapter: id, step: null, data: { docs: this.progress?.data?.docs || [], flags: this.progress?.data?.flags || {} }, completed: this.progress?.completed || [], savedAt: Date.now() }; write(PROGRESS, this.progress); }
  isCompleted(id) { return !!this.progress?.completed?.includes(id); }
  newGame() { const completed = this.progress?.completed || []; this.progress = { chapter: 'intro', step: null, data: {}, completed }; write(PROGRESS, this.progress); }
}
