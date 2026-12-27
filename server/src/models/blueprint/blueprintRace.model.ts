import { Model, DataTypes } from 'sequelize';
import sequelize from '@/config/database';
import { foreignKey, primaryKey, tableOptions } from '@/models/blueprint/columns';
import type { RaceTrait } from '@/interfaces/IRace';

class BlueprintRace extends Model {
  declare public id: number;
  declare public blueprint_id: number;
  declare public name: string;
  declare public description: string | null;
  declare public speed: number;
  declare public languages: string[];
  declare public traits: RaceTrait[];
  declare public readonly createdAt: Date;
  declare public readonly updatedAt: Date;
}

BlueprintRace.init(
  {
    id: primaryKey(),
    blueprint_id: foreignKey(),
    name: { type: DataTypes.STRING(255), allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: true },
    speed: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 30 },
    languages: { type: DataTypes.JSONB, allowNull: false, defaultValue: [] },
    traits: { type: DataTypes.JSONB, allowNull: false, defaultValue: [] },
  },
  { sequelize, modelName: 'BlueprintRace', tableName: 'blueprint_races', ...tableOptions }
);

export default BlueprintRace;
