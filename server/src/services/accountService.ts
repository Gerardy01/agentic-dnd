import { Account } from '@/models';
import { IAccountRepository } from '@/repositories/account.repository';
import { IHashProvider } from '@/provider/hashProvider';
import { ICryptProvider } from '@/provider/cryptProvider';
import { IValidatorProvider } from '@/provider/validatorProvider';
import { CreateAccountDTO, AccountDataReturn, AccountWithPassword } from '@/interfaces/IAccount';
import { ExistData, DataNotFound, NotValid, WrongFormat } from '@/utils/exceptions';

export interface IAccountService {
  createAccount(data: CreateAccountDTO): Promise<AccountDataReturn>;
  getAccountById(id: string): Promise<AccountDataReturn>;
  getAccountByIdentifier(identifier: string): Promise<AccountWithPassword>;
  /** By email only: another player's name may look like this email */
  getAccountByEmail(email: string): Promise<AccountDataReturn>;
  getOrCreateByConfirmedEmail(email: string): Promise<AccountDataReturn>;
  updateUsername(accountId: string, username: string): Promise<AccountDataReturn>;
  checkNewEmail(accountId: string, newEmail: string): Promise<{ currentEmail: string; newEmail: string }>;
  updateEmail(accountId: string, currentEmail: string, newEmail: string): Promise<AccountDataReturn>;
  updatePassword(accountId: string, currentPassword: string, newPassword: string): Promise<void>;
  deleteAccount(accountId: string, password: string): Promise<void>;
}

export class AccountService implements IAccountService {
  constructor(
    private accountRepository: IAccountRepository,
    private hashProvider: IHashProvider,
    private validatorProvider: IValidatorProvider,
    private cryptProvider: ICryptProvider
  ) {}

  async createAccount(data: CreateAccountDTO): Promise<AccountDataReturn> {
    if (!this.validatorProvider.validateEmail(data.email)) {
      throw new WrongFormat('Invalid email format');
    }

    this.assertPasswordFormat(data.password);

    const normalizedEmail = data.email.toLowerCase().trim();

    if (await this.accountRepository.existsByEmail(normalizedEmail)) {
      throw new ExistData('Email already in use');
    }

    const hashedPassword = await this.hashProvider.hashString(data.password);

    const newAccount = await this.accountRepository.create({
      email: normalizedEmail,
      username: '',
      password: hashedPassword,
    });

    return {
      id: newAccount.id,
      username: newAccount.username,
      email: newAccount.email,
      createdAt: newAccount.created_at,
    };
  }

  async updateUsername(accountId: string, username: string): Promise<AccountDataReturn> {
    const trimmed = username.trim();
    if (!trimmed) {
      throw new WrongFormat('Adventurer name cannot be empty');
    }

    if (await this.accountRepository.existsByUsernameExcludingId(trimmed, accountId)) {
      throw new ExistData('Adventurer name already taken');
    }

    const account = await this.accountRepository.findOneById(accountId);
    if (!account) {
      throw new DataNotFound('Account not found');
    }

    const updatedAccount = await this.accountRepository.updateUsername(account, trimmed);

    return {
      id: updatedAccount.id,
      username: updatedAccount.username,
      email: updatedAccount.email,
      createdAt: updatedAccount.created_at,
    };
  }

  /** Checks that the account can move to this email. Returns both addresses, normalized. */
  async checkNewEmail(
    accountId: string,
    newEmail: string
  ): Promise<{ currentEmail: string; newEmail: string }> {
    if (!this.validatorProvider.validateEmail(newEmail)) {
      throw new WrongFormat('Invalid email format');
    }

    const account = await this.findAccount(accountId);
    const normalizedEmail = newEmail.toLowerCase().trim();

    if (normalizedEmail === account.email) {
      throw new WrongFormat('This is already your email');
    }

    if (await this.accountRepository.existsByEmail(normalizedEmail)) {
      throw new ExistData('Email already in use');
    }

    return { currentEmail: account.email, newEmail: normalizedEmail };
  }

  async updateEmail(accountId: string, currentEmail: string, newEmail: string): Promise<AccountDataReturn> {
    const account = await this.findAccount(accountId);

    // The confirmed address is no longer the account's: an older request must not go through
    if (account.email !== currentEmail) {
      throw new NotValid('Email change request is invalid or expired');
    }

    if (await this.accountRepository.existsByEmail(newEmail)) {
      throw new ExistData('Email already in use');
    }

    const updatedAccount = await this.accountRepository.updateEmail(account, newEmail);

    return {
      id: updatedAccount.id,
      username: updatedAccount.username,
      email: updatedAccount.email,
      createdAt: updatedAccount.created_at,
    };
  }

  async updatePassword(accountId: string, currentPassword: string, newPassword: string): Promise<void> {
    const account = await this.findAccount(accountId);

    if (!(await this.hashProvider.compareHash(currentPassword, account.password))) {
      throw new NotValid('Current password is incorrect');
    }

    this.assertPasswordFormat(newPassword);

    if (newPassword === currentPassword) {
      throw new WrongFormat('New password must be different from the current one');
    }

    const hashedPassword = await this.hashProvider.hashString(newPassword);
    await this.accountRepository.updatePassword(account, hashedPassword);
  }

  /**
   * Soft delete, like campaigns. The personal details are erased from the row, so that the email
   * and the adventurer name can be registered again.
   */
  async deleteAccount(accountId: string, password: string): Promise<void> {
    const account = await this.findAccount(accountId);

    if (!(await this.hashProvider.compareHash(password, account.password))) {
      throw new NotValid('Current password is incorrect');
    }

    await this.accountRepository.softDelete(account, {
      email: `deleted-${account.id}@deleted.invalid`,
      username: '',
      // Not a hash, so no password matches it
      password: '',
    });
  }

  private async findAccount(accountId: string): Promise<Account> {
    const account = await this.accountRepository.findOneById(accountId);
    if (!account) {
      throw new DataNotFound('Account not found');
    }

    return account;
  }

  private assertPasswordFormat(password: string): void {
    if (!this.validatorProvider.validatePassword(password)) {
      throw new WrongFormat('Password must be at least 8 characters and contain letters and numbers');
    }
  }

  async getAccountById(id: string): Promise<AccountDataReturn> {
    const account = await this.accountRepository.findOneById(id);

    if (!account) {
      throw new DataNotFound('Account not found');
    }

    return {
      id: account.id,
      username: account.username,
      email: account.email,
      createdAt: account.created_at,
    };
  }

  async getAccountByEmail(email: string): Promise<AccountDataReturn> {
    const account = await this.accountRepository.findOneByEmail(email.toLowerCase().trim());

    if (!account) {
      throw new DataNotFound('Account not found');
    }

    return {
      id: account.id,
      username: account.username,
      email: account.email,
      createdAt: account.created_at,
    };
  }

  /** For an email that an identity provider vouches for. A new account gets a password nobody knows. */
  async getOrCreateByConfirmedEmail(email: string): Promise<AccountDataReturn> {
    try {
      return await this.getAccountByEmail(email);
    } catch (e) {
      if (!(e instanceof DataNotFound)) throw e;
    }

    // The ending satisfies the password format, whatever the random part holds
    const password = `${this.cryptProvider.randomBytes(32).toString('base64url')}a1`;
    return await this.createAccount({ email, password });
  }

  async getAccountByIdentifier(identifier: string): Promise<AccountWithPassword> {
    const trimmed = identifier.trim();
    const account = await this.accountRepository.findOneByEmailOrUsername(trimmed.toLowerCase(), trimmed);

    if (!account) {
      throw new DataNotFound('Account not found');
    }

    return {
      id: account.id,
      username: account.username,
      email: account.email,
      password: account.password,
      createdAt: account.created_at,
    };
  }
}
