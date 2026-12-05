import { Model, DataTypes } from 'sequelize';
import sequelize from '@/config/database';

class CharacterCondition extends Model {
  declare public id: number;
  declare public character_id: number;
  declare public condition: string;
  declare public label: string | null;
  declare public description: string | null;
  declare public level: number | null;
  declare public source: string | null;
  declare public ttl: number | null;
  declare public readonly createdAt: Date;
}

CharacterCondition.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
    character_id: { type: DataTypes.INTEGER, allowNull: false },
    condition: { type: DataTypes.STRING(30), allowNull: false },
    label: { type: DataTypes.STRING(100), allowNull: true },
    description: { type: DataTypes.TEXT, allowNull: true },
    level: { type: DataTypes.INTEGER, allowNull: true },
    source: { type: DataTypes.STRING(30), allowNull: true },
    ttl: { type: DataTypes.INTEGER, allowNull: true },
  },
  {
    sequelize,
    modelName: 'CharacterCondition',
    tableName: 'character_conditions',
    timestamps: true,
    underscored: true,
  }
);

export default CharacterCondition;
