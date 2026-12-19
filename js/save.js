import { defaultSave } from './sim.js';
const KEY = 'sonnet-evolve-save-v1';
export function loadSave() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return Object.assign(defaultSave(), JSON.parse(raw));
  } catch (e) { /* private mode or corrupt data: start fresh */ }
  return defaultSave();
}
export function writeSave(s) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* ignore */ }
}
