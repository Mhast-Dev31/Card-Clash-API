jest.mock('../../src/repositories/user.repository', () => ({
  findBySchoolId: jest.fn(),
  findByEmail: jest.fn(),
  findForLogin: jest.fn(),
  create: jest.fn(),
}));

jest.mock('../../src/security/password', () => ({
  hash: jest.fn(),
  matches: jest.fn(),
}));

jest.mock('../../src/security/token', () => ({
  issue: jest.fn(),
}));

const userRepository = require('../../src/repositories/user.repository');
const password = require('../../src/security/password');
const token = require('../../src/security/token');
const authService = require('../../src/services/auth.service');

describe('auth service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('register hashes password, forces PLAYER role, and strips password_hash', async () => {
    userRepository.findBySchoolId.mockResolvedValue(null);
    userRepository.findByEmail.mockResolvedValue(null);
    password.hash.mockResolvedValue('$2b$10$hashedvalue');
    userRepository.create.mockResolvedValue({
      user_id: 10,
      school_id: '2099-5555',
      full_name: 'Unit User',
      email: 'unit@test',
      role: 'PLAYER',
      password_hash: '$2b$10$hashedvalue',
    });

    const user = await authService.register({
      school_id: '2099-5555',
      full_name: 'Unit User',
      email: 'unit@test',
      password: 'LongPassword1!',
    });

    expect(userRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({ role: 'PLAYER', password_hash: '$2b$10$hashedvalue' })
    );
    expect(user).not.toHaveProperty('password_hash');
    expect(user.role).toBe('PLAYER');
  });

  test('register rejects taken school_id and taken email with 409', async () => {
    userRepository.findBySchoolId.mockResolvedValue({ user_id: 1 });
    await expect(
      authService.register({ school_id: '2099-0001', full_name: 'A', email: 'a@test', password: 'Password1!' })
    ).rejects.toMatchObject({ status: 409, code: 'SCHOOL_ID_TAKEN' });

    userRepository.findBySchoolId.mockResolvedValue(null);
    userRepository.findByEmail.mockResolvedValue({ user_id: 1 });
    await expect(
      authService.register({ school_id: '2099-0002', full_name: 'A', email: 'a@test', password: 'Password1!' })
    ).rejects.toMatchObject({ status: 409, code: 'EMAIL_TAKEN' });
  });

  test('login returns identical 401 error for unknown school_id and wrong password', async () => {
    userRepository.findForLogin.mockResolvedValue(null);
    password.matches.mockResolvedValue(false);

    let unknownErr;
    try {
      await authService.login({ school_id: 'none', password: 'Password1!' });
    } catch (err) {
      unknownErr = err;
    }

    userRepository.findForLogin.mockResolvedValue({ user_id: 1, password_hash: '$2b$10$hash' });
    password.matches.mockResolvedValue(false);

    let wrongErr;
    try {
      await authService.login({ school_id: '2099-0001', password: 'Wrong' });
    } catch (err) {
      wrongErr = err;
    }

    expect(unknownErr.status).toBe(401);
    expect(wrongErr.status).toBe(401);
    expect(unknownErr.code).toBe(wrongErr.code);
    expect(unknownErr.message).toBe(wrongErr.message);
  });

  test('login issues token when credentials match', async () => {
    const account = { user_id: 2, school_id: '2099-0001', full_name: 'Demo', email: 'd@test', role: 'PLAYER', password_hash: 'h' };
    userRepository.findForLogin.mockResolvedValue(account);
    password.matches.mockResolvedValue(true);
    token.issue.mockReturnValue('jwt.token.value');

    const result = await authService.login({ school_id: '2099-0001', password: 'Password1!' });
    expect(result).toEqual({
      token: 'jwt.token.value',
      user: { user_id: 2, school_id: '2099-0001', full_name: 'Demo', email: 'd@test', role: 'PLAYER' },
    });
  });

  test('getProfile requires authenticated account', () => {
    expect(() => authService.getProfile(null)).toThrow('Log in first');
    expect(authService.getProfile({ user_id: 1, school_id: '1', full_name: 'N', email: 'e', role: 'PLAYER' }).user_id).toBe(1);
  });
});
