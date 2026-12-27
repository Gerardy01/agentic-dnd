import { Transaction } from 'sequelize';

// models
import type { Blueprint, BlueprintWorld } from '@/models';

// repositories
import { IBlueprintRepository } from '@/repositories/blueprint.repository';
import { IContentRowRepository } from '@/repositories/contentRow.repository';

// interfaces
import {
  BlueprintDataReturn,
  BlueprintDTO,
  BlueprintWorldRecord,
  BlueprintWorldReturn,
  WorldDTO,
} from '@/interfaces/IWorkshop';

// utils
import { DataNotFound } from '@/utils/exceptions';

/** The world of a blueprint or a campaign, and how wide its drawn map is */
export interface IContentWorldService {
  getWorld(ownerId: number): Promise<BlueprintWorldReturn | null>;
  saveWorld(ownerId: number, data: WorldDTO, transaction?: Transaction): Promise<void>;
  /** Null until the world map has been drawn */
  getChartWidth(ownerId: number): Promise<number | null>;
  setChartWidth(ownerId: number, widthKm: number, transaction?: Transaction): Promise<void>;
}

/** The blueprint itself and its world */
export interface IBlueprintService extends IContentWorldService {
  list(accountId: string): Promise<BlueprintDataReturn[]>;
  /** @throws DataNotFound */
  get(blueprintId: number, accountId: string): Promise<BlueprintDataReturn>;
  create(accountId: string, data: BlueprintDTO): Promise<BlueprintDataReturn>;
  update(blueprintId: number, accountId: string, data: BlueprintDTO): Promise<void>;
  delete(blueprintId: number, accountId: string): Promise<void>;
}

export class BlueprintService implements IBlueprintService {
  constructor(
    private blueprintRepository: IBlueprintRepository,
    private worldRepository: IContentRowRepository<BlueprintWorld, BlueprintWorldRecord>
  ) {}

  async list(accountId: string): Promise<BlueprintDataReturn[]> {
    const blueprints = await this.blueprintRepository.findAllByAccountId(accountId);

    return blueprints.map((blueprint) => this.toReturn(blueprint));
  }

  async get(blueprintId: number, accountId: string): Promise<BlueprintDataReturn> {
    return this.toReturn(await this.requireBlueprint(blueprintId, accountId));
  }

  async create(accountId: string, data: BlueprintDTO): Promise<BlueprintDataReturn> {
    const blueprint = await this.blueprintRepository.create({
      account_id: accountId,
      name: data.name,
      theme_prompt: data.themePrompt,
      language: data.language,
    });

    return this.toReturn(blueprint);
  }

  async update(blueprintId: number, accountId: string, data: BlueprintDTO): Promise<void> {
    await this.requireBlueprint(blueprintId, accountId);
    await this.blueprintRepository.updateById(blueprintId, {
      name: data.name,
      theme_prompt: data.themePrompt,
      language: data.language,
    });
  }

  async delete(blueprintId: number, accountId: string): Promise<void> {
    await this.blueprintRepository.delete(await this.requireBlueprint(blueprintId, accountId));
  }

  async getWorld(blueprintId: number): Promise<BlueprintWorldReturn | null> {
    const [world] = await this.worldRepository.findAllByOwnerId(blueprintId);
    if (!world) return null;

    return {
      id: world.id,
      campaignId: blueprintId,
      name: world.name,
      description: world.description,
      currencyName: world.currency_name,
      descriptiveOverview: world.descriptive_overview,
      createdAt: world.createdAt,
    };
  }

  async saveWorld(blueprintId: number, data: WorldDTO, transaction?: Transaction): Promise<void> {
    const record = {
      name: data.name,
      description: data.description,
      currency_name: data.currencyName,
      descriptive_overview: data.descriptiveOverview,
    };
    const [world] = await this.worldRepository.findAllByOwnerId(blueprintId, transaction);

    if (world) await this.worldRepository.updateById(world.id, record, transaction);
    else await this.worldRepository.create(blueprintId, record, transaction);
  }

  async getChartWidth(blueprintId: number): Promise<number | null> {
    const [world] = await this.worldRepository.findAllByOwnerId(blueprintId);

    return world?.width_km ?? null;
  }

  async setChartWidth(blueprintId: number, widthKm: number, transaction?: Transaction): Promise<void> {
    const [world] = await this.worldRepository.findAllByOwnerId(blueprintId, transaction);
    if (world) await this.worldRepository.updateById(world.id, { width_km: widthKm }, transaction);
  }

  private async requireBlueprint(blueprintId: number, accountId: string): Promise<Blueprint> {
    const blueprint = await this.blueprintRepository.findOneById(blueprintId, accountId);
    if (!blueprint) {
      throw new DataNotFound('Blueprint not found');
    }

    return blueprint;
  }

  private toReturn(blueprint: Blueprint): BlueprintDataReturn {
    return {
      id: blueprint.id,
      name: blueprint.name,
      language: blueprint.language,
      themePrompt: blueprint.theme_prompt,
      createdAt: blueprint.createdAt,
    };
  }
}
