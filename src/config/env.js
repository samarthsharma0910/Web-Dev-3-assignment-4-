// Loads .env once and exposes typed config. Fails fast if something critical is missing.
require('dotenv').config();

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 16) {
  console.error('[config] JWT_SECRET is missing or too short. Copy .env.example to .env and set it.');
  process.exit(1);
}

module.exports = {
  port: Number(process.env.PORT) || 3000,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1h',
  bcryptRounds: Number(process.env.BCRYPT_ROUNDS) || 10,
  adminEmail: (process.env.ADMIN_EMAIL || '').toLowerCase(),
  maxFailedLogins: Number(process.env.MAX_FAILED_LOGINS) || 5,
  lockMinutes: Number(process.env.LOCK_MINUTES) || 15,
};
