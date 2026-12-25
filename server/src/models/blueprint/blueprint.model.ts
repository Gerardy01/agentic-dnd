import { Model, DataTypes } from 'sequelize';
import sequelize from '@/config/database';
import { primaryKey, tableOptions } from '@/models/blueprint/columns';

class Blueprint extends Model {
  declare public id: number;
  declare public account_id: string;
  declare public name: string;
  declare public theme_prompt: string | null;
  declare public language: string;
  declare public readonly createdAt: Date;
  declare public readonly updatedAt: Date;
}

Blueprint.init(
  {
    id: primaryKey(),
    account_id: { type: DataTypes.UUID, allowNull: false },
    name: { type: DataTypes.STRING(255), allowNull: false },
    theme_prompt: { type: DataTypes.TEXT, allowNull: true },
    language: { type: DataTypes.STRING(50), allowNull: false, defaultValue: 'en' },
  },
  { sequelize, modelName: 'Blueprint', tableName: 'blueprints', ...tableOptions, paranoid: true }
);

export default Blueprint;
