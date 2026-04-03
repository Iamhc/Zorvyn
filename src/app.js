const express    = require('express');
const morgan     = require('morgan');
const rateLimit  = require('express-rate-limit');

const authRoutes      = require('./routes/auth');
const recordsRoutes   = require('./routes/records');
const dashboardRoutes = require('./routes/dashboard');
const usersRoutes     = require('./routes/users');

const app = express();

// ── Middleware ──────────────────────────────────────────────────────────────
app.use(express.json());
app.use(morgan('dev'));

// Rate limiting: 100 requests per 15 minutes per IP
app.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please slow down.' },
}));

// ── Routes ──────────────────────────────────────────────────────────────────
app.use('/auth',      authRoutes);
app.use('/records',   recordsRoutes);
app.use('/dashboard', dashboardRoutes);
app.use('/users',     usersRoutes);

// Health check
app.get('/health', (req, res) => res.json({ status: 'ok' }));

// 404
app.use((req, res) => {
  res.status(404).json({ error: `Route ${req.method} ${req.path} not found.` });
});

// ── Global error handler ────────────────────────────────────────────────────
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  const status  = err.status || 500;
  const message = status < 500 ? err.message : 'Internal server error.';

  if (status >= 500) {
    console.error('[Error]', err);
  }

  res.status(status).json({ error: message });
});

module.exports = app;
