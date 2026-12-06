'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.createTable(
        'skill_checks',
        {
          id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
          campaign_id: {
            type: Sequelize.INTEGER,
            allowNull: false,
            references: { model: 'campaigns', key: 'id' },
            onDelete: 'CASCADE',
          },
          character_id: {
            type: Sequelize.INTEGER,
            allowNull: false,
            references: { model: 'characters', key: 'id' },
            onDelete: 'CASCADE',
          },
          // The turn in which the DM asked for it
          turn_number: { type: Sequelize.INTEGER, allowNull: false },
          kind: { type: Sequelize.STRING(20), allowNull: false },
          skill: { type: Sequelize.STRING(40), allowNull: true },
          ability: { type: Sequelize.STRING(3), allowNull: false },
          dc: { type: Sequelize.INTEGER, allowNull: false },
          // What the DM chose; conditions and armor are added when the dice are rolled
          mode: { type: Sequelize.STRING(20), allowNull: false },
          reason: { type: Sequelize.STRING(120), allowNull: false },
          // Null until rolled
          result: { type: Sequelize.JSONB, allowNull: true },
          // Null until the DM has told what happened
          resolved_turn_number: { type: Sequelize.INTEGER, allowNull: true },
          created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
          updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
        },
        { transaction }
      );

      // A campaign waits on one check at a time
      await queryInterface.addIndex('skill_checks', ['campaign_id'], {
        name: 'skill_checks_one_open_per_campaign',
        unique: true,
        where: { resolved_turn_number: null },
        transaction,
      });
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('skill_checks');
  },
};
