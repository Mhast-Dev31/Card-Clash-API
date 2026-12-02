const password = require('../src/security/password');
const userRepository = require('../src/repositories/user.repository');
const { sequelize } = require('../src/models');

async function main() {
  const schoolId = process.env.ADMIN_SCHOOL_ID;
  const rawPassword = process.env.ADMIN_PASSWORD;
  if (!schoolId || !rawPassword) {
    console.log('ADMIN_SCHOOL_ID and ADMIN_PASSWORD are not set; skipping admin creation.');
    await sequelize.close();
    return;
  }
  const existing = await userRepository.findBySchoolId(schoolId);
  if (!existing) {
    await userRepository.create({
      school_id: schoolId,
      full_name: 'Card Clash Administrator',
      email: `${schoolId.toLowerCase()}@cardclash.local`,
      password_hash: await password.hash(rawPassword),
      role: 'ADMIN',
    });
    console.log(`Created ADMIN account ${schoolId}`);
  } else {
    console.log(`ADMIN account ${schoolId} already exists`);
  }
  await sequelize.close();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
