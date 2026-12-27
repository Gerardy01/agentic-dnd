import { Transaction } from 'sequelize';

// models
import type { BlueprintNpc } from '@/models';

// services
import { ContentEntryService, IContentNpcService } from '@/services/contentEntry.service';

// interfaces
import { NpcWithDetailsReturn } from '@/interfaces/INpc';
import { BlueprintNpcData, BlueprintNpcRecord } from '@/interfaces/IWorkshop';

export class BlueprintNpcService
  extends ContentEntryService<BlueprintNpcData, BlueprintNpc, BlueprintNpcRecord, NpcWithDetailsReturn>
  implements IContentNpcService
{
  async moveTo(npcId: number, position: string, transaction?: Transaction): Promise<void> {
    await this.repository.updateById(npcId, { position }, transaction);
  }
}
