import { Model, DataTypes } from 'sequelize';
import sequelize from '@/config/database';
import { foreignKey, primaryKey, tableOptions } from '@/models/blueprint/columns';
import type { AbilityScores, CreatureAction } from '@/interfaces/ICommon';
import type { MonsterSpeed } from '@/interfaces/IMonster';

class BlueprintMonster extends Model {
  declare public id: number;
  declare public blueprint_id: number;
  declare public name: string;
  declare public description: string | null;
  declare public appearance: string | null;
  declare public alignment: string | null;
  declare public size: string | null;
  declare public type: string | null;
  declare public min_hp: number;
  declare public max_hp: number;
  declare public ac: number;
  declare public cr: number;
  declare public stat: AbilityScores;
  declare public speed: MonsterSpeed | null;
  declare public actions: CreatureAction[];
  declare public readonly createdAt: Date;
  declare public readonly updatedAt: Date;
}

BlueprintMonster.init(
  {
    id: primaryKey(),
    blueprint_id: foreignKey(),
    name: { type: DataTypes.STRING(255), allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: true },
    appearance: { type: DataTypes.TEXT, allowNull: true },
    alignment: { type: DataTypes.STRING(50), allowNull: true },
    size: { type: DataTypes.STRING(20), allowNull: true },
    type: { type: DataTypes.STRING(50), allowNull: true },
    min_hp: { type: DataTypes.INTEGER, allowNull: false },
    max_hp: { type: DataTypes.INTEGER, allowNull: false },
    ac: { type: DataTypes.INTEGER, allowNull: false },
    cr: { type: DataTypes.DECIMAL(4, 2), allowNull: false },
    stat: { type: DataTypes.JSONB, allowNull: false },
    speed: { type: DataTypes.JSONB, allowNull: true },
    actions: { type: DataTypes.JSONB, allowNull: false, defaultValue: [] },
  },
  { sequelize, modelName: 'BlueprintMonster', tableName: 'blueprint_monsters', ...tableOptions }
);

export default BlueprintMonster;
