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

  saveWorld(blueprintId: number, body: World): ApiResult<World> {
    return unwrap(axiosPrivate.put(`${BASE}/${blueprintId}/world`, body));
  }

  getAreas(blueprintId: number): ApiResult<WorkshopArea[]> {
    return unwrap(axiosPrivate.get(`${BASE}/${blueprintId}/area`));
  }

  saveArea(blueprintId: number, areaId: number | null, body: AreaBody): ApiResult<{ id: number }> {
    const url = `${BASE}/${blueprintId}/area`;
    return unwrap(areaId === null ? axiosPrivate.post(url, body) : axiosPrivate.put(`${url}/${areaId}`, body));
  }

  deleteArea(blueprintId: number, areaId: number): ApiResult<{ deletedAreas: number; deletedPois: number }> {
    return unwrap(axiosPrivate.delete(`${BASE}/${blueprintId}/area/${areaId}`));
  }

  savePoi(blueprintId: number, poiId: number | null, body: PoiBody): ApiResult<{ id: number }> {
    const url = `${BASE}/${blueprintId}/poi`;
    return unwrap(poiId === null ? axiosPrivate.post(url, body) : axiosPrivate.put(`${url}/${poiId}`, body));
  }

  deletePoi(blueprintId: number, poiId: number): ApiResult<void> {
    return unwrap(axiosPrivate.delete(`${BASE}/${blueprintId}/poi/${poiId}`));
  }

  drawPoiMap(blueprintId: number, poiId: number, layoutPrompt?: string): ApiResult<{ processId: string }> {
    return unwrap(axiosPrivate.post(`${BASE}/${blueprintId}/poi/${poiId}/map`, { layoutPrompt }));
  }

  getChart(blueprintId: number): ApiResult<WorldChart | null> {
    return unwrap(axiosPrivate.get(`${BASE}/${blueprintId}/chart`));
  }

  drawChart(blueprintId: number): ApiResult<WorldChart> {
    return unwrap(axiosPrivate.post(`${BASE}/${blueprintId}/chart`));
  }

  getRows<K extends ModuleKey>(blueprintId: number, module: K): ApiResult<ModuleRows[K][]> {
    return unwrap(axiosPrivate.get(`${BASE}/${blueprintId}/${module}`));
  }

  createRow<K extends ModuleKey>(blueprintId: number, module: K, body: ModuleBodies[K]): ApiResult<ModuleRows[K]> {
    return unwrap(axiosPrivate.post(`${BASE}/${blueprintId}/${module}`, body));
  }

  updateRow<K extends ModuleKey>(
    blueprintId: number,
    module: K,
    rowId: number,
    body: ModuleBodies[K]
  ): ApiResult<ModuleRows[K]> {
    return unwrap(axiosPrivate.put(`${BASE}/${blueprintId}/${module}/${rowId}`, body));
  }

  deleteRow(blueprintId: number, module: ModuleKey, rowId: number): ApiResult<void> {
    return unwrap(axiosPrivate.delete(`${BASE}/${blueprintId}/${module}/${rowId}`));
  }

  createCampaignFromBlueprint(blueprintId: number, name: string): ApiResult<CampaignDataReturn> {
    return unwrap(axiosPrivate.post('/campaign/from-blueprint', { blueprintId, name }));
  }
}
