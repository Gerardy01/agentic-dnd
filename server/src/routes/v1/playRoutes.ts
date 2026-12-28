import { Router } from 'express';
import { authenticate, validateRequest } from '@/utils/middleware';
import { EquipSchema, PrepareSpellSchema, RestSchema, TurnSchema } from '@/schema/playSchema';
import PlayController from '@/controller/play.controller';
import CombatController from '@/controller/combat.controller';
import { CombatActSchema, CombatMoveSchema, StartCombatSchema } from '@/schema/combatSchema';
import { aiLimiter } from '@/utils/rateLimit';

const playRoutes = Router();

playRoutes.get('/campaign/:campaignId/state', authenticate, PlayController.getState);
playRoutes.post('/campaign/:campaignId/start', aiLimiter, authenticate, PlayController.start);
playRoutes.get('/campaign/:campaignId/start/progress/:processId', authenticate, PlayController.streamStartProgress);
playRoutes.get('/campaign/:campaignId/scene', authenticate, PlayController.getScene);
playRoutes.get('/campaign/:campaignId/conversations', authenticate, PlayController.getConversations);
playRoutes.post('/campaign/:campaignId/turn', aiLimiter, authenticate, validateRequest(TurnSchema), PlayController.takeTurn);
playRoutes.get('/campaign/:campaignId/checks/pending', authenticate, PlayController.getPendingCheck);
playRoutes.post('/campaign/:campaignId/checks/:checkId/roll', authenticate, PlayController.rollCheck);
playRoutes.post('/campaign/:campaignId/checks/:checkId/resolve', aiLimiter, authenticate, PlayController.resolveCheck);
playRoutes.get('/campaign/:campaignId/chapters', authenticate, PlayController.getChapters);
playRoutes.get('/campaign/:campaignId/grants', authenticate, PlayController.getPendingGrants);
playRoutes.post('/campaign/:campaignId/grants/:grantId/accept', authenticate, PlayController.acceptGrant);
playRoutes.post('/campaign/:campaignId/grants/:grantId/decline', authenticate, PlayController.declineGrant);
playRoutes.get('/campaign/:campaignId/character', authenticate, PlayController.getCharacterPanel);
playRoutes.post(
  '/campaign/:campaignId/inventory/:inventoryId/equip',
  authenticate,
  validateRequest(EquipSchema),
  PlayController.equip
);
playRoutes.post('/campaign/:campaignId/inventory/:inventoryId/unequip', authenticate, PlayController.unequip);
playRoutes.post(
  '/campaign/:campaignId/spells/:spellId/prepare',
  authenticate,
  validateRequest(PrepareSpellSchema),
  PlayController.prepareSpell
);
playRoutes.post('/campaign/:campaignId/rest', authenticate, validateRequest(RestSchema), PlayController.rest);

// Combat (PLAN.md §11)
playRoutes.get('/campaign/:campaignId/combat', authenticate, CombatController.getCombat);
playRoutes.post('/campaign/:campaignId/combat/start', authenticate, validateRequest(StartCombatSchema), CombatController.start);
playRoutes.post('/campaign/:campaignId/combat/act', authenticate, validateRequest(CombatActSchema), CombatController.act);
playRoutes.post('/campaign/:campaignId/combat/move', authenticate, validateRequest(CombatMoveSchema), CombatController.move);
playRoutes.post('/campaign/:campaignId/combat/end-turn', authenticate, CombatController.endTurn);
playRoutes.post('/campaign/:campaignId/combat/advance', aiLimiter, authenticate, CombatController.advance);
playRoutes.post('/campaign/:campaignId/combat/flee', authenticate, CombatController.flee);
playRoutes.post('/campaign/:campaignId/combat/resolve', aiLimiter, authenticate, CombatController.resolve);

export default playRoutes;
