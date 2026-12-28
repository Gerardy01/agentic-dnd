'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // What the code may be used for, so a login code cannot change an email and the other way round
    await queryInterface.addColumn('otp_auths', 'purpose', {
      type: Sequelize.STRING(30),
      allowNull: false,
      defaultValue: 'login',
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('otp_auths', 'purpose');
  },
};
