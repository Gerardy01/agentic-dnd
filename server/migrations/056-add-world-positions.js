'use strict';

/**
 * Positions on the world map, set by one cartographer call after generation (new campaigns only, no backfill).
 * One plane for the whole world: x grows east, y grows south, 0 to 1000; maps.width_km is its real width.
 * The written location stays in descriptive_location.
 */

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.addColumn('maps', 'width_km', { type: Sequelize.INTEGER, allowNull: true }, { transaction });
      await queryInterface.addColumn('areas', 'world_x', { type: Sequelize.REAL, allowNull: true }, { transaction });
      await queryInterface.addColumn('areas', 'world_y', { type: Sequelize.REAL, allowNull: true }, { transaction });
      await queryInterface.addColumn('areas', 'world_radius', { type: Sequelize.REAL, allowNull: true }, { transaction });
      await queryInterface.addColumn('pois', 'world_x', { type: Sequelize.REAL, allowNull: true }, { transaction });
      await queryInterface.addColumn('pois', 'world_y', { type: Sequelize.REAL, allowNull: true }, { transaction });
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.removeColumn('pois', 'world_y', { transaction });
      await queryInterface.removeColumn('pois', 'world_x', { transaction });
      await queryInterface.removeColumn('areas', 'world_radius', { transaction });
      await queryInterface.removeColumn('areas', 'world_y', { transaction });
      await queryInterface.removeColumn('areas', 'world_x', { transaction });
      await queryInterface.removeColumn('maps', 'width_km', { transaction });
    });
  },
};
