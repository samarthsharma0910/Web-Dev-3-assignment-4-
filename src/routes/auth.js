const express = require('express');
const bcrypt = require('bcrypt');
const config = require('../config/env');
const AppError = require('../utils/appError');
const bus = require('../events/appEvents');
const { users } = require('../db/store');
const { signToken } = require('../utils/tokens');
const publicUser = require('../utils/publicUser');
const { authenticate } = require('../middleware/auth');

const router = express.Router();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

router.post('/signup', async (req, res, next) => {
  try {
    const { username, email, password } = req.body || {};

    if (!username || !email || !password) throw new AppError(400, 'username, email and password are required');
    if (typeof username !== 'string' || username.trim().length < 3) throw new AppError(400, 'Username must be at least 3 characters');
    if (!EMAIL_RE.test(email)) throw new AppError(400, 'Please provide a valid email');
    if (typeof password !== 'string' || password.length < 8) throw new AppError(400, 'Password must be at least 8 characters');

    const cleanEmail = email.trim().toLowerCase();
    const cleanName = username.trim();

    if (users.findOne((u) => u.email === cleanEmail)) throw new AppError(409, 'That email is already registered');
    if (users.findOne((u) => u.username.toLowerCase() === cleanName.toLowerCase())) throw new AppError(409, 'That username is taken');

    const passwordHash = await bcrypt.hash(password, config.bcryptRounds);
    const role = cleanEmail === config.adminEmail ? 'admin' : 'user';

    const user = users.insert({ username: cleanName, email: cleanEmail, passwordHash, role, failedAttempts: 0, lockedUntil: null });
    bus.emit('user:signup', user);

    res.status(201).json({ message: 'Signup successful', user: publicUser(user) });
  } catch (err) {
    next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) throw new AppError(400, 'email and password are required');

    const user = users.findOne((u) => u.email === String(email).trim().toLowerCase());

    // Same message for "no such user" and "wrong password" so attackers can't enumerate accounts.
    const badCreds = new AppError(401, 'Invalid email or password');
    if (!user) {
      // do a dummy compare so response time doesn't leak whether the account exists
      await bcrypt.compare(String(password), '$2b$10$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvalidi');
      throw badCreds;
    }

    if (user.lockedUntil && new Date(user.lockedUntil) > new Date()) {
      throw new AppError(423, 'Account temporarily locked due to too many failed attempts. Try again later.');
    }

    const ok = await bcrypt.compare(String(password), user.passwordHash);
    if (!ok) {
      bus.emit('auth:failed', user);
      throw badCreds;
    }

    bus.emit('auth:login', user);
    res.json({ message: 'Login successful', token: signToken(user), user: publicUser(user) });
  } catch (err) {
    next(err);
  }
});

router.get('/me', authenticate, (req, res) => {
  const user = users.findById(req.user.id);
  res.json({ user: publicUser(user) });
});

module.exports = router;
