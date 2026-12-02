const { matchedData } = require('express-validator');
const gameSessionsService = require('../services/game-sessions.service');

async function createSession(req, res) {
  const payload = matchedData(req, { locations: ['body'] });
  const session = await gameSessionsService.createSession(payload);
  res.status(201).json({ session });
}

async function getSession(req, res) {
  const { id } = matchedData(req, { locations: ['params'] });
  const data = await gameSessionsService.getSession(id);
  res.status(200).json(data);
}

async function addPlayer(req, res) {
  const { id } = matchedData(req, { locations: ['params'] });
  const { nickname } = matchedData(req, { locations: ['body'] });
  const player = await gameSessionsService.addPlayer(id, req.user.user_id, nickname);
  res.status(201).json({ player });
}

async function startSession(req, res) {
  const { id } = matchedData(req, { locations: ['params'] });
  const result = await gameSessionsService.startSession(id);
  res.status(200).json(result);
}

async function submitAnswer(req, res) {
  const { id } = matchedData(req, { locations: ['params'] });
  const payload = matchedData(req, { locations: ['body'] });
  const result = await gameSessionsService.submitAnswer(id, req.user.user_id, payload);
  res.status(201).json(result);
}

async function finishSession(req, res) {
  const { id } = matchedData(req, { locations: ['params'] });
  const result = await gameSessionsService.finishSession(id);
  res.status(200).json(result);
}

module.exports = {
  createSession,
  getSession,
  addPlayer,
  startSession,
  submitAnswer,
  finishSession,
};
