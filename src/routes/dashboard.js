const router    = require('express').Router();
const { query } = require('express-validator');
const dashSvc   = require('../services/dashboardService');
const { authenticate, checkRole } = require('../middleware/auth');
const { validate } = require('../middleware/validate');

router.use(authenticate);

// GET /dashboard/summary — all roles
router.get('/summary', (req, res, next) => {
  try {
    res.json(dashSvc.getSummary());
  } catch (err) {
    next(err);
  }
});

// GET /dashboard/trends?year=2024 — analyst, admin
router.get('/trends', checkRole('analyst', 'admin'), [
  query('year').optional().isInt({ min: 2000, max: 2100 }).withMessage('year must be a valid year.'),
  validate,
], (req, res, next) => {
  try {
    res.json(dashSvc.getMonthlyTrends({ year: req.query.year }));
  } catch (err) {
    next(err);
  }
});

// GET /dashboard/recent — all roles
router.get('/recent', (req, res, next) => {
  try {
    res.json(dashSvc.getRecentActivity());
  } catch (err) {
    next(err);
  }
});

module.exports = router;
