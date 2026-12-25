import { EquipmentSlotEnum, RestTypeEnum } from '@/utils/enums';
import { z } from 'zod';

export const TurnSchema = z.object({
  message: z.string().trim().min(1, 'Message is required').max(2000, 'Message is too long'),
});

export const EquipSchema = z.object({
  slot: z.nativeEnum(EquipmentSlotEnum).optional(),
});

export const PrepareSpellSchema = z.object({
  isPrepared: z.boolean(),
});

export const RestSchema = z.object({
  type: z.nativeEnum(RestTypeEnum),
  hitDice: z.coerce.number().int().min(0).max(20).default(0),
});
