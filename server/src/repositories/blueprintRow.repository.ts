import { Includeable, Model, ModelStatic, Order, Transaction, WhereOptions } from 'sequelize';

/** A blueprint table whose rows belong straight to a blueprint. There is one instance per table. */
export interface IBlueprintRowRepository<TRow extends Model, TRecord extends object> {
  findAllByBlueprintId(blueprintId: number, transaction?: Transaction): Promise<TRow[]>;
  findOneById(rowId: number, blueprintId: number, transaction?: Transaction): Promise<TRow | null>;
  countByBlueprintId(blueprintId: number): Promise<number>;
  create(blueprintId: number, record: TRecord, transaction?: Transaction): Promise<TRow>;
  updateById(rowId: number, record: Partial<TRecord>, transaction?: Transaction): Promise<void>;
  deleteById(rowId: number, transaction?: Transaction): Promise<void>;
}

export class BlueprintRowRepository<TRow extends Model, TRecord extends object>
  implements IBlueprintRowRepository<TRow, TRecord>
{
  constructor(
    private model: ModelStatic<TRow>,
    private query: { include?: Includeable[]; order?: Order } = {}
  ) {}

  async findAllByBlueprintId(blueprintId: number, transaction?: Transaction): Promise<TRow[]> {
    return await this.model.findAll({
      where: { blueprint_id: blueprintId } as WhereOptions,
      include: this.query.include,
      order: this.query.order ?? [['id', 'ASC']],
      transaction: transaction ?? undefined,
    });
  }

  async findOneById(rowId: number, blueprintId: number, transaction?: Transaction): Promise<TRow | null> {
    return await this.model.findOne({
      where: { id: rowId, blueprint_id: blueprintId } as WhereOptions,
      include: this.query.include,
      transaction: transaction ?? undefined,
    });
  }

  async countByBlueprintId(blueprintId: number): Promise<number> {
    return await this.model.count({ where: { blueprint_id: blueprintId } as WhereOptions });
  }

  async create(blueprintId: number, record: TRecord, transaction?: Transaction): Promise<TRow> {
    const values = { ...record, blueprint_id: blueprintId } as TRow['_creationAttributes'];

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
