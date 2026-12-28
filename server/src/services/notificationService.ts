import fs from 'fs';
import path from 'path';
import { IEmailProvider } from '@/provider/emailProvider';
import { IEventPublisherProvider } from '@/provider/eventPublisherProvider';
import { EventTypeEnum, OtpPurposeEnum } from '@/utils/enums';

interface OtpEmailDTO {
  email: string;
  code: number;
  purpose: OtpPurposeEnum;
  /** The address the account moves to, for an email change */
  newEmail?: string;
}

export interface INotificationService {
  sendOtpEmail(data: OtpEmailDTO): Promise<void>;
}

export class NotificationService implements INotificationService {
  private templateCache: string | null = null;

  constructor(
    private emailProvider: IEmailProvider,
    private eventPublisher: IEventPublisherProvider
  ) {
    this.initEventListeners();
  }

  private initEventListeners(): void {
    this.eventPublisher.subscribe(
      EventTypeEnum.OTP_GENERATED,
      async (data: OtpEmailDTO) => {
        await this.sendOtpEmail(data);
      }
    );
  }

  private getOtpTemplate(): string {
    if (this.templateCache) {
      return this.templateCache;
    }

    const possiblePaths = [
      path.resolve(__dirname, '../templates/otp.html'),
      path.resolve(__dirname, '../../src/templates/otp.html'),
      path.resolve(process.cwd(), 'src/templates/otp.html'),
      path.resolve(process.cwd(), 'dist/templates/otp.html'),
    ];

    for (const filePath of possiblePaths) {
      if (fs.existsSync(filePath)) {
        this.templateCache = fs.readFileSync(filePath, 'utf-8');
        return this.templateCache;
      }
    }

    // Fallback minimal template if file not found
    return '<p>{{intro}} <strong>{{code}}</strong></p>';
  }

  async sendOtpEmail({ email, code, purpose, newEmail }: OtpEmailDTO): Promise<void> {
    const isEmailChange = purpose === OtpPurposeEnum.EMAIL_CHANGE;

    const subject = isEmailChange ? 'Confirm Your Agentic D&D Email Change' : 'Your Agentic D&D Verification Code';
    const intro = isEmailChange
      ? `Use the one-time code below to confirm changing your account email to ${newEmail}:`
      : 'Use the one-time verification code below to verify your identity and enter the realm:';
    const text = `${intro} ${code}. This code will expire in 10 minutes.`;

    const html = this.getOtpTemplate()
      .replace(/\{\{intro\}\}/g, () => this.escapeHtml(intro))
      .replace(/\{\{code\}\}/g, String(code));

    await this.emailProvider.sendEmail({
      to: email,
      subject,
      text,
      html,
    });
  }

  private escapeHtml(text: string): string {
    return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
}
