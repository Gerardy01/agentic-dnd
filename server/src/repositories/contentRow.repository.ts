import { Includeable, Model, ModelStatic, Order, Transaction, WhereOptions } from 'sequelize';

/** A table whose rows belong to one owner row: a blueprint, a campaign, a map… There is one instance per table. */
export interface IContentRowRepository<TRow extends Model, TRecord extends object> {
  findAllByOwnerId(ownerId: number, transaction?: Transaction): Promise<TRow[]>;
  findOneById(rowId: number, ownerId: number, transaction?: Transaction): Promise<TRow | null>;
  countByOwnerId(ownerId: number): Promise<number>;
  create(ownerId: number, record: TRecord, transaction?: Transaction): Promise<TRow>;
  updateById(rowId: number, record: Partial<TRecord>, transaction?: Transaction): Promise<void>;
  deleteById(rowId: number, transaction?: Transaction): Promise<void>;
}

export class ContentRowRepository<TRow extends Model, TRecord extends object>
  implements IContentRowRepository<TRow, TRecord>
{
  constructor(
    private model: ModelStatic<TRow>,
    private ownerColumn: string,
    private query: { include?: Includeable[]; order?: Order } = {}
  ) {}

  async findAllByOwnerId(ownerId: number, transaction?: Transaction): Promise<TRow[]> {
    return await this.model.findAll({
      where: { [this.ownerColumn]: ownerId } as WhereOptions,
      include: this.query.include,
      order: this.query.order ?? [['id', 'ASC']],
      transaction: transaction ?? undefined,
    });
  }

  async findOneById(rowId: number, ownerId: number, transaction?: Transaction): Promise<TRow | null> {
    return await this.model.findOne({
      where: { id: rowId, [this.ownerColumn]: ownerId } as WhereOptions,
      include: this.query.include,
      transaction: transaction ?? undefined,
    });
  }

  async countByOwnerId(ownerId: number): Promise<number> {
    return await this.model.count({ where: { [this.ownerColumn]: ownerId } as WhereOptions });
  }

  async create(ownerId: number, record: TRecord, transaction?: Transaction): Promise<TRow> {
    const values = { ...record, [this.ownerColumn]: ownerId } as TRow['_creationAttributes'];

    return await this.model.create(values, { transaction: transaction ?? undefined });
  }

  async updateById(rowId: number, record: Partial<TRecord>, transaction?: Transaction): Promise<void> {
    await this.model.update(record as Partial<TRow['_attributes']>, {
      where: { id: rowId } as WhereOptions,
      transaction: transaction ?? undefined,
    });
  }

  async deleteById(rowId: number, transaction?: Transaction): Promise<void> {
    await this.model.destroy({ where: { id: rowId } as WhereOptions, transaction: transaction ?? undefined });
  }
}
