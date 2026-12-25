import { Model, ModelStatic, Transaction, WhereOptions } from 'sequelize';

/**
 * Rows that are a list belonging to one other row and are always rewritten as a whole: class resources,
 * class spells, area factions. There is one instance per table.
 */
export interface IBlueprintChildRepository<TRow extends Model, TRecord extends object> {
  findAllByOwnerIds(ownerIds: number[]): Promise<TRow[]>;
  bulkCreate(records: TRecord[], transaction?: Transaction): Promise<void>;
  deleteByOwnerId(ownerId: number, transaction?: Transaction): Promise<void>;
}

export class BlueprintChildRepository<TRow extends Model, TRecord extends object>
  implements IBlueprintChildRepository<TRow, TRecord>
{
  constructor(
    private model: ModelStatic<TRow>,
    private ownerColumn: string
  ) {}

  async findAllByOwnerIds(ownerIds: number[]): Promise<TRow[]> {
    return await this.model.findAll({
      where: { [this.ownerColumn]: ownerIds } as WhereOptions,
      order: [['id', 'ASC']],
    });
  }

  async bulkCreate(records: TRecord[], transaction?: Transaction): Promise<void> {
    await this.model.bulkCreate(records as TRow['_creationAttributes'][], { transaction: transaction ?? undefined });
  }

  async deleteByOwnerId(ownerId: number, transaction?: Transaction): Promise<void> {
    await this.model.destroy({
      where: { [this.ownerColumn]: ownerId } as WhereOptions,
      transaction: transaction ?? undefined,
    });
  }
}
