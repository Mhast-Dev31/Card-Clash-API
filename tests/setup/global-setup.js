// Rebuilds the test database (<DB_NAME>_test) before Jest runs so every test suite
// starts from clean migrations and seed data without touching the development database.
const { execSync } = require('child_process');

module.exports = async () => {
  const execOpts = {
    stdio: 'pipe',
    env: { ...process.env, NODE_ENV: 'test' },
  };
  try {
    execSync('npx sequelize-cli db:create', execOpts);
  } catch {
    // Database already exists.
  }
  execSync('node scripts/db-wipe.js', execOpts);
  execSync('npx sequelize-cli db:migrate', execOpts);
  execSync('npx sequelize-cli db:seed:all', execOpts);
};
