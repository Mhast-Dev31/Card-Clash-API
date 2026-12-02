// Loads .env once and fails fast when a required key is missing.
require('dotenv').config({ quiet: true });

const REQUIRED = ['HUB_API_KEY', 'JWT_SECRET', 'CORS_ORIGINS'];
if (!process.env.DATABASE_URL) {
  REQUIRED.push('DB_HOST', 'DB_PORT', 'DB_NAME', 'DB_USER', 'DB_PASSWORD');
}

const missing = REQUIRED.filter((key) => !process.env[key]);

if (missing.length > 0) {
  throw new Error(
    `Missing required .env keys: ${missing.join(', ')}. ` +
      'Copy .env.example to .env and fill in your own values.'
  );
}

const nodeEnv = process.env.NODE_ENV || 'development';
const dbName = nodeEnv === 'test' && process.env.DB_NAME
  ? `${process.env.DB_NAME}_test`
  : process.env.DB_NAME;

module.exports = {
  nodeEnv,
  port: Number(process.env.PORT) || 3001,
  corsOrigins: process.env.CORS_ORIGINS.split(',').map((origin) => origin.trim()).filter(Boolean),
  databaseUrl: process.env.DATABASE_URL,
  hubApiKey: process.env.HUB_API_KEY,
  bcryptRounds: 10,
  jwt: {
    secret: process.env.JWT_SECRET,
    expiresIn: process.env.JWT_EXPIRES_IN || '1h',
  },
  db: {
    host: process.env.DB_HOST,
    port: process.env.DB_PORT ? Number(process.env.DB_PORT) : undefined,
    name: dbName,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
  },
};
