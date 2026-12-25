import { Transaction } from 'sequelize';

// models
import type { BlueprintClass, BlueprintClassResource, BlueprintClassSpell } from '@/models';

// repositories
import { IBlueprintRowRepository } from '@/repositories/blueprintRow.repository';
import { IBlueprintChildRepository } from '@/repositories/blueprintChild.repository';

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
export interface IBlueprintClassService {
  list(blueprintId: number): Promise<ClassDataReturn[]>;
  /** Run it in a transaction */
  create(blueprintId: number, data: ClassDTO, transaction?: Transaction): Promise<ClassDataReturn>;
  /** Overwrites the class, its resources and its spell list. Run it in a transaction. @throws DataNotFound */
  replace(classId: number, blueprintId: number, data: ClassDTO, transaction?: Transaction): Promise<ClassDataReturn>;
  delete(classId: number, blueprintId: number): Promise<void>;
  getSpellLinks(classIds: number[]): Promise<ClassSpellLinkDTO[]>;
}

type BlueprintClassRow = BlueprintClass & { resources?: BlueprintClassResource[] };

export class BlueprintClassService implements IBlueprintClassService {
  constructor(
    private classRepository: IBlueprintRowRepository<BlueprintClass, BlueprintClassRecord>,
    private resourceRepository: IBlueprintChildRepository<BlueprintClassResource, BlueprintClassResourceRecord>,
    private spellLinkRepository: IBlueprintChildRepository<BlueprintClassSpell, BlueprintClassSpellRecord>
  ) {}

  async list(blueprintId: number): Promise<ClassDataReturn[]> {
    const rows = await this.classRepository.findAllByBlueprintId(blueprintId);

    return rows.map((row) => this.toReturn(row));
  }

  async create(blueprintId: number, data: ClassDTO, transaction?: Transaction): Promise<ClassDataReturn> {
    const row = await this.classRepository.create(blueprintId, this.toRecord(data), transaction);
    await this.writeChildren(row.id, data, transaction);

    return this.toReturn(await this.requireClass(row.id, blueprintId, transaction));
  }

  async replace(
    classId: number,
    blueprintId: number,
    data: ClassDTO,
    transaction?: Transaction
  ): Promise<ClassDataReturn> {
    await this.requireClass(classId, blueprintId, transaction);
    await this.classRepository.updateById(classId, this.toRecord(data), transaction);
    await this.resourceRepository.deleteByOwnerId(classId, transaction);
    await this.spellLinkRepository.deleteByOwnerId(classId, transaction);
    await this.writeChildren(classId, data, transaction);

    return this.toReturn(await this.requireClass(classId, blueprintId, transaction));
  }

  async delete(classId: number, blueprintId: number): Promise<void> {
    await this.requireClass(classId, blueprintId);
    await this.classRepository.deleteById(classId);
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

  private async requireClass(classId: number, blueprintId: number, transaction?: Transaction): Promise<BlueprintClassRow> {
    const row = await this.classRepository.findOneById(classId, blueprintId, transaction);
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

  private toReturn(row: BlueprintClassRow): ClassDataReturn {
    return {
      id: row.id,
      campaignId: row.blueprint_id,
      name: row.name,
      description: row.description,
      hitDie: row.hit_die,
      features: row.features,
      spellcastingProperties: row.spellcasting_properties,
      savingThrows: row.saving_throws,
      resources: (row.resources ?? []).map((resource) => ({
        id: resource.id,
        classId: resource.class_id,
        name: resource.name,
        description: resource.description,
        maxPerLevel: resource.max_per_level,
        resourceRecovery: resource.resource_recovery,
        usage: resource.usage,
        createdAt: resource.createdAt,
      })),
      createdAt: row.createdAt,
    };
  }
}
