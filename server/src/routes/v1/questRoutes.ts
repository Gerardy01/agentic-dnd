import { Router } from 'express';
import { authenticate } from '@/utils/middleware';
import QuestController from '@/controller/quest.controller';

const questRoutes = Router();

questRoutes.get('/campaign/:campaignId', authenticate, QuestController.getQuests);
questRoutes.post('/campaign/:campaignId/:questId/accept', authenticate, QuestController.acceptQuest);
questRoutes.post('/campaign/:campaignId/:questId/decline', authenticate, QuestController.declineQuest);

export default questRoutes;
