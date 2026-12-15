const { matchedData } = require('express-validator');
const questionBankService = require('../services/question-bank.service');

async function listQuestionSets(req, res) {
  const query = matchedData(req, { locations: ['query'] });
  const result = await questionBankService.listQuestionSets(query);
  res.status(200).json(result);
}

async function getQuestionSet(req, res) {
  const { id } = matchedData(req, { locations: ['params'] });
  const questionSet = await questionBankService.getQuestionSet(id);
  res.status(200).json({ question_set: questionSet });
}

async function createQuestionSet(req, res) {
  const payload = matchedData(req, { locations: ['body'] });
  const questionSet = await questionBankService.createQuestionSet(payload);
  res.status(201).json({ question_set: questionSet });
}

async function updateQuestionSet(req, res) {
  const { id } = matchedData(req, { locations: ['params'] });
  const payload = matchedData(req, { locations: ['body'] });
  const questionSet = await questionBankService.updateQuestionSet(id, payload);
  res.status(200).json({ question_set: questionSet });
}

async function deleteQuestionSet(req, res) {
  const { id } = matchedData(req, { locations: ['params'] });
  await questionBankService.deleteQuestionSet(id);
  res.status(204).send();
}

async function listQuestions(req, res) {
  const { id } = matchedData(req, { locations: ['params'] });
  const data = await questionBankService.listQuestions(id);
  res.status(200).json({ data });
}

async function createQuestion(req, res) {
  const { id } = matchedData(req, { locations: ['params'] });
  const payload = matchedData(req, { locations: ['body'] });
  const question = await questionBankService.createQuestion(id, payload);
  res.status(201).json({ question });
}

async function uploadCover(req, res) {
  const { id } = matchedData(req, { locations: ['params'] });
  const questionSet = await questionBankService.attachCover(id, req.file);
  res.status(200).json({ question_set: questionSet });
}

module.exports = {
  listQuestionSets,
  getQuestionSet,
  createQuestionSet,
  updateQuestionSet,
  deleteQuestionSet,
  listQuestions,
  createQuestion,
  uploadCover,
};
