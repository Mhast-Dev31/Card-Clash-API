const { body, param, query } = require('express-validator');
const { pageRules, sortRules } = require('./list.validator');

const ALLOWED_SORT_COLUMNS = ['id', 'title', 'subject', 'grade_level'];

const listQuestionSetsRules = [
  ...pageRules,
  ...sortRules(ALLOWED_SORT_COLUMNS),
  query('subject').optional().isString().trim().isLength({ min: 1, max: 100 }).withMessage('subject must be 1 to 100 characters'),
  query('grade_level').optional().isString().trim().isLength({ min: 1, max: 50 }).withMessage('grade_level must be 1 to 50 characters'),
  query('search').optional().isString().trim().isLength({ min: 1, max: 100 }).withMessage('search must be 1 to 100 characters'),
];

const questionSetIdRules = [
  param('id').isInt({ min: 1 }).withMessage('question set id must be a positive integer').toInt(),
];

const createQuestionSetRules = [
  body('title').isString().trim().isLength({ min: 1, max: 150 }).withMessage('title is required and must be 1 to 150 characters'),
  body('description').optional({ values: 'null' }).isString().trim().isLength({ max: 2000 }).withMessage('description must be at most 2000 characters'),
  body('subject').isString().trim().isLength({ min: 1, max: 100 }).withMessage('subject is required and must be 1 to 100 characters'),
  body('grade_level').isString().trim().isLength({ min: 1, max: 50 }).withMessage('grade_level is required and must be 1 to 50 characters'),
];

const updateQuestionSetRules = [
  ...questionSetIdRules,
  body('title').optional().isString().trim().isLength({ min: 1, max: 150 }).withMessage('title must be 1 to 150 characters'),
  body('description').optional({ values: 'null' }).isString().trim().isLength({ max: 2000 }).withMessage('description must be at most 2000 characters'),
  body('subject').optional().isString().trim().isLength({ min: 1, max: 100 }).withMessage('subject must be 1 to 100 characters'),
  body('grade_level').optional().isString().trim().isLength({ min: 1, max: 50 }).withMessage('grade_level must be 1 to 50 characters'),
];

const createQuestionRules = [
  ...questionSetIdRules,
  body('text').isString().trim().isLength({ min: 1, max: 2000 }).withMessage('text is required and must be at most 2000 characters'),
  body('type').optional().isIn(['MULTIPLE_CHOICE', 'TRUE_FALSE']).withMessage('type must be MULTIPLE_CHOICE or TRUE_FALSE'),
  body('time_limit_sec').optional().isInt({ min: 5, max: 300 }).withMessage('time_limit_sec must be 5 to 300 seconds').toInt(),
  body('difficulty').optional().isIn(['EASY', 'MEDIUM', 'HARD']).withMessage('difficulty must be EASY, MEDIUM, or HARD'),
  body('choices').isArray({ min: 2, max: 6 }).withMessage('choices must contain 2 to 6 items'),
  body('choices.*.choice_text').isString().trim().isLength({ min: 1, max: 500 }).withMessage('each choice must have choice_text (1 to 500 characters)'),
  body('choices.*.is_correct').isBoolean({ strict: true }).withMessage('each choice must include boolean is_correct'),
];

module.exports = {
  listQuestionSetsRules,
  questionSetIdRules,
  createQuestionSetRules,
  updateQuestionSetRules,
  createQuestionRules,
};
