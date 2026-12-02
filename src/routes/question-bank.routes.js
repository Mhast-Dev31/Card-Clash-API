const { Router } = require('express');
const validate = require('../middlewares/validate');
const requireUser = require('../middlewares/require-user');
const uploadCover = require('../middlewares/upload-cover');
const controller = require('../controllers/question-bank.controller');
const { listQuestionSetsRules, questionSetIdRules } = require('../validators/question-bank.validator');

const router = Router();

router.get('/', listQuestionSetsRules, validate, controller.listQuestionSets);
router.get('/:id/questions', questionSetIdRules, validate, controller.listQuestions);
router.post('/:id/cover', requireUser('HOST', 'ADMIN'), questionSetIdRules, validate, uploadCover, controller.uploadCover);

module.exports = router;
