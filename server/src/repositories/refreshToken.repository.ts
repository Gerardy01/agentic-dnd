import { Op } from 'sequelize';

// models
import { RefreshToken } from '@/models';

// interfaces
import { CreateRefreshTokenRecord } from '@/interfaces/IAuth';

export interface IRefreshTokenRepository {
  create(record: CreateRefreshTokenRecord): Promise<RefreshToken>;
  findActiveByIdentifier(identifier: string): Promise<RefreshToken | null>;
  revoke(refreshToken: RefreshToken): Promise<void>;
  revokeAllByAccountIdExcept(accountId: string, identifier: string): Promise<void>;
  revokeAllByAccountId(accountId: string): Promise<void>;
}

export class RefreshTokenRepository implements IRefreshTokenRepository {
  async create(record: CreateRefreshTokenRecord): Promise<RefreshToken> {
    return await RefreshToken.create(record);
  }

  async findActiveByIdentifier(identifier: string): Promise<RefreshToken | null> {
    return await RefreshToken.findOne({
      where: {
        identifier,
        is_revoked: false,
        token_expiry_date: {
          [Op.gt]: new Date(),
        },
      },
    });
  }

  async revoke(refreshToken: RefreshToken): Promise<void> {
    refreshToken.is_revoked = true;
    await refreshToken.save();
  }

  async revokeAllByAccountId(accountId: string): Promise<void> {
    await RefreshToken.update({ is_revoked: true }, { where: { account_id: accountId, is_revoked: false } });
  }

  async revokeAllByAccountIdExcept(accountId: string, identifier: string): Promise<void> {
    await RefreshToken.update(
      { is_revoked: true },
      {
        where: {
          account_id: accountId,
          identifier: { [Op.ne]: identifier },
          is_revoked: false,
        },
      }
    );
  }
}
