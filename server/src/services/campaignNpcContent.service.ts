import { Transaction } from 'sequelize';

// models
import type { NPC, NPCCombatProfile, POINPC } from '@/models';

// repositories
import { IContentRowRepository } from '@/repositories/contentRow.repository';

// services
import { ContentEntryService, IContentNpcService } from '@/services/contentEntry.service';
import { campaignNpcMapper } from '@/services/contentEntry.mappers';

// interfaces
import { NpcWithDetailsReturn } from '@/interfaces/INpc';
import {
  BlueprintNpcData,
  CampaignNpcPlaceRecord,
  CampaignNpcProfileRecord,
  CampaignNpcRecord,
} from '@/interfaces/IWorkshop';

/** Saves an NPC of a campaign together with its combat profile and its place. Run the writes in a transaction. */
export class CampaignNpcContentService
  extends ContentEntryService<BlueprintNpcData, NPC, CampaignNpcRecord, NpcWithDetailsReturn>
  implements IContentNpcService
{
  constructor(
    npcRepository: IContentRowRepository<NPC, CampaignNpcRecord>,
    private profileRepository: IContentRowRepository<NPCCombatProfile, CampaignNpcProfileRecord>,
    private placeRepository: IContentRowRepository<POINPC, CampaignNpcPlaceRecord>
  ) {
    super(npcRepository, campaignNpcMapper);
  }

  async create(campaignId: number, data: BlueprintNpcData, transaction?: Transaction): Promise<NpcWithDetailsReturn> {
    const npc = await this.repository.create(campaignId, this.mapper.toRecord(data), transaction);
    await this.saveProfile(npc.id, data, transaction);
    await this.savePlace(npc.id, data, transaction);

    return this.mapper.toReturn(await this.requireEntry(npc.id, campaignId, transaction), campaignId);
  }

  async replace(
    npcId: number,
    campaignId: number,
    data: BlueprintNpcData,
    transaction?: Transaction
  ): Promise<NpcWithDetailsReturn> {
    await this.requireEntry(npcId, campaignId, transaction);
    await this.repository.updateById(npcId, this.mapper.toRecord(data), transaction);
    await this.saveProfile(npcId, data, transaction);
    await this.savePlace(npcId, data, transaction);

    return this.mapper.toReturn(await this.requireEntry(npcId, campaignId, transaction), campaignId);
  }

  async moveTo(npcId: number, position: string, transaction?: Transaction): Promise<void> {
    const [place] = await this.placeRepository.findAllByOwnerId(npcId, transaction);
    if (place) await this.placeRepository.updateById(place.id, { position }, transaction);
  }

  private async saveProfile(npcId: number, data: BlueprintNpcData, transaction?: Transaction): Promise<void> {
    const [current] = await this.profileRepository.findAllByOwnerId(npcId, transaction);
    const profile = data.combatProfile;

    if (!profile) {
      if (current) await this.profileRepository.deleteById(current.id, transaction);
      return;
    }

    const record: CampaignNpcProfileRecord = {
      ac: profile.ac,
      max_hp: profile.maxHp,
      // Nobody has been hurt yet
      hp: profile.maxHp,
      stat: profile.stat,
      speed: profile.speed,
      actions: profile.actions,
      cr_equivalent: profile.crEquivalent,
    };
    if (current) await this.profileRepository.updateById(current.id, record, transaction);
    else await this.profileRepository.create(npcId, record, transaction);
  }

  private async savePlace(npcId: number, data: BlueprintNpcData, transaction?: Transaction): Promise<void> {
    const [current] = await this.placeRepository.findAllByOwnerId(npcId, transaction);

    if (data.poiId === null) {
      if (current) await this.placeRepository.deleteById(current.id, transaction);
      return;
    }

    const record: CampaignNpcPlaceRecord = { poi_id: data.poiId, position: data.position };
    if (current) await this.placeRepository.updateById(current.id, record, transaction);
    else await this.placeRepository.create(npcId, record, transaction);
  }
}
