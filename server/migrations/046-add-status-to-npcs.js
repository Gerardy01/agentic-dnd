'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('npcs', 'status', {
      type: Sequelize.STRING(30),
      allowNull: false,
      defaultValue: 'alive',
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('npcs', 'status');
  },
};
