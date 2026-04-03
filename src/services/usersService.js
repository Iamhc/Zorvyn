const bcrypt    = require('bcryptjs');
const { getDb } = require('../db/database');

const SAFE_COLS = 'id, name, email, role, status, created_at';

function list() {
  return getDb().prepare(`SELECT ${SAFE_COLS} FROM users ORDER BY created_at DESC`).all();
}

function getById(id) {
  const user = getDb().prepare(`SELECT ${SAFE_COLS} FROM users WHERE id = ?`).get(id);
  if (!user) {
    const err = new Error('User not found.');
    err.status = 404;
    throw err;
  }
  return user;
}

function updateRole(id, role) {
  const db = getDb();
  getById(id);
  db.prepare('UPDATE users SET role = ? WHERE id = ?').run(role, id);
  return getById(id);
}

function updateStatus(id, status) {
  const db = getDb();
  getById(id);
  db.prepare('UPDATE users SET status = ? WHERE id = ?').run(status, id);
  return getById(id);
}

function updatePassword(id, newPassword) {
  const db     = getDb();
  getById(id);
  const hashed = bcrypt.hashSync(newPassword, 10);
  db.prepare('UPDATE users SET password = ? WHERE id = ?').run(hashed, id);
  return { message: 'Password updated.' };
}

module.exports = { list, getById, updateRole, updateStatus, updatePassword };
