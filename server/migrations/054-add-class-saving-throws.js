'use strict';

/** @type {import('sequelize-cli').Migration} */
// The two abilities a class is proficient in for saving throws. Null for classes made before this.
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('classes', 'saving_throws', {
      type: Sequelize.JSONB,
      allowNull: true,
      defaultValue: null,
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('classes', 'saving_throws');
  },
};
