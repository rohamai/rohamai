const ONLINE_MS = 2 * 60 * 1000;

export function sessionStatus(session, now = Date.now()) {
  if (!session || session.endedAt) return 'ended';
  const seen = session.lastSeenAt || session.createdAt || 0;
  if (now - seen < ONLINE_MS) return 'online';
  return 'signed-in';
}

export function sessionLabel(status) {
  if (status === 'online') return 'آنلاین';
  if (status === 'signed-in') return 'واردشده';
  return 'خارج‌شده';
}
