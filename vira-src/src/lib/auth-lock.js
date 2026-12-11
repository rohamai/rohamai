const LOCK_MS = 15 * 60 * 1000;

export function nextLock(state, now, ok) {
  const current = state || { fails: 0, until: 0 };
  if (current.until && now < current.until) {
    return { fails: current.fails || 0, until: current.until, blocked: true };
  }
  if (ok) return { fails: 0, until: 0, blocked: false };
  const fails = (current.fails || 0) + 1;
  if (fails >= 5) return { fails: 0, until: now + LOCK_MS, blocked: true, justLocked: true };
  return { fails, until: 0, blocked: false };
}
