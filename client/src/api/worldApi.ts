import { axiosPrivate } from '@/config/axiosConfig';
import { catchFetchError } from '@/utils/utility';
import type { FetchResponse, ErrorResponse } from '@/models/globalInterfaces';
import type { AreaWithDetailsReturn, WorldChart } from '@/models/worldInterfaces';

export class WorldApi {
  /** Null when the campaign's world map was never charted (campaigns made before world positions) */
  async getChart(campaignId: number): Promise<[undefined, WorldChart | null] | [ErrorResponse]> {
    const [error, res] = await catchFetchError(
      axiosPrivate.get<FetchResponse<WorldChart | null>>(`/world/chart/${campaignId}`)
    );

    if (error) return [error];
    return [undefined, res.data.data];
  }

  async getAreas(campaignId: number): Promise<[undefined, AreaWithDetailsReturn[]] | [ErrorResponse]> {
    const [error, res] = await catchFetchError(
      axiosPrivate.get<FetchResponse<AreaWithDetailsReturn[]>>(`/world/area/${campaignId}`)
    );

    if (error) return [error];
    return [undefined, res.data.data];
  }
}
