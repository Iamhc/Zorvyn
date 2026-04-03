const { getDb } = require('../db/database');

function centsToDecimal(n) {
  return parseFloat((n / 100).toFixed(2));
}

/**
 * Returns total income, total expenses, net balance, and category-wise breakdown.
 * Single SQL query with conditional aggregation for efficiency.
 */
function getSummary() {
  const db = getDb();

  const totals = db.prepare(`
    SELECT
      SUM(CASE WHEN type = 'income'  THEN amount ELSE 0 END) AS total_income,
      SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) AS total_expenses,
      COUNT(*) AS record_count
    FROM records
    WHERE is_deleted = 0
  `).get();

  const byCategory = db.prepare(`
    SELECT
      category,
      type,
      SUM(amount) AS total,
      COUNT(*)    AS count
    FROM records
    WHERE is_deleted = 0
    GROUP BY category, type
    ORDER BY total DESC
  `).all();

  const totalIncome   = totals.total_income   || 0;
  const totalExpenses = totals.total_expenses || 0;

  return {
    total_income:   centsToDecimal(totalIncome),
    total_expenses: centsToDecimal(totalExpenses),
    net_balance:    centsToDecimal(totalIncome - totalExpenses),
    record_count:   totals.record_count,
    by_category: byCategory.map(r => ({
      category: r.category,
      type:     r.type,
      total:    centsToDecimal(r.total),
      count:    r.count,
    })),
  };
}

/**
 * Returns monthly income vs expense totals for the given year.
 * Returns 12 rows — one per month — filling in zeros for empty months.
 */
function getMonthlyTrends({ year } = {}) {
  const db     = getDb();
  const target = year || new Date().getFullYear();

  const rows = db.prepare(`
    SELECT
      strftime('%m', date) AS month,
      type,
      SUM(amount) AS total
    FROM records
    WHERE is_deleted = 0
      AND strftime('%Y', date) = ?
    GROUP BY month, type
    ORDER BY month
  `).all(String(target));

  // Build a full 12-month structure with zero-fills
  const months = {};
  for (let m = 1; m <= 12; m++) {
    const key = String(m).padStart(2, '0');
    months[key] = { month: key, income: 0, expenses: 0 };
  }

  for (const row of rows) {
    if (row.type === 'income')  months[row.month].income   = centsToDecimal(row.total);
    if (row.type === 'expense') months[row.month].expenses = centsToDecimal(row.total);
  }

  return {
    year: target,
    trends: Object.values(months).map(m => ({
      ...m,
      net: parseFloat((m.income - m.expenses).toFixed(2)),
    })),
  };
}

/**
 * Returns the 10 most recent non-deleted records.
 */
function getRecentActivity() {
  const db      = getDb();
  const records = db.prepare(`
    SELECT r.*, u.name AS created_by
    FROM records r
    JOIN users u ON r.user_id = u.id
    WHERE r.is_deleted = 0
    ORDER BY r.created_at DESC
    LIMIT 10
  `).all();

  return records.map(r => ({
    id:         r.id,
    amount:     centsToDecimal(r.amount),
    type:       r.type,
    category:   r.category,
    date:       r.date,
    notes:      r.notes,
    created_by: r.created_by,
    created_at: r.created_at,
  }));
}

module.exports = { getSummary, getMonthlyTrends, getRecentActivity };
