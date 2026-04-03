const router   = require('express').Router();
const { body, param } = require('express-validator');
const usersSvc = require('../services/usersService');
const { authenticate, checkRole } = require('../middleware/auth');
const { validate } = require('../middleware/validate');

// All /users routes: must be logged in AND be an admin
router.use(authenticate, checkRole('admin'));

// GET /users
router.get('/', (req, res, next) => {
  try {
    res.json(usersSvc.list());
  } catch (err) {
    next(err);
  }
});

// GET /users/:id
router.get('/:id', [
  param('id').isInt({ min: 1 }),
  validate,
], (req, res, next) => {
  try {
    res.json(usersSvc.getById(Number(req.params.id)));
  } catch (err) {
    next(err);
  }
});

// PATCH /users/:id/role
router.patch('/:id/role', [
  param('id').isInt({ min: 1 }),
  body('role').isIn(['viewer', 'analyst', 'admin']).withMessage('role must be viewer, analyst, or admin.'),
  validate,
], (req, res, next) => {
  try {
    res.json(usersSvc.updateRole(Number(req.params.id), req.body.role));
  } catch (err) {
    next(err);
  }
});

// PATCH /users/:id/status
router.patch('/:id/status', [
  param('id').isInt({ min: 1 }),
  body('status').isIn(['active', 'inactive']).withMessage('status must be active or inactive.'),
  validate,
], (req, res, next) => {
  try {
    res.json(usersSvc.updateStatus(Number(req.params.id), req.body.status));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
