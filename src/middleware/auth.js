const jwt = require('jsonwebtoken');
const { getDb } = require('../db/database');

const JWT_SECRET = process.env.JWT_SECRET || 'dev_secret_change_in_production';

/**
 * Verifies JWT and attaches user to req.user.
 * Returns 401 if token is missing/invalid, 403 if user is inactive.
 */
function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required. Provide a Bearer token.' });
  }

  const token = authHeader.slice(7);

  let payload;
  try {
    payload = jwt.verify(token, JWT_SECRET);
  } catch (err) {
    const msg = err.name === 'TokenExpiredError' ? 'Token expired.' : 'Invalid token.';
    return res.status(401).json({ error: msg });
  }

  const db   = getDb();
  const user = db.prepare('SELECT id, name, email, role, status FROM users WHERE id = ?').get(payload.sub);

  if (!user) {
    return res.status(401).json({ error: 'User no longer exists.' });
  }

  if (user.status === 'inactive') {
    return res.status(403).json({ error: 'Account is inactive. Contact an admin.' });
  }

  req.user = user;
  next();
}

/**
 * Role-based access control factory.
 * Usage: checkRole('admin') or checkRole('analyst', 'admin')
 * Returns 403 if the authenticated user's role is not in the allowed list.
 */
function checkRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: `Access denied. Required role: ${allowedRoles.join(' or ')}.`,
      });
    }

    next();
  };
}

module.exports = { authenticate, checkRole, JWT_SECRET };
