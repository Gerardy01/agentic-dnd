import { Op } from 'sequelize';

// config
import sequelize from '@/config/database';

// models
import { Account } from '@/models';

// interfaces
import { CreateAccountRecord } from '@/interfaces/IAccount';

export interface IAccountRepository {
  existsByEmail(email: string): Promise<boolean>;
  existsByUsernameExcludingId(username: string, accountId: string): Promise<boolean>;
  findOneById(accountId: string): Promise<Account | null>;
  findOneByEmail(email: string): Promise<Account | null>;
  findOneByEmailOrUsername(email: string, username: string): Promise<Account | null>;
  create(record: CreateAccountRecord): Promise<Account>;
  updateUsername(account: Account, username: string): Promise<Account>;
  updateEmail(account: Account, email: string): Promise<Account>;
  updatePassword(account: Account, hashedPassword: string): Promise<Account>;
  softDelete(account: Account, scrubbed: CreateAccountRecord): Promise<void>;
}

export class AccountRepository implements IAccountRepository {
  async existsByEmail(email: string): Promise<boolean> {
    const account = await Account.findOne({
      where: { email },
      paranoid: false,
    });

    return account !== null;
  }

  async existsByUsernameExcludingId(username: string, accountId: string): Promise<boolean> {
    const account = await Account.findOne({
      where: {
        username: { [Op.iLike]: username },
        id: { [Op.ne]: accountId },
      },
      paranoid: false,
    });

    return account !== null;
  }

  async findOneById(accountId: string): Promise<Account | null> {
    return await Account.findByPk(accountId);
  }

  async findOneByEmail(email: string): Promise<Account | null> {
    return await Account.findOne({ where: { email } });
  }

  async findOneByEmailOrUsername(email: string, username: string): Promise<Account | null> {
    return await Account.findOne({
      where: {
        [Op.or]: [
          { email },
          { username },
        ],
      },
    });
  }

  async create(record: CreateAccountRecord): Promise<Account> {
    return await Account.create(record);
  }

  async updateUsername(account: Account, username: string): Promise<Account> {
    account.username = username;

    return await account.save();
  }

  async updateEmail(account: Account, email: string): Promise<Account> {
    account.email = email;

    return await account.save();
  }

  async updatePassword(account: Account, hashedPassword: string): Promise<Account> {
    account.password = hashedPassword;

    return await account.save();
  }

  async softDelete(account: Account, scrubbed: CreateAccountRecord): Promise<void> {
    await sequelize.transaction(async (transaction) => {
      account.set(scrubbed);
      await account.save({ transaction });
      await account.destroy({ transaction });
    });
  }
}
