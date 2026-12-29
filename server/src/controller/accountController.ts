import { Request, Response } from 'express';
import { accountOrchestration } from '@/orchestration';
import { ExistData, DataNotFound, NotValid, WrongFormat } from '@/utils/exceptions';

// 401 is left out: the client answers it by refreshing the session, not by showing an error
const SETTINGS_ERRORS = [
  { type: ExistData, status: 409, userMessage: 'ACCOUNT001' },
  { type: WrongFormat, status: 422, userMessage: 'ACCOUNT002' },
  { type: DataNotFound, status: 404, userMessage: 'ACCOUNT003' },
  { type: NotValid, status: 400, userMessage: 'ACCOUNT005' },
];

function respondWithSettingsError(res: Response, e: unknown): Response {
  const known = SETTINGS_ERRORS.find((entry) => e instanceof entry.type);

  if (known) {
    const { message } = e as Error;
    return res.status(known.status).json({ status: 'failed', message, userMessage: known.userMessage });
  }

  console.error(e);
  return res.status(500).json({ status: 'failed', message: 'Internal server error', userMessage: '500' });
}

class AccountController {
  static async createAccount(req: Request, res: Response) {
    try {
      const data = await accountOrchestration.createAccount(req.body);

      return res.status(201).json({
        status: 'success',
        message: 'Account created successfully. Verification OTP sent.',
        userMessage: '',
        data,
      });
    } catch (e) {
      if (e instanceof ExistData) {
        return res.status(409).json({
          status: 'failed',
          message: e.message,
          userMessage: 'ACCOUNT001',
        });
      }

      if (e instanceof WrongFormat) {
        return res.status(422).json({
          status: 'failed',
          message: e.message,
          userMessage: 'ACCOUNT002',
        });
      }

      return res.status(500).json({
        status: 'failed',
        message: 'Internal server error',
        userMessage: '500',
        errors: e instanceof Error ? e.message : e,
      });
    }
  }

  static async getAccount(req: Request, res: Response) {
    try {
      const accountId = req.user?.accountId || '';
      const data = await accountOrchestration.getAccount(accountId);

      return res.status(200).json({
        status: 'success',
        message: 'Account details fetched successfully',
        userMessage: '',
        data,
      });
    } catch (e) {
      if (e instanceof DataNotFound) {
        return res.status(404).json({
          status: 'failed',
          message: 'Account not found',
          userMessage: 'ACCOUNT003',
        });
      }

      return res.status(500).json({
        status: 'failed',
        message: 'Internal server error',
        userMessage: '500',
        errors: e instanceof Error ? e.message : e,
      });
    }
  }

  static async updateUsername(req: Request, res: Response) {
    try {
      const accountId = req.user?.accountId || '';
      const { username } = req.body;
      const data = await accountOrchestration.updateUsername(accountId, username);

      return res.status(200).json({
        status: 'success',
        message: 'Adventurer name updated successfully',
        userMessage: '',
        data,
      });
    } catch (e) {
      if (e instanceof ExistData) {
        return res.status(409).json({
          status: 'failed',
          message: e.message,
          userMessage: 'ACCOUNT004',
        });
      }

      if (e instanceof WrongFormat) {
        return res.status(422).json({
          status: 'failed',
          message: e.message,
          userMessage: 'ACCOUNT002',
        });
      }

      if (e instanceof DataNotFound) {
        return res.status(404).json({
          status: 'failed',
          message: e.message,
          userMessage: 'ACCOUNT003',
        });
      }

      return res.status(500).json({
        status: 'failed',
        message: 'Internal server error',
        userMessage: '500',
        errors: e instanceof Error ? e.message : e,
      });
    }
  }

  static async requestEmailChange(req: Request, res: Response) {
    try {
      const accountId = req.user?.accountId || '';
      const data = await accountOrchestration.requestEmailChange(accountId, req.body.newEmail);

      return res.status(200).json({
        status: 'success',
        message: 'Verification code sent to your current email',
        userMessage: '',
        data,
      });
    } catch (e) {
      return respondWithSettingsError(res, e);
    }
  }

  static async resendEmailChangeCode(req: Request, res: Response) {
    try {
      const accountId = req.user?.accountId || '';
      await accountOrchestration.resendEmailChangeCode(accountId, req.body.emailChangeToken);

      return res.status(200).json({
        status: 'success',
        message: 'New verification code sent',
        userMessage: '',
      });
    } catch (e) {
      return respondWithSettingsError(res, e);
    }
  }

  static async verifyCurrentEmail(req: Request, res: Response) {
    try {
      const accountId = req.user?.accountId || '';
      const data = await accountOrchestration.verifyCurrentEmail(accountId, req.body);

      return res.status(200).json({
        status: 'success',
        message: 'Current email verified. Verification code sent to your new email',
        userMessage: '',
        data,
      });
    } catch (e) {
      return respondWithSettingsError(res, e);
    }
  }

  static async confirmEmailChange(req: Request, res: Response) {
    try {
      const accountId = req.user?.accountId || '';
      const data = await accountOrchestration.confirmEmailChange(accountId, req.body);

      return res.status(200).json({
        status: 'success',
        message: 'Email updated successfully',
        userMessage: '',
        data,
      });
    } catch (e) {
      return respondWithSettingsError(res, e);
    }
  }

  static async deleteAccount(req: Request, res: Response) {
    try {
      const accountId = req.user?.accountId || '';
      await accountOrchestration.deleteAccount(accountId, req.body.password);

      res.clearCookie('refreshToken', {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
      });

      return res.status(200).json({
        status: 'success',
        message: 'Account deleted successfully',
        userMessage: '',
      });
    } catch (e) {
      return respondWithSettingsError(res, e);
    }
  }

  static async updatePassword(req: Request, res: Response) {
    try {
      const accountId = req.user?.accountId || '';
      await accountOrchestration.updatePassword(accountId, req.body, req.cookies?.refreshToken ?? '');

      return res.status(200).json({
        status: 'success',
        message: 'Password updated successfully',
        userMessage: '',
      });
    } catch (e) {
      return respondWithSettingsError(res, e);
    }
  }
}

export default AccountController;
