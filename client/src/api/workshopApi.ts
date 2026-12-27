import type { AxiosResponse } from 'axios';
import { axiosPrivate } from '@/config/axiosConfig';
import { catchFetchError } from '@/utils/utility';
import type { FetchResponse, ErrorResponse } from '@/models/globalInterfaces';
import type { CampaignDataReturn } from '@/models/campaignInterfaces';
import type { WorldChart } from '@/models/worldInterfaces';
import type {
  AreaBody,
  BlueprintBody,
  BlueprintDetail,
  BlueprintSummary,
  ModuleBodies,
  ModuleKey,
  ModuleRows,
  PoiBody,
  WorkshopArea,
  World,
} from '@/models/workshopInterfaces';

export type ApiResult<T> = Promise<[undefined, T] | [ErrorResponse]>;

const BASE = '/workshop/blueprint';

/** Where the content of a blueprint or of a campaign is read and saved; the editor works the same on both */
export const blueprintContentPath = (blueprintId: number): string => `${BASE}/${blueprintId}`;
export const campaignContentPath = (campaignId: number): string => `/campaign/${campaignId}/content`;

async function unwrap<T>(request: Promise<AxiosResponse<FetchResponse<T>>>): ApiResult<T> {
  const [error, res] = await catchFetchError(request);
  if (error) return [error];
  return [undefined, res.data.data];
}

export class WorkshopApi {
  getBlueprints(): ApiResult<BlueprintSummary[]> {
    return unwrap(axiosPrivate.get(BASE));
  }

  getBlueprint(blueprintId: number): ApiResult<BlueprintDetail> {
    return unwrap(axiosPrivate.get(`${BASE}/${blueprintId}`));
  }

  createBlueprint(body: BlueprintBody): ApiResult<BlueprintDetail> {
    return unwrap(axiosPrivate.post(BASE, body));
  }

  updateBlueprint(blueprintId: number, body: BlueprintBody): ApiResult<BlueprintDetail> {
    return unwrap(axiosPrivate.put(`${BASE}/${blueprintId}`, body));
  }

  deleteBlueprint(blueprintId: number): ApiResult<void> {
    return unwrap(axiosPrivate.delete(`${BASE}/${blueprintId}`));
  }

  getWorld(contentPath: string): ApiResult<World | null> {
    return unwrap(axiosPrivate.get(`${contentPath}/world`));
  }

  saveWorld(contentPath: string, body: World): ApiResult<World> {
    return unwrap(axiosPrivate.put(`${contentPath}/world`, body));
  }

  getAreas(contentPath: string): ApiResult<WorkshopArea[]> {
    return unwrap(axiosPrivate.get(`${contentPath}/area`));
  }

  saveArea(contentPath: string, areaId: number | null, body: AreaBody): ApiResult<{ id: number }> {
    const url = `${contentPath}/area`;
    return unwrap(areaId === null ? axiosPrivate.post(url, body) : axiosPrivate.put(`${url}/${areaId}`, body));
  }

  deleteArea(contentPath: string, areaId: number): ApiResult<{ deletedAreas: number; deletedPois: number }> {
    return unwrap(axiosPrivate.delete(`${contentPath}/area/${areaId}`));
  }

  savePoi(contentPath: string, poiId: number | null, body: PoiBody): ApiResult<{ id: number }> {
    const url = `${contentPath}/poi`;
    return unwrap(poiId === null ? axiosPrivate.post(url, body) : axiosPrivate.put(`${url}/${poiId}`, body));
  }

  deletePoi(contentPath: string, poiId: number): ApiResult<void> {
    return unwrap(axiosPrivate.delete(`${contentPath}/poi/${poiId}`));
  }

  drawPoiMap(contentPath: string, poiId: number, layoutPrompt?: string): ApiResult<{ processId: string }> {
    return unwrap(axiosPrivate.post(`${contentPath}/poi/${poiId}/map`, { layoutPrompt }));
  }

  getChart(contentPath: string): ApiResult<WorldChart | null> {
    return unwrap(axiosPrivate.get(`${contentPath}/chart`));
  }

  drawChart(contentPath: string): ApiResult<WorldChart> {
    return unwrap(axiosPrivate.post(`${contentPath}/chart`));
  }

  getRows<K extends ModuleKey>(contentPath: string, module: K): ApiResult<ModuleRows[K][]> {
    return unwrap(axiosPrivate.get(`${contentPath}/${module}`));
  }

  createRow<K extends ModuleKey>(contentPath: string, module: K, body: ModuleBodies[K]): ApiResult<ModuleRows[K]> {
    return unwrap(axiosPrivate.post(`${contentPath}/${module}`, body));
  }

  updateRow<K extends ModuleKey>(
    contentPath: string,
    module: K,
    rowId: number,
    body: ModuleBodies[K]
  ): ApiResult<ModuleRows[K]> {
    return unwrap(axiosPrivate.put(`${contentPath}/${module}/${rowId}`, body));
  }

  deleteRow(contentPath: string, module: ModuleKey, rowId: number): ApiResult<void> {
    return unwrap(axiosPrivate.delete(`${contentPath}/${module}/${rowId}`));
  }

  createCampaignFromBlueprint(blueprintId: number, name: string): ApiResult<CampaignDataReturn> {
    return unwrap(axiosPrivate.post('/campaign/from-blueprint', { blueprintId, name }));
  }
}
