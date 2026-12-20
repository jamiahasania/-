import { createDefaultPortalState } from '../data/madrasahSeed';
import type { MadrasahPortalState } from '../types/management';

const PORTAL_STORAGE_KEY = 'madrasah_portal_management_v1';

export function loadPortalState(): MadrasahPortalState {
  const fallback = createDefaultPortalState();
  try {
    const raw = localStorage.getItem(PORTAL_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<MadrasahPortalState>;
    return {
      gallery: Array.isArray(parsed.gallery) && parsed.gallery.length > 0 ? parsed.gallery : fallback.gallery,
      achievements:
        Array.isArray(parsed.achievements) && parsed.achievements.length > 0
          ? parsed.achievements
          : fallback.achievements,
      students: Array.isArray(parsed.students) ? parsed.students : fallback.students,
      teachers: Array.isArray(parsed.teachers) ? parsed.teachers : fallback.teachers,
      notices: Array.isArray(parsed.notices) ? parsed.notices : fallback.notices,
    };
  } catch {
    return fallback;
  }
}

export function savePortalState(state: MadrasahPortalState): void {
  try {
    localStorage.setItem(PORTAL_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Graceful fallback if storage quota is full (e.g., very large uploaded photo)
  }
}
