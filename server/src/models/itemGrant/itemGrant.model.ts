import { Model, DataTypes } from 'sequelize';
import sequelize from '@/config/database';
import type { GrantItemEntry } from '@/interfaces/IPlay';

class ItemGrant extends Model {
  declare public id: number;
  declare public campaign_id: number;
  declare public character_id: number;
  declare public poi_id: number | null;
  declare public turn_number: number;
  declare public source: string;
  declare public items: GrantItemEntry[];
  declare public cost: number;
  declare public status: string;
  declare public resolved_at: Date | null;
  declare public readonly createdAt: Date;
}

ItemGrant.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
    campaign_id: { type: DataTypes.INTEGER, allowNull: false },
    character_id: { type: DataTypes.INTEGER, allowNull: false },
    poi_id: { type: DataTypes.INTEGER, allowNull: true },
    turn_number: { type: DataTypes.INTEGER, allowNull: false },
    source: { type: DataTypes.STRING(30), allowNull: false },
    items: { type: DataTypes.JSONB, allowNull: false },
    cost: { type: DataTypes.DECIMAL(10, 2), allowNull: false, defaultValue: 0 },
    status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'pending' },
    resolved_at: { type: DataTypes.DATE, allowNull: true },
  },
  {
    sequelize,
    modelName: 'ItemGrant',
    tableName: 'item_grants',
    timestamps: true,
    underscored: true,
  }
);

export default ItemGrant;
