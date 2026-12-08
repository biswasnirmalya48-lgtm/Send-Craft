export interface FormattedGoogleAuthError {
  code: string;
  message: string;
  canOpenNewTab: boolean;
  canUseRedirect: boolean;
  consoleHelpUrl?: string;
}

export function extractFirebaseAuthCode(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err) {
    const code = (err as { code?: unknown }).code;
    if (typeof code === 'string' && code.trim()) {
      return code.trim();
    }
  }
  const msg = err instanceof Error ? err.message : typeof err === 'string' ? err : '';
  const match = msg.match(/\((auth\/[a-z0-9-]+)\)/i);
  return match ? match[1].toLowerCase() : '';
}

export function extractOAuthAccessToken(
  credentialToken?: string | null,
  result?: unknown
): string | null {
  if (typeof credentialToken === 'string' && credentialToken.trim().length > 0) {
    return credentialToken.trim();
  }
  if (result && typeof result === 'object') {
    const tokenResp = (
      result as { _tokenResponse?: { oauthAccessToken?: unknown } }
    )._tokenResponse;
    if (
      tokenResp &&
      typeof tokenResp.oauthAccessToken === 'string' &&
      tokenResp.oauthAccessToken.trim().length > 0
    ) {
      return tokenResp.oauthAccessToken.trim();
    }
  }
  return null;
}

export function formatGoogleAuthError(
  err: unknown,
  options?: { hostname?: string; isInIframe?: boolean; projectId?: string }
): FormattedGoogleAuthError {
  const code = extractFirebaseAuthCode(err);
  const host = options?.hostname || '';
  const isInIframe = Boolean(options?.isInIframe);
  const audienceUrl = options?.projectId
    ? `https://console.cloud.google.com/auth/audience?project=${encodeURIComponent(
        options.projectId
      )}`
    : undefined;
  const rawMsg =
    err instanceof Error ? err.message : typeof err === 'string' ? err : '';

  if (/access_denied|403/i.test(rawMsg)) {
    return {
      code: code || 'auth/access-denied',
      message:
        'Google blocked sign-in (Error 403: access_denied) because this OAuth app is in Testing mode. Add the Gmail account you want to sign in with under Google Cloud Console > Google Auth Platform > Audience > Test users, then try again.',
      canOpenNewTab: false,
      canUseRedirect: false,
      consoleHelpUrl: audienceUrl,
    };
  }

  switch (code) {
    case 'auth/popup-blocked':
      return {
        code,
        message: isInIframe
          ? 'Your browser blocked the Google Sign-In popup inside this embedded preview. Allow popups for this site and retry, or open SendCraft in a new browser tab.'
          : 'Your browser blocked the Google Sign-In popup. Allow popups for this site and retry, or use full-page Google Sign-In.',
        canOpenNewTab: isInIframe,
        canUseRedirect: !isInIframe,
      };
    case 'auth/popup-closed-by-user':
      return {
        code,
        message:
          'Google Sign-In was closed before completing. If Google showed "Error 403: access_denied" (app in testing mode), add your Gmail address under Test users in Google Cloud Console, then click "Sign in with Google" again.',
        canOpenNewTab: false,
        canUseRedirect: false,
        consoleHelpUrl: audienceUrl,
      };
    case 'auth/cancelled-popup-request':
      return {
        code,
        message:
          'A previous Google Sign-In popup was still pending and was reset. Please click "Sign in with Google" again.',
        canOpenNewTab: false,
        canUseRedirect: false,
      };
    case 'auth/unauthorized-domain':
      return {
        code,
        message: host
          ? `Google Sign-In is not authorized for "${host}". Open SendCraft from its authorized AI Studio preview URL (or add "${host}" in Firebase Console > Authentication > Settings > Authorized domains).`
          : 'Google Sign-In is not authorized for this domain. Open SendCraft from its authorized AI Studio preview URL.',
        canOpenNewTab: false,
        canUseRedirect: false,
      };
    case 'auth/web-storage-unsupported':
    case 'auth/internal-error':
    case 'auth/missing-initial-state':
      return {
        code,
        message: isInIframe
          ? 'Your browser blocked third-party cookies or storage inside this embedded preview, which prevents Google Sign-In popups from finishing. Open SendCraft in a new tab to sign in with Google.'
          : 'Browser storage or cookie restrictions prevented Google Sign-In from completing. Enable cookies for this site or try full-page sign-in.',
        canOpenNewTab: isInIframe,
        canUseRedirect: !isInIframe,
      };
    case 'auth/operation-not-allowed':
      return {
        code,
        message:
          'Google Sign-In is currently disabled on this Firebase project. Enable the Google provider in Firebase Authentication.',
        canOpenNewTab: false,
        canUseRedirect: false,
      };
    case 'auth/network-request-failed':
      return {
        code,
        message:
          'Network error while connecting to Google Sign-In. Check your internet connection and try again.',
        canOpenNewTab: false,
        canUseRedirect: false,
      };
    default: {
      return {
        code: code || 'auth/unknown',
        message: rawMsg || 'Google Sign-In failed. Please try again.',
        canOpenNewTab: isInIframe,
        canUseRedirect: !isInIframe,
        consoleHelpUrl: audienceUrl,
      };
    }
  }
}
