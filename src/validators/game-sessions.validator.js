const { body, param } = require('express-validator');

const sessionIdRules = [
  param('id').isInt({ min: 1 }).withMessage('session id must be a positive integer').toInt(),
];

const createSessionRules = [
  body('question_set_id')
    .isInt({ min: 1 })
    .withMessage('question_set_id must be a positive integer')
    .toInt(),
  body('mode')
    .optional()
    .isIn(['SOLO', 'TEAM'])
    .withMessage('mode must be SOLO or TEAM'),
];

const joinSessionRules = [
  ...sessionIdRules,
  body('nickname')
    .isString()
    .trim()
    .isLength({ min: 1, max: 50 })
    .withMessage('nickname is required and must be at most 50 characters'),
];

const submitAnswerRules = [
  ...sessionIdRules,
  body('question_id')
    .isInt({ min: 1 })
    .withMessage('question_id must be a positive integer')
    .toInt(),
  body('choice_id')
    .isInt({ min: 1 })
    .withMessage('choice_id must be a positive integer')
    .toInt(),
];

module.exports = {
  sessionIdRules,
  createSessionRules,
  joinSessionRules,
  submitAnswerRules,
};
