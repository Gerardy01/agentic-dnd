import { Model, DataTypes } from 'sequelize';
import sequelize from '@/config/database';
import { foreignKey, primaryKey, tableOptions } from '@/models/blueprint/columns';

class BlueprintWorld extends Model {
  declare public id: number;
  declare public blueprint_id: number;
  declare public name: string;
  declare public description: string | null;
  declare public currency_name: string;
  declare public descriptive_overview: string | null;
  declare public width_km: number | null;
  declare public readonly createdAt: Date;
  declare public readonly updatedAt: Date;
}

BlueprintWorld.init(
  {
    id: primaryKey(),
    blueprint_id: foreignKey(),
    name: { type: DataTypes.STRING(255), allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: true },
    currency_name: { type: DataTypes.STRING(100), allowNull: false, defaultValue: 'Gold' },
    descriptive_overview: { type: DataTypes.TEXT, allowNull: true },
    width_km: { type: DataTypes.INTEGER, allowNull: true },
  },
  { sequelize, modelName: 'BlueprintWorld', tableName: 'blueprint_worlds', ...tableOptions }
);

export default BlueprintWorld;
