import { IAccountService } from '@/services/accountService';
import { IAuthService } from '@/services/authService';
import { IGoogleAuthProvider } from '@/provider/googleAuthProvider';
import { IHashProvider } from '@/provider/hashProvider';
import {
  LoginDTO,
  GoogleLoginDTO,
  GoogleLoginReturn,
  VerifyOtpDTO,
  GetOtpDTO,
  VerificationTokenReturn,
  TokenReturn,
} from '@/interfaces/IAuth';
import { NotValid, UpstreamFailure, WrongFormat } from '@/utils/exceptions';

export interface IAuthOrchestration {
  login(data: LoginDTO): Promise<VerificationTokenReturn>;
  loginWithGoogle(data: GoogleLoginDTO): Promise<GoogleLoginReturn>;
  verifyOtp(data: VerifyOtpDTO, userAgent?: string): Promise<{ accessToken: string; refreshToken: string }>;
  resendOtp(data: GetOtpDTO): Promise<void>;
  refreshAccessToken(refreshToken: string): Promise<TokenReturn>;
  logout(refreshToken: string): Promise<void>;
}

export class AuthOrchestration implements IAuthOrchestration {
  constructor(
    private accountService: IAccountService,
    private authService: IAuthService,
    private hashProvider: IHashProvider,
    private googleAuthProvider: IGoogleAuthProvider
  ) {}

  async login(data: LoginDTO): Promise<VerificationTokenReturn> {
    const account = await this.accountService.getAccountByIdentifier(data.identifier);

    const isPasswordValid = await this.hashProvider.compareHash(data.password, account.password);
    if (!isPasswordValid) {
      throw new WrongFormat('Invalid credentials');
    }

    await this.authService.generateOtp(account.email);
    const verificationToken = this.authService.generateVerificationToken(account.email);

    return { verificationToken };
  }

  /** Google replaces the password only: the emailed code is still needed. Registers the player on their first visit. */
  async loginWithGoogle(data: GoogleLoginDTO): Promise<GoogleLoginReturn> {
    if (!this.googleAuthProvider.isConfigured()) {
      throw new UpstreamFailure('Google sign-in is not configured');
    }

    const googleEmail = await this.googleAuthProvider.getVerifiedEmail(data.credential);
    if (!googleEmail) {
      throw new NotValid('Google sign-in could not be verified');
    }

    const { email } = await this.accountService.getOrCreateByConfirmedEmail(googleEmail);
    await this.authService.generateOtp(email);

    return { email, verificationToken: this.authService.generateVerificationToken(email) };
  }

  async verifyOtp(
    data: VerifyOtpDTO,
    userAgent?: string
  ): Promise<{ accessToken: string; refreshToken: string }> {
    const email = this.authService.verifyVerificationToken(data.verificationToken);
    await this.authService.verifyOtp(email, data.code);

    const account = await this.accountService.getAccountByEmail(email);
    const refreshToken = await this.authService.createRefreshToken(account.id, userAgent);
    const accessToken = this.authService.generateAccessToken(account);

    return {
      accessToken,
      refreshToken,
    };
  }

  async resendOtp(data: GetOtpDTO): Promise<void> {
    // Verify that the account exists
    await this.accountService.getAccountByIdentifier(data.email);
    await this.authService.generateOtp(data.email);
  }

  async refreshAccessToken(refreshToken: string): Promise<TokenReturn> {
    const accountId = await this.authService.validateRefreshToken(refreshToken);
    const account = await this.accountService.getAccountById(accountId);
    const accessToken = this.authService.generateAccessToken(account);

    return { accessToken };
  }

  async logout(refreshToken: string): Promise<void> {
    await this.authService.revokeRefreshToken(refreshToken);
  }
}
