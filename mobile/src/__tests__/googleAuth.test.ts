import { act, renderHook } from '@testing-library/react-native';
import { TurboModuleRegistry } from 'react-native';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { useGoogleAuth } from '../hooks/useGoogleAuth';
import { env } from '../config/env';
import { useAuth } from '../hooks/useAuth';
import * as AuthSession from 'expo-auth-session';
import { GoogleSignin } from '@react-native-google-signin/google-signin';

jest.mock('../hooks/useAuth', () => ({ useAuth: jest.fn() }));
jest.mock('expo-web-browser', () => ({ maybeCompleteAuthSession: jest.fn() }));
jest.mock('expo-crypto', () => ({ randomUUID: () => 'request-nonce-123456789' }));
jest.mock('expo-auth-session', () => ({
  loadAsync: jest.fn(),
  makeRedirectUri: () => 'econexus://',
  ResponseType: { IdToken: 'id_token' },
}));
jest.mock('@react-native-google-signin/google-signin', () => ({
  GoogleSignin: {
    configure: jest.fn(),
    hasPlayServices: jest.fn(),
    signIn: jest.fn(),
  },
  statusCodes: {
    SIGN_IN_CANCELLED: 'SIGN_IN_CANCELLED',
  },
}));
jest.mock('../config/env', () => ({
  env: {
    IS_DEV: true,
    GOOGLE_WEB_CLIENT_ID: '',
    GOOGLE_ANDROID_CLIENT_ID: '',
    GOOGLE_IOS_CLIENT_ID: '',
  },
}));

const signIn = jest.fn<
  (idToken: string, keepSignedIn?: boolean, role?: string, nonce?: string) => Promise<void>
>();

afterEach(() => { jest.restoreAllMocks(); });
beforeEach(() => {
  jest.spyOn(TurboModuleRegistry, 'get').mockReturnValue({});
  jest.clearAllMocks();
  env.GOOGLE_WEB_CLIENT_ID = '';
  env.GOOGLE_ANDROID_CLIENT_ID = '';
  env.GOOGLE_IOS_CLIENT_ID = '';
  jest.mocked(useAuth).mockReturnValue({ signInWithGoogle: signIn } as never);
  jest.mocked(GoogleSignin.hasPlayServices).mockResolvedValue(true);
});

test('missing platform configuration never signs in as a demo account, including development', async () => {
  const { result } = renderHook(() => useGoogleAuth());
  await act(async () => {
    await result.current.promptGoogleSignIn();
  });
  expect(result.current.isConfigured).toBe(false);
  expect(result.current.error).toBeTruthy();
  expect(signIn).not.toHaveBeenCalled();
  expect(GoogleSignin.signIn).not.toHaveBeenCalled();
});

test('linking delivers Google proof and nonce to its callback without replacing the signed-in session', async () => {
  env.GOOGLE_WEB_CLIENT_ID =
    env.GOOGLE_IOS_CLIENT_ID =
    env.GOOGLE_ANDROID_CLIENT_ID =
      'platform-client';
  jest.mocked(AuthSession.loadAsync).mockResolvedValue({
    promptAsync: async () => ({ type: 'success', params: { id_token: 'provider-token' } }),
  } as never);
  const onIdentity = jest.fn<(token: string, nonce: string) => Promise<void>>();
  const { result } = renderHook(() => useGoogleAuth({ onIdentity }));
  await act(async () => {
    await result.current.promptGoogleSignIn();
  });
  expect(onIdentity).toHaveBeenCalledWith('provider-token', 'request-nonce-123456789');
  expect(signIn).not.toHaveBeenCalled();
});

test('normal sign-in exchanges the verified Google ID token via native SDK', async () => {
  env.GOOGLE_WEB_CLIENT_ID =
    env.GOOGLE_IOS_CLIENT_ID =
    env.GOOGLE_ANDROID_CLIENT_ID =
      'platform-client';
  jest.mocked(GoogleSignin.signIn).mockResolvedValue({
    type: 'success',
    data: { idToken: 'provider-token' },
  } as never);
  const { result } = renderHook(() => useGoogleAuth());
  await act(async () => {
    await result.current.promptGoogleSignIn(true, 'COLLECTOR');
  });
  expect(signIn).toHaveBeenCalledWith('provider-token', true, 'COLLECTOR');
});

test('provider cancellation does not invoke linking or sign-in', async () => {
  env.GOOGLE_WEB_CLIENT_ID =
    env.GOOGLE_IOS_CLIENT_ID =
    env.GOOGLE_ANDROID_CLIENT_ID =
      'platform-client';
  jest.mocked(GoogleSignin.signIn).mockResolvedValue({ type: 'cancelled', data: null } as never);
  const { result } = renderHook(() => useGoogleAuth());
  await act(async () => {
    await result.current.promptGoogleSignIn();
  });
  expect(signIn).not.toHaveBeenCalled();
  expect(result.current.isLoading).toBe(false);
});
