const bcrypt   = require('bcryptjs');
const jwt      = require('jsonwebtoken');
const { getDb }      = require('../db/database');
const { JWT_SECRET } = require('../middleware/auth');

const TOKEN_TTL = '7d';

function register({ name, email, password, role = 'viewer' }) {
  const db = getDb();

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) {
    const err = new Error('Email already registered.');
    err.status = 409;
    throw err;
  }

  const hashed = bcrypt.hashSync(password, 10);
  const result = db.prepare(
    'INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)'
  ).run(name, email, hashed, role);

  const user = db.prepare('SELECT id, name, email, role, status, created_at FROM users WHERE id = ?')
    .get(result.lastInsertRowid);

  return { user, token: signToken(user) };
}

function login({ email, password }) {
  const db   = getDb();
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);

  if (!user || !bcrypt.compareSync(password, user.password)) {
    const err = new Error('Invalid email or password.');
    err.status = 401;
    throw err;
  }

  if (user.status === 'inactive') {
    const err = new Error('Account is inactive. Contact an admin.');
    err.status = 403;
    throw err;
  }

  const { password: _, ...safeUser } = user;
  return { user: safeUser, token: signToken(user) };
}

function signToken(user) {
  return jwt.sign(
    { sub: user.id, role: user.role },
    JWT_SECRET,
    { expiresIn: TOKEN_TTL }
  );
}

module.exports = { register, login };
