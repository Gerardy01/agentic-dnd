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

export interface DeleteAccountDTO {
  password: string;
}

export type EmailChangeTokenReturn = {
  emailChangeToken: string;
};

export interface AccountStateDTO {
  accountId: string;
  username: string;
  email: string;
}

export type AccountDataReturn = {
  id: string;
  username: string;
  email: string;
};

export type CreateAccountReturn = {
  verificationToken: string;
};

export type UpdateAccountReturn = {
  account: AccountDataReturn;
  accessToken: string;
};
