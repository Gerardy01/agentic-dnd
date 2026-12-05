'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      // Matches how history is paged (one campaign, newest turn then id first),
      // and makes the two shorter indexes it starts with redundant
      await queryInterface.addIndex('conversations', ['campaign_id', 'turn_number', 'id'], { transaction });
      await queryInterface.removeIndex('conversations', ['campaign_id'], { transaction });
      await queryInterface.removeIndex('conversations', ['campaign_id', 'turn_number'], { transaction });

      // Looked up whenever an NPC or a creature moves or leaves
      await queryInterface.addIndex('poi_npcs', ['npc_id'], { transaction });
      await queryInterface.addIndex('poi_monster_instances', ['monster_instance_id'], { transaction });
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.removeIndex('poi_monster_instances', ['monster_instance_id'], { transaction });
      await queryInterface.removeIndex('poi_npcs', ['npc_id'], { transaction });
      await queryInterface.addIndex('conversations', ['campaign_id'], { transaction });
      await queryInterface.addIndex('conversations', ['campaign_id', 'turn_number'], { transaction });
      await queryInterface.removeIndex('conversations', ['campaign_id', 'turn_number', 'id'], { transaction });
    });
  },
};
