import { Transaction } from 'sequelize';

// models
import type { Map as CampaignMap, World } from '@/models';

// repositories
import { IContentRowRepository } from '@/repositories/contentRow.repository';

// services
import { IContentWorldService } from '@/services/blueprint.service';
import { createdAtOf } from '@/services/contentEntry.mappers';

// interfaces
import { BlueprintWorldReturn, CampaignMapRecord, CampaignWorldRecord, WorldDTO } from '@/interfaces/IWorkshop';

/** The world of a campaign: a world row, and a map row for the overview and the width of the drawn map */
export class CampaignWorldContentService implements IContentWorldService {
  constructor(
    private worldRepository: IContentRowRepository<World, CampaignWorldRecord>,
    private mapRepository: IContentRowRepository<CampaignMap, CampaignMapRecord>
  ) {}

  async getWorld(campaignId: number): Promise<BlueprintWorldReturn | null> {
    const [world] = await this.worldRepository.findAllByOwnerId(campaignId);
    if (!world) return null;
    const [map] = await this.mapRepository.findAllByOwnerId(world.id);

    return {
      id: world.id,
      campaignId,
      name: world.name,
      description: world.description,
      currencyName: world.currency_name,
      descriptiveOverview: map?.descriptive_overview ?? null,
      createdAt: createdAtOf(world),
    };
  }

  async saveWorld(campaignId: number, data: WorldDTO, transaction?: Transaction): Promise<void> {
    const record = { name: data.name, description: data.description, currency_name: data.currencyName };
    const [current] = await this.worldRepository.findAllByOwnerId(campaignId, transaction);
    if (current) await this.worldRepository.updateById(current.id, record, transaction);
    const world = current ?? (await this.worldRepository.create(campaignId, record, transaction));

    const mapRecord = { descriptive_overview: data.descriptiveOverview };
    const [map] = await this.mapRepository.findAllByOwnerId(world.id, transaction);
    if (map) await this.mapRepository.updateById(map.id, mapRecord, transaction);
    else await this.mapRepository.create(world.id, mapRecord, transaction);
  }

  async getChartWidth(campaignId: number): Promise<number | null> {
    return (await this.findMap(campaignId))?.width_km ?? null;
  }

  async setChartWidth(campaignId: number, widthKm: number, transaction?: Transaction): Promise<void> {
    const map = await this.findMap(campaignId, transaction);
    if (map) await this.mapRepository.updateById(map.id, { width_km: widthKm }, transaction);
  }

  private async findMap(campaignId: number, transaction?: Transaction): Promise<CampaignMap | undefined> {
    const [world] = await this.worldRepository.findAllByOwnerId(campaignId, transaction);
    if (!world) return undefined;

    return (await this.mapRepository.findAllByOwnerId(world.id, transaction))[0];
  }
}
