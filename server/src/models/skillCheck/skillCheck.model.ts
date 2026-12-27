import { Model, DataTypes } from 'sequelize';
import sequelize from '@/config/database';
import type { CheckResult } from '@/interfaces/ICheck';

class SkillCheck extends Model {
  declare public id: number;
  declare public campaign_id: number;
  declare public character_id: number;
  declare public turn_number: number;
  declare public kind: string;
  declare public skill: string | null;
  declare public ability: string;
  declare public dc: number;
  declare public mode: string;
  declare public reason: string;
  declare public result: CheckResult | null;
  declare public resolved_turn_number: number | null;
}

SkillCheck.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
    campaign_id: { type: DataTypes.INTEGER, allowNull: false },
    character_id: { type: DataTypes.INTEGER, allowNull: false },
    turn_number: { type: DataTypes.INTEGER, allowNull: false },
    kind: { type: DataTypes.STRING(20), allowNull: false },
    skill: { type: DataTypes.STRING(40), allowNull: true },
    ability: { type: DataTypes.STRING(3), allowNull: false },
    dc: { type: DataTypes.INTEGER, allowNull: false },
    mode: { type: DataTypes.STRING(20), allowNull: false },
    reason: { type: DataTypes.STRING(120), allowNull: false },
    result: { type: DataTypes.JSONB, allowNull: true },
    resolved_turn_number: { type: DataTypes.INTEGER, allowNull: true },
  },
  {
    sequelize,
    modelName: 'SkillCheck',
    tableName: 'skill_checks',
    timestamps: true,
    underscored: true,
  }
);

export default SkillCheck;
