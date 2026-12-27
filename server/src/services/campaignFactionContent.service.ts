import { Transaction } from 'sequelize';

// models
import type { Area, Faction, Map as CampaignMap, World } from '@/models';

// repositories
import { IContentRowRepository } from '@/repositories/contentRow.repository';

// services
import { ContentEntryService } from '@/services/contentEntry.service';
import { factionMapper } from '@/services/contentEntry.mappers';

// interfaces
import { FactionDataReturn } from '@/interfaces/IFaction';
import { AreaFactionItem } from '@/interfaces/IWorld';
import {
  BlueprintFactionRecord,
  CampaignAreaRecord,
  CampaignMapRecord,
  CampaignWorldRecord,
  FactionDTO,
} from '@/interfaces/IWorkshop';

/** An area of a campaign carries a copy of its factions, so a renamed or deleted faction is changed there too. */
export class CampaignFactionContentService extends ContentEntryService<
  FactionDTO,
  Faction,
  BlueprintFactionRecord,
  FactionDataReturn
> {
  constructor(
    factionRepository: IContentRowRepository<Faction, BlueprintFactionRecord>,
    private worldRepository: IContentRowRepository<World, CampaignWorldRecord>,
    private mapRepository: IContentRowRepository<CampaignMap, CampaignMapRecord>,
    private areaRepository: IContentRowRepository<Area, CampaignAreaRecord>
  ) {
    super(factionRepository, factionMapper);
  }

  async replace(
    factionId: number,
    campaignId: number,
    data: FactionDTO,
    transaction?: Transaction
  ): Promise<FactionDataReturn> {
    const faction = await super.replace(factionId, campaignId, data, transaction);
    await this.rewriteAreas(campaignId, factionId, [{ id: factionId, name: faction.name }], transaction);

    return faction;
  }

  async delete(factionId: number, campaignId: number, transaction?: Transaction): Promise<void> {
    await super.delete(factionId, campaignId, transaction);
    await this.rewriteAreas(campaignId, factionId, [], transaction);
  }

  private async rewriteAreas(
    campaignId: number,
    factionId: number,
    replacement: AreaFactionItem[],
    transaction?: Transaction
  ): Promise<void> {
    const [world] = await this.worldRepository.findAllByOwnerId(campaignId, transaction);
    const [map] = world ? await this.mapRepository.findAllByOwnerId(world.id, transaction) : [];
    if (!map) return;

    for (const area of await this.areaRepository.findAllByOwnerId(map.id, transaction)) {
      const factions = area.factions ?? [];
      if (!factions.some((entry) => entry.id === factionId)) continue;

      await this.areaRepository.updateById(
        area.id,
        { factions: factions.flatMap((entry) => (entry.id === factionId ? replacement : [entry])) },
        transaction
      );
    }
  }
}
