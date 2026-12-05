'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('campaign_game_states', 'status', {
      type: Sequelize.STRING(20),
      allowNull: false,
      defaultValue: 'not_started',
    });
    await queryInterface.addColumn('campaign_game_states', 'start_process_id', {
      type: Sequelize.STRING(64),
      allowNull: true,
    });
    // A timestamp instead of a boolean, so a lock left behind by a crashed server expires
    await queryInterface.addColumn('campaign_game_states', 'turn_started_at', {
      type: Sequelize.DATE,
      allowNull: true,
    });
    await queryInterface.addColumn('campaign_game_states', 'current_chapter_id', {
      type: Sequelize.INTEGER,
      allowNull: true,
      references: { model: 'chapters', key: 'id' },
      onDelete: 'SET NULL',
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('campaign_game_states', 'current_chapter_id');
    await queryInterface.removeColumn('campaign_game_states', 'turn_started_at');
    await queryInterface.removeColumn('campaign_game_states', 'start_process_id');
    await queryInterface.removeColumn('campaign_game_states', 'status');
  },
};
