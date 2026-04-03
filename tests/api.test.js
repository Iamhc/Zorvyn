const request = require('supertest');
const path    = require('path');
const fs      = require('fs');

// Use an isolated test DB
process.env.DB_PATH = path.join(__dirname, 'test.db');

const app = require('../src/app');

let adminToken, analystToken, viewerToken;

afterAll(() => {
  // Clean up test DB
  const dbPath = path.join(__dirname, 'test.db');
  if (fs.existsSync(dbPath)) fs.unlinkSync(dbPath);
});

// ── Auth ─────────────────────────────────────────────────────────────────────

describe('POST /auth/register', () => {
  it('registers a new user', async () => {
    const res = await request(app).post('/auth/register').send({
      name: 'Test Admin', email: 'admin@test.com', password: 'Pass@123',
    });
    expect(res.status).toBe(201);
    expect(res.body.token).toBeDefined();
    adminToken = res.body.token;
  });

  it('rejects duplicate email', async () => {
    const res = await request(app).post('/auth/register').send({
      name: 'Dup', email: 'admin@test.com', password: 'Pass@123',
    });
    expect(res.status).toBe(409);
  });

  it('rejects short password', async () => {
    const res = await request(app).post('/auth/register').send({
      name: 'Short', email: 'short@test.com', password: '123',
    });
    expect(res.status).toBe(422);
  });
});

describe('POST /auth/login', () => {
  it('logs in with correct credentials', async () => {
    const res = await request(app).post('/auth/login').send({
      email: 'admin@test.com', password: 'Pass@123',
    });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeDefined();
  });

  it('rejects wrong password', async () => {
    const res = await request(app).post('/auth/login').send({
      email: 'admin@test.com', password: 'wrong',
    });
    expect(res.status).toBe(401);
  });
});

// ── Setup additional users ───────────────────────────────────────────────────

beforeAll(async () => {
  // Register and get tokens for all three roles
  const adminRes = await request(app).post('/auth/register').send({
    name: 'Admin', email: 'a@t.com', password: 'Pass@123',
  });
  adminToken = adminRes.body.token;

  const analystRes = await request(app).post('/auth/register').send({
    name: 'Analyst', email: 'b@t.com', password: 'Pass@123',
  });
  analystToken = analystRes.body.token;

  const viewerRes = await request(app).post('/auth/register').send({
    name: 'Viewer', email: 'c@t.com', password: 'Pass@123',
  });
  viewerToken = viewerRes.body.token;

  // Promote a@t.com to admin (via direct DB for test setup)
  const { getDb } = require('../src/db/database');
  getDb().prepare("UPDATE users SET role = 'admin'   WHERE email = 'a@t.com'").run();
  getDb().prepare("UPDATE users SET role = 'analyst' WHERE email = 'b@t.com'").run();
  // c@t.com stays viewer
});

// ── Records ───────────────────────────────────────────────────────────────────

let recordId;

describe('POST /records', () => {
  it('analyst can create a record', async () => {
    const res = await request(app)
      .post('/records')
      .set('Authorization', `Bearer ${analystToken}`)
      .send({ amount: 1500.00, type: 'income', category: 'Salary', date: '2024-06-01' });
    expect(res.status).toBe(201);
    expect(res.body.amount).toBe('1500.00');
    recordId = res.body.id;
  });

  it('viewer cannot create a record', async () => {
    const res = await request(app)
      .post('/records')
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({ amount: 100, type: 'expense', category: 'Food', date: '2024-06-01' });
    expect(res.status).toBe(403);
  });

  it('rejects invalid amount', async () => {
    const res = await request(app)
      .post('/records')
      .set('Authorization', `Bearer ${analystToken}`)
      .send({ amount: -50, type: 'income', category: 'Salary', date: '2024-06-01' });
    expect(res.status).toBe(422);
  });
});

describe('GET /records', () => {
  it('viewer can list records', async () => {
    const res = await request(app)
      .get('/records')
      .set('Authorization', `Bearer ${viewerToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toBeDefined();
    expect(res.body.pagination).toBeDefined();
  });

  it('returns 401 without token', async () => {
    const res = await request(app).get('/records');
    expect(res.status).toBe(401);
  });
});

describe('DELETE /records/:id', () => {
  it('viewer cannot delete', async () => {
    const res = await request(app)
      .delete(`/records/${recordId}`)
      .set('Authorization', `Bearer ${viewerToken}`);
    expect(res.status).toBe(403);
  });

  it('admin can soft delete', async () => {
    const res = await request(app)
      .delete(`/records/${recordId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
  });

  it('deleted record is not visible', async () => {
    const res = await request(app)
      .get(`/records/${recordId}`)
      .set('Authorization', `Bearer ${viewerToken}`);
    expect(res.status).toBe(404);
  });
});

// ── Dashboard ──────────────────────────────────────────────────────────────

describe('GET /dashboard/summary', () => {
  it('all roles can view summary', async () => {
    for (const token of [adminToken, analystToken, viewerToken]) {
      const res = await request(app)
        .get('/dashboard/summary')
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
      expect(res.body.total_income).toBeDefined();
    }
  });
});

describe('GET /dashboard/trends', () => {
  it('viewer cannot access trends', async () => {
    const res = await request(app)
      .get('/dashboard/trends')
      .set('Authorization', `Bearer ${viewerToken}`);
    expect(res.status).toBe(403);
  });

  it('analyst can access trends', async () => {
    const res = await request(app)
      .get('/dashboard/trends?year=2024')
      .set('Authorization', `Bearer ${analystToken}`);
    expect(res.status).toBe(200);
    expect(res.body.trends).toHaveLength(12);
  });
});

// ── Users (admin only) ─────────────────────────────────────────────────────

describe('GET /users', () => {
  it('admin can list users', async () => {
    const res = await request(app)
      .get('/users')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  it('non-admin cannot list users', async () => {
    const res = await request(app)
      .get('/users')
      .set('Authorization', `Bearer ${viewerToken}`);
    expect(res.status).toBe(403);
  });
});
