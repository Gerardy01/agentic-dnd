import { Router } from 'express';
import { authenticate, validateRequest } from '@/utils/middleware';
import { CreateCampaignSchema } from '@/schema/campaignSchema';
import CampaignController from '@/controller/campaignController';
import WorkshopController, { campaignContentHandlers } from '@/controller/workshop.controller';
import { CampaignNpcSchema, CampaignPoiSchema, CreateFromBlueprintSchema } from '@/schema/workshopSchema';
import { createContentRoutes } from '@/routes/v1/contentRoutes';
import { aiLimiter } from '@/utils/rateLimit';

const campaignRoutes = Router();

campaignRoutes.post(
  '/', aiLimiter,
  authenticate,
  validateRequest(CreateCampaignSchema),
  CampaignController.createCampaign,
);

campaignRoutes.post(
  '/from-blueprint',
  authenticate,
  validateRequest(CreateFromBlueprintSchema),
  WorkshopController.createCampaign,
);

campaignRoutes.post(
  '/:id/continue', aiLimiter,
  authenticate,
  CampaignController.continueCampaign,
);

campaignRoutes.get(
  '/',
  authenticate,
  CampaignController.getCampaigns,
);

campaignRoutes.get(
  '/active-process',
  authenticate,
  CampaignController.getActiveProcess,
);

campaignRoutes.get(
  '/progress/:processId',
  authenticate,
  CampaignController.getCampaignProgress,
);

campaignRoutes.get(
  '/:id/counts',
  authenticate,
  CampaignController.getCampaignCounts,
);

campaignRoutes.get(
  '/:id',
  authenticate,
  CampaignController.getCampaignById,
);

// Refused once the adventure has started
campaignRoutes.use(
  '/:ownerId/content',
  createContentRoutes(campaignContentHandlers, { poi: CampaignPoiSchema, npc: CampaignNpcSchema })
);

campaignRoutes.delete(
  '/:id',
  authenticate,
  CampaignController.deleteCampaign,
);

export default campaignRoutes;
