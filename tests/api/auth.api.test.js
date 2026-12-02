const supertest = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../../src/app');
const env = require('../../src/config/env');
const { sequelize } = require('../../src/models');

const request = supertest(app);

afterAll(async () => {
  await sequelize.close();
});

describe('Auth endpoints', () => {
  const newAccount = {
    school_id: '2099-7001',
    full_name: 'Jest Player One',
    email: 'jest.player1@cs313.test',
    password: 'Jest-Pass-2026',
  };

  test('POST /auth/register creates PLAYER ignoring requested role and hiding password hash', async () => {
    const res = await request.post('/api/v1/auth/register').send({
      ...newAccount,
      role: 'ADMIN',
    });

    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('PLAYER');
    expect(res.body.user.school_id).toBe(newAccount.school_id);
    expect(res.text).not.toMatch(/password|\$2[aby]\$/i);
  });

  test('POST /auth/register rejects duplicate school_id, duplicate email, and weak password', async () => {
    const dupId = await request.post('/api/v1/auth/register').send({
      ...newAccount,
      email: 'other.email@cs313.test',
    });
    expect(dupId.status).toBe(409);
    expect(dupId.body.error.code).toBe('SCHOOL_ID_TAKEN');

    const dupEmail = await request.post('/api/v1/auth/register').send({
      ...newAccount,
      school_id: '2099-7002',
    });
    expect(dupEmail.status).toBe(409);
    expect(dupEmail.body.error.code).toBe('EMAIL_TAKEN');

    const weak = await request.post('/api/v1/auth/register').send({
      school_id: '2099-7003',
      full_name: 'Weak Pass',
      email: 'weak.jest@cs313.test',
      password: 'abc',
    });
    expect(weak.status).toBe(400);
    expect(weak.body.error.code).toBe('VALIDATION_FAILED');
  });

  test('POST /auth/login issues JWT and gives identical 401 for bad password or unknown id', async () => {
    const wrongPass = await request.post('/api/v1/auth/login').send({
      school_id: newAccount.school_id,
      password: 'Wrong-Password',
    });
    const unknownId = await request.post('/api/v1/auth/login').send({
      school_id: '2099-9999',
      password: 'Wrong-Password',
    });

    expect(wrongPass.status).toBe(401);
    expect(unknownId.status).toBe(401);
    expect(wrongPass.body.error).toEqual(unknownId.body.error);

    const ok = await request.post('/api/v1/auth/login').send({
      school_id: newAccount.school_id,
      password: newAccount.password,
    });
    expect(ok.status).toBe(200);
    expect(ok.body.token.split('.')).toHaveLength(3);
    expect(ok.body.user.school_id).toBe(newAccount.school_id);
  });

  test('GET /auth/me validates Bearer token and rejects missing, tampered, expired, and X-Demo-User', async () => {
    const login = await request.post('/api/v1/auth/login').send({
      school_id: newAccount.school_id,
      password: newAccount.password,
    });
    const token = login.body.token;

    const me = await request.get('/api/v1/auth/me').set('Authorization', `Bearer ${token}`);
    expect(me.status).toBe(200);
    expect(me.body.user.school_id).toBe(newAccount.school_id);

    const missing = await request.get('/api/v1/auth/me');
    expect(missing.status).toBe(401);
    expect(missing.body.error.code).toBe('AUTH_REQUIRED');

    const badFormat = await request.get('/api/v1/auth/me').set('Authorization', 'Basic abc');
    expect(badFormat.status).toBe(401);
    expect(badFormat.body.error.code).toBe('INVALID_TOKEN');

    const tampered = await request
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token.slice(0, -2)}xx`);
    expect(tampered.status).toBe(401);

    const expired = jwt.sign({ sub: '1', role: 'PLAYER' }, env.jwt.secret, {
      algorithm: 'HS256',
      expiresIn: -10,
    });
    const expiredRes = await request
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${expired}`);
    expect(expiredRes.status).toBe(401);

    const demoHeader = await request.get('/api/v1/auth/me').set('X-Demo-User', '2099-0001');
    expect(demoHeader.status).toBe(401);
  });
});
