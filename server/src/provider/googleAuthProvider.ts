import { OAuth2Client } from 'google-auth-library';

const KEYS_UNAVAILABLE = 'Failed to retrieve verification certificates';

/** The library puts the token, with the player's email, after the colon. Only the reason belongs in the log. */
const describe = (error: unknown): string => {
  const message = error instanceof Error ? error.message : 'unknown error';
  return message.startsWith(KEYS_UNAVAILABLE) ? message : message.split(':')[0];
};

export interface IGoogleAuthProvider {
  /** False until the client ID, secret and redirect URI are all set */
  isConfigured(): boolean;
  /** Google's sign-in page. It sends the player back to the redirect URI with this state */
  getSignInUrl(state: string): string;
  /** The confirmed email behind a sign-in code, or null when it cannot be trusted */
  getVerifiedEmail(code: string): Promise<string | null>;
}

export class GoogleAuthProvider implements IGoogleAuthProvider {
  private client?: OAuth2Client;

  isConfigured(): boolean {
    return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.GOOGLE_REDIRECT_URI);
  }

  getSignInUrl(state: string): string {
    return this.getClient().generateAuthUrl({ scope: ['openid', 'email'], state, prompt: 'select_account' });
  }

  async getVerifiedEmail(code: string): Promise<string | null> {
    // Without an audience the library would accept a token issued to any other app
    const audience = process.env.GOOGLE_CLIENT_ID;
    if (!audience) return null;

    try {
      const { tokens } = await this.getClient().getToken(code);
      if (!tokens.id_token) return null;

      const ticket = await this.getClient().verifyIdToken({ idToken: tokens.id_token, audience });
      const payload = ticket.getPayload();

      return payload?.email && payload.email_verified ? payload.email : null;
    } catch (error) {
      console.error('Google sign-in rejected:', describe(error));
      return null;
    }
  }

  // Created on first use, after the environment is loaded, and kept for Google's cached keys
  private getClient(): OAuth2Client {
    this.client ??= new OAuth2Client({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      redirectUri: process.env.GOOGLE_REDIRECT_URI,
    });
    return this.client;
  }
}
