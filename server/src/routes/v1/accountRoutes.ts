import { Router } from 'express';
import { validateRequest, authenticate } from '@/utils/middleware';
import {
  ConfirmEmailChangeSchema,
  CreateAccountSchema,
  DeleteAccountSchema,
  RequestEmailChangeSchema,
  ResendEmailChangeSchema,
  UpdatePasswordSchema,
  UpdateUsernameSchema,
} from '@/schema/accountSchema';
import AccountController from '@/controller/accountController';
import {
  createAccountLimiter,
  deleteAccountLimiter,
  emailChangeCodeLimiter,
  updatePasswordLimiter,
  verifyEmailChangeLimiter,
} from '@/utils/rateLimit';

const accountRoutes = Router();

accountRoutes.post('/', createAccountLimiter, validateRequest(CreateAccountSchema), AccountController.createAccount);
accountRoutes.get('/me', authenticate, AccountController.getAccount);
accountRoutes.patch(
  '/username',
  authenticate,
  validateRequest(UpdateUsernameSchema),
  AccountController.updateUsername
);
accountRoutes.post(
  '/email/request',
  authenticate,
  emailChangeCodeLimiter,
  validateRequest(RequestEmailChangeSchema),
  AccountController.requestEmailChange
);
accountRoutes.post(
  '/email/resend',
  authenticate,
  emailChangeCodeLimiter,
  validateRequest(ResendEmailChangeSchema),
  AccountController.resendEmailChangeCode
);
accountRoutes.post(
  '/email/verify-current',
  authenticate,
  verifyEmailChangeLimiter,
  validateRequest(ConfirmEmailChangeSchema),
  AccountController.verifyCurrentEmail
);
accountRoutes.patch(
  '/email',
  authenticate,
  verifyEmailChangeLimiter,
  validateRequest(ConfirmEmailChangeSchema),
  AccountController.confirmEmailChange
);
accountRoutes.patch(
  '/password',
  authenticate,
  updatePasswordLimiter,
  validateRequest(UpdatePasswordSchema),
  AccountController.updatePassword
);

accountRoutes.delete(
  '/',
  authenticate,
  deleteAccountLimiter,
  validateRequest(DeleteAccountSchema),
  AccountController.deleteAccount
);

export default accountRoutes;
