const fs = require('fs');
const path = require('path');
const supertest = require('supertest');
const { app, bearer } = require('../setup/helpers');
const { sequelize } = require('../../src/models');

const request = supertest(app);
const uploadedFiles = [];

afterAll(async () => {
  for (const coverUrl of uploadedFiles) {
    const filePath = path.join(__dirname, '..', '..', 'uploads', 'covers', path.basename(coverUrl));
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  }
  await sequelize.close();
});

describe('Question bank endpoints', () => {
  test('GET /question-sets paginates, sorts, filters, and validates query rules', async () => {
    const list = await request.get('/api/v1/question-sets?page=1&limit=5&sort=title&order=asc&subject=Computer%20Science');
    expect(list.status).toBe(200);
    expect(list.body.meta).toMatchObject({ page: 1, limit: 5 });
    expect(list.body.data.length).toBeGreaterThanOrEqual(1);

    const badPage = await request.get('/api/v1/question-sets?page=0');
    expect(badPage.status).toBe(400);

    const badSort = await request.get('/api/v1/question-sets?sort=password_hash');
    expect(badSort.status).toBe(400);
  });

  test('GET /question-sets/:id/questions hides is_correct and returns 404 for unknown set', async () => {
    const ok = await request.get('/api/v1/question-sets/1/questions');
    expect(ok.status).toBe(200);
    expect(ok.body.data.length).toBeGreaterThanOrEqual(3);
    expect(ok.body.data[0].choices[0]).not.toHaveProperty('is_correct');

    const missing = await request.get('/api/v1/question-sets/999999/questions');
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe('QUESTION_SET_NOT_FOUND');

    const badId = await request.get('/api/v1/question-sets/abc/questions');
    expect(badId.status).toBe(400);
  });

  test('POST /question-sets/:id/cover enforces ADMIN/HOST role, PNG/JPEG type, and serves uploaded file', async () => {
    const pngFixture = path.join(__dirname, '..', '..', 'postman', 'fixtures', 'cover.png');
    const txtFixture = path.join(__dirname, '..', '..', 'postman', 'fixtures', 'not-a-picture.txt');

    const unauth = await request.post('/api/v1/question-sets/1/cover').attach('cover', pngFixture);
    expect(unauth.status).toBe(401);

    const playerToken = await bearer('2099-0001');
    const forbidden = await request
      .post('/api/v1/question-sets/1/cover')
      .set('Authorization', playerToken)
      .attach('cover', pngFixture);
    expect(forbidden.status).toBe(403);

    const adminToken = await bearer('2099-0000');
    const missingFile = await request
      .post('/api/v1/question-sets/1/cover')
      .set('Authorization', adminToken);
    expect(missingFile.status).toBe(400);
    expect(missingFile.body.error.code).toBe('COVER_REQUIRED');

    const invalidType = await request
      .post('/api/v1/question-sets/1/cover')
      .set('Authorization', adminToken)
      .attach('cover', txtFixture);
    expect(invalidType.status).toBe(400);
    expect(invalidType.body.error.code).toBe('INVALID_FILE_TYPE');

    const missingSet = await request
      .post('/api/v1/question-sets/999999/cover')
      .set('Authorization', adminToken)
      .attach('cover', pngFixture);
    expect(missingSet.status).toBe(404);

    const ok = await request
      .post('/api/v1/question-sets/1/cover')
      .set('Authorization', adminToken)
      .attach('cover', pngFixture);
    expect(ok.status).toBe(200);
    expect(ok.body.question_set.cover_url).toMatch(/^\/uploads\/covers\/set-1-.*\.png$/);
    uploadedFiles.push(ok.body.question_set.cover_url);

    const served = await request.get(ok.body.question_set.cover_url);
    expect(served.status).toBe(200);
  });
});
