const crypto = require('crypto');
const { sequelize } = require('../models');
const questionBankRepository = require('../repositories/question-bank.repository');
const gameSessionsRepository = require('../repositories/game-sessions.repository');
const { badRequest, conflict, forbidden, notFound } = require('../errors/app-error');

const DEFAULT_POINTS = {
  EASY: { SOLO: 150, TEAM: 100 },
  MEDIUM: { SOLO: 300, TEAM: 200 },
  HARD: { SOLO: 450, TEAM: 300 },
};

const COLOR_BY_DIFFICULTY = {
  EASY: 'GREEN',
  MEDIUM: 'YELLOW',
  HARD: 'RED',
};

function pointsForQuestion(mode, questionRow) {
  const normalizedMode = mode === 'TEAM' ? 'TEAM' : 'SOLO';
  if (normalizedMode === 'TEAM' && Number.isInteger(questionRow.team_points)) {
    return questionRow.team_points;
  }
  if (normalizedMode === 'SOLO' && Number.isInteger(questionRow.solo_points)) {
    return questionRow.solo_points;
  }
  const tier = DEFAULT_POINTS[String(questionRow.difficulty || 'EASY').toUpperCase()] || DEFAULT_POINTS.EASY;
  return tier[normalizedMode];
}

async function createSession({ question_set_id, mode = 'SOLO' }) {
  const questionSet = await questionBankRepository.findQuestionSetById(question_set_id);
  if (!questionSet) {
    throw notFound('QUESTION_SET_NOT_FOUND', 'Question set was not found.');
  }

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const joinCode = crypto.randomInt(100000, 1000000).toString();
    try {
      return await gameSessionsRepository.insertSession({
        joinCode,
        questionSetId: question_set_id,
        mode,
      });
    } catch (error) {
      const constraint = error.parent && error.parent.constraint;
      if (constraint === 'uq_game_sessions_join_code' && attempt < 2) continue;
      throw error;
    }
  }
}

async function getSession(sessionId) {
  const session = await gameSessionsRepository.findSessionById(sessionId);
  if (!session) {
    throw notFound('SESSION_NOT_FOUND', 'Game session was not found.');
  }
  const [players, participants] = await Promise.all([
    gameSessionsRepository.findSessionPlayers(sessionId),
    gameSessionsRepository.findSessionParticipants(sessionId),
  ]);
  return { session, players, participants };
}

async function addPlayer(sessionId, userId, nickname) {
  return sequelize.transaction(async (transaction) => {
    const session = await gameSessionsRepository.findSessionById(sessionId, { transaction, lock: true });
    if (!session) throw notFound('SESSION_NOT_FOUND', 'Game session was not found.');
    if (session.status !== 'LOBBY') {
      throw conflict('SESSION_NOT_OPEN', 'Players can join only while the session is in the lobby.');
    }

    const existingSeat = await gameSessionsRepository.findSeatBySessionAndUser(sessionId, userId, { transaction });
    if (existingSeat) {
      throw conflict('ALREADY_JOINED', 'You have already joined this game session.');
    }

    const takenNickname = await gameSessionsRepository.findPlayerBySessionAndNickname(sessionId, nickname, { transaction });
    if (takenNickname) {
      throw conflict('NICKNAME_TAKEN', 'That nickname is already used in this game.');
    }

    const seatNumber = (await gameSessionsRepository.countSeats(sessionId, { transaction })) + 1;
    await gameSessionsRepository.insertSeat({ sessionId, userId, nickname, seatNumber }, { transaction });
    const player = await gameSessionsRepository.insertPlayer(
      { sessionId, nickname, token: crypto.randomUUID() },
      { transaction }
    );

    return { ...player, seat_number: seatNumber };
  });
}

async function ensureQuestionCards(questionSetId, transaction) {
  const rows = await gameSessionsRepository.findQuestionCardsForSet(questionSetId, { transaction });
  const cards = [];
  for (const row of rows) {
    if (row.question_card_id) {
      cards.push(row);
      continue;
    }
    const difficulty = String(row.difficulty || 'EASY').toUpperCase();
    const defaults = DEFAULT_POINTS[difficulty] || DEFAULT_POINTS.EASY;
    const created = await gameSessionsRepository.insertQuestionCard(
      {
        questionId: row.question_id,
        difficulty,
        teamPoints: defaults.TEAM,
        soloPoints: defaults.SOLO,
      },
      { transaction }
    );
    cards.push({
      question_id: row.question_id,
      difficulty,
      question_card_id: created.id,
      team_points: created.team_points,
      solo_points: created.solo_points,
    });
  }
  return cards;
}

async function startSession(sessionId) {
  return sequelize.transaction(async (transaction) => {
    const session = await gameSessionsRepository.findSessionById(sessionId, { transaction, lock: true });
    if (!session) throw notFound('SESSION_NOT_FOUND', 'Game session was not found.');
    if (session.status !== 'LOBBY') {
      throw conflict('SESSION_NOT_OPEN', 'Only a lobby session can be started.');
    }

    const players = await gameSessionsRepository.findSessionPlayers(sessionId, { transaction });
    if (!players.length) {
      throw badRequest('NO_PLAYERS', 'Add at least one player before starting the game.');
    }

    const questionCards = await ensureQuestionCards(session.question_set_id, transaction);
    const participants = [];

    for (const player of players) {
      const participant = await gameSessionsRepository.insertParticipant(
        { sessionId, type: 'SOLO', name: player.nickname },
        { transaction }
      );
      await gameSessionsRepository.insertParticipantMember(participant.id, player.id, { transaction });
      const deck = await gameSessionsRepository.insertDeck(participant.id, { transaction });

      for (let idx = 0; idx < questionCards.length; idx += 1) {
        const qCard = questionCards[idx];
        const color = COLOR_BY_DIFFICULTY[String(qCard.difficulty).toUpperCase()] || 'GREEN';
        await gameSessionsRepository.insertCard(
          { deckId: deck.id, color, position: idx + 1, questionCardId: qCard.question_card_id },
          { transaction }
        );
      }
      participants.push(participant);
    }

    await gameSessionsRepository.markPlayersPlaying(sessionId, { transaction });
    const activeSession = await gameSessionsRepository.markSessionActive(sessionId, { transaction });
    return { session: activeSession, participants };
  });
}

async function submitAnswer(sessionId, userId, { question_id, choice_id }) {
  return sequelize.transaction(async (transaction) => {
    const session = await gameSessionsRepository.findSessionById(sessionId, { transaction, lock: true });
    if (!session) throw notFound('SESSION_NOT_FOUND', 'Game session was not found.');
    if (session.status !== 'ACTIVE') {
      throw conflict('SESSION_NOT_ACTIVE', 'Answers can be submitted only while the session is active.');
    }

    const caller = await gameSessionsRepository.findCallerParticipant(sessionId, userId, { transaction });
    if (!caller) {
      throw forbidden('You must join this game session before submitting answers.');
    }
    if (caller.participant_status === 'ELIMINATED' || caller.hp <= 0) {
      throw conflict('PARTICIPANT_ELIMINATED', 'Eliminated participants cannot submit answers.');
    }

    const questionChoice = await gameSessionsRepository.findSessionQuestionAndChoice(
      session.question_set_id,
      question_id,
      choice_id,
      { transaction }
    );
    if (!questionChoice) {
      throw notFound('QUESTION_OR_CHOICE_NOT_FOUND', 'Question or choice was not found in this session.');
    }

    const card = await gameSessionsRepository.findParticipantCardForQuestion(
      caller.participant_id,
      question_id,
      { transaction }
    );
    if (!card) {
      throw notFound('CARD_NOT_FOUND', 'No deck card exists for that question.');
    }

    const alreadyAnswered = await gameSessionsRepository.findAnswerByCardAndParticipant(
      card.card_id,
      caller.participant_id,
      { transaction }
    );
    if (alreadyAnswered) {
      throw conflict('ALREADY_ANSWERED', 'You have already answered this question.');
    }

    const correct = Boolean(questionChoice.is_correct);
    const pointsEarned = correct ? pointsForQuestion(session.mode, questionChoice) : 0;
    const hpChange = correct ? 0 : -2;
    const nextScore = caller.score + pointsEarned;
    const nextHp = Math.max(0, caller.hp + hpChange);
    const nextStatus = nextHp === 0 ? 'ELIMINATED' : 'ACTIVE';

    const answer = await gameSessionsRepository.insertAnswer(
      {
        sessionId,
        cardId: card.card_id,
        participantId: caller.participant_id,
        playerId: caller.player_id,
        selectedChoice: questionChoice.choice_index,
        correct,
        pointsEarned,
        hpChange,
      },
      { transaction }
    );
    await gameSessionsRepository.markCardUsed(card.card_id, { transaction });
    await gameSessionsRepository.updateParticipantScoreAndHp(
      caller.participant_id,
      { score: nextScore, hp: nextHp, status: nextStatus },
      { transaction }
    );
    await gameSessionsRepository.updateSeatScore(sessionId, userId, nextScore, { transaction });

    return {
      answer,
      participant: { id: caller.participant_id, score: nextScore, hp: nextHp, status: nextStatus },
    };
  });
}

async function finishSession(sessionId) {
  return sequelize.transaction(async (transaction) => {
    const session = await gameSessionsRepository.findSessionById(sessionId, { transaction, lock: true });
    if (!session) throw notFound('SESSION_NOT_FOUND', 'Game session was not found.');
    if (session.status !== 'ACTIVE') {
      throw conflict('SESSION_NOT_ACTIVE', 'Only an active session can be finished.');
    }

    const summaries = await gameSessionsRepository.findParticipantSummaries(sessionId, { transaction });
    if (!summaries.length) {
      throw badRequest('NO_PLAYERS', 'Add at least one player before finishing the game.');
    }

    const results = [];
    for (const item of summaries) {
      const result = await gameSessionsRepository.insertGameResult(
        {
          sessionId,
          participantId: item.participant_id,
          finalScore: item.final_score,
          finalHp: item.final_hp,
          correctAnswers: item.correct_answers,
          wrongAnswers: item.wrong_answers,
          powerCardsUsed: item.power_cards_used,
          revivalsUsed: item.revivals_used,
          comebackPoints: item.comeback_points,
          finalStatus: item.has_left ? 'INCOMPLETE' : 'COMPLETED',
        },
        { transaction }
      );
      results.push(result);
    }

    const closedSession = await gameSessionsRepository.finalizeSessionRecords(sessionId, { transaction });
    return { session: closedSession, results };
  });
}

module.exports = {
  createSession,
  getSession,
  addPlayer,
  startSession,
  submitAnswer,
  finishSession,
  pointsForQuestion,
};
