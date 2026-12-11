'use strict';

/**
 * Phase 4, chapters & memory:
 * - chapters get the turns they cover, a player-facing recap and when they closed
 * - lore gets an embedding, so the DM can search it by meaning (filled on first search)
 */

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.addColumn(
        'chapters',
        'recap',
        { type: Sequelize.TEXT, allowNull: true },
        { transaction }
      );
      await queryInterface.addColumn(
        'chapters',
        'start_turn_number',
        { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
        { transaction }
      );
      await queryInterface.addColumn(
        'chapters',
        'end_turn_number',
        { type: Sequelize.INTEGER, allowNull: true },
        { transaction }
      );
      await queryInterface.addColumn(
        'chapters',
        'closed_at',
        { type: Sequelize.DATE, allowNull: true },
        { transaction }
      );
      await queryInterface.addIndex('chapters', ['campaign_id', 'chapter_number'], {
        unique: true,
        name: 'chapters_campaign_id_chapter_number_unique',
        transaction,
      });

      await queryInterface.addColumn('lore', 'embedding', { type: 'vector(1536)', allowNull: true }, { transaction });
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.removeColumn('lore', 'embedding', { transaction });
      await queryInterface.removeIndex('chapters', 'chapters_campaign_id_chapter_number_unique', { transaction });
      await queryInterface.removeColumn('chapters', 'closed_at', { transaction });
      await queryInterface.removeColumn('chapters', 'end_turn_number', { transaction });
      await queryInterface.removeColumn('chapters', 'start_turn_number', { transaction });
      await queryInterface.removeColumn('chapters', 'recap', { transaction });
    });
  },
};
