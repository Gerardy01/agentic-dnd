import { Model, DataTypes } from 'sequelize';
import sequelize from '@/config/database';
import { foreignKey, primaryKey, tableOptions } from '@/models/blueprint/columns';

class BlueprintFaction extends Model {
  declare public id: number;
  declare public blueprint_id: number;
  declare public name: string;
  declare public description: string | null;
  declare public reputation: string;
  declare public influence: number;
  declare public readonly createdAt: Date;
  declare public readonly updatedAt: Date;
}

BlueprintFaction.init(
  {
    id: primaryKey(),
    blueprint_id: foreignKey(),
    name: { type: DataTypes.STRING(255), allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: true },
    reputation: { type: DataTypes.STRING(30), allowNull: false, defaultValue: 'neutral' },
    influence: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 50 },
  },
  { sequelize, modelName: 'BlueprintFaction', tableName: 'blueprint_factions', ...tableOptions }
);

export default BlueprintFaction;
