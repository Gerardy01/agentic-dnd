import { Transaction } from 'sequelize';

// models
import type { Monster } from '@/models';

// repositories
import { IMonsterRepository } from '@/repositories/monster.repository';
import { IMonsterInstanceRepository } from '@/repositories/monsterInstance.repository';

// interfaces
import { CreateMonsterDTO, MonsterDataReturn, MonsterInstanceReturn } from '@/interfaces/IMonster';

// utils
import { MonsterStatusEnum } from '@/utils/enums';
import { DataNotFound } from '@/utils/exceptions';

export interface IMonsterService {
  getByCampaignId(campaignId: number): Promise<MonsterDataReturn[]>;
  getById(monsterId: number, campaignId: number): Promise<MonsterDataReturn>;
  create(data: CreateMonsterDTO, campaignId: number, transaction?: Transaction): Promise<MonsterDataReturn>;
  createInstance(monster: MonsterDataReturn, transaction?: Transaction): Promise<MonsterInstanceReturn>;
  getInstance(instanceId: number, campaignId: number): Promise<MonsterInstanceReturn>;
  updateInstance(instanceId: number, changes: { hp?: number; status?: string }, transaction?: Transaction): Promise<void>;
}

export class MonsterService implements IMonsterService {
  constructor(
    private monsterRepository: IMonsterRepository,
    private monsterInstanceRepository: IMonsterInstanceRepository
  ) {}

  async getByCampaignId(campaignId: number): Promise<MonsterDataReturn[]> {
    const monsters = await this.monsterRepository.findAllByCampaignId(campaignId);
    return monsters.map((monster) => this.toReturn(monster));
  }

  async getById(monsterId: number, campaignId: number): Promise<MonsterDataReturn> {
    const monster = await this.monsterRepository.findOneById(monsterId, campaignId);
    if (!monster) {
      throw new DataNotFound(`Monster ${monsterId} not found`);
    }

    return this.toReturn(monster);
  }

  async create(data: CreateMonsterDTO, campaignId: number, transaction?: Transaction): Promise<MonsterDataReturn> {
    const monster = await this.monsterRepository.create(
      {
        campaign_id: campaignId,
        name: data.name,
        description: data.description ?? null,
        appearance: data.appearance ?? null,
        languages: [],
        alignment: data.alignment ?? null,
        size: data.size ?? null,
        type: data.type ?? null,
        min_hp: Math.min(data.minHp, data.maxHp),
        max_hp: Math.max(data.minHp, data.maxHp),
        ac: data.ac,
        cr: data.cr,
        stat: data.stat,
        speed: data.speed ?? null,
        senses: null,
        additional_properties: data.additionalProperties ?? null,
        actions: data.actions,
      },
      transaction
    );

    return this.toReturn(monster);
  }

  /** One creature of a template, with hit points rolled within the template's range. */
  async createInstance(monster: MonsterDataReturn, transaction?: Transaction): Promise<MonsterInstanceReturn> {
    const hp = monster.minHp + Math.floor(Math.random() * (monster.maxHp - monster.minHp + 1));
    const instance = await this.monsterInstanceRepository.create(
      {
        campaign_id: monster.campaignId,
        monster_id: monster.id,
        max_hp: hp,
        hp,
        status: MonsterStatusEnum.ALIVE,
      },
      transaction
    );

    return {
      id: instance.id,
      monsterId: monster.id,
      name: monster.name,
      hp: instance.hp,
      maxHp: instance.max_hp,
      ac: monster.ac,
      status: instance.status,
    };
  }

  async getInstance(instanceId: number, campaignId: number): Promise<MonsterInstanceReturn> {
    const instance = await this.monsterInstanceRepository.findOneByIdWithMonster(instanceId, campaignId);
    const monster = (instance as (typeof instance & { monster?: Monster }) | null)?.monster;

    if (!instance || !monster) {
      throw new DataNotFound(`Monster instance ${instanceId} not found`);
    }

    return {
      id: instance.id,
      monsterId: instance.monster_id,
      name: monster.name,
      hp: instance.hp,
      maxHp: instance.max_hp,
      ac: monster.ac,
      status: instance.status,
    };
  }

  async updateInstance(instanceId: number, changes: { hp?: number; status?: string }, transaction?: Transaction): Promise<void> {
    await this.monsterInstanceRepository.updateById(instanceId, changes, transaction);
  }

  private toReturn(monster: Monster): MonsterDataReturn {
    return {
      id: monster.id,
      campaignId: monster.campaign_id,
      name: monster.name,
      description: monster.description,
      appearance: monster.appearance,
      size: monster.size,
      type: monster.type,
      minHp: monster.min_hp,
      maxHp: monster.max_hp,
      ac: monster.ac,
      cr: Number(monster.cr),
      stat: monster.stat,
      speed: monster.speed,
      actions: monster.actions,
    };
  }
}
