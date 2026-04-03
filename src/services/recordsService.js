const { getDb } = require('../db/database');

/**
 * Amount is stored as integer cents (e.g. ₹150.00 → 15000) to avoid float precision issues.
 * All responses convert back to a decimal string for clarity.
 */

function centsToDecimal(n) {
  return (n / 100).toFixed(2);
}

function formatRecord(r) {
  return { ...r, amount: centsToDecimal(r.amount), is_deleted: undefined };
}

function list({ type, category, dateFrom, dateTo, page = 1, limit = 20 } = {}) {
  const db     = getDb();
  const offset = (Math.max(1, page) - 1) * limit;

  const conditions = ['is_deleted = 0'];
  const params     = [];

  if (type)     { conditions.push('type = ?');     params.push(type);     }
  if (category) { conditions.push('category = ?'); params.push(category); }
  if (dateFrom) { conditions.push('date >= ?');    params.push(dateFrom); }
  if (dateTo)   { conditions.push('date <= ?');    params.push(dateTo);   }

  const where = conditions.join(' AND ');

  const total   = db.prepare(`SELECT COUNT(*) as cnt FROM records WHERE ${where}`).get(...params).cnt;
  const records = db.prepare(
    `SELECT * FROM records WHERE ${where} ORDER BY date DESC LIMIT ? OFFSET ?`
  ).all(...params, limit, offset);

  return {
    data: records.map(formatRecord),
    pagination: {
      total,
      page: Number(page),
      limit: Number(limit),
      pages: Math.ceil(total / limit),
    },
  };
}

function getById(id) {
  const db = getDb();
  const r  = db.prepare('SELECT * FROM records WHERE id = ? AND is_deleted = 0').get(id);
  if (!r) {
    const err = new Error('Record not found.');
    err.status = 404;
    throw err;
  }
  return formatRecord(r);
}

function create({ user_id, amount, type, category, date, notes }) {
  const db     = getDb();
  const cents  = Math.round(parseFloat(amount) * 100);
  const result = db.prepare(
    `INSERT INTO records (user_id, amount, type, category, date, notes)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(user_id, cents, type, category, date, notes || null);

  return getById(result.lastInsertRowid);
}

function update(id, fields) {
  const db = getDb();

  // Verify record exists
  getById(id);

  const allowed = ['amount', 'type', 'category', 'date', 'notes'];
  const updates = [];
  const params  = [];

  for (const key of allowed) {
    if (fields[key] !== undefined) {
      updates.push(`${key} = ?`);
      params.push(key === 'amount' ? Math.round(parseFloat(fields[key]) * 100) : fields[key]);
    }
  }

  if (updates.length === 0) {
    const err = new Error('No valid fields provided to update.');
    err.status = 400;
    throw err;
  }

  updates.push("updated_at = datetime('now')");
  params.push(id);

  db.prepare(`UPDATE records SET ${updates.join(', ')} WHERE id = ?`).run(...params);
  return getById(id);
}

function softDelete(id) {
  const db = getDb();
  getById(id); // throws 404 if not found
  db.prepare("UPDATE records SET is_deleted = 1, updated_at = datetime('now') WHERE id = ?").run(id);
  return { message: 'Record deleted successfully.' };
}

module.exports = { list, getById, create, update, softDelete };
