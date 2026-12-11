const jwt = require('jsonwebtoken');
const config = require('../config/env');

function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role, username: user.username }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
  });
}

function verifyToken(token) {
  // throws if invalid / expired
  return jwt.verify(token, config.jwtSecret);
}

module.exports = { signToken, verifyToken };
