import { z } from 'zod';
import { CombatantKindEnum } from '@/utils/enums';

export const StartCombatSchema = z.object({
  targetKind: z.enum([CombatantKindEnum.NPC, CombatantKindEnum.MONSTER]),
  targetId: z.coerce.number().int().positive(),
});

export const CombatActSchema = z.object({
  actionId: z.string().trim().min(1).max(200),
  targetKey: z.string().trim().max(60).optional(),
});

export const CombatMoveSchema = z.object({
  x: z.coerce.number().int().min(0),
  y: z.coerce.number().int().min(0),
});
