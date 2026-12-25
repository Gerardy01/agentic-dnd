import { Model, DataTypes } from 'sequelize';
import sequelize from '@/config/database';
import { foreignKey, primaryKey, tableOptions } from '@/models/blueprint/columns';
import type { SpellAttackProperties, SpellCombatProperties, SpellSaveProperties, SpellSchool } from '@/interfaces/ISpell';

class BlueprintSpell extends Model {
  declare public id: number;
  declare public blueprint_id: number;
  declare public name: string;
  declare public description: string | null;
  declare public level: number;
  declare public range: string | null;
  declare public school: SpellSchool | null;
  declare public attack_properties: SpellAttackProperties | null;
  declare public spell_save_properties: SpellSaveProperties | null;
  declare public combat: SpellCombatProperties | null;
  declare public readonly createdAt: Date;
  declare public readonly updatedAt: Date;
}

BlueprintSpell.init(
  {
    id: primaryKey(),
    blueprint_id: foreignKey(),
    name: { type: DataTypes.STRING(255), allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: true },
    level: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    range: { type: DataTypes.STRING(50), allowNull: true },
    school: { type: DataTypes.STRING(50), allowNull: true },
    attack_properties: { type: DataTypes.JSONB, allowNull: true },
    spell_save_properties: { type: DataTypes.JSONB, allowNull: true },
    combat: { type: DataTypes.JSONB, allowNull: true },
  },
  { sequelize, modelName: 'BlueprintSpell', tableName: 'blueprint_spells', ...tableOptions }
);

export default BlueprintSpell;
