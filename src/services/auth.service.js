const password = require('../security/password');
const token = require('../security/token');
const userRepository = require('../repositories/user.repository');
const { conflict, unauthorized } = require('../errors/app-error');

function publicUser(user) {
  return {
    user_id: user.user_id,
    school_id: user.school_id,
    full_name: user.full_name,
    email: user.email,
    role: user.role,
  };
}

async function register({ school_id, full_name, email, password: rawPassword }) {
  if (await userRepository.findBySchoolId(school_id)) {
    throw conflict('SCHOOL_ID_TAKEN', 'That school ID is already registered.');
  }
  if (await userRepository.findByEmail(email)) {
    throw conflict('EMAIL_TAKEN', 'That email is already registered.');
  }

  const user = await userRepository.create({
    school_id,
    full_name,
    email,
    password_hash: await password.hash(rawPassword),
    role: 'PLAYER',
  });
  return publicUser(user);
}

async function login({ school_id, password: rawPassword }) {
  const user = await userRepository.findForLogin(school_id);
  const matches = await password.matches(rawPassword, user && user.password_hash);
  if (!user || !matches) {
    throw unauthorized('School ID or password is incorrect.', 'INVALID_CREDENTIALS');
  }
  return {
    token: token.issue(user),
    user: publicUser(user),
  };
}

function getProfile(account) {
  if (!account) throw unauthorized();
  return publicUser(account);
}

module.exports = { register, login, getProfile, publicUser };
