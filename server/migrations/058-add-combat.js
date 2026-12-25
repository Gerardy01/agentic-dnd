'use strict';

/**
 * Combat mode, first pass (PLAN.md §11). New campaigns only: nothing here is filled in for older content.
 * - spells.combat: casting time, target, healing dice, reaction trigger
 * - class_resources.usage: the features that spend the resource and how much per use
 * - combats: one fight; HP stays with the character / NPC combat profile / monster instance, positions on the POI
 */

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.addColumn('spells', 'combat', { type: Sequelize.JSONB, allowNull: true }, { transaction });
      await queryInterface.addColumn('class_resources', 'usage', { type: Sequelize.JSONB, allowNull: true }, { transaction });

      await queryInterface.createTable(
        'combats',
        {
          id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
          campaign_id: {
            type: Sequelize.INTEGER,
            allowNull: false,
            references: { model: 'campaigns', key: 'id' },
            onDelete: 'CASCADE',
          },
          poi_id: {
            type: Sequelize.INTEGER,
            allowNull: false,
            references: { model: 'pois', key: 'id' },
            onDelete: 'CASCADE',
          },
          status: { type: Sequelize.STRING(20), allowNull: false },
          outcome: { type: Sequelize.STRING(30), allowNull: true },
          started_by: { type: Sequelize.STRING(20), allowNull: false },
          round: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 1 },
          turn_index: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
          combatants: { type: Sequelize.JSONB, allowNull: false, defaultValue: [] },
          turn: { type: Sequelize.JSONB, allowNull: false },
          log: { type: Sequelize.JSONB, allowNull: false, defaultValue: [] },
          resolved_turn_number: { type: Sequelize.INTEGER, allowNull: true },
          created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
          updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
        },
        { transaction }
      );
      await queryInterface.addIndex('combats', ['campaign_id', 'status'], { transaction });
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.dropTable('combats', { transaction });
      await queryInterface.removeColumn('class_resources', 'usage', { transaction });
      await queryInterface.removeColumn('spells', 'combat', { transaction });
    });
  },
};
