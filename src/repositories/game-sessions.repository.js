const { QueryTypes } = require('sequelize');
const { sequelize } = require('../models');

async function insertSession({ joinCode, questionSetId, mode }) {
  const [row] = await sequelize.query(
    `INSERT INTO game_sessions (join_code, question_set_id, mode, status)
     VALUES (:joinCode, :questionSetId, :mode, 'LOBBY')
     RETURNING id, join_code, question_set_id, mode, status, started_at, ended_at`,
    { replacements: { joinCode, questionSetId, mode }, type: QueryTypes.SELECT }
  );
  return row;
}

async function findSessionById(id, { transaction, lock = false } = {}) {
  const clause = lock ? 'FOR UPDATE' : '';
  const [row] = await sequelize.query(
    `SELECT id, join_code, question_set_id, mode, status, started_at, ended_at
       FROM game_sessions
      WHERE id = :id
      ${clause}`,
    { replacements: { id }, type: QueryTypes.SELECT, transaction }
  );
  return row || null;
}

async function findSessionPlayers(sessionId, { transaction } = {}) {
  return sequelize.query(
    `SELECT p.id, p.session_id, p.nickname, p.status, s.seat_number, s.score, s.user_id
       FROM players p
       LEFT JOIN seat s ON s.game = p.session_id AND s.nickname = p.nickname
      WHERE p.session_id = :sessionId
      ORDER BY COALESCE(s.seat_number, p.id), p.id`,
    { replacements: { sessionId }, type: QueryTypes.SELECT, transaction }
  );
}

async function findSessionParticipants(sessionId, { transaction } = {}) {
  return sequelize.query(
    `SELECT id, session_id, type, name, score, hp, revival_count, status
       FROM participants
      WHERE session_id = :sessionId
      ORDER BY id`,
    { replacements: { sessionId }, type: QueryTypes.SELECT, transaction }
  );
}

async function countSeats(sessionId, { transaction } = {}) {
  const [row] = await sequelize.query(
    'SELECT COUNT(*)::int AS total FROM seat WHERE game = :sessionId',
    { replacements: { sessionId }, type: QueryTypes.SELECT, transaction }
  );
  return row.total;
}

async function findSeatBySessionAndUser(sessionId, userId, { transaction } = {}) {
  const [row] = await sequelize.query(
    'SELECT id, game, user_id, nickname, score, seat_number FROM seat WHERE game = :sessionId AND user_id = :userId LIMIT 1',
    { replacements: { sessionId, userId }, type: QueryTypes.SELECT, transaction }
  );
  return row || null;
}

async function findPlayerBySessionAndNickname(sessionId, nickname, { transaction } = {}) {
  const [row] = await sequelize.query(
    'SELECT id, session_id, nickname, status FROM players WHERE session_id = :sessionId AND nickname = :nickname LIMIT 1',
    { replacements: { sessionId, nickname }, type: QueryTypes.SELECT, transaction }
  );
  return row || null;
}

async function insertSeat({ sessionId, userId, nickname, seatNumber }, { transaction } = {}) {
  const [row] = await sequelize.query(
    `INSERT INTO seat (game, user_id, nickname, score, seat_number)
     VALUES (:sessionId, :userId, :nickname, 0, :seatNumber)
     RETURNING id, game, user_id, nickname, score, seat_number`,
    { replacements: { sessionId, userId, nickname, seatNumber }, type: QueryTypes.SELECT, transaction }
  );
  return row;
}

async function insertPlayer({ sessionId, nickname, token }, { transaction } = {}) {
  const [row] = await sequelize.query(
    `INSERT INTO players (session_id, nickname, token, status)
     VALUES (:sessionId, :nickname, :token, 'READY')
     RETURNING id, session_id, nickname, status`,
    { replacements: { sessionId, nickname, token }, type: QueryTypes.SELECT, transaction }
  );
  return row;
}

async function findQuestionCardsForSet(questionSetId, { transaction } = {}) {
  return sequelize.query(
    `SELECT q.id AS question_id, q.difficulty,
            qc.id AS question_card_id, qc.team_points, qc.solo_points
       FROM questions q
       LEFT JOIN question_cards qc ON qc.question_id = q.id
      WHERE q.question_set_id = :questionSetId
      ORDER BY q.id`,
    { replacements: { questionSetId }, type: QueryTypes.SELECT, transaction }
  );
}

async function insertQuestionCard({ questionId, difficulty, teamPoints, soloPoints }, { transaction } = {}) {
  const [row] = await sequelize.query(
    `INSERT INTO question_cards (question_id, difficulty, team_points, solo_points)
     VALUES (:questionId, :difficulty, :teamPoints, :soloPoints)
     RETURNING id, question_id, difficulty, team_points, solo_points`,
    { replacements: { questionId, difficulty, teamPoints, soloPoints }, type: QueryTypes.SELECT, transaction }
  );
  return row;
}

async function insertParticipant({ sessionId, type, name }, { transaction } = {}) {
  const [row] = await sequelize.query(
    `INSERT INTO participants (session_id, type, name, score, hp, revival_count, status)
     VALUES (:sessionId, :type, :name, 0, 10, 0, 'ACTIVE')
     RETURNING id, session_id, type, name, score, hp, revival_count, status`,
    { replacements: { sessionId, type, name }, type: QueryTypes.SELECT, transaction }
  );
  return row;
}

async function insertParticipantMember(participantId, playerId, { transaction } = {}) {
  await sequelize.query(
    'INSERT INTO participant_members (participant_id, player_id) VALUES (:participantId, :playerId)',
    { replacements: { participantId, playerId }, type: QueryTypes.INSERT, transaction }
  );
}

async function insertDeck(participantId, { transaction } = {}) {
  const [row] = await sequelize.query(
    `INSERT INTO decks (participant_id, status)
     VALUES (:participantId, 'ACTIVE')
     RETURNING id`,
    { replacements: { participantId }, type: QueryTypes.SELECT, transaction }
  );
  return row;
}

async function insertCard({ deckId, color, position, questionCardId }, { transaction } = {}) {
  await sequelize.query(
    `INSERT INTO cards (deck_id, color, card_type, position, status, question_card_id, power_card_id)
     VALUES (:deckId, :color, 'QUESTION', :position, 'AVAILABLE', :questionCardId, NULL)`,
    { replacements: { deckId, color, position, questionCardId }, type: QueryTypes.INSERT, transaction }
  );
}

async function markPlayersPlaying(sessionId, { transaction } = {}) {
  await sequelize.query(
    "UPDATE players SET status = 'PLAYING' WHERE session_id = :sessionId AND status = 'READY'",
    { replacements: { sessionId }, type: QueryTypes.UPDATE, transaction }
  );
}

async function markSessionActive(sessionId, { transaction } = {}) {
  const [row] = await sequelize.query(
    `UPDATE game_sessions
        SET status = 'ACTIVE', started_at = NOW()
      WHERE id = :sessionId
      RETURNING id, join_code, question_set_id, mode, status, started_at, ended_at`,
    { replacements: { sessionId }, type: QueryTypes.SELECT, transaction }
  );
  return row;
}

async function findCallerParticipant(sessionId, userId, { transaction } = {}) {
  const [row] = await sequelize.query(
    `SELECT pt.id AS participant_id, pt.score, pt.hp, pt.status AS participant_status,
            p.id AS player_id, p.status AS player_status, s.id AS seat_id
       FROM seat s
       JOIN players p ON p.session_id = s.game AND p.nickname = s.nickname
       JOIN participant_members pm ON pm.player_id = p.id
       JOIN participants pt ON pt.id = pm.participant_id AND pt.session_id = s.game
      WHERE s.game = :sessionId
        AND s.user_id = :userId
      LIMIT 1`,
    { replacements: { sessionId, userId }, type: QueryTypes.SELECT, transaction }
  );
  return row || null;
}

async function findSessionQuestionAndChoice(questionSetId, questionId, choiceId, { transaction } = {}) {
  const [row] = await sequelize.query(
    `SELECT q.id AS question_id, q.difficulty,
            c.id AS choice_id, c.choice_index, c.is_correct,
            qc.id AS question_card_id, qc.team_points, qc.solo_points
       FROM questions q
       JOIN choices c ON c.question_id = q.id AND c.id = :choiceId
       LEFT JOIN question_cards qc ON qc.question_id = q.id
      WHERE q.id = :questionId
        AND q.question_set_id = :questionSetId
      LIMIT 1`,
    { replacements: { questionSetId, questionId, choiceId }, type: QueryTypes.SELECT, transaction }
  );
  return row || null;
}

async function findParticipantCardForQuestion(participantId, questionId, { transaction } = {}) {
  const [row] = await sequelize.query(
    `SELECT ca.id AS card_id, ca.status
       FROM cards ca
       JOIN decks d ON d.id = ca.deck_id
       JOIN question_cards qc ON qc.id = ca.question_card_id
      WHERE d.participant_id = :participantId
        AND qc.question_id = :questionId
      LIMIT 1`,
    { replacements: { participantId, questionId }, type: QueryTypes.SELECT, transaction }
  );
  return row || null;
}

async function findAnswerByCardAndParticipant(cardId, participantId, { transaction } = {}) {
  const [row] = await sequelize.query(
    'SELECT id FROM answers WHERE card_id = :cardId AND participant_id = :participantId LIMIT 1',
    { replacements: { cardId, participantId }, type: QueryTypes.SELECT, transaction }
  );
  return row || null;
}

async function insertAnswer(
  { sessionId, cardId, participantId, playerId, selectedChoice, correct, pointsEarned, hpChange },
  { transaction } = {}
) {
  const [row] = await sequelize.query(
    `INSERT INTO answers
       (session_id, card_id, participant_id, player_id, selected_choice, correct, points_earned, hp_change)
     VALUES
       (:sessionId, :cardId, :participantId, :playerId, :selectedChoice, :correct, :pointsEarned, :hpChange)
     RETURNING id, session_id, card_id, participant_id, player_id, selected_choice, correct, points_earned, hp_change, answered_at`,
    {
      replacements: {
        sessionId,
        cardId,
        participantId,
        playerId,
        selectedChoice,
        correct,
        pointsEarned,
        hpChange,
      },
      type: QueryTypes.SELECT,
      transaction,
    }
  );
  return row;
}

async function markCardUsed(cardId, { transaction } = {}) {
  await sequelize.query("UPDATE cards SET status = 'USED' WHERE id = :cardId", {
    replacements: { cardId },
    type: QueryTypes.UPDATE,
    transaction,
  });
}

async function updateParticipantScoreAndHp(participantId, { score, hp, status }, { transaction } = {}) {
  await sequelize.query(
    'UPDATE participants SET score = :score, hp = :hp, status = :status WHERE id = :participantId',
    { replacements: { participantId, score, hp, status }, type: QueryTypes.UPDATE, transaction }
  );
}

async function updateSeatScore(sessionId, userId, score, { transaction } = {}) {
  await sequelize.query(
    'UPDATE seat SET score = :score WHERE game = :sessionId AND user_id = :userId',
    { replacements: { sessionId, userId, score }, type: QueryTypes.UPDATE, transaction }
  );
}

async function findParticipantSummaries(sessionId, { transaction } = {}) {
  return sequelize.query(
    `SELECT pt.id AS participant_id,
            pt.name,
            pt.score AS final_score,
            pt.hp AS final_hp,
            pt.revival_count AS revivals_used,
            pt.status AS participant_status,
            COALESCE(ans.correct_answers, 0)::int AS correct_answers,
            COALESCE(ans.wrong_answers, 0)::int AS wrong_answers,
            COALESCE(pwr.power_cards_used, 0)::int AS power_cards_used,
            COALESCE(cmb.comeback_points, 0)::int AS comeback_points,
            BOOL_OR(p.status = 'LEFT') AS has_left
       FROM participants pt
       JOIN participant_members pm ON pm.participant_id = pt.id
       JOIN players p ON p.id = pm.player_id
       LEFT JOIN (
         SELECT participant_id,
                COUNT(*) FILTER (WHERE correct) AS correct_answers,
                COUNT(*) FILTER (WHERE NOT correct) AS wrong_answers
           FROM answers
          WHERE session_id = :sessionId
          GROUP BY participant_id
       ) ans ON ans.participant_id = pt.id
       LEFT JOIN (
         SELECT participant_id, COUNT(*) AS power_cards_used
           FROM participant_power_cards
          WHERE status = 'USED'
          GROUP BY participant_id
       ) pwr ON pwr.participant_id = pt.id
       LEFT JOIN (
         SELECT participant_id, SUM(points_recovered) AS comeback_points
           FROM comeback_challenges
          WHERE status = 'COMPLETED'
          GROUP BY participant_id
       ) cmb ON cmb.participant_id = pt.id
      WHERE pt.session_id = :sessionId
      GROUP BY pt.id, ans.correct_answers, ans.wrong_answers, pwr.power_cards_used, cmb.comeback_points
      ORDER BY pt.id`,
    { replacements: { sessionId }, type: QueryTypes.SELECT, transaction }
  );
}

async function insertGameResult(
  {
    sessionId,
    participantId,
    finalScore,
    finalHp,
    correctAnswers,
    wrongAnswers,
    powerCardsUsed,
    revivalsUsed,
    comebackPoints,
    finalStatus,
  },
  { transaction } = {}
) {
  const [row] = await sequelize.query(
    `INSERT INTO game_results
       (session_id, participant_id, final_score, final_hp, correct_answers, wrong_answers,
        power_cards_used, revivals_used, comeback_points, final_status)
     VALUES
       (:sessionId, :participantId, :finalScore, :finalHp, :correctAnswers, :wrongAnswers,
        :powerCardsUsed, :revivalsUsed, :comebackPoints, :finalStatus)
     RETURNING id, session_id, participant_id, final_score, final_hp, correct_answers, wrong_answers,
               power_cards_used, revivals_used, comeback_points, final_status`,
    {
      replacements: {
        sessionId,
        participantId,
        finalScore,
        finalHp,
        correctAnswers,
        wrongAnswers,
        powerCardsUsed,
        revivalsUsed,
        comebackPoints,
        finalStatus,
      },
      type: QueryTypes.SELECT,
      transaction,
    }
  );
  return row;
}

async function finalizeSessionRecords(sessionId, { transaction } = {}) {
  await sequelize.query(
    `UPDATE seat s
        SET score = pt.score
       FROM players p
       JOIN participant_members pm ON pm.player_id = p.id
       JOIN participants pt ON pt.id = pm.participant_id
      WHERE s.game = :sessionId
        AND p.session_id = :sessionId
        AND s.nickname = p.nickname`,
    { replacements: { sessionId }, type: QueryTypes.UPDATE, transaction }
  );

  await sequelize.query(
    "UPDATE players SET status = 'COMPLETED' WHERE session_id = :sessionId AND status <> 'LEFT'",
    { replacements: { sessionId }, type: QueryTypes.UPDATE, transaction }
  );

  await sequelize.query(
    `UPDATE participants
        SET status = CASE WHEN hp > 0 THEN 'FINISHED' ELSE 'ELIMINATED' END
      WHERE session_id = :sessionId`,
    { replacements: { sessionId }, type: QueryTypes.UPDATE, transaction }
  );

  await sequelize.query(
    `UPDATE decks d
        SET status = 'COMPLETED'
       FROM participants pt
      WHERE d.participant_id = pt.id
        AND pt.session_id = :sessionId`,
    { replacements: { sessionId }, type: QueryTypes.UPDATE, transaction }
  );

  const [closed] = await sequelize.query(
    `UPDATE game_sessions
        SET status = 'CLOSED', ended_at = NOW()
      WHERE id = :sessionId
      RETURNING id, join_code, question_set_id, mode, status, started_at, ended_at`,
    { replacements: { sessionId }, type: QueryTypes.SELECT, transaction }
  );
  return closed;
}

module.exports = {
  insertSession,
  findSessionById,
  findSessionPlayers,
  findSessionParticipants,
  countSeats,
  findSeatBySessionAndUser,
  findPlayerBySessionAndNickname,
  insertSeat,
  insertPlayer,
  findQuestionCardsForSet,
  insertQuestionCard,
  insertParticipant,
  insertParticipantMember,
  insertDeck,
  insertCard,
  markPlayersPlaying,
  markSessionActive,
  findCallerParticipant,
  findSessionQuestionAndChoice,
  findParticipantCardForQuestion,
  findAnswerByCardAndParticipant,
  insertAnswer,
  markCardUsed,
  updateParticipantScoreAndHp,
  updateSeatScore,
  findParticipantSummaries,
  insertGameResult,
  finalizeSessionRecords,
};
