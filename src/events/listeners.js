const bus = require('./appEvents');
const users = require('../db/store').users;
const config = require('../config/env');

const stamp = () => new Date().toISOString();

function registerListeners() {
  bus.on('user:signup', (user) => {
    console.log(`[${stamp()}] [event] new signup: ${user.username} <${user.email}> (${user.role})`);
  });

  bus.on('auth:login', (user) => {
    users.update(user.id, { failedAttempts: 0, lockedUntil: null });
    console.log(`[${stamp()}] [event] login ok: ${user.email}`);
  });

  // Brute-force protection: count bad passwords and lock the account after too many.
  bus.on('auth:failed', (user) => {
    const attempts = (user.failedAttempts || 0) + 1;
    const changes = { failedAttempts: attempts };
    if (attempts >= config.maxFailedLogins) {
      changes.lockedUntil = new Date(Date.now() + config.lockMinutes * 60 * 1000).toISOString();
      changes.failedAttempts = 0;
      bus.emit('auth:locked', user);
    }
    users.update(user.id, changes);
    console.log(`[${stamp()}] [event] failed login for ${user.email} (attempt ${attempts})`);
  });

  bus.on('auth:locked', (user) => {
    console.warn(`[${stamp()}] [event] ACCOUNT LOCKED for ${config.lockMinutes} min: ${user.email}`);
  });

  bus.on('note:created', (note) => console.log(`[${stamp()}] [event] note created: "${note.title}" by ${note.owner}`));
  bus.on('note:deleted', (note) => console.log(`[${stamp()}] [event] note deleted: ${note.id}`));

  bus.on('chat:connected', (u) => console.log(`[${stamp()}] [chat] ${u.username} connected`));
  bus.on('chat:disconnected', (u) => console.log(`[${stamp()}] [chat] ${u.username} disconnected`));
  bus.on('chat:message', (m) => console.log(`[${stamp()}] [chat] #${m.room} ${m.username}: ${m.text}`));
}

module.exports = registerListeners;
