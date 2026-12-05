import { Request, Response } from 'express';
import { questOrchestration } from '@/orchestration';
import { respondWithError } from '@/utils/httpErrors';
import { parseId } from '@/utils/requestParams';

const succeed = (res: Response, message: string, data: unknown): Response =>
  res.status(200).json({ status: 'success', message, userMessage: '', data });

class QuestController {
  static async getQuests(req: Request, res: Response): Promise<Response> {
    try {
      const campaignId = parseId(req.params.campaignId, 'campaignId');
      const status = typeof req.query.status === 'string' ? req.query.status : undefined;
      const data = await questOrchestration.getQuests(campaignId, req.user?.accountId || '', status);

      return succeed(res, 'Quests fetched successfully', data);
    } catch (e) {
      return respondWithError(res, e);
    }
  }

  static async acceptQuest(req: Request, res: Response): Promise<Response> {
    try {
      const campaignId = parseId(req.params.campaignId, 'campaignId');
      const questId = parseId(req.params.questId, 'questId');
      const data = await questOrchestration.acceptQuest(campaignId, req.user?.accountId || '', questId);

      return succeed(res, 'Quest accepted', data);
    } catch (e) {
      return respondWithError(res, e);
    }
  }

  static async declineQuest(req: Request, res: Response): Promise<Response> {
    try {
      const campaignId = parseId(req.params.campaignId, 'campaignId');
      const questId = parseId(req.params.questId, 'questId');
      const data = await questOrchestration.declineQuest(campaignId, req.user?.accountId || '', questId);

      return succeed(res, 'Quest declined', data);
    } catch (e) {
      return respondWithError(res, e);
    }
  }
}

export default QuestController;
