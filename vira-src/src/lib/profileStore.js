import { key } from '../app/state.js';

export function profileKey(ownerId) {
  return key(`profile_${ownerId || 'guest'}`);
}

export function loadProfile(ownerId) {
  try {
    return JSON.parse(localStorage.getItem(profileKey(ownerId))) || {};
  } catch {
    return {};
  }
}

export function saveProfileLocal(ownerId, patch) {
  const next = { ...loadProfile(ownerId), ...patch };
  localStorage.setItem(profileKey(ownerId), JSON.stringify(next));
  return next;
}
