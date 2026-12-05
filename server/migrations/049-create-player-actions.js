'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('player_actions', {
      id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
      campaign_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'campaigns', key: 'id' },
        onDelete: 'CASCADE',
      },
      character_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'characters', key: 'id' },
        onDelete: 'CASCADE',
      },
      type: { type: Sequelize.STRING(30), allowNull: false },
      payload: { type: Sequelize.JSONB, allowNull: false },
      // Null until a turn has told the DM about this action
      turn_number: { type: Sequelize.INTEGER, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
    });

    await queryInterface.addIndex('player_actions', ['campaign_id', 'turn_number']);
  },

  async down(queryInterface) {
    await queryInterface.dropTable('player_actions');
  },
};
