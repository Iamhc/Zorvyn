const router    = require('express').Router();
const { body, query, param } = require('express-validator');
const recordsSvc = require('../services/recordsService');
const { authenticate, checkRole } = require('../middleware/auth');
const { validate } = require('../middleware/validate');

const VALID_TYPES = ['income', 'expense'];

// All records routes require authentication
router.use(authenticate);

// GET /records — viewer, analyst, admin
router.get('/', [
  query('type').optional().isIn(VALID_TYPES).withMessage('type must be income or expense.'),
  query('category').optional().trim().notEmpty(),
  query('dateFrom').optional().isISO8601().withMessage('dateFrom must be YYYY-MM-DD.'),
  query('dateTo').optional().isISO8601().withMessage('dateTo must be YYYY-MM-DD.'),
  query('page').optional().isInt({ min: 1 }).withMessage('page must be a positive integer.'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('limit must be 1–100.'),
  validate,
], (req, res, next) => {
  try {
    res.json(recordsSvc.list(req.query));
  } catch (err) {
    next(err);
  }
});

// GET /records/:id
router.get('/:id', [
  param('id').isInt({ min: 1 }).withMessage('id must be a positive integer.'),
  validate,
], (req, res, next) => {
  try {
    res.json(recordsSvc.getById(Number(req.params.id)));
  } catch (err) {
    next(err);
  }
});

// POST /records — analyst, admin only
router.post('/', checkRole('analyst', 'admin'), [
  body('amount').isFloat({ gt: 0 }).withMessage('amount must be a positive number.'),
  body('type').isIn(VALID_TYPES).withMessage('type must be income or expense.'),
  body('category').trim().notEmpty().withMessage('category is required.'),
  body('date').isISO8601().withMessage('date must be YYYY-MM-DD.'),
  body('notes').optional().trim(),
  validate,
], (req, res, next) => {
  try {
    const record = recordsSvc.create({ ...req.body, user_id: req.user.id });
    res.status(201).json(record);
  } catch (err) {
    next(err);
  }
});

// PATCH /records/:id — analyst, admin only
router.patch('/:id', checkRole('analyst', 'admin'), [
  param('id').isInt({ min: 1 }),
  body('amount').optional().isFloat({ gt: 0 }).withMessage('amount must be a positive number.'),
  body('type').optional().isIn(VALID_TYPES),
  body('category').optional().trim().notEmpty(),
  body('date').optional().isISO8601(),
  body('notes').optional().trim(),
  validate,
], (req, res, next) => {
  try {
    res.json(recordsSvc.update(Number(req.params.id), req.body));
  } catch (err) {
    next(err);
  }
});

// DELETE /records/:id — admin only (soft delete)
router.delete('/:id', checkRole('admin'), [
  param('id').isInt({ min: 1 }),
  validate,
], (req, res, next) => {
  try {
    res.json(recordsSvc.softDelete(Number(req.params.id)));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
