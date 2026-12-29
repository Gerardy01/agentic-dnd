import { axiosPublic, axiosPrivate } from '@/config/axiosConfig';
import { catchFetchError } from '@/utils/utility';
import type { FetchResponse, ErrorResponse } from '@/models/globalInterfaces';
import type {
  CreateAccountDTO,
  CreateAccountReturn,
  AccountDataReturn,
  UpdateUsernameDTO,
  UpdateAccountReturn,
  RequestEmailChangeDTO,
  ConfirmEmailChangeDTO,
  ResendEmailChangeDTO,
  EmailChangeTokenReturn,
  UpdatePasswordDTO,
  DeleteAccountDTO,
} from '@/models/accountInterfaces';

export class AccountApi {
  async createAccount(
    data: CreateAccountDTO
  ): Promise<[undefined, CreateAccountReturn] | [ErrorResponse]> {
    const [error, res] = await catchFetchError(
      axiosPublic.post<FetchResponse<CreateAccountReturn>>('/account', data)
    );

    if (error) return [error];
    return [undefined, res.data.data];
  }

  async getAccount(): Promise<[undefined, AccountDataReturn] | [ErrorResponse]> {
    const [error, res] = await catchFetchError(
      axiosPrivate.get<FetchResponse<AccountDataReturn>>('/account/me')
    );

    if (error) return [error];
    return [undefined, res.data.data];
  }

  async updateUsername(
    data: UpdateUsernameDTO
  ): Promise<[undefined, UpdateAccountReturn] | [ErrorResponse]> {
    const [error, res] = await catchFetchError(
      axiosPrivate.patch<FetchResponse<UpdateAccountReturn>>('/account/username', data)
    );

    if (error) return [error];
    return [undefined, res.data.data];
  }

  async requestEmailChange(data: RequestEmailChangeDTO): Promise<[undefined, EmailChangeTokenReturn] | [ErrorResponse]> {
    const [error, res] = await catchFetchError(
      axiosPrivate.post<FetchResponse<EmailChangeTokenReturn>>('/account/email/request', data)
    );

    if (error) return [error];
    return [undefined, res.data.data];
  }

  async resendEmailChangeCode(data: ResendEmailChangeDTO): Promise<[undefined, boolean] | [ErrorResponse]> {
    const [error] = await catchFetchError(
      axiosPrivate.post<FetchResponse<null>>('/account/email/resend', data)
    );

    if (error) return [error];
    return [undefined, true];
  }

  async verifyCurrentEmail(data: ConfirmEmailChangeDTO): Promise<[undefined, EmailChangeTokenReturn] | [ErrorResponse]> {
    const [error, res] = await catchFetchError(
      axiosPrivate.post<FetchResponse<EmailChangeTokenReturn>>('/account/email/verify-current', data)
    );

    if (error) return [error];
    return [undefined, res.data.data];
  }

  async confirmEmailChange(data: ConfirmEmailChangeDTO): Promise<[undefined, UpdateAccountReturn] | [ErrorResponse]> {
    const [error, res] = await catchFetchError(
      axiosPrivate.patch<FetchResponse<UpdateAccountReturn>>('/account/email', data)
    );

    if (error) return [error];
    return [undefined, res.data.data];
  }

  async deleteAccount(data: DeleteAccountDTO): Promise<[undefined, boolean] | [ErrorResponse]> {
    const [error] = await catchFetchError(axiosPrivate.delete<FetchResponse<null>>('/account', { data }));

    if (error) return [error];
    return [undefined, true];
  }

  async updatePassword(data: UpdatePasswordDTO): Promise<[undefined, boolean] | [ErrorResponse]> {
    const [error] = await catchFetchError(
      axiosPrivate.patch<FetchResponse<null>>('/account/password', data)
    );

    if (error) return [error];
    return [undefined, true];
  }
}
