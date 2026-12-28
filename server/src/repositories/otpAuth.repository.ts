import { Op } from 'sequelize';

// models
import { OtpAuth } from '@/models';

// interfaces
import { CreateOtpAuthRecord } from '@/interfaces/IAuth';

// utils
import { OtpPurposeEnum } from '@/utils/enums';

export interface IOtpAuthRepository {
  revokeAllActiveBySendTo(sendTo: string, purpose: OtpPurposeEnum): Promise<void>;
  findActiveBySendToAndCode(
    sendTo: string,
    code: number,
    purpose: OtpPurposeEnum
  ): Promise<OtpAuth | null>;
  create(record: CreateOtpAuthRecord): Promise<OtpAuth>;
  revoke(otpAuth: OtpAuth): Promise<void>;
}

export class OtpAuthRepository implements IOtpAuthRepository {
  async revokeAllActiveBySendTo(sendTo: string, purpose: OtpPurposeEnum): Promise<void> {
    await OtpAuth.update(
      { revoked: true },
      {
        where: {
          send_to: sendTo,
          purpose,
          revoked: false,
        },
      }
    );
  }

  async findActiveBySendToAndCode(
    sendTo: string,
    code: number,
    purpose: OtpPurposeEnum
  ): Promise<OtpAuth | null> {
    return await OtpAuth.findOne({
      where: {
        send_to: sendTo,
        code,
        purpose,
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
