const AppError = require('../utils/appError');
const { verifyToken } = require('../utils/tokens');
const users = require('../db/store').users;

// Checks "Authorization: Bearer <token>" and attaches req.user
function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return next(new AppError(401, 'Access denied. No token provided.'));
  }

  try {
    const payload = verifyToken(token);
    const user = users.findById(payload.sub);
    if (!user) return next(new AppError(401, 'User no longer exists.'));
    req.user = { id: user.id, username: user.username, role: user.role };
    next();
  } catch (err) {
    const msg = err.name === 'TokenExpiredError' ? 'Token expired. Please log in again.' : 'Invalid token.';
    next(new AppError(401, msg));
  }
}

// RBAC: authorize('admin') or authorize('admin', 'moderator')
function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(new AppError(403, 'Forbidden. You do not have permission to do that.'));
    }
    next();
  };
}

module.exports = { authenticate, authorize };
