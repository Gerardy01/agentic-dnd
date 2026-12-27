import { Transaction } from 'sequelize';
import type { Model } from 'sequelize';

// repositories
import { IContentRowRepository } from '@/repositories/contentRow.repository';

// interfaces
import { NpcWithDetailsReturn } from '@/interfaces/INpc';
import { BlueprintNpcData } from '@/interfaces/IWorkshop';

// utils
import { DataNotFound } from '@/utils/exceptions';

/** How one kind of entry turns a request body into columns, and a row back into the response */
export type ContentEntryMapper<TData, TRow extends Model, TRecord extends object, TReturn> = {
  label: string;
  toRecord: (data: TData) => TRecord;
  /** The owner's id is answered as `campaignId`, also for a blueprint, so the same cards can show it */
  toReturn: (row: TRow, ownerId: number) => TReturn;
};

/** The rules every list of a blueprint or a campaign shares: factions, races, spells, items, NPCs and monsters */
export interface IContentEntryService<TData, TReturn> {
  list(ownerId: number): Promise<TReturn[]>;
  count(ownerId: number): Promise<number>;
  create(ownerId: number, data: TData, transaction?: Transaction): Promise<TReturn>;
  /** Overwrites the whole row. @throws DataNotFound */
  replace(entryId: number, ownerId: number, data: TData, transaction?: Transaction): Promise<TReturn>;
  delete(entryId: number, ownerId: number, transaction?: Transaction): Promise<void>;
}

export class ContentEntryService<TData, TRow extends Model, TRecord extends object, TReturn>
  implements IContentEntryService<TData, TReturn>
{
  constructor(
    protected repository: IContentRowRepository<TRow, TRecord>,
    protected mapper: ContentEntryMapper<TData, TRow, TRecord, TReturn>
  ) {}

  async list(ownerId: number): Promise<TReturn[]> {
    const rows = await this.repository.findAllByOwnerId(ownerId);

    return rows.map((row) => this.mapper.toReturn(row, ownerId));
  }

  async count(ownerId: number): Promise<number> {
    return await this.repository.countByOwnerId(ownerId);
  }

  async create(ownerId: number, data: TData, transaction?: Transaction): Promise<TReturn> {
    const row = await this.repository.create(ownerId, this.mapper.toRecord(data), transaction);

    // Read back: the response also carries what is joined to the row
    return this.mapper.toReturn(await this.requireEntry(row.dataValues.id, ownerId, transaction), ownerId);
  }

  async replace(entryId: number, ownerId: number, data: TData, transaction?: Transaction): Promise<TReturn> {
    await this.requireEntry(entryId, ownerId, transaction);
    await this.repository.updateById(entryId, this.mapper.toRecord(data), transaction);

    return this.mapper.toReturn(await this.requireEntry(entryId, ownerId, transaction), ownerId);
  }

  async delete(entryId: number, ownerId: number, transaction?: Transaction): Promise<void> {
    await this.requireEntry(entryId, ownerId, transaction);
    await this.repository.deleteById(entryId, transaction);
  }

  protected async requireEntry(entryId: number, ownerId: number, transaction?: Transaction): Promise<TRow> {
    const row = await this.repository.findOneById(entryId, ownerId, transaction);
    if (!row) {
      throw new DataNotFound(`${this.mapper.label} not found`);
    }

    return row;
  }
}

/** NPCs can also be moved to another tile of their place, when its map is redrawn */
export interface IContentNpcService extends IContentEntryService<BlueprintNpcData, NpcWithDetailsReturn> {
  moveTo(npcId: number, position: string, transaction?: Transaction): Promise<void>;
}
