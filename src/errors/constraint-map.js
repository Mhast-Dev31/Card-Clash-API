// Maps database constraint names from migrations to HTTP error responses.
module.exports = {
  uq_users_school_id: {
    status: 409,
    code: 'SCHOOL_ID_TAKEN',
    message: 'That school ID is already registered.',
  },
  uq_users_email: {
    status: 409,
    code: 'EMAIL_TAKEN',
    message: 'That email is already registered.',
  },
  uq_seat_game_user: {
    status: 409,
    code: 'ALREADY_JOINED',
    message: 'You have already joined this game session.',
  },
  uq_players_session_nickname: {
    status: 409,
    code: 'NICKNAME_TAKEN',
    message: 'That nickname is already used in this game.',
  },
  uq_game_sessions_join_code: {
    status: 409,
    code: 'JOIN_CODE_TAKEN',
    message: 'A game session with that join code already exists.',
  },
};
