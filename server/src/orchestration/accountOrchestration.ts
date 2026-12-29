import { IAccountService } from '@/services/accountService';
import { IAuthService } from '@/services/authService';
import {
  CreateAccountDTO,
  CreateAccountReturn,
  AccountDataReturn,
  UpdateAccountReturn,
  ConfirmEmailChangeDTO,
  EmailChangeTokenReturn,
  UpdatePasswordDTO,
} from '@/interfaces/IAccount';
import { EmailChange } from '@/interfaces/IAuth';
import { OtpPurposeEnum } from '@/utils/enums';

export interface IAccountOrchestration {
  createAccount(data: CreateAccountDTO): Promise<CreateAccountReturn>;
  getAccount(accountId: string): Promise<AccountDataReturn>;
  updateUsername(accountId: string, username: string): Promise<UpdateAccountReturn>;
  requestEmailChange(accountId: string, newEmail: string): Promise<EmailChangeTokenReturn>;
  resendEmailChangeCode(accountId: string, emailChangeToken: string): Promise<void>;
  verifyCurrentEmail(accountId: string, data: ConfirmEmailChangeDTO): Promise<EmailChangeTokenReturn>;
  confirmEmailChange(accountId: string, data: ConfirmEmailChangeDTO): Promise<UpdateAccountReturn>;
  updatePassword(accountId: string, data: UpdatePasswordDTO, refreshToken: string): Promise<void>;
  deleteAccount(accountId: string, password: string): Promise<void>;
}

export class AccountOrchestration implements IAccountOrchestration {
  constructor(
    private accountService: IAccountService,
    private authService: IAuthService
  ) {}

  async createAccount(data: CreateAccountDTO): Promise<CreateAccountReturn> {
    const account = await this.accountService.createAccount(data);
    await this.authService.generateOtp(account.email);
    const verificationToken = this.authService.generateVerificationToken(account.email);

    return { verificationToken };
  }

  async getAccount(accountId: string): Promise<AccountDataReturn> {
    return await this.accountService.getAccountById(accountId);
  }

  async updateUsername(accountId: string, username: string): Promise<UpdateAccountReturn> {
    const account = await this.accountService.updateUsername(accountId, username);
    const accessToken = this.authService.generateAccessToken({
      id: account.id,
      email: account.email,
      username: account.username,
    });

    return {
      account,
      accessToken,
    };
  }

  /** Step 1: a code goes to the current email, to confirm that its owner asked for the change */
  async requestEmailChange(accountId: string, newEmail: string): Promise<EmailChangeTokenReturn> {
    const emails = await this.accountService.checkNewEmail(accountId, newEmail);

    return await this.sendEmailChangeCode({ changeFor: accountId, ...emails, step: 'current' });
  }

  async resendEmailChangeCode(accountId: string, emailChangeToken: string): Promise<void> {
    await this.sendEmailChangeCode(this.authService.verifyEmailChangeToken(emailChangeToken, accountId));
  }

  /** Step 2: a code goes to the new email. Login needs that inbox, so a typo there would lock the user out */
  async verifyCurrentEmail(accountId: string, data: ConfirmEmailChangeDTO): Promise<EmailChangeTokenReturn> {
    const change = this.authService.verifyEmailChangeToken(data.emailChangeToken, accountId, 'current');
    await this.authService.verifyOtp(change.currentEmail, data.code, OtpPurposeEnum.EMAIL_CHANGE);

    return await this.sendEmailChangeCode({ ...change, step: 'new' });
  }

  /** Step 3: both emails are confirmed */
  async confirmEmailChange(accountId: string, data: ConfirmEmailChangeDTO): Promise<UpdateAccountReturn> {
    const change = this.authService.verifyEmailChangeToken(data.emailChangeToken, accountId, 'new');
    await this.authService.verifyOtp(change.newEmail, data.code, OtpPurposeEnum.EMAIL_CHANGE);

    const account = await this.accountService.updateEmail(accountId, change.currentEmail, change.newEmail);

    return { account, accessToken: this.authService.generateAccessToken(account) };
  }

  async updatePassword(accountId: string, data: UpdatePasswordDTO, refreshToken: string): Promise<void> {
    await this.accountService.updatePassword(accountId, data.currentPassword, data.newPassword);
    await this.authService.revokeOtherRefreshTokens(accountId, refreshToken);
  }

  async deleteAccount(accountId: string, password: string): Promise<void> {
    await this.accountService.deleteAccount(accountId, password);
    await this.authService.revokeAllRefreshTokens(accountId);
  }

  private async sendEmailChangeCode(change: EmailChange): Promise<EmailChangeTokenReturn> {
    const sendTo = change.step === 'current' ? change.currentEmail : change.newEmail;
    await this.authService.generateOtp(sendTo, OtpPurposeEnum.EMAIL_CHANGE, change.newEmail);

    return { emailChangeToken: this.authService.generateEmailChangeToken(change) };
  }
}
