import { Router } from 'express';
import { validateRequest, authenticate } from '@/utils/middleware';
import { CreateAccountSchema, UpdateUsernameSchema } from '@/schema/accountSchema';
import AccountController from '@/controller/accountController';
import { createAccountLimiter } from '@/utils/rateLimit';

const accountRoutes = Router();

accountRoutes.post('/', createAccountLimiter, validateRequest(CreateAccountSchema), AccountController.createAccount);
accountRoutes.get('/me', authenticate, AccountController.getAccount);
accountRoutes.patch(
  '/username',
  authenticate,
  validateRequest(UpdateUsernameSchema),
  AccountController.updateUsername
);

export default accountRoutes;
