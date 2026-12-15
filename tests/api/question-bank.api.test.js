const fs = require('fs');
const path = require('path');
const supertest = require('supertest');
const { app, bearer } = require('../setup/helpers');
const { sequelize } = require('../../src/models');

const request = supertest(app);
const uploadedFiles = [];
const createdSetIds = [];

afterAll(async () => {
  for (const coverUrl of uploadedFiles) {
    const filePath = path.join(__dirname, '..', '..', 'uploads', 'covers', path.basename(coverUrl));
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  }
  if (createdSetIds.length > 0) {
    const adminToken = await bearer('2099-0000');
    for (const id of createdSetIds) {
      await request.delete(`/api/v1/question-sets/${id}`).set('Authorization', adminToken);
    }
  }
  await sequelize.close();
});

describe('Question bank endpoints', () => {
  test('GET /question-sets paginates, sorts, searches, filters, and validates query rules', async () => {
    const list = await request.get('/api/v1/question-sets?page=1&limit=5&sort=title&order=asc&subject=Computer%20Science');
    expect(list.status).toBe(200);
    expect(list.body.meta).toMatchObject({ page: 1, limit: 5 });
    expect(list.body.data.length).toBeGreaterThanOrEqual(1);

    const searched = await request.get('/api/v1/question-sets?search=Computer');
    expect(searched.status).toBe(200);
    expect(searched.body.data.length).toBeGreaterThanOrEqual(1);

    const noMatch = await request.get('/api/v1/question-sets?search=ZzzNoSuchTopic999');
    expect(noMatch.status).toBe(200);
    expect(noMatch.body.data).toEqual([]);

    const badPage = await request.get('/api/v1/question-sets?page=0');
    expect(badPage.status).toBe(400);

    const badSort = await request.get('/api/v1/question-sets?sort=password_hash');
    expect(badSort.status).toBe(400);
  });

  test('GET /question-sets/:id returns set details or 404 when missing', async () => {
    const found = await request.get('/api/v1/question-sets/1');
    expect(found.status).toBe(200);
    expect(found.body.question_set).toMatchObject({ id: 1 });

    const missing = await request.get('/api/v1/question-sets/999999');
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe('QUESTION_SET_NOT_FOUND');

    const badId = await request.get('/api/v1/question-sets/abc');
    expect(badId.status).toBe(400);
  });

  test('POST/PATCH/DELETE /question-sets and POST /questions support full CRUD with guards', async () => {
    const unauth = await request.post('/api/v1/question-sets').send({
      title: 'Temp Set',
      subject: 'Science',
      grade_level: 'Grade 10',
    });
    expect(unauth.status).toBe(401);

    const playerToken = await bearer('2099-0001');
    const forbidden = await request
      .post('/api/v1/question-sets')
      .set('Authorization', playerToken)
      .send({
        title: 'Temp Set',
        subject: 'Science',
        grade_level: 'Grade 10',
      });
    expect(forbidden.status).toBe(403);

    const adminToken = await bearer('2099-0000');
    const badBody = await request
      .post('/api/v1/question-sets')
      .set('Authorization', adminToken)
      .send({ title: '' });
    expect(badBody.status).toBe(400);

    const created = await request
      .post('/api/v1/question-sets')
      .set('Authorization', adminToken)
      .send({
        title: 'API Integration Drill Set',
        description: 'Temporary question set created by API integration tests',
        subject: 'Computer Science',
        grade_level: 'College',
      });
    expect(created.status).toBe(201);
    const setId = created.body.question_set.id;
    createdSetIds.push(setId);
    expect(created.body.question_set.title).toBe('API Integration Drill Set');

    const fetched = await request.get(`/api/v1/question-sets/${setId}`);
    expect(fetched.status).toBe(200);
    expect(fetched.body.question_set.title).toBe('API Integration Drill Set');

    const noFields = await request
      .patch(`/api/v1/question-sets/${setId}`)
      .set('Authorization', adminToken)
      .send({});
    expect(noFields.status).toBe(400);
    expect(noFields.body.error.code).toBe('NO_FIELDS_TO_UPDATE');

    const updated = await request
      .patch(`/api/v1/question-sets/${setId}`)
      .set('Authorization', adminToken)
      .send({ title: 'API Integration Drill Updated', grade_level: 'University' });
    expect(updated.status).toBe(200);
    expect(updated.body.question_set).toMatchObject({
      id: setId,
      title: 'API Integration Drill Updated',
      grade_level: 'University',
    });

    const patchMissing = await request
      .patch('/api/v1/question-sets/999999')
      .set('Authorization', adminToken)
      .send({ title: 'Nope' });
    expect(patchMissing.status).toBe(404);

    const unauthQuestion = await request.post(`/api/v1/question-sets/${setId}/questions`).send({});
    expect(unauthQuestion.status).toBe(401);

    const forbiddenQuestion = await request
      .post(`/api/v1/question-sets/${setId}/questions`)
      .set('Authorization', playerToken)
      .send({
        text: 'Blocked?',
        choices: [
          { choice_text: 'Yes', is_correct: true },
          { choice_text: 'No', is_correct: false },
        ],
      });
    expect(forbiddenQuestion.status).toBe(403);

    const badChoices = await request
      .post(`/api/v1/question-sets/${setId}/questions`)
      .set('Authorization', adminToken)
      .send({
        text: 'Invalid answer key?',
        choices: [
          { choice_text: 'A', is_correct: true },
          { choice_text: 'B', is_correct: true },
        ],
      });
    expect(badChoices.status).toBe(400);
    expect(badChoices.body.error.code).toBe('INVALID_CHOICES');

    const addedQuestion = await request
      .post(`/api/v1/question-sets/${setId}/questions`)
      .set('Authorization', adminToken)
      .send({
        text: 'Which HTTP status confirms resource deletion without body?',
        difficulty: 'MEDIUM',
        time_limit_sec: 25,
        choices: [
          { choice_text: '204 No Content', is_correct: true },
          { choice_text: '409 Conflict', is_correct: false },
        ],
      });
    expect(addedQuestion.status).toBe(201);
    expect(addedQuestion.body.question).toMatchObject({
      question_set_id: setId,
      difficulty: 'MEDIUM',
    });
    expect(addedQuestion.body.question.choices).toHaveLength(2);

    const questionsList = await request.get(`/api/v1/question-sets/${setId}/questions`);
    expect(questionsList.status).toBe(200);
    expect(questionsList.body.data).toHaveLength(1);
    expect(questionsList.body.data[0].choices[0]).not.toHaveProperty('is_correct');

    const deleteMissing = await request
      .delete('/api/v1/question-sets/999999')
      .set('Authorization', adminToken);
    expect(deleteMissing.status).toBe(404);

    const deleteInUse = await request
      .delete('/api/v1/question-sets/1')
      .set('Authorization', adminToken);
    expect(deleteInUse.status).toBe(409);
    expect(deleteInUse.body.error.code).toBe('QUESTION_SET_IN_USE');

    const deleted = await request
      .delete(`/api/v1/question-sets/${setId}`)
      .set('Authorization', adminToken);
    expect(deleted.status).toBe(204);

    const idx = createdSetIds.indexOf(setId);
    if (idx !== -1) createdSetIds.splice(idx, 1);

    const verifyGone = await request.get(`/api/v1/question-sets/${setId}`);
    expect(verifyGone.status).toBe(404);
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
