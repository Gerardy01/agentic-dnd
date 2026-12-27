import { Transaction } from 'sequelize';

// models
import { Inventory, Item } from '@/models';

// interfaces
import { CreateInventoryRecord } from '@/interfaces/IPlay';

export interface IInventoryRepository {
  findAllByCharacterIdWithItem(characterId: number, transaction?: Transaction): Promise<Inventory[]>;
  create(record: CreateInventoryRecord, transaction?: Transaction): Promise<Inventory>;
  updateCount(inventoryId: number, count: number, transaction?: Transaction): Promise<void>;
  deleteById(inventoryId: number, transaction?: Transaction): Promise<void>;
  setEquipped(inventoryId: number, slot: string | null, transaction?: Transaction): Promise<void>;
}

export class InventoryRepository implements IInventoryRepository {
  async findAllByCharacterIdWithItem(characterId: number, transaction?: Transaction): Promise<Inventory[]> {
    return await Inventory.findAll({
      where: { character_id: characterId },
      include: [{ model: Item, as: 'item' }],
      order: [['id', 'ASC']],
      transaction: transaction ?? undefined,
    });
  }

  async create(record: CreateInventoryRecord, transaction?: Transaction): Promise<Inventory> {
    return await Inventory.create(record, { transaction: transaction ?? undefined });
  }

  async updateCount(inventoryId: number, count: number, transaction?: Transaction): Promise<void> {
    await Inventory.update({ count }, { where: { id: inventoryId }, transaction: transaction ?? undefined });
  }

  async setEquipped(inventoryId: number, slot: string | null, transaction?: Transaction): Promise<void> {
    await Inventory.update(
      { equipped: slot !== null, equipped_slot: slot },
      { where: { id: inventoryId }, transaction: transaction ?? undefined }
    );
  }

  async deleteById(inventoryId: number, transaction?: Transaction): Promise<void> {
    await Inventory.destroy({ where: { id: inventoryId }, transaction: transaction ?? undefined });
  }
}
