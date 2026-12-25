import { Model, DataTypes } from 'sequelize';
import sequelize from '@/config/database';
import { foreignKey, primaryKey, tableOptions } from '@/models/blueprint/columns';

class BlueprintClassSpell extends Model {
  declare public id: number;
  declare public class_id: number;
  declare public spell_id: number;
  declare public readonly createdAt: Date;
  declare public readonly updatedAt: Date;
}

BlueprintClassSpell.init(
  {
    id: primaryKey(),
    class_id: foreignKey(),
    spell_id: foreignKey(),
  },
  { sequelize, modelName: 'BlueprintClassSpell', tableName: 'blueprint_class_spells', ...tableOptions }
);

export default BlueprintClassSpell;
