const { body } = require('express-validator');

const registerRules = [
  body('school_id').isString().trim().isLength({ min: 1, max: 20 }).withMessage('school_id is required'),
  body('full_name').isString().trim().isLength({ min: 1, max: 100 }).withMessage('full_name is required'),
  body('email').isEmail().normalizeEmail().withMessage('email must be valid'),
  body('password').isString().isLength({ min: 8 }).withMessage('password must be at least 8 characters'),
];

const loginRules = [
  body('school_id').isString().trim().notEmpty().withMessage('school_id is required'),
  body('password').isString().notEmpty().withMessage('password is required'),
];

module.exports = { registerRules, loginRules };
