import { Model, DataTypes } from 'sequelize';
import sequelize from '@/config/database';
import Account from '@/models/account/account.model';
import { CampaignKindEnum } from '@/utils/enums';

class Campaign extends Model {
  declare public id: number;
  declare public account_id: string;
  declare public name: string;
  declare public theme_prompt: string | null;
  declare public language: string;
  declare public kind: string;
  declare public source_blueprint_id: number | null;
  declare public readonly created_at: Date;
  declare public readonly updated_at: Date;
  declare public readonly deleted_at: Date | null;
}

Campaign.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
      allowNull: false,
    },
    account_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: Account,
        key: 'id',
      },
      onDelete: 'CASCADE',
    },
    name: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    theme_prompt: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    language: {
      type: DataTypes.STRING(50),
      allowNull: false,
      defaultValue: 'en',
    },
    kind: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: CampaignKindEnum.CAMPAIGN,
    },
    source_blueprint_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
  },
  {
    sequelize,
    modelName: 'Campaign',
    tableName: 'campaigns',
    timestamps: true,
    paranoid: true,
    underscored: true,
  }
);

export default Campaign;
