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
      order: [['created_at', 'ASC']],
    });
  }

  async findAllByIdsWithResources(classIds: number[], transaction?: Transaction): Promise<Class[]> {
    return await Class.findAll({
      where: { id: classIds },
      include: [{ model: ClassResource, as: 'resources' }],
      transaction: transaction ?? undefined,
      order: [['created_at', 'ASC']],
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
}
