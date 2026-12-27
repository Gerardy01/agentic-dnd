import { Model, DataTypes } from 'sequelize';
import sequelize from '@/config/database';
import { foreignKey, primaryKey, tableOptions } from '@/models/blueprint/columns';

class BlueprintAreaFaction extends Model {
  declare public id: number;
  declare public area_id: number;
  declare public faction_id: number;
  declare public readonly createdAt: Date;
  declare public readonly updatedAt: Date;
}

BlueprintAreaFaction.init(
  {
    id: primaryKey(),
    area_id: foreignKey(),
    faction_id: foreignKey(),
  },
  { sequelize, modelName: 'BlueprintAreaFaction', tableName: 'blueprint_area_factions', ...tableOptions }
);

export default BlueprintAreaFaction;
