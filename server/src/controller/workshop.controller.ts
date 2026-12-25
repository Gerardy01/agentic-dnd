import { Request, Response } from 'express';

// orchestration
import {
  blueprintContentOrchestration,
  blueprintCopyOrchestration,
  blueprintMapOrchestration,
  blueprintOrchestration,
} from '@/orchestration';
import type { IWorkshopModule } from '@/orchestration/workshop/blueprintContentOrchestration';

// utils
import { BlueprintNotReady, InvalidFields } from '@/utils/exceptions';
import { respondWithError } from '@/utils/httpErrors';
import { parseId } from '@/utils/requestParams';

type Handler = (req: Request, res: Response) => Promise<Response | void>;

/** The ids of the request, already checked */
type WorkshopContext = { accountId: string; blueprintId: number; itemId: () => number };

type ModuleHandlers = { list: Handler; create: Handler; update: Handler; remove: Handler };

function respondWithWorkshopError(res: Response, error: unknown): Response {
  if (error instanceof InvalidFields) {
    return res.status(400).json({ status: 'failed', message: error.message, userMessage: '', schemaErrors: error.errors });
  }
  if (error instanceof BlueprintNotReady) {
    return res.status(422).json({
      status: 'failed',
      message: error.message,
      userMessage: error.message,
      data: { blockers: error.blockers },
    });
  }

  return respondWithError(res, error);
}

/** Runs one use case and wraps its result in the response envelope. */
function handle(message: string, run: (req: Request, context: WorkshopContext) => Promise<unknown>, status = 200): Handler {
  return async (req, res) => {
    try {
      const context: WorkshopContext = {
        accountId: req.user?.accountId || '',
        blueprintId: req.params.bid === undefined ? 0 : parseId(req.params.bid, 'Blueprint id'),
        itemId: () => parseId(req.params.id, 'Id'),
      };
      const data = await run(req, context);

      return res.status(status).json({ status: 'success', message, userMessage: '', data });
    } catch (error) {
      return respondWithWorkshopError(res, error);
    }
  };
}

function moduleHandlers<TData, TReturn>(name: string, module: IWorkshopModule<TData, TReturn>): ModuleHandlers {
  return {
    list: handle(`${name} list fetched`, (_req, { blueprintId, accountId }) => module.list(blueprintId, accountId)),
    create: handle(`${name} created`, (req, { blueprintId, accountId }) => module.create(blueprintId, accountId, req.body), 201),
    update: handle(`${name} saved`, (req, { blueprintId, accountId, itemId }) =>
      module.update(blueprintId, accountId, itemId(), req.body)
    ),
    remove: handle(`${name} deleted`, (_req, { blueprintId, accountId, itemId }) =>
      module.remove(blueprintId, accountId, itemId())
    ),
  };
}

class WorkshopController {
  // ------------------------------------------
  // Blueprint and world
  // ------------------------------------------

  static listBlueprints = handle('Blueprints fetched', (_req, { accountId }) => blueprintOrchestration.list(accountId));

  static createBlueprint = handle(
    'Blueprint created',
    (req, { accountId }) => blueprintOrchestration.create(accountId, req.body),
    201
  );

  static getBlueprint = handle('Blueprint fetched', (_req, { blueprintId, accountId }) =>
    blueprintOrchestration.get(blueprintId, accountId)
  );

  static updateBlueprint = handle('Blueprint saved', (req, { blueprintId, accountId }) =>
    blueprintOrchestration.update(blueprintId, accountId, req.body)
  );

  static removeBlueprint = handle('Blueprint deleted', (_req, { blueprintId, accountId }) =>
    blueprintOrchestration.remove(blueprintId, accountId)
  );

  static saveWorld = handle('World saved', (req, { blueprintId, accountId }) =>
    blueprintOrchestration.saveWorld(blueprintId, accountId, req.body)
  );

  // ------------------------------------------
  // Areas and POIs
  // ------------------------------------------

  static listAreas = handle('Areas fetched', (_req, { blueprintId, accountId }) =>
    blueprintContentOrchestration.listAreas(blueprintId, accountId)
  );

  static createArea = handle(
    'Area created',
    (req, { blueprintId, accountId }) => blueprintContentOrchestration.createArea(blueprintId, accountId, req.body),
    201
  );

  static updateArea = handle('Area saved', (req, { blueprintId, accountId, itemId }) =>
    blueprintContentOrchestration.updateArea(blueprintId, accountId, itemId(), req.body)
  );

  static removeArea = handle('Area deleted', (_req, { blueprintId, accountId, itemId }) =>
    blueprintContentOrchestration.removeArea(blueprintId, accountId, itemId())
  );

  static createPoi = handle(
    'POI created',
    (req, { blueprintId, accountId }) => blueprintContentOrchestration.createPoi(blueprintId, accountId, req.body),
    201
  );

  static updatePoi = handle('POI saved', (req, { blueprintId, accountId, itemId }) =>
    blueprintContentOrchestration.updatePoi(blueprintId, accountId, itemId(), req.body)
  );

  static removePoi = handle('POI deleted', (_req, { blueprintId, accountId, itemId }) =>
    blueprintContentOrchestration.removePoi(blueprintId, accountId, itemId())
  );

  // ------------------------------------------
  // Modules
  // ------------------------------------------

  static modules = (): Record<string, ModuleHandlers> => ({
    faction: moduleHandlers('Faction', blueprintContentOrchestration.factions),
    race: moduleHandlers('Race', blueprintContentOrchestration.races),
    class: moduleHandlers('Class', blueprintContentOrchestration.classes),
    spell: moduleHandlers('Spell', blueprintContentOrchestration.spells),
    item: moduleHandlers('Item', blueprintContentOrchestration.items),
    npc: moduleHandlers('NPC', blueprintContentOrchestration.npcs),
    monster: moduleHandlers('Monster', blueprintContentOrchestration.monsters),
  });

  // ------------------------------------------
  // Maps
  // ------------------------------------------

  static drawPoiMap = handle(
    'Map drawing started',
    (req, { blueprintId, accountId, itemId }) =>
      blueprintMapOrchestration.drawPoiMap(blueprintId, accountId, itemId(), req.body.layoutPrompt),
    202
  );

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

  static getChart = handle('World map fetched', (_req, { blueprintId, accountId }) =>
    blueprintMapOrchestration.getChart(blueprintId, accountId)
  );

  static drawChart = handle('World map drawn', (_req, { blueprintId, accountId }) =>
    blueprintMapOrchestration.drawChart(blueprintId, accountId)
  );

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
