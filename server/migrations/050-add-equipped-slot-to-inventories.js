'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Where an equipped item is worn (armor, ring_1, left_hand, two_handed, ...); null when in the bag
    await queryInterface.addColumn('inventories', 'equipped_slot', {
      type: Sequelize.STRING(30),
      allowNull: true,
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('inventories', 'equipped_slot');
  },
};
