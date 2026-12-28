import { Router } from 'express';
import { ZodSchema } from 'zod';
import { authenticate, validateRequest } from '@/utils/middleware';
import {
  AreaSchema,
  ClassSchema,
  DrawMapSchema,
  FactionSchema,
  ItemSchema,
  MonsterSchema,
  RaceSchema,
  SpellSchema,
  WorldSchema,
} from '@/schema/workshopSchema';
import type { ContentHandlers } from '@/controller/content.controller';
import { aiLimiter } from '@/utils/rateLimit';

/** Where the content of a campaign is checked differently from a blueprint's */
type OwnSchemas = { poi: ZodSchema; npc: ZodSchema };

const sharedSchemas: Record<string, ZodSchema> = {
  faction: FactionSchema,
  race: RaceSchema,
  class: ClassSchema,
  spell: SpellSchema,
  item: ItemSchema,
  monster: MonsterSchema,
};

/** The endpoints that edit the content of one owner. Mount them under a path with an `:ownerId`. */
export function createContentRoutes(handlers: ContentHandlers, ownSchemas: OwnSchemas): Router {
  const router = Router({ mergeParams: true });
  const moduleSchemas: Record<string, ZodSchema> = { ...sharedSchemas, npc: ownSchemas.npc };

  router.get('/world', authenticate, handlers.getWorld);
  router.put('/world', authenticate, validateRequest(WorldSchema), handlers.saveWorld);

  router.get('/area', authenticate, handlers.listAreas);
  router.post('/area', authenticate, validateRequest(AreaSchema), handlers.createArea);
  router.put('/area/:id', authenticate, validateRequest(AreaSchema), handlers.updateArea);
  router.delete('/area/:id', authenticate, handlers.removeArea);

  router.post('/poi', authenticate, validateRequest(ownSchemas.poi), handlers.createPoi);
  router.put('/poi/:id', authenticate, validateRequest(ownSchemas.poi), handlers.updatePoi);
  router.delete('/poi/:id', authenticate, handlers.removePoi);
  router.post('/poi/:id/map', aiLimiter, authenticate, validateRequest(DrawMapSchema), handlers.drawPoiMap);

  router.get('/chart', authenticate, handlers.getChart);
  router.post('/chart', aiLimiter, authenticate, handlers.drawChart);

  for (const [name, module] of Object.entries(handlers.modules)) {
    const validate = validateRequest(moduleSchemas[name]);

    router.get(`/${name}`, authenticate, module.list);
    router.post(`/${name}`, authenticate, validate, module.create);
    router.put(`/${name}/:id`, authenticate, validate, module.update);
    router.delete(`/${name}/:id`, authenticate, module.remove);
  }

  return router;
}
