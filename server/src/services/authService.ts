import crypto from 'crypto';
import { IOtpAuthRepository } from '@/repositories/otpAuth.repository';
import { IRefreshTokenRepository } from '@/repositories/refreshToken.repository';
import { IJwtProvider } from '@/provider/jwtProvider';
import { IEventPublisherProvider } from '@/provider/eventPublisherProvider';
import { EmailChange, EmailChangeStep, EmailChangeTokenBody, VerificationTokenBody } from '@/interfaces/IAuth';
import { EventTypeEnum, OtpPurposeEnum } from '@/utils/enums';
import { NotValid, WrongFormat } from '@/utils/exceptions';

export interface IAuthService {
  generateOtp(email: string, purpose?: OtpPurposeEnum, newEmail?: string): Promise<number>;
  verifyOtp(email: string, code: number, purpose?: OtpPurposeEnum): Promise<boolean>;
  generateVerificationToken(email: string): string;
  verifyVerificationToken(token: string): string;
  generateEmailChangeToken(change: EmailChange): string;
  verifyEmailChangeToken(token: string, accountId: string, step?: EmailChangeStep): EmailChange;
  createRefreshToken(accountId: string, userAgent?: string): Promise<string>;
  validateRefreshToken(token: string): Promise<string>;
  revokeRefreshToken(identifier: string): Promise<void>;
  revokeOtherRefreshTokens(accountId: string, identifier: string): Promise<void>;
  revokeAllRefreshTokens(accountId: string): Promise<void>;
  generateAccessToken(account: { id: string; email: string; username: string }): string;
}

export class AuthService implements IAuthService {
  constructor(
    private otpAuthRepository: IOtpAuthRepository,
    private refreshTokenRepository: IRefreshTokenRepository,
    private jwtProvider: IJwtProvider,
    private eventPublisher: IEventPublisherProvider
  ) {}

  async generateOtp(
    email: string,
    purpose: OtpPurposeEnum = OtpPurposeEnum.LOGIN,
    newEmail?: string
  ): Promise<number> {
    const normalizedEmail = email.toLowerCase().trim();

    // Revoke existing active OTPs for this email to prevent multiple valid codes
    await this.otpAuthRepository.revokeAllActiveBySendTo(normalizedEmail, purpose);

    // Loop to ensure randomly generated 6-digit OTP does not collide with active ones in DB
    let code: number = 0;
    while (true) {
      code = Math.floor(100000 + Math.random() * 900000);

      const existingActiveOtp = await this.otpAuthRepository.findActiveBySendToAndCode(normalizedEmail, code, purpose);

      if (!existingActiveOtp) {
        break;
      }
    }

    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes expiry

    await this.otpAuthRepository.create({
      code,
      send_to: normalizedEmail,
      purpose,
      expires_at: expiresAt,
      revoked: false,
    });

    // Publish in-memory event to trigger email delivery via NotificationService
    this.eventPublisher.publish(EventTypeEnum.OTP_GENERATED, {
      email: normalizedEmail,
      code,
      purpose,
      newEmail,
    });

    return code;
  }

  async verifyOtp(
    email: string,
    code: number,
    purpose: OtpPurposeEnum = OtpPurposeEnum.LOGIN
  ): Promise<boolean> {
    const normalizedEmail = email.toLowerCase().trim();

    const otpRecord = await this.otpAuthRepository.findActiveBySendToAndCode(normalizedEmail, code, purpose);

    if (!otpRecord) {
      throw new WrongFormat('Invalid or expired OTP code');
    }

    await this.otpAuthRepository.revoke(otpRecord);

    return true;
  }

  generateVerificationToken(email: string): string {
    const payload: VerificationTokenBody = {
      email: email.toLowerCase().trim(),
      type: 'verification',
    };
    return this.jwtProvider.sign(payload, '15m');
  }

  verifyVerificationToken(token: string): string {
    try {
      const decoded = this.jwtProvider.verify<VerificationTokenBody>(token);
      if (decoded.type !== 'verification' || !decoded.email) {
        throw new NotValid('Invalid verification token');
      }
      return decoded.email;
    } catch (error) {
      throw new NotValid('Verification token is invalid or expired');
    }
  }

  generateEmailChangeToken(change: EmailChange): string {
    const payload: EmailChangeTokenBody = { ...change, type: 'email_change' };
    return this.jwtProvider.sign(payload, '30m');
  }

  verifyEmailChangeToken(token: string, accountId: string, step?: EmailChangeStep): EmailChange {
    let decoded: EmailChangeTokenBody;
    try {
      decoded = this.jwtProvider.verify<EmailChangeTokenBody>(token);
    } catch (error) {
      throw new NotValid('Email change request is invalid or expired');
    }

    const isForStep = !step || decoded.step === step;
    if (decoded.type !== 'email_change' || decoded.changeFor !== accountId || !isForStep) {
      throw new NotValid('Email change request is invalid or expired');
    }

    return {
      changeFor: decoded.changeFor,
      currentEmail: decoded.currentEmail,
      newEmail: decoded.newEmail,
      step: decoded.step,
    };
  }

  async createRefreshToken(accountId: string, userAgent?: string): Promise<string> {
    const identifier = crypto.randomUUID();
    const expiryDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    await this.refreshTokenRepository.create({
      account_id: accountId,
      token_expiry_date: expiryDate,
      user_agent: userAgent || null,
      is_revoked: false,
      identifier,
    });

    return identifier;
  }

  async validateRefreshToken(identifier: string): Promise<string> {
    const tokenRecord = await this.refreshTokenRepository.findActiveByIdentifier(identifier);

    if (!tokenRecord) {
      throw new NotValid('Invalid or expired refresh token');
    }

    return tokenRecord.account_id;
  }

  async revokeRefreshToken(identifier: string): Promise<void> {
    const tokenRecord = await this.refreshTokenRepository.findActiveByIdentifier(identifier);

    if (!tokenRecord) {
      throw new NotValid('Invalid or expired refresh token');
    }

    await this.refreshTokenRepository.revoke(tokenRecord);
  }

  /** Signs out every other session of the account */
  async revokeOtherRefreshTokens(accountId: string, identifier: string): Promise<void> {
    await this.refreshTokenRepository.revokeAllByAccountIdExcept(accountId, identifier);
  }

  async revokeAllRefreshTokens(accountId: string): Promise<void> {
    await this.refreshTokenRepository.revokeAllByAccountId(accountId);
  }

  generateAccessToken(account: { id: string; email: string; username: string }): string {
    return this.jwtProvider.sign(
      {
        accountId: account.id,
        email: account.email,
        username: account.username,
      },
      '15m'
    );
  }
}
