export interface CreateAccountDTO {
  email: string;
  password: string;
}

export interface UpdateUsernameDTO {
  username: string;
}

export interface RequestEmailChangeDTO {
  newEmail: string;
}

export interface ConfirmEmailChangeDTO {
  code: number;
  emailChangeToken: string;
}

export interface ResendEmailChangeDTO {
  emailChangeToken: string;
}

export interface UpdatePasswordDTO {
  currentPassword: string;
  newPassword: string;
}

export type EmailChangeTokenReturn = {
  emailChangeToken: string;
};

export type AccountDataReturn = {
  id: string;
  username: string;
  email: string;
  createdAt: Date;
};

export type AccountWithPassword = AccountDataReturn & {
  password: string;
};

export type CreateAccountReturn = {
  verificationToken: string;
};

/** The access token carries the username and email, so a change of either comes with a new one */
export type UpdateAccountReturn = {
  account: AccountDataReturn;
  accessToken: string;
};

// ==========================================
// Records (snake_case, used by persistence)
// ==========================================

export type CreateAccountRecord = {
  email: string;
  username: string;
  password: string;
};
