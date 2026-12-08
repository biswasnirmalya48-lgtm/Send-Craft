import { FirebaseApp, getApp, getApps, initializeApp } from 'firebase/app';
import {
  Auth,
  browserLocalPersistence,
  browserPopupRedirectResolver,
  browserSessionPersistence,
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  indexedDBLocalPersistence,
  initializeAuth,
  inMemoryPersistence,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { GoogleAccountProfile } from '../types/campaign';
import {
  extractOAuthAccessToken,
  formatGoogleAuthError,
  FormattedGoogleAuthError,
} from '../utils/authErrors';

export const SCOPES = ['https://www.googleapis.com/auth/gmail.send'];

const app: FirebaseApp =
  getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

function initResilientAuth(firebaseApp: FirebaseApp): Auth {
  try {
    return initializeAuth(firebaseApp, {
      persistence: [
        indexedDBLocalPersistence,
        browserLocalPersistence,
        browserSessionPersistence,
        inMemoryPersistence,
      ],
      popupRedirectResolver: browserPopupRedirectResolver,
    });
  } catch {
    return getAuth(firebaseApp);
  }
}

const auth = initResilientAuth(app);

function createGoogleProvider(forceConsent: boolean = false): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  for (const scope of SCOPES) {
    provider.addScope(scope);
  }
  provider.setCustomParameters({
    prompt: forceConsent ? 'select_account consent' : 'select_account',
    include_granted_scopes: 'true',
  });
  return provider;
}

export function isRunningInIframe(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

let isSigningIn = false;
// Keep OAuth access token strictly in memory (never localStorage or sessionStorage)
let cachedAccessToken: string | null = null;

function mapUserToProfile(user: User): GoogleAccountProfile {
  return {
    uid: user.uid,
    email: user.email ?? '',
    displayName: user.displayName || user.email?.split('@')[0] || 'Google User',
    photoURL: user.photoURL,
  };
}

export class GoogleSignInError extends Error {
  details: FormattedGoogleAuthError;

  constructor(details: FormattedGoogleAuthError) {
    super(details.message);
    this.name = 'GoogleSignInError';
    this.details = details;
  }
}

export function initAuth(
  onAuthSuccess?: (profile: GoogleAccountProfile, token: string) => void,
  onAuthFailure?: (signedInProfileWithoutToken?: GoogleAccountProfile | null) => void,
  onRedirectError?: (details: FormattedGoogleAuthError) => void
) {
  // Check if returning from a top-level signInWithRedirect fallback
  void getRedirectResult(auth, browserPopupRedirectResolver)
    .then((result) => {
      if (!result) return;
      const credential = GoogleAuthProvider.credentialFromResult(result);
      const token = extractOAuthAccessToken(credential?.accessToken, result);
      if (token) {
        cachedAccessToken = token;
        onAuthSuccess?.(mapUserToProfile(result.user), token);
      }
    })
    .catch((err) => {
      const formatted = formatGoogleAuthError(err, {
        hostname: window.location.hostname,
        isInIframe: isRunningInIframe(),
        projectId: firebaseConfig.projectId,
      });
      onRedirectError?.(formatted);
    });

  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess?.(mapUserToProfile(user), cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthFailure?.(mapUserToProfile(user));
      }
    } else {
      cachedAccessToken = null;
      onAuthFailure?.(null);
    }
  });
}

export async function googleSignIn(options?: {
  forceConsent?: boolean;
}): Promise<{
  profile: GoogleAccountProfile;
  accessToken: string;
}> {
  try {
    isSigningIn = true;
    const provider = createGoogleProvider(Boolean(options?.forceConsent));
    const result = await signInWithPopup(
      auth,
      provider,
      browserPopupRedirectResolver
    );
    const credential = GoogleAuthProvider.credentialFromResult(result);
    const token = extractOAuthAccessToken(credential?.accessToken, result);

    if (!token) {
      throw new GoogleSignInError({
        code: 'auth/missing-gmail-token',
        message:
          'Google Sign-In succeeded, but Gmail sending permission was not granted. Please check the Gmail send permission box in the Google prompt and try again.',
        canOpenNewTab: false,
        canUseRedirect: false,
      });
    }

    cachedAccessToken = token;
    return {
      profile: mapUserToProfile(result.user),
      accessToken: cachedAccessToken,
    };
  } catch (err) {
    if (err instanceof GoogleSignInError) {
      throw err;
    }
    const formatted = formatGoogleAuthError(err, {
      hostname: typeof window !== 'undefined' ? window.location.hostname : '',
      isInIframe: typeof window !== 'undefined' ? isRunningInIframe() : false,
      projectId: firebaseConfig.projectId,
    });
    throw new GoogleSignInError(formatted);
  } finally {
    isSigningIn = false;
  }
}

export async function googleSignInWithRedirect(): Promise<void> {
  if (isRunningInIframe()) {
    throw new GoogleSignInError({
      code: 'auth/iframe-redirect-unsupported',
      message:
        'Full-page Google Sign-In cannot run inside an embedded frame. Open SendCraft in a new tab first.',
      canOpenNewTab: true,
      canUseRedirect: false,
    });
  }
  const provider = createGoogleProvider(true);
  await signInWithRedirect(auth, provider, browserPopupRedirectResolver);
}

export async function switchGoogleAccount(): Promise<{
  profile: GoogleAccountProfile;
  accessToken: string;
}> {
  cachedAccessToken = null;
  return googleSignIn({ forceConsent: true });
}

export function getAccessToken(): string | null {
  return cachedAccessToken;
}

export function clearAccessToken(): void {
  cachedAccessToken = null;
}

export async function logout(): Promise<void> {
  cachedAccessToken = null;
  await auth.signOut();
}

export interface GmailSendResult {
  id: string;
  threadId?: string;
}

export class GmailAuthExpiredError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GmailAuthExpiredError';
  }
}

export class GmailRateLimitError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GmailRateLimitError';
  }
}

export async function sendGmailMessage(
  accessToken: string,
  rawBase64Url: string
): Promise<GmailSendResult> {
  const response = await fetch(
    'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ raw: rawBase64Url }),
    }
  );

  if (response.status === 401) {
    cachedAccessToken = null;
    throw new GmailAuthExpiredError(
      'Your Gmail session expired. Please sign in with Google again to continue sending.'
    );
  }

  if (response.status === 429) {
    throw new GmailRateLimitError(
      'Gmail rate limit reached. Increase the send delay or continue the remaining rows in your next batch.'
    );
  }

  if (!response.ok) {
    let errorMessage = `Gmail API error (${response.status})`;
    try {
      const payload = await response.json();
      if (payload?.error?.message) {
        errorMessage = payload.error.message;
      }
    } catch {
      // Keep default status error
    }
    if (
      response.status === 403 &&
      /insufficient|permission|scope/i.test(errorMessage)
    ) {
      cachedAccessToken = null;
      throw new GmailAuthExpiredError(
        'Gmail sending permission was not granted for this session. Please sign in with Google again and allow Gmail sending access.'
      );
    }
    if (
      response.status === 403 &&
      /quota|limit|exceeded/i.test(errorMessage)
    ) {
      throw new GmailRateLimitError(errorMessage);
    }
    throw new Error(errorMessage);
  }

  const data = (await response.json()) as GmailSendResult;
  return data;
}
