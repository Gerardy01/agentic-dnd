import { Router } from 'express';
import { authenticate, validateRequest } from '@/utils/middleware';
import { BlueprintSchema, NpcSchema, PoiSchema } from '@/schema/workshopSchema';
import WorkshopController, { blueprintContentHandlers } from '@/controller/workshop.controller';
import { createContentRoutes } from '@/routes/v1/contentRoutes';

const workshopRoutes = Router();

workshopRoutes.get('/progress/:processId', authenticate, WorkshopController.getMapProgress);

workshopRoutes.get('/blueprint', authenticate, WorkshopController.listBlueprints);
workshopRoutes.post('/blueprint', authenticate, validateRequest(BlueprintSchema), WorkshopController.createBlueprint);
workshopRoutes.get('/blueprint/:ownerId', authenticate, WorkshopController.getBlueprint);
workshopRoutes.put('/blueprint/:ownerId', authenticate, validateRequest(BlueprintSchema), WorkshopController.updateBlueprint);
workshopRoutes.delete('/blueprint/:ownerId', authenticate, WorkshopController.removeBlueprint);

workshopRoutes.use('/blueprint/:ownerId', createContentRoutes(blueprintContentHandlers, { poi: PoiSchema, npc: NpcSchema }));

export default workshopRoutes;
