const bcrypt = require('bcryptjs');
const { getDb } = require('./database');

const db = getDb();

const users = [
  { name: 'Alice Admin',   email: 'admin@demo.com',   password: 'Admin@123',   role: 'admin'   },
  { name: 'Ana Analyst',   email: 'analyst@demo.com', password: 'Analyst@123', role: 'analyst' },
  { name: 'Victor Viewer', email: 'viewer@demo.com',  password: 'Viewer@123',  role: 'viewer'  },
];

const expenseCategories = ['Rent', 'Utilities', 'Groceries', 'Travel', 'Healthcare', 'Entertainment'];

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomDate(start, end) {
  const d = new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime()));
  return d.toISOString().split('T')[0];
}

function seed() {
  console.log('Seeding database...');

  db.exec('DELETE FROM records');
  db.exec('DELETE FROM users');

  const insertUser = db.prepare(
    'INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)'
  );

  const userIds = [];
  for (const u of users) {
    const hashed = bcrypt.hashSync(u.password, 10);
    const result = insertUser.run(u.name, u.email, hashed, u.role);
    userIds.push(result.lastInsertRowid);
    console.log(`  Created user: ${u.email} (${u.role})`);
  }

  const insertRecord = db.prepare(
    `INSERT INTO records (user_id, amount, type, category, date, notes)
     VALUES (?, ?, ?, ?, ?, ?)`
  );

  const start = new Date('2024-01-01');
  const end   = new Date('2024-12-31');

  db.exec('BEGIN');
  try {
    // Fixed monthly salary + freelance income
    for (let month = 1; month <= 12; month++) {
      const d = `2024-${String(month).padStart(2, '0')}-01`;
      insertRecord.run(userIds[0], 350000, 'income', 'Salary', d, 'Monthly salary');
      insertRecord.run(userIds[0], randomInt(20000, 80000), 'income', 'Freelance',
        randomDate(start, end), 'Freelance project payment');
    }

    // Random expenses
    for (let i = 0; i < 60; i++) {
      const cat    = expenseCategories[randomInt(0, expenseCategories.length - 1)];
      const amount = cat === 'Rent' ? 120000 : randomInt(500, 25000);
      insertRecord.run(
        userIds[randomInt(0, userIds.length - 1)],
        amount,
        'expense',
        cat,
        randomDate(start, end),
        `${cat} expense`
      );
    }

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  console.log('  Created 84 financial records');
  console.log('\nSeed complete. Login credentials:');
  users.forEach(u => console.log(`  ${u.role.padEnd(8)} | ${u.email.padEnd(22)} | ${u.password}`));
}

seed();