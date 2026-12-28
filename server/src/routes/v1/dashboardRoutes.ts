import { Router } from 'express';
import { authenticate } from '@/utils/middleware';
import DashboardController from '@/controller/dashboard.controller';

const dashboardRoutes = Router();

dashboardRoutes.get('/', authenticate, DashboardController.getDashboard);

export default dashboardRoutes;
