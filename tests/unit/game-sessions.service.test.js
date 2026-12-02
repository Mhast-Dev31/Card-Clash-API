jest.mock('../../src/models', () => ({
  sequelize: {
    transaction: jest.fn(),
  },
}));

jest.mock('../../src/repositories/question-bank.repository', () => ({
  findQuestionSetById: jest.fn(),
}));

jest.mock('../../src/repositories/game-sessions.repository', () => ({
  insertSession: jest.fn(),
  findSessionById: jest.fn(),
  findSessionPlayers: jest.fn(),
  findSessionParticipants: jest.fn(),
  findSeatBySessionAndUser: jest.fn(),
  findPlayerBySessionAndNickname: jest.fn(),
  countSeats: jest.fn(),
  insertSeat: jest.fn(),
  insertPlayer: jest.fn(),
  findCallerParticipant: jest.fn(),
  findSessionQuestionAndChoice: jest.fn(),
  findParticipantCardForQuestion: jest.fn(),
  findAnswerByCardAndParticipant: jest.fn(),
}));

const { sequelize } = require('../../src/models');
const questionBankRepository = require('../../src/repositories/question-bank.repository');
const gameSessionsRepository = require('../../src/repositories/game-sessions.repository');
const gameSessionsService = require('../../src/services/game-sessions.service');

describe('game sessions service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    sequelize.transaction.mockImplementation((fn) => fn({}));
  });

  test('pointsForQuestion uses card points and falls back to difficulty tiers', () => {
    expect(gameSessionsService.pointsForQuestion('SOLO', { solo_points: 220, difficulty: 'EASY' })).toBe(220);
    expect(gameSessionsService.pointsForQuestion('TEAM', { team_points: 180, difficulty: 'HARD' })).toBe(180);
    expect(gameSessionsService.pointsForQuestion('SOLO', { difficulty: 'HARD' })).toBe(450);
    expect(gameSessionsService.pointsForQuestion('TEAM', { difficulty: 'MEDIUM' })).toBe(200);
  });

  test('createSession rejects missing question sets with 404', async () => {
    questionBankRepository.findQuestionSetById.mockResolvedValue(null);
    await expect(gameSessionsService.createSession({ question_set_id: 99 })).rejects.toMatchObject({
      status: 404,
      code: 'QUESTION_SET_NOT_FOUND',
    });
  });

  test('addPlayer rejects already joined accounts and taken nicknames', async () => {
    gameSessionsRepository.findSessionById.mockResolvedValue({ id: 1, status: 'LOBBY' });
    gameSessionsRepository.findSeatBySessionAndUser.mockResolvedValue({ id: 5 });

    await expect(gameSessionsService.addPlayer(1, 2, 'Ace')).rejects.toMatchObject({
      status: 409,
      code: 'ALREADY_JOINED',
    });

    gameSessionsRepository.findSeatBySessionAndUser.mockResolvedValue(null);
    gameSessionsRepository.findPlayerBySessionAndNickname.mockResolvedValue({ id: 9 });

    await expect(gameSessionsService.addPlayer(1, 2, 'Ace')).rejects.toMatchObject({
      status: 409,
      code: 'NICKNAME_TAKEN',
    });
  });

  test('submitAnswer enforces session state, participant status, and duplicate checks', async () => {
    gameSessionsRepository.findSessionById.mockResolvedValue({ id: 1, status: 'LOBBY' });
    await expect(gameSessionsService.submitAnswer(1, 2, { question_id: 1, choice_id: 1 })).rejects.toMatchObject({
      status: 409,
      code: 'SESSION_NOT_ACTIVE',
    });

    gameSessionsRepository.findSessionById.mockResolvedValue({ id: 1, status: 'ACTIVE', question_set_id: 1 });
    gameSessionsRepository.findCallerParticipant.mockResolvedValue(null);
    await expect(gameSessionsService.submitAnswer(1, 2, { question_id: 1, choice_id: 1 })).rejects.toMatchObject({
      status: 403,
      code: 'FORBIDDEN',
    });

    gameSessionsRepository.findCallerParticipant.mockResolvedValue({
      participant_id: 3,
      hp: 0,
      participant_status: 'ELIMINATED',
    });
    await expect(gameSessionsService.submitAnswer(1, 2, { question_id: 1, choice_id: 1 })).rejects.toMatchObject({
      status: 409,
      code: 'PARTICIPANT_ELIMINATED',
    });
  });
});
