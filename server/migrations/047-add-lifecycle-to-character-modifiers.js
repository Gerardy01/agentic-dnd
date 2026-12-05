'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('character_stat_modifiers', 'label', {
      type: Sequelize.STRING(100),
      allowNull: true,
    });
    await queryInterface.addColumn('character_effect_modifiers', 'source', {
      type: Sequelize.STRING(30),
      allowNull: true,
    });
    await queryInterface.addColumn('character_effect_modifiers', 'label', {
      type: Sequelize.STRING(100),
      allowNull: true,
    });
    await queryInterface.addColumn('character_effect_modifiers', 'ttl', {
      type: Sequelize.INTEGER,
      allowNull: true,
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('character_effect_modifiers', 'ttl');
    await queryInterface.removeColumn('character_effect_modifiers', 'label');
    await queryInterface.removeColumn('character_effect_modifiers', 'source');
    await queryInterface.removeColumn('character_stat_modifiers', 'label');
  },
};
