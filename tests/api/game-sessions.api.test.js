const supertest = require('supertest');
const { app, bearer } = require('../setup/helpers');
const { sequelize } = require('../../src/models');

const request = supertest(app);

afterAll(async () => {
  await sequelize.close();
});

describe('Game sessions and gameplay lifecycle', () => {
  test('requires authentication across game session endpoints', async () => {
    expect((await request.post('/api/v1/game-sessions').send({ question_set_id: 1 })).status).toBe(401);
    expect((await request.get('/api/v1/game-sessions/1')).status).toBe(401);
    expect((await request.post('/api/v1/game-sessions/1/players').send({ nickname: 'A' })).status).toBe(401);
    expect((await request.post('/api/v1/game-sessions/1/start')).status).toBe(401);
    expect((await request.post('/api/v1/game-sessions/1/answers').send({ question_id: 1, choice_id: 1 })).status).toBe(401);
    expect((await request.post('/api/v1/game-sessions/1/finish')).status).toBe(401);
  });

  test('completes full match from lobby to results with server-calculated scores', async () => {
    const p1Auth = await bearer('2099-0001');
    const p2Auth = await bearer('2099-0002');
    const p3Auth = await bearer('2099-0003');

    const badSet = await request
      .post('/api/v1/game-sessions')
      .set('Authorization', p1Auth)
      .send({ question_set_id: 999999 });
    expect(badSet.status).toBe(404);

    const create = await request
      .post('/api/v1/game-sessions')
      .set('Authorization', p1Auth)
      .send({ question_set_id: 1, mode: 'SOLO' });
    expect(create.status).toBe(201);
    const { id: sessionId, join_code: joinCode } = create.body.session;

    const details = await request
      .get(`/api/v1/game-sessions/${sessionId}`)
      .set('Authorization', p1Auth);
    expect(details.status).toBe(200);
    expect(details.body.session.status).toBe('LOBBY');

    const emptyStart = await request
      .post(`/api/v1/game-sessions/${sessionId}/start`)
      .set('Authorization', p1Auth);
    expect(emptyStart.status).toBe(400);

    const earlyFinish = await request
      .post(`/api/v1/game-sessions/${sessionId}/finish`)
      .set('Authorization', p1Auth);
    expect(earlyFinish.status).toBe(409);

    const join1 = await request
      .post(`/api/v1/game-sessions/${sessionId}/players`)
      .set('Authorization', p1Auth)
      .send({ nickname: 'Jest Ace' });
    expect(join1.status).toBe(201);
    expect(join1.body.player.seat_number).toBe(1);

    const dupJoin = await request
      .post(`/api/v1/game-sessions/${sessionId}/players`)
      .set('Authorization', p1Auth)
      .send({ nickname: 'Jest Ace 2' });
    expect(dupJoin.status).toBe(409);
    expect(dupJoin.body.error.code).toBe('ALREADY_JOINED');

    const dupNick = await request
      .post(`/api/v1/game-sessions/${sessionId}/players`)
      .set('Authorization', p2Auth)
      .send({ nickname: 'Jest Ace' });
    expect(dupNick.status).toBe(409);
    expect(dupNick.body.error.code).toBe('NICKNAME_TAKEN');

    const join2 = await request
      .post(`/api/v1/game-sessions/${sessionId}/players`)
      .set('Authorization', p2Auth)
      .send({ nickname: 'Jest Rival' });
    expect(join2.status).toBe(201);
    expect(join2.body.player.seat_number).toBe(2);

    const start = await request
      .post(`/api/v1/game-sessions/${sessionId}/start`)
      .set('Authorization', p1Auth);
    expect(start.status).toBe(200);
    expect(start.body.session.status).toBe('ACTIVE');

    const lateJoin = await request
      .post(`/api/v1/game-sessions/${sessionId}/players`)
      .set('Authorization', p3Auth)
      .send({ nickname: 'Too Late' });
    expect(lateJoin.status).toBe(409);

    const qRes = await request.get('/api/v1/question-sets/1/questions');
    const questions = qRes.body.data;

    const nonMemberAnswer = await request
      .post(`/api/v1/game-sessions/${sessionId}/answers`)
      .set('Authorization', p3Auth)
      .send({ question_id: questions[0].id, choice_id: questions[0].choices[0].id });
    expect(nonMemberAnswer.status).toBe(403);

    const p1Answer = await request
      .post(`/api/v1/game-sessions/${sessionId}/answers`)
      .set('Authorization', p1Auth)
      .send({ question_id: questions[0].id, choice_id: questions[0].choices[0].id });
    expect(p1Answer.status).toBe(201);
    expect(p1Answer.body.answer.correct).toBe(true);
    expect(p1Answer.body.participant.score).toBe(150);

    const p1Dup = await request
      .post(`/api/v1/game-sessions/${sessionId}/answers`)
      .set('Authorization', p1Auth)
      .send({ question_id: questions[0].id, choice_id: questions[0].choices[0].id });
    expect(p1Dup.status).toBe(409);

    const p2Wrong = await request
      .post(`/api/v1/game-sessions/${sessionId}/answers`)
      .set('Authorization', p2Auth)
      .send({ question_id: questions[1].id, choice_id: questions[1].choices[1].id });
    expect(p2Wrong.status).toBe(201);
    expect(p2Wrong.body.answer.correct).toBe(false);
    expect(p2Wrong.body.participant.hp).toBe(8);

    const p2Correct = await request
      .post(`/api/v1/game-sessions/${sessionId}/answers`)
      .set('Authorization', p2Auth)
      .send({ question_id: questions[2].id, choice_id: questions[2].choices[0].id });
    expect(p2Correct.status).toBe(201);
    expect(p2Correct.body.participant.score).toBe(450);

    const finish = await request
      .post(`/api/v1/game-sessions/${sessionId}/finish`)
      .set('Authorization', p1Auth);
    expect(finish.status).toBe(200);
    expect(finish.body.session.status).toBe('CLOSED');

    const finishTwice = await request
      .post(`/api/v1/game-sessions/${sessionId}/finish`)
      .set('Authorization', p1Auth);
    expect(finishTwice.status).toBe(409);

    const resultsRes = await request
      .get('/api/v1/results')
      .set('X-Hub-Key', process.env.HUB_API_KEY);
    expect(resultsRes.status).toBe(200);
    const finished = resultsRes.body.results.find((g) => g.session_code === joinCode);
    expect(finished).toBeDefined();
    expect(finished.podium[0]).toMatchObject({ rank: 1, nickname: 'Jest Rival', score: 450 });
    expect(finished.podium[1]).toMatchObject({ rank: 2, nickname: 'Jest Ace', score: 150 });
  });
});
