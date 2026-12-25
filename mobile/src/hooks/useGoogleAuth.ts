import { useState, useCallback } from 'react';
import axios from 'axios';
import type { PartnerDetails, PublicEnrollmentRole } from '../types/user';
import { NativeModules, Platform } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import * as AuthSession from 'expo-auth-session';
import * as Crypto from 'expo-crypto';
import type {
  GoogleSignin as GoogleSigninType,
  statusCodes as StatusCodesType,
} from '@react-native-google-signin/google-signin';
import { env } from '../config/env';
import { GOOGLE_DEV_ORIGIN, googleStartUrl, googleWebRedirect } from '../navigation/googleWeb';
import { useAuth } from './useAuth';
import { mapApiError } from '../utils/errorMapper';

// Complete any pending web auth redirect sessions safely
try {
  WebBrowser.maybeCompleteAuthSession();
} catch {
  // Best-effort in non-browser or testing environments
}

const GOOGLE_DISCOVERY: AuthSession.DiscoveryDocument = {
  authorizationEndpoint: 'https://accounts.google.com/o/oauth2/v2/auth',
  tokenEndpoint: 'https://oauth2.googleapis.com/token',
  revocationEndpoint: 'https://oauth2.googleapis.com/revoke',
  userInfoEndpoint: 'https://openidconnect.googleapis.com/v1/userinfo',
};

type GoogleSigninModule = {
  GoogleSignin: typeof GoogleSigninType;
  statusCodes: typeof StatusCodesType;
};

function getNativeGoogleSignin(): GoogleSigninModule | null {
  if (Platform.OS === 'web') return null;
  if (!NativeModules?.RNGoogleSignin) return null;
  try {
    // Lazy-load so Expo Go does not crash when the native module is absent
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('@react-native-google-signin/google-signin') as GoogleSigninModule;
  } catch {
    return null;
  }
}

function getGoogleClientId(): string {
  if (Platform.OS === 'web') {
    return env.GOOGLE_WEB_CLIENT_ID || '';
  }
  if (Platform.OS === 'ios') {
    return env.GOOGLE_IOS_CLIENT_ID || '';
  }
  if (Platform.OS === 'android') {
    return env.GOOGLE_ANDROID_CLIENT_ID || '';
  }
  return env.GOOGLE_WEB_CLIENT_ID || '';
}

function hasNativeSignIn() {
  return TurboModuleRegistry.get('RNGoogleSignin') != null;
}

function isPlatformConfigured(requiresNonce: boolean): boolean {
  const hasNativeSdk = Boolean(getNativeGoogleSignin());
  if (Platform.OS === 'web' || requiresNonce || !hasNativeSdk) {
    return Boolean(getGoogleClientId());
  }
  if (!hasNativeSignIn()) return false;
  if (Platform.OS === 'ios') {
    return Boolean(env.GOOGLE_WEB_CLIENT_ID && env.GOOGLE_IOS_CLIENT_ID);
  }
  return Boolean(env.GOOGLE_WEB_CLIENT_ID);
}

function toReversedClientScheme(clientId: string): string | null {
  const suffix = '.apps.googleusercontent.com';
  if (!clientId.endsWith(suffix)) return null;
  const prefix = clientId.slice(0, -suffix.length);
  return prefix ? `com.googleusercontent.apps.${prefix}` : null;
}

function getRedirectUri(): string {
  if (Platform.OS === 'web') {
    return googleWebRedirect(
      window.location.origin,
      env.IS_DEV,
      process.env.EXPO_PUBLIC_GOOGLE_REDIRECT_URI
    );
  }

  if (Platform.OS === 'ios' && env.GOOGLE_IOS_CLIENT_ID) {
    const scheme = toReversedClientScheme(env.GOOGLE_IOS_CLIENT_ID);
    if (scheme) {
      return AuthSession.makeRedirectUri({ native: `${scheme}:/oauthredirect` });
    }
  }

  if (Platform.OS === 'android' && env.GOOGLE_ANDROID_CLIENT_ID) {
    const scheme = toReversedClientScheme(env.GOOGLE_ANDROID_CLIENT_ID);
    if (scheme) {
      return AuthSession.makeRedirectUri({ native: `${scheme}:/oauthredirect` });
    }
  }

  return AuthSession.makeRedirectUri({
    scheme: 'econexus',
  });
}

export interface GoogleEnrollment {
  initialRole?: string;
  submit: (role: PublicEnrollmentRole, partner?: PartnerDetails) => Promise<void>;
  cancel: () => void;
}

export interface UseGoogleAuthResult {
  enrollment?: GoogleEnrollment;
  promptGoogleSignIn: (keepSignedIn?: boolean, role?: string) => Promise<void>;
  isLoading: boolean;
  error: string | null;
  clearError: () => void;
  isConfigured: boolean;
}

export function useGoogleAuth(options?: {
  onIdentity?: (idToken: string, nonce: string) => Promise<void>;
}): UseGoogleAuthResult {
  const { signInWithGoogle } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [enrollment, setEnrollment] = useState<GoogleEnrollment>();
  const onIdentity = options?.onIdentity;
  const isConfigured = isPlatformConfigured(Boolean(onIdentity));

  const promptGoogleSignIn = useCallback(
    async (keepSignedIn = true, role?: string): Promise<void> => {
      setError(null);
      setLoading(true);
      const nativeGoogle = getNativeGoogleSignin();

      // Keep the provider proof in memory only while a new account is being completed.
      const authenticate = async (idToken: string, nonce?: string) => {
        try {
          if (nonce) await signInWithGoogle(idToken, keepSignedIn, role, nonce);
          else await signInWithGoogle(idToken, keepSignedIn, role);
        } catch (err) {
          if (!axios.isAxiosError(err) || err.response?.data?.code !== 'GOOGLE_ENROLLMENT_REQUIRED') {
            throw err;
          }
          setEnrollment({
            initialRole: role,
            cancel: () => setEnrollment(undefined),
            submit: async (selectedRole, partner) => {
              await signInWithGoogle(idToken, keepSignedIn, selectedRole, nonce, partner);
              setEnrollment(undefined);
            },
          });
        }
      };

      let cancelledCode: string | undefined;
      try {
        const useAuthSession = Platform.OS === 'web' || Boolean(onIdentity) || !nativeGoogle;
        if (!isPlatformConfigured(Boolean(onIdentity))) {
          setError('Google Sign-In is not configured for this platform. Please use email sign-in.');
          return;
        }

        if (useAuthSession) {
          const activeClientId = getGoogleClientId();
          const redirectUri = getRedirectUri();
          if (Platform.OS === 'web') {
            const callbackOrigin = new URL(redirectUri).origin;
            if (callbackOrigin !== window.location.origin) {
              if (!onIdentity && env.IS_DEV && redirectUri === GOOGLE_DEV_ORIGIN) {
                // Switch before opening Google's popup. Only carry the enrollment role.
                window.location.assign(googleStartUrl(role));
              } else {
                setError('Open EcoNexus at ' + callbackOrigin + ' to use Google sign-in.');
              }
              return;
            }
            if (window.isSecureContext === false) {
              setError(
                'For Google sign-in, open ' + GOOGLE_DEV_ORIGIN +
                ' on the development computer or use an authorized HTTPS site.'
              );
              return;
            }
          }
          const nonce = Crypto.randomUUID();
          const request = await AuthSession.loadAsync(
            {
              clientId: activeClientId,
              scopes: [
                'openid',
                'https://www.googleapis.com/auth/userinfo.profile',
                'https://www.googleapis.com/auth/userinfo.email',
              ],
              responseType: AuthSession.ResponseType.IdToken,
              redirectUri,
              usePKCE: false,
              extraParams: {
                nonce,
                prompt: 'select_account',
              },
            },
            GOOGLE_DISCOVERY
          );

          const result = await request.promptAsync(GOOGLE_DISCOVERY);
          if (result.type === 'cancel' || result.type === 'dismiss') {
            return;
          }
          if (result.type === 'success') {
            const idToken = result.params?.id_token;
            if (!idToken) {
              throw new Error('No ID token returned from Google.');
            }
            if (onIdentity) await onIdentity(idToken, nonce);
            else await authenticate(idToken, nonce);
            return;
          }
          if (result.type === 'error') {
            throw new Error((result.error as any)?.message || 'Google authentication failed.');
          }
          return;
        }

        const { GoogleSignin } = nativeGoogle;
        GoogleSignin.configure({
          webClientId: env.GOOGLE_WEB_CLIENT_ID,
          iosClientId: env.GOOGLE_IOS_CLIENT_ID || undefined,
        });

        if (Platform.OS === 'android') {
          await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
        }

        const response = await GoogleSignin.signIn();
        if (response.type === 'cancelled') {
          return;
        }

        const idToken = response.data.idToken;
        if (!idToken) {
          throw new Error('No ID token returned from Google.');
        }

        await authenticate(idToken);
      } catch (err: unknown) {
        const code = (err as { code?: string } | null)?.code;
        if (nativeGoogle && code === nativeGoogle.statusCodes.SIGN_IN_CANCELLED) {
          return;
        }
        setError(mapApiError(err, 'Failed to sign in with Google.'));
      } finally {
        setLoading(false);
      }
    },
    [signInWithGoogle, onIdentity]
  );

  return {
    promptGoogleSignIn,
    enrollment,
    isLoading: loading,
    error,
    clearError: () => setError(null),
    isConfigured,
  };
}
