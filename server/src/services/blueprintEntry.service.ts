import { Transaction } from 'sequelize';
import type { Model } from 'sequelize';

// repositories
import { IBlueprintRowRepository } from '@/repositories/blueprintRow.repository';

// utils
import { DataNotFound } from '@/utils/exceptions';

/** How one kind of entry turns a request body into columns, and a row back into the response */
export type BlueprintEntryMapper<TData, TRow extends Model, TRecord extends object, TReturn> = {
  label: string;
  toRecord: (data: TData) => TRecord;
  toReturn: (row: TRow) => TReturn;
};

/** The rules every list of a blueprint shares: factions, races, spells, items, NPCs and monsters */
export interface IBlueprintEntryService<TData, TRecord extends object, TReturn> {
  list(blueprintId: number): Promise<TReturn[]>;
  count(blueprintId: number): Promise<number>;
  create(blueprintId: number, data: TData, transaction?: Transaction): Promise<TReturn>;
  /** Overwrites the whole row. @throws DataNotFound */
  replace(entryId: number, blueprintId: number, data: TData, transaction?: Transaction): Promise<TReturn>;
  /** Writes some columns of a row that is already known to be there */
  patch(entryId: number, record: Partial<TRecord>, transaction?: Transaction): Promise<void>;
  delete(entryId: number, blueprintId: number, transaction?: Transaction): Promise<void>;
}

export class BlueprintEntryService<TData, TRow extends Model, TRecord extends object, TReturn>
  implements IBlueprintEntryService<TData, TRecord, TReturn>
{
  constructor(
    private repository: IBlueprintRowRepository<TRow, TRecord>,
    private mapper: BlueprintEntryMapper<TData, TRow, TRecord, TReturn>
  ) {}

  async list(blueprintId: number): Promise<TReturn[]> {
    const rows = await this.repository.findAllByBlueprintId(blueprintId);

    return rows.map(this.mapper.toReturn);
  }

  async count(blueprintId: number): Promise<number> {
    return await this.repository.countByBlueprintId(blueprintId);
  }

  async create(blueprintId: number, data: TData, transaction?: Transaction): Promise<TReturn> {
    const row = await this.repository.create(blueprintId, this.mapper.toRecord(data), transaction);

    // Read back: the response also carries what is joined to the row
    return this.mapper.toReturn(await this.requireEntry(row.dataValues.id, blueprintId, transaction));
  }

  async replace(entryId: number, blueprintId: number, data: TData, transaction?: Transaction): Promise<TReturn> {
    await this.requireEntry(entryId, blueprintId, transaction);
    await this.repository.updateById(entryId, this.mapper.toRecord(data), transaction);

    return this.mapper.toReturn(await this.requireEntry(entryId, blueprintId, transaction));
  }

  async patch(entryId: number, record: Partial<TRecord>, transaction?: Transaction): Promise<void> {
    await this.repository.updateById(entryId, record, transaction);
  }

  async delete(entryId: number, blueprintId: number, transaction?: Transaction): Promise<void> {
    await this.requireEntry(entryId, blueprintId, transaction);
    await this.repository.deleteById(entryId, transaction);
  }

  private async requireEntry(entryId: number, blueprintId: number, transaction?: Transaction): Promise<TRow> {
    const row = await this.repository.findOneById(entryId, blueprintId, transaction);
    if (!row) {
      throw new DataNotFound(`${this.mapper.label} not found`);
    }

    return row;
  }
}
