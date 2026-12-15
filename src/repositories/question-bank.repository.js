const { QueryTypes } = require('sequelize');
const { sequelize } = require('../models');

const SORT_COLUMNS = {
  id: 'id',
  title: 'title',
  subject: 'subject',
  grade_level: 'grade_level',
};

const SET_COLUMNS = 'id, title, description, subject, grade_level, cover_url';

async function findQuestionSets({ limit, offset, sort = 'id', order = 'asc', subject, grade_level, search }) {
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
  if (search) {
    clauses.push('(title ILIKE :search OR subject ILIKE :search)');
    replacements.search = `%${search}%`;
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';

  const [rows, countRows] = await Promise.all([
    sequelize.query(
      `SELECT ${SET_COLUMNS}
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

async function findQuestionSetById(id, { transaction } = {}) {
  const [row] = await sequelize.query(
    `SELECT ${SET_COLUMNS} FROM question_sets WHERE id = :id LIMIT 1`,
    { replacements: { id }, type: QueryTypes.SELECT, transaction }
  );
  return row || null;
}

async function insertQuestionSet({ title, description = null, subject, grade_level }) {
  const [row] = await sequelize.query(
    `INSERT INTO question_sets (title, description, subject, grade_level)
     VALUES (:title, :description, :subject, :grade_level)
     RETURNING ${SET_COLUMNS}`,
    {
      replacements: { title, description, subject, grade_level },
      type: QueryTypes.SELECT,
    }
  );
  return row;
}

async function updateQuestionSet(id, fields) {
  const updates = [];
  const replacements = { id };
  for (const key of ['title', 'description', 'subject', 'grade_level']) {
    if (fields[key] !== undefined) {
      updates.push(`${key} = :${key}`);
      replacements[key] = fields[key];
    }
  }
  const [row] = await sequelize.query(
    `UPDATE question_sets
        SET ${updates.join(', ')}
      WHERE id = :id
      RETURNING ${SET_COLUMNS}`,
    { replacements, type: QueryTypes.SELECT }
  );
  return row || null;
}

async function countGameSessionsForSet(questionSetId, { transaction } = {}) {
  const [row] = await sequelize.query(
    'SELECT COUNT(*)::int AS total FROM game_sessions WHERE question_set_id = :questionSetId',
    { replacements: { questionSetId }, type: QueryTypes.SELECT, transaction }
  );
  return row.total;
}

async function deleteQuestionSetTree(questionSetId, { transaction } = {}) {
  await sequelize.query(
    `DELETE FROM question_cards
      WHERE question_id IN (SELECT id FROM questions WHERE question_set_id = :questionSetId)`,
    { replacements: { questionSetId }, type: QueryTypes.DELETE, transaction }
  );
  await sequelize.query(
    'DELETE FROM questions WHERE question_set_id = :questionSetId',
    { replacements: { questionSetId }, type: QueryTypes.DELETE, transaction }
  );
  await sequelize.query(
    'DELETE FROM question_sets WHERE id = :questionSetId',
    { replacements: { questionSetId }, type: QueryTypes.DELETE, transaction }
  );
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

async function insertQuestionWithChoices(
  { questionSetId, text, type, timeLimitSec, difficulty, choices, teamPoints, soloPoints },
  { transaction } = {}
) {
  const [question] = await sequelize.query(
    `INSERT INTO questions (question_set_id, text, type, time_limit_sec, difficulty)
     VALUES (:questionSetId, :text, :type, :timeLimitSec, :difficulty)
     RETURNING id, question_set_id, text, type, time_limit_sec, difficulty`,
    {
      replacements: { questionSetId, text, type, timeLimitSec, difficulty },
      type: QueryTypes.SELECT,
      transaction,
    }
  );

  const insertedChoices = [];
  for (let i = 0; i < choices.length; i += 1) {
    const [choice] = await sequelize.query(
      `INSERT INTO choices (question_id, choice_index, choice_text, is_correct)
       VALUES (:questionId, :choiceIndex, :choiceText, :isCorrect)
       RETURNING id, choice_index, choice_text, is_correct`,
      {
        replacements: {
          questionId: question.id,
          choiceIndex: i + 1,
          choiceText: choices[i].choice_text,
          isCorrect: choices[i].is_correct,
        },
        type: QueryTypes.SELECT,
        transaction,
      }
    );
    insertedChoices.push(choice);
  }

  await sequelize.query(
    `INSERT INTO question_cards (question_id, difficulty, team_points, solo_points)
     VALUES (:questionId, :difficulty, :teamPoints, :soloPoints)`,
    {
      replacements: { questionId: question.id, difficulty, teamPoints, soloPoints },
      type: QueryTypes.INSERT,
      transaction,
    }
  );

  return { ...question, choices: insertedChoices };
}

async function updateCoverUrl(id, coverUrl) {
  const [row] = await sequelize.query(
    `UPDATE question_sets
        SET cover_url = :coverUrl
      WHERE id = :id
      RETURNING ${SET_COLUMNS}`,
    { replacements: { id, coverUrl }, type: QueryTypes.SELECT }
  );
  return row || null;
}

module.exports = {
  findQuestionSets,
  findQuestionSetById,
  insertQuestionSet,
  updateQuestionSet,
  countGameSessionsForSet,
  deleteQuestionSetTree,
  findQuestionsBySetId,
  insertQuestionWithChoices,
  updateCoverUrl,
};
