const supertest = require('supertest');
const app = require('../../src/app');

const DEMO_PASSWORD = process.env.DEMO_PASSWORD || 'Demo-Pass-2026';

async function bearer(schoolId, password = DEMO_PASSWORD) {
  const res = await supertest(app)
    .post('/api/v1/auth/login')
    .send({ school_id: schoolId, password });
  if (res.status !== 200) {
    throw new Error(`Failed to log in ${schoolId}: HTTP ${res.status}`);
  }
  return `Bearer ${res.body.token}`;
}

module.exports = {
  app,
  request: supertest(app),
  DEMO_PASSWORD,
  bearer,
};
