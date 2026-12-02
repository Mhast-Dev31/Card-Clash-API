const { QueryTypes } = require('sequelize');
const { sequelize } = require('../models');

const SORT_COLUMNS = {
  id: 'id',
  title: 'title',
  subject: 'subject',
  grade_level: 'grade_level',
};

async function findQuestionSets({ limit, offset, sort = 'id', order = 'asc', subject, grade_level }) {
  const column = SORT_COLUMNS[sort] || 'id';
  const direction = String(order).toLowerCase() === 'desc' ? 'DESC' : 'ASC';

  const clauses = [];
  const replacements = { limit, offset };
  if (subject) {
    clauses.push('LOWER(subject) = LOWER(:subject)');
    replacements.subject = subject;
  }
  if (grade_level) {
    clauses.push('LOWER(grade_level) = LOWER(:grade_level)');
    replacements.grade_level = grade_level;
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';

  const [rows, countRows] = await Promise.all([
    sequelize.query(
      `SELECT id, title, description, subject, grade_level, cover_url
       FROM question_sets
       ${where}
       ORDER BY ${column} ${direction}, id ASC
       LIMIT :limit OFFSET :offset`,
      { replacements, type: QueryTypes.SELECT }
    ),
    sequelize.query(
      `SELECT COUNT(*)::int AS total FROM question_sets ${where}`,
      { replacements, type: QueryTypes.SELECT }
    ),
  ]);

  return { rows, total: countRows[0].total };
}

async function findQuestionSetById(id) {
  const [row] = await sequelize.query(
    'SELECT id, title, description, subject, grade_level, cover_url FROM question_sets WHERE id = :id LIMIT 1',
    { replacements: { id }, type: QueryTypes.SELECT }
  );
  return row || null;
}

async function findQuestionsBySetId(questionSetId) {
  return sequelize.query(
    `SELECT q.id, q.question_set_id, q.text, q.type, q.time_limit_sec, q.difficulty,
            COALESCE(
              json_agg(
                json_build_object('id', c.id, 'choice_index', c.choice_index, 'choice_text', c.choice_text)
                ORDER BY c.choice_index, c.id
              ) FILTER (WHERE c.id IS NOT NULL),
              '[]'
            ) AS choices
       FROM questions q
       LEFT JOIN choices c ON c.question_id = q.id
      WHERE q.question_set_id = :questionSetId
      GROUP BY q.id
      ORDER BY q.id`,
    { replacements: { questionSetId }, type: QueryTypes.SELECT }
  );
}

async function updateCoverUrl(id, coverUrl) {
  const [row] = await sequelize.query(
    `UPDATE question_sets
        SET cover_url = :coverUrl
      WHERE id = :id
      RETURNING id, title, description, subject, grade_level, cover_url`,
    { replacements: { id, coverUrl }, type: QueryTypes.SELECT }
  );
  return row || null;
}

module.exports = { findQuestionSets, findQuestionSetById, findQuestionsBySetId, updateCoverUrl };
