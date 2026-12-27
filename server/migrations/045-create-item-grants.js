'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('item_grants', {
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
      // Where loot lies, so accepting it removes it from that place
      poi_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'pois', key: 'id' },
        onDelete: 'SET NULL',
      },
      turn_number: { type: Sequelize.INTEGER, allowNull: false },
      source: { type: Sequelize.STRING(30), allowNull: false },
      items: { type: Sequelize.JSONB, allowNull: false },
      cost: { type: Sequelize.DECIMAL(10, 2), allowNull: false, defaultValue: 0 },
      status: { type: Sequelize.STRING(20), allowNull: false, defaultValue: 'pending' },
      resolved_at: { type: Sequelize.DATE, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
      updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
    });

    await queryInterface.addIndex('item_grants', ['campaign_id', 'status']);
  },

  async down(queryInterface) {
    await queryInterface.dropTable('item_grants');
  },
};
