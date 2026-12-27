'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const { INTEGER, STRING, TEXT, REAL, JSONB, DECIMAL, DATE, UUID } = Sequelize;

    const required = (type, extra = {}) => ({ type, allowNull: false, ...extra });
    const optional = (type) => ({ type, allowNull: true });
    const reference = (table, onDelete = 'CASCADE', allowNull = false) => ({
      type: INTEGER,
      allowNull,
      references: { model: table, key: 'id' },
      onDelete,
    });

    await queryInterface.sequelize.transaction(async (transaction) => {
      /** Every table gets an id and timestamps, and an index on each column it is looked up by */
      const createTable = async (name, columns, indexes) => {
        await queryInterface.createTable(
          name,
          {
            id: { type: INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
            ...columns,
            created_at: required(DATE),
            updated_at: required(DATE),
          },
          { transaction }
        );
        for (const fields of indexes) {
          await queryInterface.addIndex(name, fields, { transaction });
        }
      };

      await createTable(
        'blueprints',
        {
          account_id: required(UUID, { references: { model: 'accounts', key: 'id' }, onDelete: 'CASCADE' }),
          name: required(STRING(255)),
          theme_prompt: optional(TEXT),
          language: required(STRING(50), { defaultValue: 'en' }),
          deleted_at: optional(DATE),
        },
        [['account_id']]
      );

      // The world and its map are one form, so they are one table
      await createTable(
        'blueprint_worlds',
        {
          blueprint_id: { ...reference('blueprints'), unique: true },
          name: required(STRING(255)),
          description: optional(TEXT),
          currency_name: required(STRING(100), { defaultValue: 'Gold' }),
          descriptive_overview: optional(TEXT),
          width_km: optional(INTEGER),
        },
        []
      );

      await createTable(
        'blueprint_factions',
        {
          blueprint_id: reference('blueprints'),
          name: required(STRING(255)),
          description: optional(TEXT),
          reputation: required(STRING(30), { defaultValue: 'neutral' }),
          influence: required(INTEGER, { defaultValue: 50 }),
        },
        [['blueprint_id']]
      );

      await createTable(
        'blueprint_areas',
        {
          blueprint_id: reference('blueprints'),
          parent_area_id: reference('blueprint_areas', 'CASCADE', true),
          depth: required(INTEGER, { defaultValue: 0 }),
          path: optional(STRING(500)),
          level_type: required(STRING(50)),
          name: required(STRING(255)),
          description: optional(TEXT),
          descriptive_overview: optional(TEXT),
          descriptive_location: optional(TEXT),
          world_x: optional(REAL),
          world_y: optional(REAL),
          world_radius: optional(REAL),
          lore_title: optional(STRING(150)),
          lore_content: optional(TEXT),
        },
        [['blueprint_id'], ['parent_area_id']]
      );

      await createTable(
        'blueprint_area_factions',
        { area_id: reference('blueprint_areas'), faction_id: reference('blueprint_factions') },
        [['area_id'], ['faction_id']]
      );

      await createTable(
        'blueprint_pois',
        {
          area_id: reference('blueprint_areas'),
          name: required(STRING(255)),
          type: required(STRING(50)),
          description: optional(TEXT),
          descriptive_overview: optional(TEXT),
          descriptive_location: optional(TEXT),
          map: optional(TEXT),
          tile_display: optional(JSONB),
          world_x: optional(REAL),
          world_y: optional(REAL),
          lore_title: optional(STRING(150)),
          lore_content: optional(TEXT),
        },
        [['area_id']]
      );

      await createTable(
        'blueprint_races',
        {
          blueprint_id: reference('blueprints'),
          name: required(STRING(255)),
          description: optional(TEXT),
          speed: required(INTEGER, { defaultValue: 30 }),
          languages: required(JSONB, { defaultValue: [] }),
          traits: required(JSONB, { defaultValue: [] }),
        },
        [['blueprint_id']]
      );

      await createTable(
        'blueprint_classes',
        {
          blueprint_id: reference('blueprints'),
          name: required(STRING(255)),
          description: optional(TEXT),
          hit_die: required(INTEGER),
          saving_throws: required(JSONB, { defaultValue: [] }),
          spellcasting_properties: optional(JSONB),
          features: required(JSONB, { defaultValue: [] }),
        },
        [['blueprint_id']]
      );

      await createTable(
        'blueprint_class_resources',
        {
          class_id: reference('blueprint_classes'),
          name: required(STRING(100)),
          description: optional(TEXT),
          max_per_level: required(JSONB),
          resource_recovery: optional(JSONB),
          usage: optional(JSONB),
        },
        [['class_id']]
      );

      await createTable(
        'blueprint_spells',
        {
          blueprint_id: reference('blueprints'),
          name: required(STRING(255)),
          description: optional(TEXT),
          level: required(INTEGER, { defaultValue: 0 }),
          range: optional(STRING(50)),
          school: optional(STRING(50)),
          attack_properties: optional(JSONB),
          spell_save_properties: optional(JSONB),
          combat: optional(JSONB),
        },
        [['blueprint_id']]
      );

      await createTable(
        'blueprint_class_spells',
        { class_id: reference('blueprint_classes'), spell_id: reference('blueprint_spells') },
        [['class_id'], ['spell_id']]
      );

      await createTable(
        'blueprint_items',
        {
          blueprint_id: reference('blueprints'),
          name: required(STRING(255)),
          description: optional(TEXT),
          appearance: optional(TEXT),
          type: required(STRING(20)),
          category: optional(STRING(50)),
          rarity: optional(STRING(20)),
          equip_slot: optional(STRING(30)),
          cost: required(DECIMAL(10, 2), { defaultValue: 0 }),
          weight: required(DECIMAL(6, 2), { defaultValue: 0 }),
          weapon_properties: optional(JSONB),
          armor_properties: optional(JSONB),
          flat_bonus: optional(JSONB),
          override_bonus: optional(JSONB),
        },
        [['blueprint_id']]
      );

      // An NPC's place and combat profile are one each, so they are columns of the NPC
      await createTable(
        'blueprint_npcs',
        {
          blueprint_id: reference('blueprints'),
          // NO ACTION rather than RESTRICT: deleting a whole blueprint must still cascade
          race_id: reference('blueprint_races', 'NO ACTION'),
          name: required(STRING(255)),
          alignment: optional(STRING(50)),
          appearance: optional(TEXT),
          personality: optional(TEXT),
          backstory: optional(TEXT),
          mannerism: optional(TEXT),
          poi_id: reference('blueprint_pois', 'SET NULL', true),
          position: optional(STRING(50)),
          combat_profile: optional(JSONB),
        },
        [['blueprint_id'], ['race_id'], ['poi_id']]
      );

      await createTable(
        'blueprint_monsters',
        {
          blueprint_id: reference('blueprints'),
          name: required(STRING(255)),
          description: optional(TEXT),
          appearance: optional(TEXT),
          alignment: optional(STRING(50)),
          size: optional(STRING(20)),
          type: optional(STRING(50)),
          min_hp: required(INTEGER),
          max_hp: required(INTEGER),
          ac: required(INTEGER),
          cr: required(DECIMAL(4, 2)),
          stat: required(JSONB),
          speed: optional(JSONB),
          actions: required(JSONB, { defaultValue: [] }),
        },
        [['blueprint_id']]
      );

      // The only trace of the Workshop on the campaign side
      await queryInterface.addColumn(
        'campaigns',
        'source_blueprint_id',
        reference('blueprints', 'SET NULL', true),
        { transaction }
      );
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.removeColumn('campaigns', 'source_blueprint_id', { transaction });
      // Children before what they point at
      for (const table of [
        'blueprint_monsters',
        'blueprint_npcs',
        'blueprint_items',
        'blueprint_class_spells',
        'blueprint_spells',
        'blueprint_class_resources',
        'blueprint_classes',
        'blueprint_races',
        'blueprint_pois',
        'blueprint_area_factions',
        'blueprint_areas',
        'blueprint_factions',
        'blueprint_worlds',
        'blueprints',
      ]) {
        await queryInterface.dropTable(table, { transaction });
      }
    });
  },
};
