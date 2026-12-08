import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractFirebaseAuthCode,
  extractOAuthAccessToken,
  formatGoogleAuthError,
} from './authErrors';

test('extractFirebaseAuthCode extracts code from Firebase error objects and raw strings', () => {
  assert.equal(
    extractFirebaseAuthCode({ code: 'auth/popup-blocked', message: 'blocked' }),
    'auth/popup-blocked'
  );
  assert.equal(
    extractFirebaseAuthCode(new Error('Firebase: Error (auth/unauthorized-domain).')),
    'auth/unauthorized-domain'
  );
  assert.equal(extractFirebaseAuthCode(new Error('Generic error')), '');
});

test('extractOAuthAccessToken reads credential token first and falls back to _tokenResponse', () => {
  assert.equal(extractOAuthAccessToken('ya29.direct', {}), 'ya29.direct');
  assert.equal(
    extractOAuthAccessToken(null, { _tokenResponse: { oauthAccessToken: 'ya29.fallback' } }),
    'ya29.fallback'
  );
  assert.equal(extractOAuthAccessToken(null, {}), null);
});

test('formatGoogleAuthError produces actionable guidance for iframe, popup-blocked, and unauthorized-domain errors', () => {
  const popupBlockedIframe = formatGoogleAuthError(
    { code: 'auth/popup-blocked' },
    { hostname: 'ais-dev.run.app', isInIframe: true }
  );
  assert.equal(popupBlockedIframe.canOpenNewTab, true);
  assert.equal(popupBlockedIframe.canUseRedirect, false);
  assert.ok(/new browser tab/i.test(popupBlockedIframe.message));

  const popupBlockedTop = formatGoogleAuthError(
    { code: 'auth/popup-blocked' },
    { hostname: 'ais-dev.run.app', isInIframe: false }
  );
  assert.equal(popupBlockedTop.canOpenNewTab, false);
  assert.equal(popupBlockedTop.canUseRedirect, true);

  const unauthDomain = formatGoogleAuthError(
    new Error('Firebase: Error (auth/unauthorized-domain).'),
    { hostname: 'localhost', isInIframe: false }
  );
  assert.equal(unauthDomain.code, 'auth/unauthorized-domain');
  assert.ok(unauthDomain.message.includes('localhost'));

  const iframeStorage = formatGoogleAuthError(
    { code: 'auth/internal-error' },
    { hostname: 'ais-dev.run.app', isInIframe: true }
  );
  assert.equal(iframeStorage.canOpenNewTab, true);
  assert.ok(/new tab/i.test(iframeStorage.message));

  const testingBlocked = formatGoogleAuthError(
    new Error('Error 403: access_denied'),
    { hostname: 'ais-dev.run.app', isInIframe: false, projectId: 'com-example-nirmtalk-b5e9f' }
  );
  assert.equal(
    testingBlocked.consoleHelpUrl,
    'https://console.cloud.google.com/auth/audience?project=com-example-nirmtalk-b5e9f'
  );
  assert.ok(/Test users/i.test(testingBlocked.message));
});
