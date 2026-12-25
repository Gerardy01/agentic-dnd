import { Model, DataTypes } from 'sequelize';
import sequelize from '@/config/database';
import { foreignKey, primaryKey, tableOptions } from '@/models/blueprint/columns';
import type { ClassResourceUsage, ResourceMaxPerLevel, ResourceRecovery } from '@/interfaces/IClass';

class BlueprintClassResource extends Model {
  declare public id: number;
  declare public class_id: number;
  declare public name: string;
  declare public description: string | null;
  declare public max_per_level: ResourceMaxPerLevel[];
  declare public resource_recovery: ResourceRecovery | null;
  declare public usage: ClassResourceUsage | null;
  declare public readonly createdAt: Date;
  declare public readonly updatedAt: Date;
}

BlueprintClassResource.init(
  {
    id: primaryKey(),
    class_id: foreignKey(),
    name: { type: DataTypes.STRING(100), allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: true },
    max_per_level: { type: DataTypes.JSONB, allowNull: false },
    resource_recovery: { type: DataTypes.JSONB, allowNull: true },
    usage: { type: DataTypes.JSONB, allowNull: true },
  },
  { sequelize, modelName: 'BlueprintClassResource', tableName: 'blueprint_class_resources', ...tableOptions }
);

export default BlueprintClassResource;
