import { Transaction } from 'sequelize';

// models
import type { Item } from '@/models';

// services
import { ContentEntryService } from '@/services/contentEntry.service';

// interfaces
import { ItemDataReturn } from '@/interfaces/IItem';
import { CampaignItemRecord, ItemDTO } from '@/interfaces/IWorkshop';

// utils
import { uniqueSlug } from '@/utils/slugify';

/** The slug of an item is unique in its campaign. It follows the name, and stays when the name stays. */
export class CampaignItemContentService extends ContentEntryService<ItemDTO, Item, CampaignItemRecord, ItemDataReturn> {
  async create(campaignId: number, data: ItemDTO, transaction?: Transaction): Promise<ItemDataReturn> {
    const record = this.mapper.toRecord(data);
    const slug = await this.freeSlug(record.slug, campaignId, null, transaction);
    const item = await this.repository.create(campaignId, { ...record, slug }, transaction);

    return this.mapper.toReturn(await this.requireEntry(item.id, campaignId, transaction), campaignId);
  }

  async replace(itemId: number, campaignId: number, data: ItemDTO, transaction?: Transaction): Promise<ItemDataReturn> {
    const item = await this.requireEntry(itemId, campaignId, transaction);
    const record = this.mapper.toRecord(data);
    const slug =
      item.name === data.name ? item.slug : await this.freeSlug(record.slug, campaignId, itemId, transaction);
    await this.repository.updateById(itemId, { ...record, slug }, transaction);

    return this.mapper.toReturn(await this.requireEntry(itemId, campaignId, transaction), campaignId);
  }

  private async freeSlug(
    base: string,
    campaignId: number,
    ownItemId: number | null,
    transaction?: Transaction
  ): Promise<string> {
    const others = (await this.repository.findAllByOwnerId(campaignId, transaction)).filter(
      (item) => item.id !== ownItemId
    );

    return uniqueSlug(base, new Set(others.map((item) => item.slug)), 'item');
  }
}
