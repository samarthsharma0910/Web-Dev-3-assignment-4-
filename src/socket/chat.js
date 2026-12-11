const { verifyToken } = require('../utils/tokens');
const bus = require('../events/appEvents');
const { users, messages } = require('../db/store');

const DEFAULT_ROOM = 'general';
const MAX_LEN = 500;
const HISTORY_LIMIT = 30;

// username -> number of open sockets (a person can have several tabs)
const online = new Map();

function onlineList() {
  return [...online.keys()].sort();
}

function setupChat(io) {
  // Handshake auth: the client must send { auth: { token } }
  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth && socket.handshake.auth.token;
      if (!token) return next(new Error('Authentication required'));
      const payload = verifyToken(token);
      const user = users.findById(payload.sub);
      if (!user) return next(new Error('User no longer exists'));
      socket.user = { id: user.id, username: user.username, role: user.role };
      next();
    } catch (err) {
      next(new Error('Invalid or expired token'));
    }
  });

  io.on('connection', (socket) => {
    const { username } = socket.user;
    online.set(username, (online.get(username) || 0) + 1);
    bus.emit('chat:connected', socket.user);

    socket.join(DEFAULT_ROOM);
    socket.data.rooms = new Set([DEFAULT_ROOM]);

    socket.emit('chat:ready', { user: socket.user, room: DEFAULT_ROOM });
    socket.emit('chat:history', {
      room: DEFAULT_ROOM,
      messages: messages.find((m) => m.room === DEFAULT_ROOM).slice(-HISTORY_LIMIT),
    });
    io.emit('presence:update', onlineList());
    socket.to(DEFAULT_ROOM).emit('chat:system', { room: DEFAULT_ROOM, text: `${username} joined` });

    // simple flood control: 5 messages per 3 seconds
    let recent = [];
    function tooFast() {
      const now = Date.now();
      recent = recent.filter((t) => now - t < 3000);
      recent.push(now);
      return recent.length > 5;
    }

    socket.on('chat:join', (room, ack) => {
      if (typeof room !== 'string' || !/^[\w-]{1,30}$/.test(room)) {
        return ack && ack({ ok: false, error: 'Invalid room name' });
      }
      socket.join(room);
      socket.data.rooms.add(room);
      socket.emit('chat:history', { room, messages: messages.find((m) => m.room === room).slice(-HISTORY_LIMIT) });
      socket.to(room).emit('chat:system', { room, text: `${username} joined` });
      ack && ack({ ok: true, room });
    });

    socket.on('chat:message', (payload, ack) => {
      const room = payload && payload.room;
      const text = payload && typeof payload.text === 'string' ? payload.text.trim() : '';

      if (!room || !socket.data.rooms.has(room)) return ack && ack({ ok: false, error: 'Join the room first' });
      if (!text) return ack && ack({ ok: false, error: 'Message is empty' });
      if (text.length > MAX_LEN) return ack && ack({ ok: false, error: `Max ${MAX_LEN} characters` });
      if (tooFast()) return ack && ack({ ok: false, error: 'Slow down a bit' });

      const msg = messages.insert({ room, userId: socket.user.id, username, text });
      io.to(room).emit('chat:message', msg);
      bus.emit('chat:message', msg);
      ack && ack({ ok: true });
    });

    socket.on('chat:typing', (room) => {
      if (socket.data.rooms.has(room)) socket.to(room).emit('chat:typing', { room, username });
    });

    // RBAC over sockets: only admins may announce to everyone
    socket.on('admin:announce', (text, ack) => {
      if (socket.user.role !== 'admin') return ack && ack({ ok: false, error: 'Admins only' });
      if (typeof text !== 'string' || !text.trim()) return ack && ack({ ok: false, error: 'Message is empty' });
      io.emit('chat:announcement', { from: username, text: text.trim().slice(0, MAX_LEN) });
      ack && ack({ ok: true });
    });

    socket.on('disconnect', () => {
      const left = (online.get(username) || 1) - 1;
      if (left <= 0) online.delete(username);
      else online.set(username, left);
      bus.emit('chat:disconnected', socket.user);
      io.emit('presence:update', onlineList());
    });
  });
}

module.exports = setupChat;
