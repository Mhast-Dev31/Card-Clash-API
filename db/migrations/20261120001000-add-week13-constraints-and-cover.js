'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addConstraint('users', {
      type: 'unique',
      name: 'uq_users_school_id',
      fields: ['school_id'],
    });

    await queryInterface.addConstraint('players', {
      type: 'unique',
      name: 'uq_players_session_nickname',
      fields: ['session_id', 'nickname'],
    });

    await queryInterface.addColumn('question_sets', 'cover_url', {
      type: Sequelize.STRING(255),
      allowNull: true,
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('question_sets', 'cover_url');
    await queryInterface.removeConstraint('players', 'uq_players_session_nickname');
    await queryInterface.removeConstraint('users', 'uq_users_school_id');
  },
};
