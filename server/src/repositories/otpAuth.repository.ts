import { Op } from 'sequelize';

// models
import { OtpAuth } from '@/models';

// interfaces
import { CreateOtpAuthRecord } from '@/interfaces/IAuth';

export interface IOtpAuthRepository {
  revokeAllActiveBySendTo(sendTo: string): Promise<void>;
  findActiveBySendToAndCode(sendTo: string, code: number): Promise<OtpAuth | null>;
  create(record: CreateOtpAuthRecord): Promise<OtpAuth>;
  revoke(otpAuth: OtpAuth): Promise<void>;
}

export class OtpAuthRepository implements IOtpAuthRepository {
  async revokeAllActiveBySendTo(sendTo: string): Promise<void> {
    await OtpAuth.update(
      { revoked: true },
      {
        where: {
          send_to: sendTo,
          revoked: false,
        },
      }
    );
  }

  async findActiveBySendToAndCode(sendTo: string, code: number): Promise<OtpAuth | null> {
    return await OtpAuth.findOne({
      where: {
        send_to: sendTo,
        code,
        revoked: false,
        expires_at: {
          [Op.gt]: new Date(),
        },
      },
    });
  }

  async create(record: CreateOtpAuthRecord): Promise<OtpAuth> {
    return await OtpAuth.create(record);
  }

  async revoke(otpAuth: OtpAuth): Promise<void> {
    otpAuth.revoked = true;
    await otpAuth.save();
  }
}
