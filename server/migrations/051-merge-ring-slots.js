'use strict';

/**
 * Equip slots now follow the item generator: one `ring` slot instead of `ring_1` / `ring_2`.
 * The first ring stays on; a second one goes back to the bag without its bonuses.
 */
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.query(`
      DELETE FROM character_stat_modifiers
      WHERE source = 'equipment'
        AND source_slug IN (SELECT 'inventory:' || id FROM inventories WHERE equipped_slot = 'ring_2')
    `);
    await queryInterface.sequelize.query(
      `UPDATE inventories SET equipped = false, equipped_slot = NULL WHERE equipped_slot = 'ring_2'`
    );
    await queryInterface.sequelize.query(`UPDATE inventories SET equipped_slot = 'ring' WHERE equipped_slot = 'ring_1'`);
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query(`UPDATE inventories SET equipped_slot = 'ring_1' WHERE equipped_slot = 'ring'`);
  },
};
