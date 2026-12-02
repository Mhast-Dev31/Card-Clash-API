const { UniqueConstraintError, ForeignKeyConstraintError } = require('sequelize');
const { constraintOf, mapDatabaseError } = require('../../src/errors/db-errors');

describe('database constraint mapping', () => {
  test('returns null for non-constraint errors', () => {
    expect(constraintOf(new Error('other'))).toBeNull();
    expect(mapDatabaseError(new Error('other'))).toBeNull();
  });

  test('maps known constraint names from constraint-map', () => {
    const err = new UniqueConstraintError({ parent: { constraint: 'uq_seat_game_user' } });
    expect(mapDatabaseError(err)).toMatchObject({ status: 409, code: 'ALREADY_JOINED' });
  });

  test('maps unknown unique constraints to 409 and foreign keys to 400', () => {
    const uniqueErr = new UniqueConstraintError({ parent: { constraint: 'uq_custom_col' } });
    const fkErr = new ForeignKeyConstraintError({ parent: { constraint: 'fk_custom' } });
    expect(mapDatabaseError(uniqueErr)).toMatchObject({ status: 409, code: 'CONFLICT' });
    expect(mapDatabaseError(fkErr)).toMatchObject({ status: 400, code: 'INVALID_REFERENCE' });
  });
});
