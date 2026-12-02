const supertest = require('supertest');
const app = require('../../src/app');
const { sequelize } = require('../../src/models');

const request = supertest(app);

afterAll(async () => {
  await sequelize.close();
});

describe('Hub contract and security headers', () => {
  test('GET /health reports database up without exposing x-powered-by', async () => {
    const res = await request.get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.database).toBe('up');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  test('GET /game-info returns Card Clash metadata', async () => {
    const res = await request.get('/api/v1/game-info');
    expect(res.status).toBe(200);
    expect(res.body.slug).toBe('card-clash');
    expect(res.body.developer).toBe('Mhast-Dev31');
  });

  test('unknown route answers 404 in shared error format', async () => {
    const res = await request.get('/api/v1/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.error).toEqual({
      code: 'NOT_FOUND',
      message: expect.any(String),
    });
  });

  test('GET /results enforces Hub API key and validates since', async () => {
    const unauth = await request.get('/api/v1/results');
    expect(unauth.status).toBe(401);

    const wrongKey = await request.get('/api/v1/results').set('X-Hub-Key', 'wrong-key');
    expect(wrongKey.status).toBe(401);

    const badSince = await request
      .get('/api/v1/results?since=not-a-date')
      .set('X-Hub-Key', process.env.HUB_API_KEY);
    expect(badSince.status).toBe(400);
    expect(badSince.body.error.code).toBe('INVALID_SINCE');
  });

  test('GET /results returns seeded finished game with 3 completed players and podium', async () => {
    const res = await request
      .get('/api/v1/results')
      .set('X-Hub-Key', process.env.HUB_API_KEY);

    expect(res.status).toBe(200);
    expect(res.body.game).toBe('card-clash');
    const seeded = res.body.results.find((g) => g.session_code === '418263');
    expect(seeded).toBeDefined();
    expect(seeded.players.filter((p) => p.completed)).toHaveLength(3);
    expect(seeded.podium).toHaveLength(3);

    const future = await request
      .get('/api/v1/results?since=2999-01-01T00:00:00Z')
      .set('X-Hub-Key', process.env.HUB_API_KEY);
    expect(future.status).toBe(200);
    expect(future.body.results).toEqual([]);
  });

  test('CORS allows configured origin and blocks disallowed origin', async () => {
    const allowedOrigin = process.env.CORS_ORIGINS.split(',')[0].trim();
    const allowed = await request
      .options('/api/v1/health')
      .set('Origin', allowedOrigin)
      .set('Access-Control-Request-Method', 'GET');
    expect(allowed.headers['access-control-allow-origin']).toBe(allowedOrigin);

    const blocked = await request
      .options('/api/v1/health')
      .set('Origin', 'http://not-allowed.test')
      .set('Access-Control-Request-Method', 'GET');
    expect(blocked.headers['access-control-allow-origin']).toBeUndefined();
  });
});
