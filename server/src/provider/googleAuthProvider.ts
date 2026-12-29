import { OAuth2Client } from 'google-auth-library';

const KEYS_UNAVAILABLE = 'Failed to retrieve verification certificates';

/** The library puts the token, with the player's email, after the colon. Only the reason belongs in the log. */
const describe = (error: unknown): string => {
  const message = error instanceof Error ? error.message : 'unknown error';
  return message.startsWith(KEYS_UNAVAILABLE) ? message : message.split(':')[0];
};

export interface IGoogleAuthProvider {
  /** False while GOOGLE_CLIENT_ID is not set */
  isConfigured(): boolean;
  /** The confirmed email of a Google sign-in, or null when the token cannot be trusted */
  getVerifiedEmail(idToken: string): Promise<string | null>;
}

export class GoogleAuthProvider implements IGoogleAuthProvider {
  private client = new OAuth2Client();

  isConfigured(): boolean {
    return Boolean(process.env.GOOGLE_CLIENT_ID);
  }

  async getVerifiedEmail(idToken: string): Promise<string | null> {
    // Without an audience the library would accept a token issued to any other app
    const audience = process.env.GOOGLE_CLIENT_ID;
    if (!audience) return null;

    try {
      const ticket = await this.client.verifyIdToken({ idToken, audience });
      const payload = ticket.getPayload();

      return payload?.email && payload.email_verified ? payload.email : null;
    } catch (error) {
      console.error('Google sign-in rejected:', describe(error));
      return null;
    }
  }
}
