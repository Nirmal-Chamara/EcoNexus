import { useState, useCallback } from 'react';
import { Platform, TurboModuleRegistry } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import * as AuthSession from 'expo-auth-session';
import * as Crypto from 'expo-crypto';
import { env } from '../config/env';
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
  if (Platform.OS === 'web' || requiresNonce) {
    return Boolean(getGoogleClientId());
  }
  if (!hasNativeSignIn()) return false;
  if (Platform.OS === 'ios') {
    return Boolean(env.GOOGLE_WEB_CLIENT_ID && env.GOOGLE_IOS_CLIENT_ID);
  }
  return Boolean(env.GOOGLE_WEB_CLIENT_ID);
}

function getRedirectUri(): string {
  if (process.env.EXPO_PUBLIC_GOOGLE_REDIRECT_URI) {
    return process.env.EXPO_PUBLIC_GOOGLE_REDIRECT_URI;
  }

  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && window.location) {
      return window.location.origin || `${window.location.protocol}//${window.location.host}`;
    }
    return 'http://localhost:8081';
  }
  return AuthSession.makeRedirectUri({
    scheme: 'econexus',
  });
}

export interface UseGoogleAuthResult {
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

  const onIdentity = options?.onIdentity;
  const isConfigured = isPlatformConfigured(Boolean(onIdentity));

  const promptGoogleSignIn = useCallback(
    async (keepSignedIn = true, role?: string): Promise<void> => {
      setError(null);
      setLoading(true);

      let cancelledCode: string | undefined;
      try {
        const useAuthSession = Platform.OS === 'web' || Boolean(onIdentity);
        if (!useAuthSession && !hasNativeSignIn()) {
          setError('Use email sign-in in this app. Google Sign-In requires an EcoNexus build with Google support.');
          return;
        }
        if (!isPlatformConfigured(Boolean(onIdentity))) {
          throw new Error(
            'Google Sign-In is not configured for this platform. Please use email sign-in.'
          );
        }

        if (useAuthSession) {
          const activeClientId = getGoogleClientId();
          const redirectUri = getRedirectUri();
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
            else await signInWithGoogle(idToken, keepSignedIn, role, nonce);
            return;
          }
          if (result.type === 'error') {
            throw new Error((result.error as any)?.message || 'Google authentication failed.');
          }
          return;
        }

        // Expo Go does not include the native module required during package initialization.
        const { GoogleSignin, statusCodes } =
          require('@react-native-google-signin/google-signin') as typeof import('@react-native-google-signin/google-signin');
        cancelledCode = statusCodes.SIGN_IN_CANCELLED;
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

        await signInWithGoogle(idToken, keepSignedIn, role);
      } catch (err: unknown) {
        const code = (err as { code?: string } | null)?.code;
        if (cancelledCode && code === cancelledCode) {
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
    isLoading: loading,
    error,
    clearError: () => setError(null),
    isConfigured,
  };
}
