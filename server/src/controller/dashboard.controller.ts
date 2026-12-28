import { Request, Response } from 'express';
import { dashboardOrchestration } from '@/orchestration';
import { respondWithError } from '@/utils/httpErrors';

class DashboardController {
  static async getDashboard(req: Request, res: Response): Promise<Response> {
    try {
      const data = await dashboardOrchestration.getDashboard(req.user?.accountId || '');

      return res.status(200).json({ status: 'success', message: 'Dashboard fetched successfully', userMessage: '', data });
    } catch (e) {
      return respondWithError(res, e);
    }
  }
}

export default DashboardController;
