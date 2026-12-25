import { Request, Response } from 'express';
import { characterPanelOrchestration, playOrchestration, openingOrchestration, turnOrchestration } from '@/orchestration';
import { EquipDTO, PrepareSpellDTO, RestDTO, TurnDTO } from '@/interfaces/IPlay';
import { respondWithError } from '@/utils/httpErrors';
import { parseId } from '@/utils/requestParams';

const DEFAULT_PAGE_SIZE = 30;
const MAX_PAGE_SIZE = 100;

const succeed = (res: Response, message: string, data: unknown, status = 200): Response =>
  res.status(status).json({ status: 'success', message, userMessage: '', data });

class PlayController {
  static async getState(req: Request, res: Response): Promise<Response> {
    try {
      const campaignId = parseId(req.params.campaignId, 'campaignId');
      const data = await playOrchestration.getState(campaignId, req.user?.accountId || '');

      return succeed(res, 'Play state fetched successfully', data);
    } catch (e) {
      return respondWithError(res, e);
    }
  }

  static async getChapters(req: Request, res: Response): Promise<Response> {
    try {
      const campaignId = parseId(req.params.campaignId, 'campaignId');
      const data = await playOrchestration.getChapters(campaignId, req.user?.accountId || '');

      return succeed(res, 'Chapters fetched successfully', data);
    } catch (e) {
      return respondWithError(res, e);
    }
  }

  static async start(req: Request, res: Response): Promise<Response> {
    try {
      const campaignId = parseId(req.params.campaignId, 'campaignId');
      const data = await openingOrchestration.start(campaignId, req.user?.accountId || '');

      return succeed(res, 'The opening is being prepared', data, 202);
    } catch (e) {
      return respondWithError(res, e);
    }
  }

  static async streamStartProgress(req: Request, res: Response): Promise<void> {
    try {
      const campaignId = parseId(req.params.campaignId, 'campaignId');
      const connected = await openingOrchestration.connectProgress(
        campaignId,
        req.user?.accountId || '',
        String(req.params.processId),
        res
      );

      if (!connected) {
        res.status(404).json({ status: 'failed', message: 'Progress is no longer available', userMessage: '' });
      }
    } catch (e) {
      respondWithError(res, e);
    }
  }

  static async getScene(req: Request, res: Response): Promise<Response> {
    try {
      const campaignId = parseId(req.params.campaignId, 'campaignId');
      const data = await playOrchestration.getScene(campaignId, req.user?.accountId || '');

      return succeed(res, 'Scene fetched successfully', data);
    } catch (e) {
      return respondWithError(res, e);
    }
  }

  static async getConversations(req: Request, res: Response): Promise<Response> {
    try {
      const campaignId = parseId(req.params.campaignId, 'campaignId');
      const limit = req.query.limit ? parseId(req.query.limit, 'limit') : DEFAULT_PAGE_SIZE;
      // Turn 0 is the opening, so 0 is a valid cursor
      const beforeTurn = req.query.beforeTurn === undefined ? undefined : Number(req.query.beforeTurn);

      const data = await playOrchestration.getConversations(
        campaignId,
        req.user?.accountId || '',
        Math.min(limit, MAX_PAGE_SIZE),
        Number.isInteger(beforeTurn) ? beforeTurn : undefined
      );

      return succeed(res, 'Conversation fetched successfully', data);
    } catch (e) {
      return respondWithError(res, e);
    }
  }

  static async takeTurn(req: Request, res: Response): Promise<Response> {
    try {
      const campaignId = parseId(req.params.campaignId, 'campaignId');
      const body: TurnDTO = req.body;
      const data = await turnOrchestration.takeTurn(campaignId, req.user?.accountId || '', body);

      return succeed(res, 'Turn finished', data);
    } catch (e) {
      return respondWithError(res, e);
    }
  }

  static async getPendingCheck(req: Request, res: Response): Promise<Response> {
    try {
      const campaignId = parseId(req.params.campaignId, 'campaignId');
      const data = await playOrchestration.getPendingCheck(campaignId, req.user?.accountId || '');

      return succeed(res, 'Check fetched successfully', data);
    } catch (e) {
      return respondWithError(res, e);
    }
  }

  static async rollCheck(req: Request, res: Response): Promise<Response> {
    try {
      const campaignId = parseId(req.params.campaignId, 'campaignId');
      const checkId = parseId(req.params.checkId, 'checkId');
      const data = await playOrchestration.rollCheck(campaignId, req.user?.accountId || '', checkId);

      return succeed(res, 'Dice rolled', data);
    } catch (e) {
      return respondWithError(res, e);
    }
  }

  static async resolveCheck(req: Request, res: Response): Promise<Response> {
    try {
      const campaignId = parseId(req.params.campaignId, 'campaignId');
      const checkId = parseId(req.params.checkId, 'checkId');
      const data = await turnOrchestration.resolveCheck(campaignId, req.user?.accountId || '', checkId);

      return succeed(res, 'Turn finished', data);
    } catch (e) {
      return respondWithError(res, e);
    }
  }

  static async getPendingGrants(req: Request, res: Response): Promise<Response> {
    try {
      const campaignId = parseId(req.params.campaignId, 'campaignId');
      const data = await playOrchestration.getPendingGrants(campaignId, req.user?.accountId || '');

      return succeed(res, 'Offers fetched successfully', data);
    } catch (e) {
      return respondWithError(res, e);
    }
  }

  static async acceptGrant(req: Request, res: Response): Promise<Response> {
    try {
      const campaignId = parseId(req.params.campaignId, 'campaignId');
      const grantId = parseId(req.params.grantId, 'grantId');
      const data = await playOrchestration.acceptGrant(campaignId, req.user?.accountId || '', grantId);

      return succeed(res, 'Offer accepted', data);
    } catch (e) {
      return respondWithError(res, e);
    }
  }

  static async declineGrant(req: Request, res: Response): Promise<Response> {
    try {
      const campaignId = parseId(req.params.campaignId, 'campaignId');
      const grantId = parseId(req.params.grantId, 'grantId');
      const data = await playOrchestration.declineGrant(campaignId, req.user?.accountId || '', grantId);

      return succeed(res, 'Offer declined', data);
    } catch (e) {
      return respondWithError(res, e);
    }
  }

  static async getCharacterPanel(req: Request, res: Response): Promise<Response> {
    try {
      const campaignId = parseId(req.params.campaignId, 'campaignId');
      const data = await characterPanelOrchestration.getPanel(campaignId, req.user?.accountId || '');

      return succeed(res, 'Character fetched successfully', data);
    } catch (e) {
      return respondWithError(res, e);
    }
  }

  static async equip(req: Request, res: Response): Promise<Response> {
    try {
      const campaignId = parseId(req.params.campaignId, 'campaignId');
      const inventoryId = parseId(req.params.inventoryId, 'inventoryId');
      const body: EquipDTO = req.body;
      const data = await characterPanelOrchestration.equip(campaignId, req.user?.accountId || '', inventoryId, body.slot);

      return succeed(res, 'Item equipped', data);
    } catch (e) {
      return respondWithError(res, e);
    }
  }

  static async unequip(req: Request, res: Response): Promise<Response> {
    try {
      const campaignId = parseId(req.params.campaignId, 'campaignId');
      const inventoryId = parseId(req.params.inventoryId, 'inventoryId');
      const data = await characterPanelOrchestration.unequip(campaignId, req.user?.accountId || '', inventoryId);

      return succeed(res, 'Item unequipped', data);
    } catch (e) {
      return respondWithError(res, e);
    }
  }

  static async prepareSpell(req: Request, res: Response): Promise<Response> {
    try {
      const campaignId = parseId(req.params.campaignId, 'campaignId');
      const spellId = parseId(req.params.spellId, 'spellId');
      const body: PrepareSpellDTO = req.body;
      const data = await characterPanelOrchestration.prepareSpell(
        campaignId,
        req.user?.accountId || '',
        spellId,
        body.isPrepared
      );

      return succeed(res, body.isPrepared ? 'Spell prepared' : 'Spell unprepared', data);
    } catch (e) {
      return respondWithError(res, e);
    }
  }

  static async rest(req: Request, res: Response): Promise<Response> {
    try {
      const campaignId = parseId(req.params.campaignId, 'campaignId');
      const body: RestDTO = req.body;
      const data = await characterPanelOrchestration.rest(campaignId, req.user?.accountId || '', body.type, body.hitDice ?? 0);

      return succeed(res, 'You rested', data);
    } catch (e) {
      return respondWithError(res, e);
    }
  }
}

export default PlayController;
