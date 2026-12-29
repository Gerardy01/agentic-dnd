import { OtpPurposeEnum } from '@/utils/enums';

export interface RegisterDTO {
  email: string;
  password: string;
}

export interface LoginDTO {
  identifier: string;
  password: string;
}

export interface GoogleLoginDTO {
  /** The ID token that Google's button hands to the browser */
  credential: string;
}

export interface VerifyOtpDTO {
  code: number;
  verificationToken: string;
}

export interface GetOtpDTO {
  email: string;
}

export interface AccessTokenBody {
  accountId: string;
  email: string;
  username: string;
}

export interface VerificationTokenBody {
  email: string;
  type: 'verification';
}

/** Which address the emailed code was sent to: the current one is confirmed first, then the new one */
export type EmailChangeStep = 'current' | 'new';

export interface EmailChangeTokenBody {
  // Not named accountId, so this token never passes as an access token
  changeFor: string;
  currentEmail: string;
  newEmail: string;
  step: EmailChangeStep;
  type: 'email_change';
}

export type EmailChange = Omit<EmailChangeTokenBody, 'type'>;

export type VerificationTokenReturn = {
  verificationToken: string;
};

export type GoogleLoginReturn = VerificationTokenReturn & {
  email: string;
};

export type TokenReturn = {
  accessToken: string;
};

// ==========================================
// Records (snake_case, used by persistence)
// ==========================================

export type CreateOtpAuthRecord = {
  code: number;
  send_to: string;
  purpose: OtpPurposeEnum;
  expires_at: Date;
  revoked: boolean;
};

export type CreateRefreshTokenRecord = {
  account_id: string;
  token_expiry_date: Date;
  user_agent: string | null;
  is_revoked: boolean;
  identifier: string;
};
