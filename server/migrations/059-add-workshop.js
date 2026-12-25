'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // A blueprint is a campaigns row with kind = 'blueprint'
    await queryInterface.addColumn('campaigns', 'kind', {
      type: Sequelize.STRING(20),
      allowNull: false,
      defaultValue: 'campaign',
    });
    await queryInterface.addIndex('campaigns', ['account_id', 'kind'], { name: 'campaigns_account_id_kind' });
    await queryInterface.addColumn('campaigns', 'source_blueprint_id', {
      type: Sequelize.INTEGER,
      allowNull: true,
      references: { model: 'campaigns', key: 'id' },
      onDelete: 'SET NULL',
    });
    // Needed to redraw a tilemap
    await queryInterface.addColumn('pois', 'type', { type: Sequelize.STRING(50), allowNull: true });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('pois', 'type');
    await queryInterface.removeColumn('campaigns', 'source_blueprint_id');
    await queryInterface.removeIndex('campaigns', 'campaigns_account_id_kind');
    await queryInterface.removeColumn('campaigns', 'kind');
  },
};
