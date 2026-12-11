const KEY = 'sellar_support';

function read() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY));
    if (data && Array.isArray(data.threads)) return data;
  } catch { /* empty */ }
  return { threads: [] };
}

function write(data) {
  localStorage.setItem(KEY, JSON.stringify(data));
  return data;
}

export function supportThreads() {
  return read().threads;
}

export function userThreads(ownerId) {
  return supportThreads().filter((thread) => thread.ownerId === ownerId);
}

export function ensureThread(ownerId, name, mode) {
  const data = read();
  let thread = data.threads.find((item) => item.ownerId === ownerId && item.mode === mode);
  if (!thread) {
    thread = { id: crypto.randomUUID(), ownerId, name: name || 'کاربر', mode, messages: [] };
    data.threads.push(thread);
    write(data);
  }
  return thread;
}

export function pushMessage(threadId, message) {
  const data = read();
  const thread = data.threads.find((item) => item.id === threadId);
  if (!thread) return null;
  thread.messages.push({ id: crypto.randomUUID(), at: Date.now(), ...message });
  thread.updatedAt = Date.now();
  write(data);
  return thread;
}

export function ownerInbox() {
  return supportThreads().filter((thread) => thread.mode === 'owner');
}
