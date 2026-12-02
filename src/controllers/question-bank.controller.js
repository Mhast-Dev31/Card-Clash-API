const { matchedData } = require('express-validator');
const questionBankService = require('../services/question-bank.service');

async function listQuestionSets(req, res) {
  const query = matchedData(req, { locations: ['query'] });
  const result = await questionBankService.listQuestionSets(query);
  res.status(200).json(result);
}

async function listQuestions(req, res) {
  const { id } = matchedData(req, { locations: ['params'] });
  const data = await questionBankService.listQuestions(id);
  res.status(200).json({ data });
}

async function uploadCover(req, res) {
  const { id } = matchedData(req, { locations: ['params'] });
  const questionSet = await questionBankService.attachCover(id, req.file);
  res.status(200).json({ question_set: questionSet });
}

module.exports = { listQuestionSets, listQuestions, uploadCover };
