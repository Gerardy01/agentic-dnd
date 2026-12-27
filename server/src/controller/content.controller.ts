import { Request, Response } from 'express';

// orchestration
import type { IContentOrchestration, IWorkshopModule } from '@/orchestration/content/contentOrchestration';
import type { IContentMapOrchestration } from '@/orchestration/content/contentMapOrchestration';

// utils
import { BlueprintNotReady, InvalidFields } from '@/utils/exceptions';
import { respondWithError } from '@/utils/httpErrors';
import { parseId } from '@/utils/requestParams';

export type Handler = (req: Request, res: Response) => Promise<Response | void>;

/** The ids of the request, already checked */
type WorkshopContext = { accountId: string; ownerId: number; itemId: () => number };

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
export function handle(message: string, run: (req: Request, context: WorkshopContext) => Promise<unknown>, status = 200): Handler {
  return async (req, res) => {
    try {
      const context: WorkshopContext = {
        accountId: req.user?.accountId || '',
        ownerId: req.params.ownerId === undefined ? 0 : parseId(req.params.ownerId, 'Id'),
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
    list: handle(`${name} list fetched`, (_req, { ownerId, accountId }) => module.list(ownerId, accountId)),
    create: handle(`${name} created`, (req, { ownerId, accountId }) => module.create(ownerId, accountId, req.body), 201),
    update: handle(`${name} saved`, (req, { ownerId, accountId, itemId }) =>
      module.update(ownerId, accountId, itemId(), req.body)
    ),
    remove: handle(`${name} deleted`, (_req, { ownerId, accountId, itemId }) =>
      module.remove(ownerId, accountId, itemId())
    ),
  };
}

export type ContentHandlers = Record<
  | 'getWorld'
  | 'saveWorld'
  | 'listAreas'
  | 'createArea'
  | 'updateArea'
  | 'removeArea'
  | 'createPoi'
  | 'updatePoi'
  | 'removePoi'
  | 'drawPoiMap'
  | 'getChart'
  | 'drawChart',
  Handler
> & { modules: Record<string, ModuleHandlers> };

/** The endpoints that edit content, for blueprints or for campaigns */
export const createContentHandlers = (
  content: IContentOrchestration,
  maps: IContentMapOrchestration
): ContentHandlers => ({
  // ------------------------------------------
  // World
  // ------------------------------------------

  getWorld: handle('World fetched', (_req, { ownerId, accountId }) => content.getWorld(ownerId, accountId)),

  saveWorld: handle('World saved', (req, { ownerId, accountId }) => content.saveWorld(ownerId, accountId, req.body)),

  // ------------------------------------------
  // Areas and POIs
  // ------------------------------------------

  listAreas: handle('Areas fetched', (_req, { ownerId, accountId }) =>
    content.listAreas(ownerId, accountId)
  ),

  createArea: handle(
    'Area created',
    (req, { ownerId, accountId }) => content.createArea(ownerId, accountId, req.body),
    201
  ),

  updateArea: handle('Area saved', (req, { ownerId, accountId, itemId }) =>
    content.updateArea(ownerId, accountId, itemId(), req.body)
  ),

  removeArea: handle('Area deleted', (_req, { ownerId, accountId, itemId }) =>
    content.removeArea(ownerId, accountId, itemId())
  ),

  createPoi: handle(
    'POI created',
    (req, { ownerId, accountId }) => content.createPoi(ownerId, accountId, req.body),
    201
  ),

  updatePoi: handle('POI saved', (req, { ownerId, accountId, itemId }) =>
    content.updatePoi(ownerId, accountId, itemId(), req.body)
  ),

  removePoi: handle('POI deleted', (_req, { ownerId, accountId, itemId }) =>
    content.removePoi(ownerId, accountId, itemId())
  ),

  // ------------------------------------------
  // Modules
  // ------------------------------------------

  modules: {
    faction: moduleHandlers('Faction', content.factions),
    race: moduleHandlers('Race', content.races),
    class: moduleHandlers('Class', content.classes),
    spell: moduleHandlers('Spell', content.spells),
    item: moduleHandlers('Item', content.items),
    npc: moduleHandlers('NPC', content.npcs),
    monster: moduleHandlers('Monster', content.monsters),
  },

  // ------------------------------------------
  // Maps
  // ------------------------------------------

  drawPoiMap: handle(
    'Map drawing started',
    (req, { ownerId, accountId, itemId }) =>
      maps.drawPoiMap(ownerId, accountId, itemId(), req.body.layoutPrompt),
    202
  ),

  getChart: handle('World map fetched', (_req, { ownerId, accountId }) =>
    maps.getChart(ownerId, accountId)
  ),

  drawChart: handle('World map drawn', (_req, { ownerId, accountId }) =>
    maps.drawChart(ownerId, accountId)
  ),
});
