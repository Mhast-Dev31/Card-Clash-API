const fs = require('fs');
const path = require('path');
const { sequelize } = require('../models');
const questionBankRepository = require('../repositories/question-bank.repository');
const { toOffset, envelope } = require('../utils/paginate');
const { DEFAULT_POINTS } = require('../config/scoring');
const { badRequest, conflict, notFound } = require('../errors/app-error');

const COVERS_DIR = path.resolve(__dirname, '..', '..', 'uploads', 'covers');

function removeUploadedFile(filePath) {
  if (!filePath) return;
  try {
    fs.unlinkSync(filePath);
  } catch {
    // Ignore already removed files during cleanup.
  }
}

function removeCoverIfLocal(coverUrl, keepPath = null) {
  if (!coverUrl || !coverUrl.startsWith('/uploads/covers/')) return;
  const target = path.join(COVERS_DIR, path.basename(coverUrl));
  if (target !== keepPath) removeUploadedFile(target);
}

async function listQuestionSets({ page = 1, limit = 10, sort = 'id', order = 'asc', subject, grade_level, search } = {}) {
  const { offset } = toOffset({ page, limit });
  const { rows, total } = await questionBankRepository.findQuestionSets({
    limit,
    offset,
    sort,
    order,
    subject,
    grade_level,
    search,
  });
  return envelope(rows, total, { page, limit });
}

async function getQuestionSet(questionSetId) {
  const set = await questionBankRepository.findQuestionSetById(questionSetId);
  if (!set) {
    throw notFound('QUESTION_SET_NOT_FOUND', 'Question set was not found.');
  }
  return set;
}

async function createQuestionSet({ title, description = null, subject, grade_level }) {
  return questionBankRepository.insertQuestionSet({
    title,
    description,
    subject,
    grade_level,
  });
}

async function updateQuestionSet(questionSetId, fields) {
  const updates = {};
  for (const key of ['title', 'description', 'subject', 'grade_level']) {
    if (fields[key] !== undefined) updates[key] = fields[key];
  }
  if (!Object.keys(updates).length) {
    throw badRequest('NO_FIELDS_TO_UPDATE', 'Provide at least one field to update.');
  }

  const existing = await questionBankRepository.findQuestionSetById(questionSetId);
  if (!existing) {
    throw notFound('QUESTION_SET_NOT_FOUND', 'Question set was not found.');
  }
  return questionBankRepository.updateQuestionSet(questionSetId, updates);
}

async function deleteQuestionSet(questionSetId) {
  const coverUrl = await sequelize.transaction(async (transaction) => {
    const existing = await questionBankRepository.findQuestionSetById(questionSetId, { transaction });
    if (!existing) {
      throw notFound('QUESTION_SET_NOT_FOUND', 'Question set was not found.');
    }

    const sessionCount = await questionBankRepository.countGameSessionsForSet(questionSetId, { transaction });
    if (sessionCount > 0) {
      throw conflict('QUESTION_SET_IN_USE', 'Question set cannot be deleted because it has been used in a game session.');
    }

    await questionBankRepository.deleteQuestionSetTree(questionSetId, { transaction });
    return existing.cover_url;
  });

  removeCoverIfLocal(coverUrl);
}

async function listQuestions(questionSetId) {
  const set = await questionBankRepository.findQuestionSetById(questionSetId);
  if (!set) {
    throw notFound('QUESTION_SET_NOT_FOUND', 'Question set was not found.');
  }
  return questionBankRepository.findQuestionsBySetId(questionSetId);
}

async function createQuestion(
  questionSetId,
  { text, type = 'MULTIPLE_CHOICE', time_limit_sec = 20, difficulty = 'EASY', choices }
) {
  const correctCount = (choices || []).filter((choice) => choice.is_correct === true).length;
  if (correctCount !== 1) {
    throw badRequest('INVALID_CHOICES', 'Exactly one choice must be marked as correct.');
  }

  const normalizedDifficulty = String(difficulty).toUpperCase();
  const points = DEFAULT_POINTS[normalizedDifficulty] || DEFAULT_POINTS.EASY;

  return sequelize.transaction(async (transaction) => {
    const set = await questionBankRepository.findQuestionSetById(questionSetId, { transaction });
    if (!set) {
      throw notFound('QUESTION_SET_NOT_FOUND', 'Question set was not found.');
    }

    return questionBankRepository.insertQuestionWithChoices(
      {
        questionSetId,
        text,
        type,
        timeLimitSec: time_limit_sec,
        difficulty: normalizedDifficulty,
        choices,
        teamPoints: points.TEAM,
        soloPoints: points.SOLO,
      },
      { transaction }
    );
  });
}

async function attachCover(questionSetId, file) {
  const set = await questionBankRepository.findQuestionSetById(questionSetId);
  if (!set) {
    removeUploadedFile(file && file.path);
    throw notFound('QUESTION_SET_NOT_FOUND', 'Question set was not found.');
  }

  const coverUrl = `/uploads/covers/${file.filename}`;
  const updated = await questionBankRepository.updateCoverUrl(questionSetId, coverUrl);
  removeCoverIfLocal(set.cover_url, file.path);
  return updated;
}

module.exports = {
  listQuestionSets,
  getQuestionSet,
  createQuestionSet,
  updateQuestionSet,
  deleteQuestionSet,
  listQuestions,
  createQuestion,
  attachCover,
};
