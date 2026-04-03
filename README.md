# Finance Dashboard Backend

A RESTful backend for a multi-role finance dashboard. Supports financial record management, role-based access control, and aggregated analytics endpoints.

Built with **Node.js + Express + SQLite** (via better-sqlite3).

---

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Configure environment
cp .env.example .env
# Edit .env and set a strong JWT_SECRET

# 3. Seed demo data (creates data.db with 3 users + 84 records)
npm run seed

# 4. Start the server
npm start        # production
npm run dev      # development (auto-restart with nodemon)
```

Server starts at `http://localhost:3000`.

---

## Demo Credentials (after seeding)

| Role    | Email               | Password     |
|---------|---------------------|--------------|
| admin   | admin@demo.com      | Admin@123    |
| analyst | analyst@demo.com    | Analyst@123  |
| viewer  | viewer@demo.com     | Viewer@123   |

---

## Role Permissions

| Action                        | viewer | analyst | admin |
|-------------------------------|:------:|:-------:|:-----:|
| View records                  | ✓      | ✓       | ✓     |
| Create / update records       |        | ✓       | ✓     |
| Delete records (soft)         |        |         | ✓     |
| View dashboard summary        | ✓      | ✓       | ✓     |
| View monthly trends           |        | ✓       | ✓     |
| View recent activity          | ✓      | ✓       | ✓     |
| Manage users / assign roles   |        |         | ✓     |

---

## API Reference

All protected routes require:
```
Authorization: Bearer <token>
```

### Auth

| Method | Endpoint         | Auth | Description              |
|--------|------------------|------|--------------------------|
| POST   | /auth/register   | No   | Create a new account     |
| POST   | /auth/login      | No   | Login, returns JWT token |
| GET    | /auth/me         | Yes  | Current user info        |

**POST /auth/register**
```json
{ "name": "Jane Doe", "email": "jane@example.com", "password": "Secret@123" }
```

**POST /auth/login**
```json
{ "email": "jane@example.com", "password": "Secret@123" }
```

Response:
```json
{
  "user":  { "id": 1, "name": "Jane Doe", "email": "...", "role": "viewer", "status": "active" },
  "token": "eyJhbGci..."
}
```

---

### Financial Records

| Method | Endpoint        | Roles              | Description                    |
|--------|-----------------|--------------------|--------------------------------|
| GET    | /records        | viewer+            | List with filters + pagination |
| GET    | /records/:id    | viewer+            | Single record                  |
| POST   | /records        | analyst, admin     | Create a record                |
| PATCH  | /records/:id    | analyst, admin     | Partial update                 |
| DELETE | /records/:id    | admin              | Soft delete                    |

**Query parameters for GET /records:**

| Param    | Type   | Example            | Description                    |
|----------|--------|--------------------|--------------------------------|
| type     | string | `income`           | Filter by income or expense    |
| category | string | `Salary`           | Filter by category             |
| dateFrom | date   | `2024-01-01`       | Start date (inclusive)         |
| dateTo   | date   | `2024-12-31`       | End date (inclusive)           |
| page     | int    | `1`                | Page number (default: 1)       |
| limit    | int    | `20`               | Items per page (default: 20, max: 100) |

**Record object:**
```json
{
  "id":         1,
  "user_id":    2,
  "amount":     "1500.00",
  "type":       "income",
  "category":   "Salary",
  "date":       "2024-06-01",
  "notes":      "Monthly salary",
  "created_at": "2024-06-01T10:00:00"
}
```

> **Note:** `amount` is stored internally as integer cents to avoid floating-point precision issues. All API responses express it as a decimal string (e.g. `"1500.00"`).

**POST /records body:**
```json
{
  "amount":   1500.00,
  "type":     "income",
  "category": "Salary",
  "date":     "2024-06-01",
  "notes":    "Monthly salary"
}
```

---

### Dashboard

| Method | Endpoint              | Roles          | Description                        |
|--------|-----------------------|----------------|------------------------------------|
| GET    | /dashboard/summary    | viewer+        | Totals, net balance, by-category   |
| GET    | /dashboard/trends     | analyst, admin | Monthly income vs expense by year  |
| GET    | /dashboard/recent     | viewer+        | 10 most recent records             |

**GET /dashboard/summary response:**
```json
{
  "total_income":   52400.00,
  "total_expenses": 31200.00,
  "net_balance":    21200.00,
  "record_count":   84,
  "by_category": [
    { "category": "Salary",   "type": "income",  "total": 42000.00, "count": 12 },
    { "category": "Rent",     "type": "expense", "total": 14400.00, "count": 12 }
  ]
}
```

**GET /dashboard/trends?year=2024 response:**
```json
{
  "year": 2024,
  "trends": [
    { "month": "01", "income": 3500.00, "expenses": 2100.00, "net": 1400.00 },
    { "month": "02", "income": 3500.00, "expenses": 1800.00, "net": 1700.00 }
  ]
}
```

---

### Users (admin only)

| Method | Endpoint              | Description              |
|--------|-----------------------|--------------------------|
| GET    | /users                | List all users           |
| GET    | /users/:id            | Single user              |
| PATCH  | /users/:id/role       | Change role              |
| PATCH  | /users/:id/status     | Set active / inactive    |

**PATCH /users/:id/role body:**
```json
{ "role": "analyst" }
```

**PATCH /users/:id/status body:**
```json
{ "status": "inactive" }
```

---

## Error Responses

All errors follow a consistent shape:

```json
{ "error": "Human-readable message." }
```

Validation errors (422) include field-level detail:

```json
{
  "error": "Validation failed.",
  "details": [
    { "field": "amount", "message": "amount must be a positive number." }
  ]
}
```

| Status | Meaning                                             |
|--------|-----------------------------------------------------|
| 400    | Bad request (e.g. nothing to update)                |
| 401    | Not authenticated (missing or invalid token)        |
| 403    | Authenticated but not authorized for this action    |
| 404    | Resource not found                                  |
| 409    | Conflict (e.g. email already registered)            |
| 422    | Validation failed                                   |
| 429    | Rate limit exceeded (100 req / 15 min per IP)       |
| 500    | Internal server error                               |

---

## Running Tests

```bash
npm test
```

Tests use a separate `tests/test.db` file that is deleted after the suite completes. No seed data required.

Test coverage includes:
- Auth: register, login, duplicate email, short password
- Records: create (analyst/viewer), validation, soft delete, visibility after delete
- Dashboard: summary (all roles), trends (viewer blocked), recent activity
- Users: admin list, non-admin blocked

---

## Project Structure

```
finance-backend/
├── src/
│   ├── index.js              # Server entry point
│   ├── app.js                # Express app, middleware, routes
│   ├── db/
│   │   ├── database.js       # SQLite connection + schema init
│   │   └── seed.js           # Demo data seeder
│   ├── middleware/
│   │   ├── auth.js           # JWT verify + checkRole factory
│   │   └── validate.js       # express-validator error handler
│   ├── routes/
│   │   ├── auth.js           # /auth
│   │   ├── records.js        # /records
│   │   ├── dashboard.js      # /dashboard
│   │   └── users.js          # /users
│   └── services/
│       ├── authService.js    # Register, login, token signing
│       ├── recordsService.js # CRUD, filtering, pagination
│       ├── dashboardService.js # Aggregation queries
│       └── usersService.js   # User management
├── tests/
│   └── api.test.js           # Integration tests (supertest)
├── .env.example
├── jest.config.js
└── package.json
```

---

## Design Decisions & Assumptions

### Amount as integer cents
Financial amounts are stored as integers (e.g. `150.75` → `15075`) to avoid IEEE 754 floating-point precision issues. All API responses return a decimal string like `"150.75"`. This is standard practice in financial systems.

### SQLite chosen for simplicity
SQLite requires zero infrastructure setup, which makes the project easy to evaluate locally. The service layer abstracts the database entirely — swapping to PostgreSQL would only require changing `database.js` and the SQL dialect in a few queries (mainly `strftime` → `date_trunc`).

### Soft delete
`DELETE /records/:id` sets `is_deleted = 1` rather than destroying the row. This preserves audit history and avoids accidental permanent data loss. Deleted records are excluded from all queries and list endpoints.

### RBAC via middleware factory
Access control is declared at the route level using `checkRole('analyst', 'admin')`. This makes the permission model visible when reading the route file, rather than buried inside service or controller logic.

### Tokens expire after 7 days
JWT tokens have a 7-day TTL. There is no refresh token mechanism — if needed for production, that would be the next addition.

### Viewers can read but not write
Viewers can access `GET /records`, `GET /dashboard/summary`, and `GET /dashboard/recent`. They cannot access monthly trends (analyst+) or any mutation endpoint.

### No soft-delete for users
Users are deactivated via `status: inactive` rather than deleted. An inactive user's token is rejected at the auth middleware level.
