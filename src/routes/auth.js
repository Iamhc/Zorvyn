const router    = require('express').Router();
const { body }  = require('express-validator');
const authSvc   = require('../services/authService');
const { validate } = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');

// POST /auth/register
router.post('/register', [
  body('name').trim().notEmpty().withMessage('Name is required.'),
  body('email').isEmail().normalizeEmail().withMessage('Valid email required.'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters.'),
  validate,
], (req, res, next) => {
  try {
    const result = authSvc.register(req.body);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

// POST /auth/login
router.post('/login', [
  body('email').isEmail().normalizeEmail().withMessage('Valid email required.'),
  body('password').notEmpty().withMessage('Password is required.'),
  validate,
], (req, res, next) => {
  try {
    const result = authSvc.login(req.body);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// GET /auth/me
router.get('/me', authenticate, (req, res) => {
  res.json({ user: req.user });
});

module.exports = router;
