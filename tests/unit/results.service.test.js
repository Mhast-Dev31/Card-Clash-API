jest.mock('../../src/repositories/results.repository', () => ({
  findFinishedGamePlayers: jest.fn(),
}));

const resultsRepository = require('../../src/repositories/results.repository');
const resultsService = require('../../src/services/results.service');

describe('results service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('ranks completed players descending and shares tied ranks', () => {
    const ranked = resultsService.rankPlayers([
      { nickname: 'Ana', score: 100, completed: true },
      { nickname: 'Dale', score: 300, completed: true },
      { nickname: 'Pao', score: 300, completed: true },
      { nickname: 'Rina', score: 600, completed: true },
    ]);

    expect(ranked.map((r) => [r.nickname, r.rank])).toEqual([
      ['Rina', 1],
      ['Dale', 2],
      ['Pao', 2],
      ['Ana', 4],
    ]);
  });

  test('leaves uncompleted players unranked even with high scores', () => {
    const ranked = resultsService.rankPlayers([
      { nickname: 'Rina', score: 150, completed: true },
      { nickname: 'Lia', score: 900, completed: false },
    ]);

    expect(ranked.find((r) => r.nickname === 'Lia').rank).toBeNull();
    expect(ranked.find((r) => r.nickname === 'Rina').rank).toBe(1);
  });

  test('groups finished games and limits podium to top three ranked players', async () => {
    resultsRepository.findFinishedGamePlayers.mockResolvedValue([
      {
        session_code: '418263',
        started_at: '2026-10-09T01:00:00Z',
        ended_at: '2026-10-09T01:12:00Z',
        school_id: '2099-0001',
        nickname: 'Alpha',
        score: 600,
        completed: true,
      },
      {
        session_code: '418263',
        started_at: '2026-10-09T01:00:00Z',
        ended_at: '2026-10-09T01:12:00Z',
        school_id: '2099-0002',
        nickname: 'Beta',
        score: 450,
        completed: true,
      },
      {
        session_code: '418263',
        started_at: '2026-10-09T01:00:00Z',
        ended_at: '2026-10-09T01:12:00Z',
        school_id: '2099-0003',
        nickname: 'Gamma',
        score: 300,
        completed: true,
      },
      {
        session_code: '418263',
        started_at: '2026-10-09T01:00:00Z',
        ended_at: '2026-10-09T01:12:00Z',
        school_id: '2099-0004',
        nickname: 'Delta',
        score: 100,
        completed: false,
      },
    ]);

    const feed = await resultsService.listFinishedGames();
    expect(feed).toHaveLength(1);
    expect(feed[0].podium).toHaveLength(3);
    expect(feed[0].podium.map((p) => p.nickname)).toEqual(['Alpha', 'Beta', 'Gamma']);
  });

  test('returns empty list when no finished games exist', async () => {
    resultsRepository.findFinishedGamePlayers.mockResolvedValue([]);
    await expect(resultsService.listFinishedGames()).resolves.toEqual([]);
  });
});
