const supertest = require('supertest');
const { app } = require('../setup/helpers');
const { sequelize } = require('../../src/models');
const pkg = require('../../package.json');

const request = supertest(app);

afterAll(async () => {
  await sequelize.close();
});

describe('API documentation endpoints', () => {
  test('GET /openapi.json serves OpenAPI 3 matching the package version', async () => {
    const res = await request.get('/api/v1/openapi.json');
    expect(res.status).toBe(200);
    expect(res.body.openapi).toMatch(/^3\./);
    expect(res.body.info.title).toBe('Card Clash API');
    expect(res.body.info.version).toBe(pkg.version);
  });

  test('every documented operation has a summary and responses across at least 15 operations', async () => {
    const { body } = await request.get('/api/v1/openapi.json');
    const operations = Object.entries(body.paths).flatMap(([url, item]) =>
      Object.entries(item)
        .filter(([verb]) => ['get', 'post', 'put', 'patch', 'delete'].includes(verb))
        .map(([verb, op]) => ({ name: `${verb.toUpperCase()} ${url}`, op }))
    );

    expect(operations.length).toBeGreaterThanOrEqual(15);
    operations.forEach(({ name, op }) => {
      expect({ name, summary: Boolean(op.summary) }).toEqual({ name, summary: true });
      expect(Object.keys(op.responses || {}).length).toBeGreaterThan(0);
    });
  });

  test('GET /docs/ serves Swagger UI HTML', async () => {
    const res = await request.get('/api/v1/docs/');
    expect(res.status).toBe(200);
    expect(res.text).toMatch(/swagger/i);
  });
});
