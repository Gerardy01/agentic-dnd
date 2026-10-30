import { Transaction } from 'sequelize';

// models
import { ClassSpell } from '@/models';

// interfaces
import { CreateClassSpellRecord } from '@/interfaces/IClass';

export interface IClassSpellRepository {
  create(record: CreateClassSpellRecord, transaction?: Transaction): Promise<ClassSpell>;
  bulkCreateIgnoringDuplicates(records: CreateClassSpellRecord[], transaction?: Transaction): Promise<void>;
  findAllByClassIds(classIds: number[]): Promise<ClassSpell[]>;
}

export class ClassSpellRepository implements IClassSpellRepository {
  async create(record: CreateClassSpellRecord, transaction?: Transaction): Promise<ClassSpell> {
    return await ClassSpell.create(record, { transaction: transaction ?? undefined });
  }

  async bulkCreateIgnoringDuplicates(records: CreateClassSpellRecord[], transaction?: Transaction): Promise<void> {
    await ClassSpell.bulkCreate(records, { transaction: transaction ?? undefined, ignoreDuplicates: true });
  }

  async findAllByClassIds(classIds: number[]): Promise<ClassSpell[]> {
    return await ClassSpell.findAll({ where: { class_id: classIds } });
  }
}
