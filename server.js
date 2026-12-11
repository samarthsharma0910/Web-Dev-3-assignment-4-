const http = require('http');
const path = require('path');
const express = require('express');
const { Server } = require('socket.io');

const config = require('./src/config/env');
const registerListeners = require('./src/events/listeners');
const setupChat = require('./src/socket/chat');
const { notFound, errorHandler } = require('./src/middleware/errorHandler');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.disable('x-powered-by');
app.use(express.json({ limit: '10kb' }));
app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/health', (req, res) => res.json({ status: 'ok', time: new Date().toISOString() }));
app.use('/api/auth', require('./src/routes/auth'));
app.use('/api/notes', require('./src/routes/notes'));
app.use('/api/admin', require('./src/routes/admin'));

app.use(notFound);
app.use(errorHandler);

registerListeners();
setupChat(io);

server.listen(config.port, () => {
  console.log(`Secure Connect server running at http://localhost:${config.port}`);
});
