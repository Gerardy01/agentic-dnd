import { Model, DataTypes } from 'sequelize';
import sequelize from '@/config/database';
import { foreignKey, primaryKey, tableOptions } from '@/models/blueprint/columns';
import type { ArmorProperties, StatBonus, WeaponProperties } from '@/interfaces/IItem';

class BlueprintItem extends Model {
  declare public id: number;
  declare public blueprint_id: number;
  declare public name: string;
  declare public description: string | null;
  declare public appearance: string | null;
  declare public type: string;
  declare public category: string | null;
  declare public rarity: string | null;
  declare public equip_slot: string | null;
  declare public cost: number;
  declare public weight: number;
  declare public weapon_properties: WeaponProperties | null;
  declare public armor_properties: ArmorProperties | null;
  declare public flat_bonus: StatBonus[] | null;
  declare public override_bonus: StatBonus[] | null;
  declare public readonly createdAt: Date;
  declare public readonly updatedAt: Date;
}

BlueprintItem.init(
  {
    id: primaryKey(),
    blueprint_id: foreignKey(),
    name: { type: DataTypes.STRING(255), allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: true },
    appearance: { type: DataTypes.TEXT, allowNull: true },
    type: { type: DataTypes.STRING(20), allowNull: false },
    category: { type: DataTypes.STRING(50), allowNull: true },
    rarity: { type: DataTypes.STRING(20), allowNull: true },
    equip_slot: { type: DataTypes.STRING(30), allowNull: true },
    cost: { type: DataTypes.DECIMAL(10, 2), allowNull: false, defaultValue: 0 },
    weight: { type: DataTypes.DECIMAL(6, 2), allowNull: false, defaultValue: 0 },
    weapon_properties: { type: DataTypes.JSONB, allowNull: true },
    armor_properties: { type: DataTypes.JSONB, allowNull: true },
    flat_bonus: { type: DataTypes.JSONB, allowNull: true },
    override_bonus: { type: DataTypes.JSONB, allowNull: true },
  },
  { sequelize, modelName: 'BlueprintItem', tableName: 'blueprint_items', ...tableOptions }
);

export default BlueprintItem;
