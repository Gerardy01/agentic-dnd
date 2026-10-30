export interface RegisterDTO {
  email: string;
  password: string;
}

export interface LoginDTO {
  identifier: string;
  password: string;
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

export type VerificationTokenReturn = {
  verificationToken: string;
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
