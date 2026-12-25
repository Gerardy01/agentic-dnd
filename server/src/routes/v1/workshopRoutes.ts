import { Router } from 'express';
import { ZodSchema } from 'zod';
import { authenticate, validateRequest } from '@/utils/middleware';
import {
  AreaSchema,
  BlueprintSchema,
  ClassSchema,
  DrawMapSchema,
  FactionSchema,
  ItemSchema,
  MonsterSchema,
  NpcSchema,
  PoiSchema,
  RaceSchema,
  SpellSchema,
  WorldSchema,
} from '@/schema/workshopSchema';
import WorkshopController from '@/controller/workshop.controller';

const workshopRoutes = Router();

workshopRoutes.get('/progress/:processId', authenticate, WorkshopController.getMapProgress);

workshopRoutes.get('/blueprint', authenticate, WorkshopController.listBlueprints);
workshopRoutes.post('/blueprint', authenticate, validateRequest(BlueprintSchema), WorkshopController.createBlueprint);
workshopRoutes.get('/blueprint/:bid', authenticate, WorkshopController.getBlueprint);
workshopRoutes.put('/blueprint/:bid', authenticate, validateRequest(BlueprintSchema), WorkshopController.updateBlueprint);
workshopRoutes.delete('/blueprint/:bid', authenticate, WorkshopController.removeBlueprint);

workshopRoutes.put('/blueprint/:bid/world', authenticate, validateRequest(WorldSchema), WorkshopController.saveWorld);

workshopRoutes.get('/blueprint/:bid/area', authenticate, WorkshopController.listAreas);
workshopRoutes.post('/blueprint/:bid/area', authenticate, validateRequest(AreaSchema), WorkshopController.createArea);
workshopRoutes.put('/blueprint/:bid/area/:id', authenticate, validateRequest(AreaSchema), WorkshopController.updateArea);
workshopRoutes.delete('/blueprint/:bid/area/:id', authenticate, WorkshopController.removeArea);

workshopRoutes.post('/blueprint/:bid/poi', authenticate, validateRequest(PoiSchema), WorkshopController.createPoi);
workshopRoutes.put('/blueprint/:bid/poi/:id', authenticate, validateRequest(PoiSchema), WorkshopController.updatePoi);
workshopRoutes.delete('/blueprint/:bid/poi/:id', authenticate, WorkshopController.removePoi);
workshopRoutes.post(
  '/blueprint/:bid/poi/:id/map',
  authenticate,
  validateRequest(DrawMapSchema),
  WorkshopController.drawPoiMap
);

workshopRoutes.get('/blueprint/:bid/chart', authenticate, WorkshopController.getChart);
workshopRoutes.post('/blueprint/:bid/chart', authenticate, WorkshopController.drawChart);

const moduleSchemas: Record<string, ZodSchema> = {
  faction: FactionSchema,
  race: RaceSchema,
  class: ClassSchema,
  spell: SpellSchema,
  item: ItemSchema,
  npc: NpcSchema,
  monster: MonsterSchema,
};

for (const [name, handlers] of Object.entries(WorkshopController.modules())) {
  const path = `/blueprint/:bid/${name}`;
  const validate = validateRequest(moduleSchemas[name]);

  workshopRoutes.get(path, authenticate, handlers.list);
  workshopRoutes.post(path, authenticate, validate, handlers.create);
  workshopRoutes.put(`${path}/:id`, authenticate, validate, handlers.update);
  workshopRoutes.delete(`${path}/:id`, authenticate, handlers.remove);
}

export default workshopRoutes;
