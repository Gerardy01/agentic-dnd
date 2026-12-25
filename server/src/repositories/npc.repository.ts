import { Transaction } from 'sequelize';

// models
import { NPC, NPCCombatProfile, Race, POINPC, POI } from '@/models';

// interfaces
import { CreateNpcRecord, UpdateNpcRecord } from '@/interfaces/INpc';

export interface INpcRepository {
  create(record: CreateNpcRecord, transaction?: Transaction): Promise<NPC>;
  bulkCreate(records: CreateNpcRecord[], transaction?: Transaction): Promise<NPC[]>;
  countByCampaignId(campaignId: number): Promise<number>;
  findAllByCampaignIdWithDetails(campaignId: number): Promise<NPC[]>;
  findOneById(npcId: number, campaignId: number, transaction?: Transaction): Promise<NPC | null>;
  updateById(npcId: number, record: UpdateNpcRecord | Partial<CreateNpcRecord>, transaction?: Transaction): Promise<void>;
  deleteById(npcId: number, transaction?: Transaction): Promise<void>;
}

export class NpcRepository implements INpcRepository {
  async create(record: CreateNpcRecord, transaction?: Transaction): Promise<NPC> {
    return await NPC.create(record, { transaction: transaction ?? undefined });
  }

  async bulkCreate(records: CreateNpcRecord[], transaction?: Transaction): Promise<NPC[]> {
    return await NPC.bulkCreate(records, { transaction: transaction ?? undefined, returning: true });
  }

  async countByCampaignId(campaignId: number): Promise<number> {
    return await NPC.count({ where: { campaign_id: campaignId } });
  }

  async findAllByCampaignIdWithDetails(campaignId: number): Promise<NPC[]> {
    return await NPC.findAll({
      where: { campaign_id: campaignId },
      include: [
        { model: Race, as: 'race', attributes: ['id', 'name'] },
        { model: NPCCombatProfile, as: 'combatProfile' },
        {
          model: POINPC,
          as: 'poiNpcs',
          include: [{ model: POI, as: 'poi', attributes: ['id', 'name'] }],
        },
      ],
      order: [['created_at', 'ASC'], ['id', 'ASC']],
    });
  }

  async findOneById(npcId: number, campaignId: number, transaction?: Transaction): Promise<NPC | null> {
    return await NPC.findOne({
      where: { id: npcId, campaign_id: campaignId },
      transaction: transaction ?? undefined,
    });
  }

  async updateById(npcId: number, record: UpdateNpcRecord | Partial<CreateNpcRecord>, transaction?: Transaction): Promise<void> {
    await NPC.update(record, { where: { id: npcId }, transaction: transaction ?? undefined });
  }

  async deleteById(npcId: number, transaction?: Transaction): Promise<void> {
    await NPC.destroy({ where: { id: npcId }, transaction: transaction ?? undefined });
  }
}
