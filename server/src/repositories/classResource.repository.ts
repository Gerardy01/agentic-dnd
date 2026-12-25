import { Transaction } from 'sequelize';

// models
import { ClassResource } from '@/models';

// interfaces
import { CreateClassResourceRecord } from '@/interfaces/IClass';

export interface IClassResourceRepository {
  create(record: CreateClassResourceRecord, transaction?: Transaction): Promise<ClassResource>;
  bulkCreate(records: CreateClassResourceRecord[], transaction?: Transaction): Promise<void>;
  deleteByClassId(classId: number, transaction?: Transaction): Promise<void>;
}

export class ClassResourceRepository implements IClassResourceRepository {
  async create(record: CreateClassResourceRecord, transaction?: Transaction): Promise<ClassResource> {
    return await ClassResource.create(record, { transaction: transaction ?? undefined });
  }

  async bulkCreate(records: CreateClassResourceRecord[], transaction?: Transaction): Promise<void> {
    await ClassResource.bulkCreate(records, { transaction: transaction ?? undefined });
  }

  async deleteByClassId(classId: number, transaction?: Transaction): Promise<void> {
    await ClassResource.destroy({ where: { class_id: classId }, transaction: transaction ?? undefined });
  }
}
