import { Model, DataTypes } from 'sequelize';
import sequelize from '@/config/database';
import type { Combatant, CombatLogEntry, CombatTurnState } from '@/interfaces/ICombat';

class Combat extends Model {
  declare public id: number;
  declare public campaign_id: number;
  declare public poi_id: number;
  declare public status: string;
  declare public outcome: string | null;
  declare public started_by: string;
  declare public round: number;
  declare public turn_index: number;
  declare public combatants: Combatant[];
  declare public turn: CombatTurnState;
  declare public log: CombatLogEntry[];
  declare public resolved_turn_number: number | null;
  declare public readonly created_at: Date;
  declare public readonly updated_at: Date;
}

Combat.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
    campaign_id: { type: DataTypes.INTEGER, allowNull: false },
    poi_id: { type: DataTypes.INTEGER, allowNull: false },
    status: { type: DataTypes.STRING(20), allowNull: false },
    outcome: { type: DataTypes.STRING(30), allowNull: true },
    started_by: { type: DataTypes.STRING(20), allowNull: false },
    round: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
    turn_index: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    combatants: { type: DataTypes.JSONB, allowNull: false, defaultValue: [] },
    turn: { type: DataTypes.JSONB, allowNull: false },
    log: { type: DataTypes.JSONB, allowNull: false, defaultValue: [] },
    resolved_turn_number: { type: DataTypes.INTEGER, allowNull: true },
  },
  {
    sequelize,
    modelName: 'Combat',
    tableName: 'combats',
    timestamps: true,
    underscored: true,
  }
);

export default Combat;
