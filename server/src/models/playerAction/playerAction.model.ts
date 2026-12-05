import { Model, DataTypes } from 'sequelize';
import sequelize from '@/config/database';
import type { PlayerActionPayload } from '@/interfaces/IPlay';

class PlayerAction extends Model {
  declare public id: number;
  declare public campaign_id: number;
  declare public character_id: number;
  declare public type: string;
  declare public payload: PlayerActionPayload;
  declare public turn_number: number | null;
  declare public readonly createdAt: Date;
}

PlayerAction.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
    campaign_id: { type: DataTypes.INTEGER, allowNull: false },
    character_id: { type: DataTypes.INTEGER, allowNull: false },
    type: { type: DataTypes.STRING(30), allowNull: false },
    payload: { type: DataTypes.JSONB, allowNull: false },
    turn_number: { type: DataTypes.INTEGER, allowNull: true },
  },
  {
    sequelize,
    modelName: 'PlayerAction',
    tableName: 'player_actions',
    timestamps: true,
    updatedAt: false,
    underscored: true,
  }
);

export default PlayerAction;
