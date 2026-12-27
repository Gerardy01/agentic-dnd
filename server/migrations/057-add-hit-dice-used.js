'use strict';

/**
 * Hit dice spent on short rests. A character has as many hit dice as levels, so only the used count is stored.
 * Existing characters start with every die available.
 */

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('characters', 'hit_dice_used', {
      type: Sequelize.INTEGER,
      allowNull: false,
      defaultValue: 0,
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('characters', 'hit_dice_used');
  },
};
