import { Request, Response } from 'express';

// controller
import { createContentHandlers, handle } from '@/controller/content.controller';

// orchestration
import {
  blueprintContentOrchestration,
  blueprintCopyOrchestration,
  blueprintMapOrchestration,
  blueprintOrchestration,
  campaignContentMapOrchestration,
  campaignContentOrchestration,
} from '@/orchestration';

// utils
import { respondWithError } from '@/utils/httpErrors';

export const blueprintContentHandlers = createContentHandlers(blueprintContentOrchestration, blueprintMapOrchestration);

export const campaignContentHandlers = createContentHandlers(
  campaignContentOrchestration,
  campaignContentMapOrchestration
);

class WorkshopController {
  // ------------------------------------------
  // Blueprint
  // ------------------------------------------

  static listBlueprints = handle('Blueprints fetched', (_req, { accountId }) => blueprintOrchestration.list(accountId));

  static createBlueprint = handle(
    'Blueprint created',
    (req, { accountId }) => blueprintOrchestration.create(accountId, req.body),
    201
  );

  static getBlueprint = handle('Blueprint fetched', (_req, { ownerId, accountId }) =>
    blueprintOrchestration.get(ownerId, accountId)
  );

  static updateBlueprint = handle('Blueprint saved', (req, { ownerId, accountId }) =>
    blueprintOrchestration.update(ownerId, accountId, req.body)
  );

  static removeBlueprint = handle('Blueprint deleted', (_req, { ownerId, accountId }) =>
    blueprintOrchestration.remove(ownerId, accountId)
  );

  // ------------------------------------------
  // Progress of a map being drawn, of a blueprint or a campaign
  // ------------------------------------------

  static getMapProgress = async (req: Request, res: Response): Promise<Response | void> => {
    try {
      const processId = String(req.params.processId);
      if (!blueprintMapOrchestration.streamProgress(processId, req.user?.accountId || '', res)) {
        return res.status(404).json({ status: 'failed', message: 'Process channel not found or expired', userMessage: '' });
      }
    } catch (error) {
      return respondWithError(res, error);
    }
  };

  // ------------------------------------------
  // Campaign from a blueprint
  // ------------------------------------------

  static createCampaign = handle(
    'Campaign created',
    (req, { accountId }) => blueprintCopyOrchestration.createCampaign(req.body.blueprintId, req.body.name, accountId),
    201
  );
}

export default WorkshopController;
