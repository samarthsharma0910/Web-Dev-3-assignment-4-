// One shared EventEmitter for the whole app. Routes and sockets *emit* things that
// happened; listeners (see listeners.js) decide what to do about them.
const EventEmitter = require('events');
module.exports = new EventEmitter();
