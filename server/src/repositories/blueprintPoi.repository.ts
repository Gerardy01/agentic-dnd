import { Transaction } from 'sequelize';

// models
import { BlueprintArea, BlueprintPoi } from '@/models';

// interfaces
import { CreateBlueprintPoiRecord, UpdateBlueprintPoiRecord } from '@/interfaces/IWorkshop';

/** A POI belongs to a blueprint through its area */
export interface IBlueprintPoiRepository {
  findOneById(poiId: number, blueprintId: number): Promise<BlueprintPoi | null>;
  create(record: CreateBlueprintPoiRecord, transaction?: Transaction): Promise<BlueprintPoi>;
  updateById(poiId: number, record: UpdateBlueprintPoiRecord, transaction?: Transaction): Promise<void>;
  deleteById(poiId: number, transaction?: Transaction): Promise<void>;
}

export class BlueprintPoiRepository implements IBlueprintPoiRepository {
  async findOneById(poiId: number, blueprintId: number): Promise<BlueprintPoi | null> {
    return await BlueprintPoi.findOne({
      where: { id: poiId },
      include: [{ model: BlueprintArea, as: 'area', where: { blueprint_id: blueprintId }, attributes: [] }],
    });
  }

  async create(record: CreateBlueprintPoiRecord, transaction?: Transaction): Promise<BlueprintPoi> {
    return await BlueprintPoi.create({ ...record }, { transaction: transaction ?? undefined });
  }

  async updateById(poiId: number, record: UpdateBlueprintPoiRecord, transaction?: Transaction): Promise<void> {
    await BlueprintPoi.update(record, { where: { id: poiId }, transaction: transaction ?? undefined });
  }

  async deleteById(poiId: number, transaction?: Transaction): Promise<void> {
    await BlueprintPoi.destroy({ where: { id: poiId }, transaction: transaction ?? undefined });
  }
}
