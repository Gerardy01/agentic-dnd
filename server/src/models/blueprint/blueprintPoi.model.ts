import { Model, DataTypes } from 'sequelize';
import sequelize from '@/config/database';
import { foreignKey, primaryKey, tableOptions } from '@/models/blueprint/columns';
import type { PoiTileDisplay } from '@/interfaces/IWorld';

class BlueprintPoi extends Model {
  declare public id: number;
  declare public area_id: number;
  declare public name: string;
  declare public type: string;
  declare public description: string | null;
  declare public descriptive_overview: string | null;
  declare public descriptive_location: string | null;
  declare public map: string | null;
  declare public tile_display: PoiTileDisplay | null;
  declare public world_x: number | null;
  declare public world_y: number | null;
  declare public lore_title: string | null;
  declare public lore_content: string | null;
  declare public readonly createdAt: Date;
  declare public readonly updatedAt: Date;
}

BlueprintPoi.init(
  {
    id: primaryKey(),
    area_id: foreignKey(),
    name: { type: DataTypes.STRING(255), allowNull: false },
    type: { type: DataTypes.STRING(50), allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: true },
    descriptive_overview: { type: DataTypes.TEXT, allowNull: true },
    descriptive_location: { type: DataTypes.TEXT, allowNull: true },
    map: { type: DataTypes.TEXT, allowNull: true },
    tile_display: { type: DataTypes.JSONB, allowNull: true },
    world_x: { type: DataTypes.REAL, allowNull: true },
    world_y: { type: DataTypes.REAL, allowNull: true },
    lore_title: { type: DataTypes.STRING(150), allowNull: true },
    lore_content: { type: DataTypes.TEXT, allowNull: true },
  },
  { sequelize, modelName: 'BlueprintPoi', tableName: 'blueprint_pois', ...tableOptions }
);

export default BlueprintPoi;
