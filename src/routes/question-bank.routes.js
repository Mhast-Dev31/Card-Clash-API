const { Router } = require('express');
const validate = require('../middlewares/validate');
const requireUser = require('../middlewares/require-user');
const uploadCover = require('../middlewares/upload-cover');
const controller = require('../controllers/question-bank.controller');
const {
  listQuestionSetsRules,
  questionSetIdRules,
  createQuestionSetRules,
  updateQuestionSetRules,
  createQuestionRules,
} = require('../validators/question-bank.validator');

const router = Router();

router.get('/', listQuestionSetsRules, validate, controller.listQuestionSets);
router.post('/', requireUser('HOST', 'ADMIN'), createQuestionSetRules, validate, controller.createQuestionSet);
router.get('/:id', questionSetIdRules, validate, controller.getQuestionSet);
router.patch('/:id', requireUser('HOST', 'ADMIN'), updateQuestionSetRules, validate, controller.updateQuestionSet);
router.delete('/:id', requireUser('HOST', 'ADMIN'), questionSetIdRules, validate, controller.deleteQuestionSet);
router.get('/:id/questions', questionSetIdRules, validate, controller.listQuestions);
router.post('/:id/questions', requireUser('HOST', 'ADMIN'), createQuestionRules, validate, controller.createQuestion);
router.post('/:id/cover', requireUser('HOST', 'ADMIN'), questionSetIdRules, validate, uploadCover, controller.uploadCover);

module.exports = router;
