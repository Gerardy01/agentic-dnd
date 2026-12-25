import { Router } from 'express';
import { authenticate, validateRequest } from '@/utils/middleware';
import { CreateCampaignSchema } from '@/schema/campaignSchema';
import CampaignController from '@/controller/campaignController';
import WorkshopController from '@/controller/workshop.controller';
import { CreateFromBlueprintSchema } from '@/schema/workshopSchema';

const campaignRoutes = Router();

campaignRoutes.post(
  '/',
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
  '/:id/continue',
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

campaignRoutes.delete(
  '/:id',
  authenticate,
  CampaignController.deleteCampaign,
);

export default campaignRoutes;
