import { axiosPrivate } from '@/config/axiosConfig';
import { catchFetchError } from '@/utils/utility';

// interfaces
import type { DashboardData } from '@/models/dashboardInterfaces';
import type { ErrorResponse, FetchResponse } from '@/models/globalInterfaces';

export class DashboardApi {
  async getDashboard(): Promise<[undefined, DashboardData] | [ErrorResponse]> {
    const [error, res] = await catchFetchError(axiosPrivate.get<FetchResponse<DashboardData>>('/dashboard'));

    if (error) return [error];
    return [undefined, res.data.data];
  }
}
