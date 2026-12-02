const { param, query } = require('express-validator');
const { pageRules, sortRules } = require('./list.validator');

const ALLOWED_SORT_COLUMNS = ['id', 'title', 'subject', 'grade_level'];

const listQuestionSetsRules = [
  ...pageRules,
  ...sortRules(ALLOWED_SORT_COLUMNS),
  query('subject').optional().isString().trim().isLength({ min: 1, max: 100 }).withMessage('subject must be 1 to 100 characters'),
  query('grade_level').optional().isString().trim().isLength({ min: 1, max: 50 }).withMessage('grade_level must be 1 to 50 characters'),
];

const questionSetIdRules = [
  param('id').isInt({ min: 1 }).withMessage('question set id must be a positive integer').toInt(),
];

module.exports = { listQuestionSetsRules, questionSetIdRules };
