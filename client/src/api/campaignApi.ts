import { axiosPrivate } from '@/config/axiosConfig';
import { catchFetchError } from '@/utils/utility';
import type { FetchResponse, ErrorResponse } from '@/models/globalInterfaces';
import type { ActiveGenerationReturn, CreateCampaignDTO, InitiateCampaignReturn, CampaignListReturn, CampaignCountsReturn } from '@/models/campaignInterfaces';

export class CampaignApi {
  async getCampaigns(): Promise<[undefined, CampaignListReturn[]] | [ErrorResponse]> {
    const [error, res] = await catchFetchError(
      axiosPrivate.get<FetchResponse<CampaignListReturn[]>>('/campaign')
    );

    if (error) return [error];
    return [undefined, res.data.data];
  }

  async getCampaignById(id: number): Promise<[undefined, CampaignListReturn] | [ErrorResponse]> {
    const [error, res] = await catchFetchError(
      axiosPrivate.get<FetchResponse<CampaignListReturn>>(`/campaign/${id}`)
    );

    if (error) return [error];
    return [undefined, res.data.data];
  }

  async getCampaignCounts(id: number): Promise<[undefined, CampaignCountsReturn] | [ErrorResponse]> {
    const [error, res] = await catchFetchError(
      axiosPrivate.get<FetchResponse<CampaignCountsReturn>>(`/campaign/${id}/counts`)
    );

    if (error) return [error];
    return [undefined, res.data.data];
  }

  async createCampaign(
    data: CreateCampaignDTO
  ): Promise<[undefined, InitiateCampaignReturn] | [ErrorResponse]> {
    const [error, res] = await catchFetchError(
      axiosPrivate.post<FetchResponse<InitiateCampaignReturn>>('/campaign', data)
    );

    if (error) return [error];
    return [undefined, res.data.data];
  }

  async continueCampaign(
    id: number
  ): Promise<[undefined, InitiateCampaignReturn] | [ErrorResponse]> {
    const [error, res] = await catchFetchError(
      axiosPrivate.post<FetchResponse<InitiateCampaignReturn>>(`/campaign/${id}/continue`)
    );

    if (error) return [error];
    return [undefined, res.data.data];
  }

  /** The generation currently running for the account, or null when none is */
  async getActiveProcess(): Promise<[undefined, ActiveGenerationReturn | null] | [ErrorResponse]> {
    const [error, res] = await catchFetchError(
      axiosPrivate.get<FetchResponse<ActiveGenerationReturn | null>>('/campaign/active-process')
    );

    if (error) return [error];
    return [undefined, res.data.data];
  }

  async deleteCampaign(
    id: number
  ): Promise<[undefined, void] | [ErrorResponse]> {
    const [error] = await catchFetchError(
      axiosPrivate.delete<FetchResponse<void>>(`/campaign/${id}`)
    );

    if (error) return [error];
    return [undefined, undefined];
  }
}
