import { Transaction } from 'sequelize';

// models
import { Blueprint } from '@/models';

// interfaces
import { CreateBlueprintRecord, UpdateBlueprintRecord } from '@/interfaces/IWorkshop';

export interface IBlueprintRepository {
  findAllByAccountId(accountId: string): Promise<Blueprint[]>;
  findOneById(blueprintId: number, accountId: string): Promise<Blueprint | null>;
  create(record: CreateBlueprintRecord, transaction?: Transaction): Promise<Blueprint>;
  updateById(blueprintId: number, record: UpdateBlueprintRecord, transaction?: Transaction): Promise<void>;
  delete(blueprint: Blueprint, transaction?: Transaction): Promise<void>;
}

export class BlueprintRepository implements IBlueprintRepository {
  async findAllByAccountId(accountId: string): Promise<Blueprint[]> {
    return await Blueprint.findAll({ where: { account_id: accountId }, order: [['created_at', 'DESC']] });
  }

  async findOneById(blueprintId: number, accountId: string): Promise<Blueprint | null> {
    return await Blueprint.findOne({ where: { id: blueprintId, account_id: accountId } });
  }

  async create(record: CreateBlueprintRecord, transaction?: Transaction): Promise<Blueprint> {
    return await Blueprint.create({ ...record }, { transaction: transaction ?? undefined });
  }

  async updateById(blueprintId: number, record: UpdateBlueprintRecord, transaction?: Transaction): Promise<void> {
    await Blueprint.update(record, { where: { id: blueprintId }, transaction: transaction ?? undefined });
  }

  async delete(blueprint: Blueprint, transaction?: Transaction): Promise<void> {
    await blueprint.destroy({ transaction: transaction ?? undefined });
  }
}
