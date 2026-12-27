import { Model, DataTypes } from 'sequelize';
import sequelize from '@/config/database';
import { foreignKey, primaryKey, tableOptions } from '@/models/blueprint/columns';
import type { BlueprintCombatProfile } from '@/interfaces/IWorkshop';

class BlueprintNpc extends Model {
  declare public id: number;
  declare public blueprint_id: number;
  declare public race_id: number;
  declare public name: string;
  declare public alignment: string | null;
  declare public appearance: string | null;
  declare public personality: string | null;
  declare public backstory: string | null;
  declare public mannerism: string | null;
  declare public poi_id: number | null;
  declare public position: string | null;
  declare public combat_profile: BlueprintCombatProfile | null;
  declare public readonly createdAt: Date;
  declare public readonly updatedAt: Date;
}

BlueprintNpc.init(
  {
    id: primaryKey(),
    blueprint_id: foreignKey(),
    race_id: foreignKey(),
    name: { type: DataTypes.STRING(255), allowNull: false },
    alignment: { type: DataTypes.STRING(50), allowNull: true },
    appearance: { type: DataTypes.TEXT, allowNull: true },
    personality: { type: DataTypes.TEXT, allowNull: true },
    backstory: { type: DataTypes.TEXT, allowNull: true },
    mannerism: { type: DataTypes.TEXT, allowNull: true },
    poi_id: foreignKey(true),
    position: { type: DataTypes.STRING(50), allowNull: true },
    combat_profile: { type: DataTypes.JSONB, allowNull: true },
  },
  { sequelize, modelName: 'BlueprintNpc', tableName: 'blueprint_npcs', ...tableOptions }
);

export default BlueprintNpc;
