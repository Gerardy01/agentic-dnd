import { Op } from 'sequelize';

// models
import { RefreshToken } from '@/models';

// interfaces
import { CreateRefreshTokenRecord } from '@/interfaces/IAuth';

export interface IRefreshTokenRepository {
  create(record: CreateRefreshTokenRecord): Promise<RefreshToken>;
  findActiveByIdentifier(identifier: string): Promise<RefreshToken | null>;
  revoke(refreshToken: RefreshToken): Promise<void>;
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
}
