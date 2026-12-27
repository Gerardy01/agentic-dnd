import { Request, Response } from 'express';
import { combatOrchestration, turnOrchestration } from '@/orchestration';
import { CombatActDTO, CombatMoveDTO, PlayerStartCombatDTO } from '@/interfaces/ICombat';
import { respondWithError } from '@/utils/httpErrors';
import { parseId } from '@/utils/requestParams';

const succeed = (res: Response, message: string, data: unknown): Response =>
  res.status(200).json({ status: 'success', message, userMessage: '', data });

/** The fight on the play page: one controller per request kind, all through the combat orchestration. */
class CombatController {
  static async getCombat(req: Request, res: Response): Promise<Response> {
    try {
      const campaignId = parseId(req.params.campaignId, 'campaignId');
      const data = await combatOrchestration.getView(campaignId, req.user?.accountId || '');

      return succeed(res, 'Combat fetched successfully', data);
    } catch (e) {
      return respondWithError(res, e);
    }
  }

  static async start(req: Request, res: Response): Promise<Response> {
    try {
      const campaignId = parseId(req.params.campaignId, 'campaignId');
      const body: PlayerStartCombatDTO = req.body;
      const data = await combatOrchestration.startByPlayer(campaignId, req.user?.accountId || '', body);

      return succeed(res, 'The fight begins', data);
    } catch (e) {
      return respondWithError(res, e);
    }
  }

  static async act(req: Request, res: Response): Promise<Response> {
    try {
      const campaignId = parseId(req.params.campaignId, 'campaignId');
      const body: CombatActDTO = req.body;
      const data = await combatOrchestration.act(campaignId, req.user?.accountId || '', body);

      return succeed(res, 'Action taken', data);
    } catch (e) {
      return respondWithError(res, e);
    }
  }

  static async move(req: Request, res: Response): Promise<Response> {
    try {
      const campaignId = parseId(req.params.campaignId, 'campaignId');
      const body: CombatMoveDTO = req.body;
      const data = await combatOrchestration.move(campaignId, req.user?.accountId || '', body);

      return succeed(res, 'Moved', data);
    } catch (e) {
      return respondWithError(res, e);
    }
  }

  static async endTurn(req: Request, res: Response): Promise<Response> {
    try {
      const campaignId = parseId(req.params.campaignId, 'campaignId');
      const data = await combatOrchestration.endTurn(campaignId, req.user?.accountId || '');

      return succeed(res, 'Turn ended', data);
    } catch (e) {
      return respondWithError(res, e);
    }
  }

  static async advance(req: Request, res: Response): Promise<Response> {
    try {
      const campaignId = parseId(req.params.campaignId, 'campaignId');
      const data = await combatOrchestration.advance(campaignId, req.user?.accountId || '');

      return succeed(res, 'Enemies acted', data);
    } catch (e) {
      return respondWithError(res, e);
    }
  }

  static async flee(req: Request, res: Response): Promise<Response> {
    try {
      const campaignId = parseId(req.params.campaignId, 'campaignId');
      const data = await combatOrchestration.flee(campaignId, req.user?.accountId || '');

      return succeed(res, 'You fled', data);
    } catch (e) {
      return respondWithError(res, e);
    }
  }

  static async resolve(req: Request, res: Response): Promise<Response> {
    try {
      const campaignId = parseId(req.params.campaignId, 'campaignId');
      const data = await turnOrchestration.resolveCombat(campaignId, req.user?.accountId || '');

      return succeed(res, 'Turn finished', data);
    } catch (e) {
      return respondWithError(res, e);
    }
  }
}

export default CombatController;
