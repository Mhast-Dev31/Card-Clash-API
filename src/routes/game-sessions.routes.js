const { Router } = require('express');
const validate = require('../middlewares/validate');
const requireUser = require('../middlewares/require-user');
const controller = require('../controllers/game-sessions.controller');
const {
  sessionIdRules,
  createSessionRules,
  joinSessionRules,
  submitAnswerRules,
} = require('../validators/game-sessions.validator');

const router = Router();

router.post('/', requireUser(), createSessionRules, validate, controller.createSession);
router.get('/:id', requireUser(), sessionIdRules, validate, controller.getSession);
router.post('/:id/players', requireUser(), joinSessionRules, validate, controller.addPlayer);
router.post('/:id/start', requireUser(), sessionIdRules, validate, controller.startSession);
router.post('/:id/answers', requireUser(), submitAnswerRules, validate, controller.submitAnswer);
router.post('/:id/finish', requireUser(), sessionIdRules, validate, controller.finishSession);

module.exports = router;
