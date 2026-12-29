const SCRIPT_URL = 'https://accounts.google.com/gsi/client';

export const GOOGLE_CLIENT_ID: string = import.meta.env.VITE_GOOGLE_CLIENT_ID ?? '';

/** The part of Google Identity Services used here */
interface GoogleIdentity {
  initialize(config: { client_id: string; callback: (response: { credential: string }) => void }): void;
  renderButton(parent: HTMLElement, options: Record<string, string | number>): void;
}

declare global {
  interface Window {
    google?: { accounts: { id: GoogleIdentity } };
  }
}

type CredentialListener = (credential: string) => void;

let loading: Promise<GoogleIdentity> | undefined;
// Google takes one callback for the whole page, while login and register each show a button
let listener: CredentialListener | undefined;

export function onGoogleCredential(next: CredentialListener): () => void {
  listener = next;
  return () => {
    if (listener === next) listener = undefined;
  };
}

/**
 * Loads Google's script on first use, so only the pages with the button contact Google.
 * The button keeps the language of that first load until the page is reloaded.
 */
export function loadGoogleIdentity(language: string): Promise<GoogleIdentity> {
  loading ??= new Promise<GoogleIdentity>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = `${SCRIPT_URL}?hl=${encodeURIComponent(language)}`;
    script.async = true;
    script.onload = () => {
      const identity = window.google?.accounts.id;
      if (!identity) return reject(new Error('Google Identity Services is missing'));

      identity.initialize({ client_id: GOOGLE_CLIENT_ID, callback: ({ credential }) => listener?.(credential) });
      return resolve(identity);
    };
    script.onerror = () => {
      script.remove();
      reject(new Error('Google Identity Services could not be loaded'));
    };
    document.head.append(script);
  }).catch((error) => {
    // The next visit to the page tries again
    loading = undefined;
    throw error;
  });

  return loading;
}
