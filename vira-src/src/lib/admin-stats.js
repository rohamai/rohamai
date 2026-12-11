import { sessionStatus } from './session.js';

export function summarizeUser(user, data, now = Date.now()) {
  const shops = (data.shops || []).filter((shop) => shop.userId === user.id);
  const shopIds = new Set(shops.map((shop) => shop.id));
  const items = (data.items || []).filter((item) => shopIds.has(item.shopId));
  const threads = (data.threads || []).filter((thread) => thread.userId === user.id);
  const practice = (data.practice || []).filter((row) => row.userId === user.id);
  const sessions = (data.sessions || []).filter((session) => session.userId === user.id);
  const counts = { caption: 0, dm: 0, story: 0, post: 0 };
  for (const item of items) {
    if (counts[item.type] != null) counts[item.type] += 1;
  }
  const scores = practice.map((row) => row.score).filter((n) => typeof n === 'number');
  const avg = scores.length ? Math.round(scores.reduce((sum, n) => sum + n, 0) / scores.length) : null;
  const open = sessions.filter((session) => sessionStatus(session, now) !== 'ended');
  const stamps = [user.createdAt || 0, ...sessions.map((s) => s.lastSeenAt || 0), ...items.map((i) => i.createdAt || 0)];
  return {
    counts,
    items: items.length,
    threads: threads.length,
    practice: practice.length,
    avg,
    sessions,
    open: open.length,
    last: Math.max(...stamps),
    shops: shops.length,
  };
}

export function sumSummaries(rows) {
  return rows.reduce(
    (acc, row) => {
      acc.caption += row.counts.caption;
      acc.dm += row.counts.dm;
      acc.story += row.counts.story;
      acc.post += row.counts.post;
      acc.threads += row.threads;
      acc.practice += row.practice;
      return acc;
    },
    { caption: 0, dm: 0, story: 0, post: 0, threads: 0, practice: 0 },
  );
}

export function sessionBuckets(sessions, now = Date.now()) {
  const buckets = { online: 0, 'signed-in': 0, ended: 0 };
  for (const session of sessions || []) buckets[sessionStatus(session, now)] += 1;
  return buckets;
}
