import { Transaction } from 'sequelize';

// models
import type {
  BlueprintClass,
  BlueprintClassResource,
  BlueprintClassSpell,
  Class as ClassModel,
  ClassResource,
  ClassSpell,
} from '@/models';

// services
import { createdAtOf } from '@/services/contentEntry.mappers';

// repositories
import { IContentRowRepository } from '@/repositories/contentRow.repository';
import { IContentChildRepository } from '@/repositories/contentChild.repository';

// interfaces
import { ClassDataReturn, ClassSpellLinkDTO } from '@/interfaces/IClass';
import {
  BlueprintClassRecord,
  BlueprintClassResourceRecord,
  BlueprintClassSpellRecord,
  ClassDTO,
} from '@/interfaces/IWorkshop';

// utils
import { DataNotFound } from '@/utils/exceptions';

/** A class is saved as one object: its resources and spell links with it */
export interface IContentClassService {
  list(ownerId: number): Promise<ClassDataReturn[]>;
  /** Run it in a transaction */
  create(ownerId: number, data: ClassDTO, transaction?: Transaction): Promise<ClassDataReturn>;
  /** Overwrites the class, its resources and its spell list. Run it in a transaction. @throws DataNotFound */
  replace(classId: number, ownerId: number, data: ClassDTO, transaction?: Transaction): Promise<ClassDataReturn>;
  delete(classId: number, ownerId: number, transaction?: Transaction): Promise<void>;
  getSpellLinks(classIds: number[]): Promise<ClassSpellLinkDTO[]>;
}

type ContentClassRow = (BlueprintClass | ClassModel) & { resources?: (BlueprintClassResource | ClassResource)[] };

export class ContentClassService implements IContentClassService {
  constructor(
    private classRepository: IContentRowRepository<BlueprintClass | ClassModel, BlueprintClassRecord>,
    private resourceRepository: IContentChildRepository<BlueprintClassResource | ClassResource, BlueprintClassResourceRecord>,
    private spellLinkRepository: IContentChildRepository<BlueprintClassSpell | ClassSpell, BlueprintClassSpellRecord>
  ) {}

  async list(ownerId: number): Promise<ClassDataReturn[]> {
    const rows = await this.classRepository.findAllByOwnerId(ownerId);

    return rows.map((row) => this.toReturn(row, ownerId));
  }

  async create(ownerId: number, data: ClassDTO, transaction?: Transaction): Promise<ClassDataReturn> {
    const row = await this.classRepository.create(ownerId, this.toRecord(data), transaction);
    await this.writeChildren(row.id, data, transaction);

    return this.toReturn(await this.requireClass(row.id, ownerId, transaction), ownerId);
  }

  async replace(
    classId: number,
    ownerId: number,
    data: ClassDTO,
    transaction?: Transaction
  ): Promise<ClassDataReturn> {
    await this.requireClass(classId, ownerId, transaction);
    await this.classRepository.updateById(classId, this.toRecord(data), transaction);
    await this.resourceRepository.deleteByOwnerId(classId, transaction);
    await this.spellLinkRepository.deleteByOwnerId(classId, transaction);
    await this.writeChildren(classId, data, transaction);

    return this.toReturn(await this.requireClass(classId, ownerId, transaction), ownerId);
  }

  async delete(classId: number, ownerId: number, transaction?: Transaction): Promise<void> {
    await this.requireClass(classId, ownerId, transaction);
    await this.classRepository.deleteById(classId, transaction);
  }

  async getSpellLinks(classIds: number[]): Promise<ClassSpellLinkDTO[]> {
    const links = await this.spellLinkRepository.findAllByOwnerIds(classIds);

    return links.map((link) => ({ classId: link.class_id, spellId: link.spell_id }));
  }

  private async writeChildren(classId: number, data: ClassDTO, transaction?: Transaction): Promise<void> {
    await this.resourceRepository.bulkCreate(
      data.resources.map((resource) => ({
        class_id: classId,
        name: resource.name,
        description: resource.description,
        max_per_level: resource.maxPerLevel,
        resource_recovery: resource.resourceRecovery,
        usage: resource.usage,
      })),
      transaction
    );
    await this.spellLinkRepository.bulkCreate(
      data.spellIds.map((spellId) => ({ class_id: classId, spell_id: spellId })),
      transaction
    );
  }

  private async requireClass(classId: number, ownerId: number, transaction?: Transaction): Promise<ContentClassRow> {
    const row = await this.classRepository.findOneById(classId, ownerId, transaction);
    if (!row) {
      throw new DataNotFound('Class not found');
    }

    return row;
  }

  private toRecord(data: ClassDTO): BlueprintClassRecord {
    return {
      name: data.name,
      description: data.description,
      hit_die: data.hitDie,
      features: data.features,
      spellcasting_properties: data.spellcastingProperties,
      saving_throws: data.savingThrows,
    };
  }

  private toReturn(row: ContentClassRow, ownerId: number): ClassDataReturn {
    return {
      id: row.id,
      campaignId: ownerId,
      name: row.name,
      description: row.description,
      hitDie: row.hit_die,
      features: row.features,
      spellcastingProperties: row.spellcasting_properties,
      savingThrows: row.saving_throws ?? [],
      resources: (row.resources ?? []).map((resource) => ({
        id: resource.id,
        classId: resource.class_id,
        name: resource.name,
        description: resource.description,
        maxPerLevel: resource.max_per_level,
        resourceRecovery: resource.resource_recovery,
        usage: resource.usage,
        createdAt: createdAtOf(resource),
      })),
      createdAt: createdAtOf(row),
    };
  }
}
