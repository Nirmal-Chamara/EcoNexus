import { act, renderHook } from '@testing-library/react-native';
import { TurboModuleRegistry } from 'react-native';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { useGoogleAuth } from '../hooks/useGoogleAuth';
import { googleWebRedirect, googleStartIntent } from '../navigation/googleWeb';
import { env } from '../config/env';
import { useAuth } from '../hooks/useAuth';
import * as AuthSession from 'expo-auth-session';
import { NativeModules, Platform } from 'react-native';
import { GoogleSignin } from '@react-native-google-signin/google-signin';

NativeModules.RNGoogleSignin = {};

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

type GoogleLogin = ReturnType<typeof useAuth>['signInWithGoogle'];
const signIn = jest.fn<GoogleLogin>();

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

test('new Google partner resumes with the same identity and registration details', async () => {
  env.GOOGLE_WEB_CLIENT_ID = env.GOOGLE_IOS_CLIENT_ID = env.GOOGLE_ANDROID_CLIENT_ID = 'platform-client';
  jest.mocked(GoogleSignin.signIn).mockResolvedValue({
    type: 'success', data: { idToken: 'provider-token' },
  } as never);
  signIn.mockRejectedValueOnce({
    isAxiosError: true, response: { data: { code: 'GOOGLE_ENROLLMENT_REQUIRED' } },
  });
  const { result } = renderHook(() => useGoogleAuth());
  await act(async () => { await result.current.promptGoogleSignIn(false, 'COLLECTOR'); });
  expect(result.current.enrollment?.initialRole).toBe('COLLECTOR');
  const details = { organizationName: 'Green', registrationNo: 'REG-1', documentUrl: 'https://example.org/doc' };
  await act(async () => { await result.current.enrollment?.submit('COLLECTOR', details); });
  expect(signIn).toHaveBeenLastCalledWith('provider-token', false, 'COLLECTOR', undefined, details);
  expect(result.current.enrollment).toBeUndefined();
});

test.each([
  ['USER', 'user'],
  ['COLLECTOR', 'collector'],
  ['RECYCLING_CENTER', 'center'],
  [undefined, 'login'],
] as const)('Google web sign-in for %s starts and returns on the registered Expo origin', async (role, intent) => {
  const originalOS = Platform.OS;
  const location = Object.getOwnPropertyDescriptor(window, 'location');
  const assign = jest.fn<(url: string) => void>();
  const browser = { origin: 'http://localhost:8082', assign };
  try {
    Object.defineProperty(Platform, 'OS', { configurable: true, value: 'web' });
    Object.defineProperty(window, 'location', { configurable: true, value: browser });
    env.GOOGLE_WEB_CLIENT_ID = 'web-client';
    const { result } = renderHook(() => useGoogleAuth());
    await act(async () => { await result.current.promptGoogleSignIn(true, role); });
    expect(AuthSession.loadAsync).not.toHaveBeenCalled();
    expect(assign).toHaveBeenCalledWith('http://localhost:8081/?googleStart=' + intent);
    expect(googleStartIntent(new URL(assign.mock.calls[0][0]))).toBe(intent);
    browser.origin = 'http://localhost:8081';
    jest.mocked(AuthSession.loadAsync).mockResolvedValue({
      promptAsync: async () => ({ type: 'success', params: { id_token: 'web-token' } }),
    } as never);
    await act(async () => { await result.current.promptGoogleSignIn(true, role); });
    expect(AuthSession.loadAsync).toHaveBeenCalledWith(expect.objectContaining({
      redirectUri: 'http://localhost:8081', clientId: 'web-client',
    }), expect.anything());
    expect(signIn).toHaveBeenCalledWith('web-token', true, role, 'request-nonce-123456789');
  } finally {
    Object.defineProperty(Platform, 'OS', { configurable: true, value: originalOS });
    if (location) Object.defineProperty(window, 'location', location);
    else Reflect.deleteProperty(window, 'location');
  }
});

test('Google development routing preserves deployed origins and ignores invalid role hints', () => {
  const hosted = 'https://app.example.org';
  expect(googleWebRedirect(hosted, false)).toBe(hosted);
  expect(googleWebRedirect(hosted, true)).toBe(hosted);
  expect(googleWebRedirect(hosted, false, hosted + '/callback')).toBe(hosted + '/callback');
  expect(googleStartIntent(new URL('http://localhost:8081/?googleStart=ADMIN'))).toBeNull();
  expect(googleStartIntent(new URL(hosted + '/?googleStart=user'))).toBeNull();
  expect(googleStartIntent(new URL('http://localhost:8081/?googleStart=center#id_token=x'))).toBeNull();
});
