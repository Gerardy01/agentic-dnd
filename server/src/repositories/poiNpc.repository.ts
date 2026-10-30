import { Transaction } from 'sequelize';

// models
import { POINPC } from '@/models';

// interfaces
import { CreatePOINPCRecord } from '@/interfaces/IWorld';

export interface IPOINPCRepository {
  create(record: CreatePOINPCRecord, transaction?: Transaction): Promise<POINPC>;
  bulkCreate(records: CreatePOINPCRecord[], transaction?: Transaction): Promise<void>;
}

export class POINPCRepository implements IPOINPCRepository {
  async create(record: CreatePOINPCRecord, transaction?: Transaction): Promise<POINPC> {
    return await POINPC.create(record, { transaction: transaction ?? undefined });
  }

  async bulkCreate(records: CreatePOINPCRecord[], transaction?: Transaction): Promise<void> {
    await POINPC.bulkCreate(records, { transaction: transaction ?? undefined });
  }
}
