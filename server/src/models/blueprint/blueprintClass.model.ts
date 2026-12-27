import { Model, DataTypes } from 'sequelize';
import sequelize from '@/config/database';
import { foreignKey, primaryKey, tableOptions } from '@/models/blueprint/columns';
import type { AbilityKey } from '@/constants/dndRules';
import type { ClassFeature, SpellcastingProperties } from '@/interfaces/IClass';

class BlueprintClass extends Model {
  declare public id: number;
  declare public blueprint_id: number;
  declare public name: string;
  declare public description: string | null;
  declare public hit_die: number;
  declare public saving_throws: AbilityKey[];
  declare public spellcasting_properties: SpellcastingProperties | null;
  declare public features: ClassFeature[];
  declare public readonly createdAt: Date;
  declare public readonly updatedAt: Date;
}

BlueprintClass.init(
  {
    id: primaryKey(),
    blueprint_id: foreignKey(),
    name: { type: DataTypes.STRING(255), allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: true },
    hit_die: { type: DataTypes.INTEGER, allowNull: false },
    saving_throws: { type: DataTypes.JSONB, allowNull: false, defaultValue: [] },
    spellcasting_properties: { type: DataTypes.JSONB, allowNull: true },
    features: { type: DataTypes.JSONB, allowNull: false, defaultValue: [] },
  },
  { sequelize, modelName: 'BlueprintClass', tableName: 'blueprint_classes', ...tableOptions }
);

export default BlueprintClass;
