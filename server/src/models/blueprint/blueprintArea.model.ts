import { Model, DataTypes } from 'sequelize';
import sequelize from '@/config/database';
import { foreignKey, primaryKey, tableOptions } from '@/models/blueprint/columns';

class BlueprintArea extends Model {
  declare public id: number;
  declare public blueprint_id: number;
  declare public parent_area_id: number | null;
  declare public depth: number;
  declare public path: string | null;
  declare public level_type: string;
  declare public name: string;
  declare public description: string | null;
  declare public descriptive_overview: string | null;
  declare public descriptive_location: string | null;
  declare public world_x: number | null;
  declare public world_y: number | null;
  declare public world_radius: number | null;
  declare public lore_title: string | null;
  declare public lore_content: string | null;
  declare public readonly createdAt: Date;
  declare public readonly updatedAt: Date;
}

BlueprintArea.init(
  {
    id: primaryKey(),
    blueprint_id: foreignKey(),
    parent_area_id: foreignKey(true),
    depth: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    path: { type: DataTypes.STRING(500), allowNull: true },
    level_type: { type: DataTypes.STRING(50), allowNull: false },
    name: { type: DataTypes.STRING(255), allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: true },
    descriptive_overview: { type: DataTypes.TEXT, allowNull: true },
    descriptive_location: { type: DataTypes.TEXT, allowNull: true },
    world_x: { type: DataTypes.REAL, allowNull: true },
    world_y: { type: DataTypes.REAL, allowNull: true },
    world_radius: { type: DataTypes.REAL, allowNull: true },
    lore_title: { type: DataTypes.STRING(150), allowNull: true },
    lore_content: { type: DataTypes.TEXT, allowNull: true },
  },
  { sequelize, modelName: 'BlueprintArea', tableName: 'blueprint_areas', ...tableOptions }
);

export default BlueprintArea;
