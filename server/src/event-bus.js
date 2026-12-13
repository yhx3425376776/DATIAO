/**
 * Server-Sent Events fan-out. Each browser tab is one connection; a mutation
 * publishes only a tiny event, and clients call /api/sync to fetch the new
 * snapshot. This avoids sending authoritative data over a fire-and-forget
 * channel and keeps reconnects simple.
 */
export function createEventBus(db) {
  const clients = new Map(); // userId -> Set<ServerResponse>

  function add(userId, res) {
    if (!clients.has(userId)) clients.set(userId, new Set());
    clients.get(userId).add(res);
  }

  function remove(userId, res) {
    const set = clients.get(userId);
    if (!set) return;
    set.delete(res);
    if (!set.size) clients.delete(userId);
  }

  function send(userId, event, payload) {
    const set = clients.get(userId);
    if (!set || !set.size) return;
    const frame = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
    for (const res of [...set]) {
      try {
        res.write(frame);
      } catch {
        set.delete(res);
      }
    }
  }

  function publishToUsers(userIds, event, payload) {
    for (const userId of new Set(userIds)) send(userId, event, payload);
  }

  function publishProject(projectId, event, payload) {
    const ids = db.prepare(`
      SELECT user_id FROM project_members
      WHERE project_id = ? AND deleted_at IS NULL
    `).all(projectId).map((row) => row.user_id);
    publishToUsers(ids, event, { ...payload, projectId });
  }

  function publishUser(userId, event, payload) {
    send(userId, event, payload);
  }

  function heartbeat() {
    for (const set of clients.values()) {
      for (const res of [...set]) {
        try {
          res.write(': ping\n\n');
        } catch {
          set.delete(res);
        }
      }
    }
  }

  const timer = setInterval(heartbeat, 25000);
  timer.unref?.();

  function cleanup() {
    clearInterval(timer);
    for (const set of clients.values()) {
      for (const res of set) {
        try { res.end(); } catch { /* ignore */ }
      }
    }
    clients.clear();
  }

  return {
    add,
    remove,
    publishToUsers,
    publishProject,
    publishUser,
    cleanup,
    count: () => [...clients.values()].reduce((sum, set) => sum + set.size, 0)
  };
}
