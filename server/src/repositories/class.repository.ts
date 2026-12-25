import { Transaction } from 'sequelize';

// models
import { Class, ClassResource } from '@/models';

// interfaces
import { CreateClassRecord } from '@/interfaces/IClass';

export interface IClassRepository {
  create(record: CreateClassRecord, transaction?: Transaction): Promise<Class>;
  bulkCreate(records: CreateClassRecord[], transaction?: Transaction): Promise<Class[]>;
  countByCampaignId(campaignId: number): Promise<number>;
  findAllByCampaignIdWithResources(campaignId: number): Promise<Class[]>;
  findAllByIdsWithResources(classIds: number[], transaction?: Transaction): Promise<Class[]>;
  findOneByIdWithResources(classId: number, campaignId: number, transaction?: Transaction): Promise<Class | null>;
  findOneById(classId: number, transaction?: Transaction): Promise<Class | null>;
  updateById(classId: number, record: Partial<CreateClassRecord>, transaction?: Transaction): Promise<void>;
  deleteById(classId: number, transaction?: Transaction): Promise<void>;
}

export class ClassRepository implements IClassRepository {
  async create(record: CreateClassRecord, transaction?: Transaction): Promise<Class> {
    return await Class.create(record, { transaction: transaction ?? undefined });
  }

  async bulkCreate(records: CreateClassRecord[], transaction?: Transaction): Promise<Class[]> {
    return await Class.bulkCreate(records, { transaction: transaction ?? undefined, returning: true });
  }

  async countByCampaignId(campaignId: number): Promise<number> {
    return await Class.count({ where: { campaign_id: campaignId } });
  }

  async findAllByCampaignIdWithResources(campaignId: number): Promise<Class[]> {
    return await Class.findAll({
      where: { campaign_id: campaignId },
      include: [
        {
          model: ClassResource,
          as: 'resources',
        },
      ],
      order: [['created_at', 'ASC'], ['id', 'ASC']],
    });
  }

  async findAllByIdsWithResources(classIds: number[], transaction?: Transaction): Promise<Class[]> {
    return await Class.findAll({
      where: { id: classIds },
      include: [{ model: ClassResource, as: 'resources' }],
      transaction: transaction ?? undefined,
      order: [['created_at', 'ASC'], ['id', 'ASC']],
    });
  }

  async findOneByIdWithResources(classId: number, campaignId: number, transaction?: Transaction): Promise<Class | null> {
    return await Class.findOne({
      where: { id: classId, campaign_id: campaignId },
      include: [{ model: ClassResource, as: 'resources' }],
      transaction: transaction ?? undefined,
    });
  }

  async findOneById(classId: number, transaction?: Transaction): Promise<Class | null> {
    return await Class.findByPk(classId, { transaction: transaction ?? undefined });
  }

  async updateById(classId: number, record: Partial<CreateClassRecord>, transaction?: Transaction): Promise<void> {
    await Class.update(record, { where: { id: classId }, transaction: transaction ?? undefined });
  }

  async deleteById(classId: number, transaction?: Transaction): Promise<void> {
    await Class.destroy({ where: { id: classId }, transaction: transaction ?? undefined });
  }
}
