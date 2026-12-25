import { DataTypes, ModelAttributeColumnOptions } from 'sequelize';

// Columns every blueprint table shares. Sequelize changes the definition it is given, so each call makes a new one.

export const primaryKey = (): ModelAttributeColumnOptions => ({
  type: DataTypes.INTEGER,
  autoIncrement: true,
  primaryKey: true,
  allowNull: false,
});

export const foreignKey = (allowNull = false): ModelAttributeColumnOptions => ({
  type: DataTypes.INTEGER,
  allowNull,
});

export const tableOptions = { timestamps: true, underscored: true } as const;
