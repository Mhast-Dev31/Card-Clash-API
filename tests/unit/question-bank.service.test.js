const fs = require('fs');
const path = require('path');

jest.mock('../../src/models', () => ({
  sequelize: {
    transaction: jest.fn(),
  },
}));

jest.mock('../../src/repositories/question-bank.repository', () => ({
  findQuestionSets: jest.fn(),
  findQuestionSetById: jest.fn(),
  insertQuestionSet: jest.fn(),
  updateQuestionSet: jest.fn(),
  countGameSessionsForSet: jest.fn(),
  deleteQuestionSetTree: jest.fn(),
  findQuestionsBySetId: jest.fn(),
  insertQuestionWithChoices: jest.fn(),
  updateCoverUrl: jest.fn(),
}));

const { sequelize } = require('../../src/models');
const questionBankRepository = require('../../src/repositories/question-bank.repository');
const questionBankService = require('../../src/services/question-bank.service');

describe('question bank service', () => {
  let tx;
  let unlinkSpy;

  beforeEach(() => {
    jest.clearAllMocks();
    tx = { id: 'tx-1' };
    sequelize.transaction.mockImplementation((fn) => fn(tx));
    unlinkSpy = jest.spyOn(fs, 'unlinkSync').mockImplementation(() => {});
  });

  afterEach(() => {
    unlinkSpy.mockRestore();
  });

  test('listQuestionSets passes search filter and pagination offset to repository', async () => {
    questionBankRepository.findQuestionSets.mockResolvedValue({
      rows: [{ id: 1, title: 'Library Basics' }],
      total: 1,
    });

    const result = await questionBankService.listQuestionSets({
      page: 2,
      limit: 5,
      sort: 'title',
      order: 'desc',
      subject: 'Information Literacy',
      search: 'Library',
    });

    expect(questionBankRepository.findQuestionSets).toHaveBeenCalledWith({
      limit: 5,
      offset: 5,
      sort: 'title',
      order: 'desc',
      subject: 'Information Literacy',
      grade_level: undefined,
      search: 'Library',
    });
    expect(result.data).toHaveLength(1);
    expect(result.meta).toEqual({
      page: 2,
      limit: 5,
      total: 1,
      pages: 1,
    });
  });

  test('getQuestionSet returns set when found and throws 404 when missing', async () => {
    questionBankRepository.findQuestionSetById.mockResolvedValueOnce({ id: 3, title: 'SQL 101' });
    await expect(questionBankService.getQuestionSet(3)).resolves.toEqual({ id: 3, title: 'SQL 101' });

    questionBankRepository.findQuestionSetById.mockResolvedValueOnce(null);
    await expect(questionBankService.getQuestionSet(999)).rejects.toMatchObject({
      status: 404,
      code: 'QUESTION_SET_NOT_FOUND',
    });
  });

  test('createQuestionSet defaults description to null when omitted', async () => {
    questionBankRepository.insertQuestionSet.mockResolvedValue({ id: 7, title: 'Cataloging' });

    const created = await questionBankService.createQuestionSet({
      title: 'Cataloging',
      subject: 'Library Science',
      grade_level: 'Grade 11',
    });

    expect(questionBankRepository.insertQuestionSet).toHaveBeenCalledWith({
      title: 'Cataloging',
      description: null,
      subject: 'Library Science',
      grade_level: 'Grade 11',
    });
    expect(created).toEqual({ id: 7, title: 'Cataloging' });
  });

  test('updateQuestionSet validates fields, checks existence, and strips unknown keys', async () => {
    await expect(questionBankService.updateQuestionSet(1, { ignored: 'x' })).rejects.toMatchObject({
      status: 400,
      code: 'NO_FIELDS_TO_UPDATE',
    });
    expect(questionBankRepository.findQuestionSetById).not.toHaveBeenCalled();

    questionBankRepository.findQuestionSetById.mockResolvedValueOnce(null);
    await expect(questionBankService.updateQuestionSet(404, { title: 'Updated' })).rejects.toMatchObject({
      status: 404,
      code: 'QUESTION_SET_NOT_FOUND',
    });

    questionBankRepository.findQuestionSetById.mockResolvedValueOnce({ id: 2, title: 'Old' });
    questionBankRepository.updateQuestionSet.mockResolvedValueOnce({ id: 2, title: 'Updated' });

    const updated = await questionBankService.updateQuestionSet(2, {
      title: 'Updated',
      ignored: 'drop-me',
    });
    expect(questionBankRepository.updateQuestionSet).toHaveBeenCalledWith(2, { title: 'Updated' });
    expect(updated).toEqual({ id: 2, title: 'Updated' });
  });

  test('deleteQuestionSet enforces 404 and 409 in-use guards before deleting tree and cover', async () => {
    questionBankRepository.findQuestionSetById.mockResolvedValueOnce(null);
    await expect(questionBankService.deleteQuestionSet(999)).rejects.toMatchObject({
      status: 404,
      code: 'QUESTION_SET_NOT_FOUND',
    });

    questionBankRepository.findQuestionSetById.mockResolvedValueOnce({ id: 1, cover_url: null });
    questionBankRepository.countGameSessionsForSet.mockResolvedValueOnce(2);
    await expect(questionBankService.deleteQuestionSet(1)).rejects.toMatchObject({
      status: 409,
      code: 'QUESTION_SET_IN_USE',
    });
    expect(questionBankRepository.deleteQuestionSetTree).not.toHaveBeenCalled();

    questionBankRepository.findQuestionSetById.mockResolvedValueOnce({
      id: 8,
      cover_url: '/uploads/covers/set-8-cover.png',
    });
    questionBankRepository.countGameSessionsForSet.mockResolvedValueOnce(0);
    questionBankRepository.deleteQuestionSetTree.mockResolvedValueOnce();

    await questionBankService.deleteQuestionSet(8);

    expect(questionBankRepository.deleteQuestionSetTree).toHaveBeenCalledWith(8, { transaction: tx });
    expect(unlinkSpy).toHaveBeenCalledWith(
      path.resolve(__dirname, '..', '..', 'uploads', 'covers', 'set-8-cover.png')
    );
  });

  test('listQuestions checks set existence and returns questions', async () => {
    questionBankRepository.findQuestionSetById.mockResolvedValueOnce(null);
    await expect(questionBankService.listQuestions(99)).rejects.toMatchObject({
      status: 404,
      code: 'QUESTION_SET_NOT_FOUND',
    });

    questionBankRepository.findQuestionSetById.mockResolvedValueOnce({ id: 1 });
    questionBankRepository.findQuestionsBySetId.mockResolvedValueOnce([{ id: 10 }]);
    await expect(questionBankService.listQuestions(1)).resolves.toEqual([{ id: 10 }]);
  });

  test('createQuestion validates single correct choice, checks set existence, and assigns tier points', async () => {
    await expect(
      questionBankService.createQuestion(1, {
        text: 'Pick one?',
        choices: [
          { choice_text: 'A', is_correct: false },
          { choice_text: 'B', is_correct: false },
        ],
      })
    ).rejects.toMatchObject({ status: 400, code: 'INVALID_CHOICES' });

    await expect(
      questionBankService.createQuestion(1, {
        text: 'Pick one?',
        choices: [
          { choice_text: 'A', is_correct: true },
          { choice_text: 'B', is_correct: true },
        ],
      })
    ).rejects.toMatchObject({ status: 400, code: 'INVALID_CHOICES' });

    expect(sequelize.transaction).not.toHaveBeenCalled();

    questionBankRepository.findQuestionSetById.mockResolvedValueOnce(null);
    await expect(
      questionBankService.createQuestion(999, {
        text: 'Missing set?',
        choices: [
          { choice_text: 'A', is_correct: true },
          { choice_text: 'B', is_correct: false },
        ],
      })
    ).rejects.toMatchObject({ status: 404, code: 'QUESTION_SET_NOT_FOUND' });

    questionBankRepository.findQuestionSetById.mockResolvedValueOnce({ id: 5 });
    questionBankRepository.insertQuestionWithChoices.mockResolvedValueOnce({ id: 42 });

    const created = await questionBankService.createQuestion(5, {
      text: 'Hard SQL question?',
      difficulty: 'hard',
      choices: [
        { choice_text: 'Correct', is_correct: true },
        { choice_text: 'Wrong', is_correct: false },
      ],
    });

    expect(questionBankRepository.insertQuestionWithChoices).toHaveBeenCalledWith(
      {
        questionSetId: 5,
        text: 'Hard SQL question?',
        type: 'MULTIPLE_CHOICE',
        timeLimitSec: 20,
        difficulty: 'HARD',
        choices: [
          { choice_text: 'Correct', is_correct: true },
          { choice_text: 'Wrong', is_correct: false },
        ],
        teamPoints: 300,
        soloPoints: 450,
      },
      { transaction: tx }
    );
    expect(created).toEqual({ id: 42 });
  });

  test('attachCover cleans up uploaded file on 404 and removes old local cover on replacement', async () => {
    questionBankRepository.findQuestionSetById.mockResolvedValueOnce(null);
    await expect(
      questionBankService.attachCover(999, { path: '/tmp/up-1.png', filename: 'up-1.png' })
    ).rejects.toMatchObject({ status: 404, code: 'QUESTION_SET_NOT_FOUND' });
    expect(unlinkSpy).toHaveBeenCalledWith('/tmp/up-1.png');

    unlinkSpy.mockClear();
    const newPath = path.resolve(__dirname, '..', '..', 'uploads', 'covers', 'new.png');
    questionBankRepository.findQuestionSetById.mockResolvedValueOnce({
      id: 4,
      cover_url: '/uploads/covers/old.png',
    });
    questionBankRepository.updateCoverUrl.mockResolvedValueOnce({
      id: 4,
      cover_url: '/uploads/covers/new.png',
    });

    const updated = await questionBankService.attachCover(4, { path: newPath, filename: 'new.png' });
    expect(updated.cover_url).toBe('/uploads/covers/new.png');
    expect(unlinkSpy).toHaveBeenCalledWith(
      path.resolve(__dirname, '..', '..', 'uploads', 'covers', 'old.png')
    );
  });
});
