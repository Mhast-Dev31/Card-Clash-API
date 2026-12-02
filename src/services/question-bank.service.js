const fs = require('fs');
const path = require('path');
const questionBankRepository = require('../repositories/question-bank.repository');
const { toOffset, envelope } = require('../utils/paginate');
const { notFound } = require('../errors/app-error');

const COVERS_DIR = path.resolve(__dirname, '..', '..', 'uploads', 'covers');

function removeUploadedFile(filePath) {
  if (!filePath) return;
  try {
    fs.unlinkSync(filePath);
  } catch {
    // Ignore already removed files during cleanup.
  }
}

async function listQuestionSets({ page = 1, limit = 10, sort = 'id', order = 'asc', subject, grade_level } = {}) {
  const { offset } = toOffset({ page, limit });
  const { rows, total } = await questionBankRepository.findQuestionSets({
    limit,
    offset,
    sort,
    order,
    subject,
    grade_level,
  });
  return envelope(rows, total, { page, limit });
}

async function listQuestions(questionSetId) {
  const set = await questionBankRepository.findQuestionSetById(questionSetId);
  if (!set) {
    throw notFound('QUESTION_SET_NOT_FOUND', 'Question set was not found.');
  }
  return questionBankRepository.findQuestionsBySetId(questionSetId);
}

async function attachCover(questionSetId, file) {
  const set = await questionBankRepository.findQuestionSetById(questionSetId);
  if (!set) {
    removeUploadedFile(file && file.path);
    throw notFound('QUESTION_SET_NOT_FOUND', 'Question set was not found.');
  }

  const coverUrl = `/uploads/covers/${file.filename}`;
  const updated = await questionBankRepository.updateCoverUrl(questionSetId, coverUrl);

  if (set.cover_url && set.cover_url.startsWith('/uploads/covers/')) {
    const oldFile = path.join(COVERS_DIR, path.basename(set.cover_url));
    if (oldFile !== file.path) removeUploadedFile(oldFile);
  }

  return updated;
}

module.exports = { listQuestionSets, listQuestions, attachCover };
