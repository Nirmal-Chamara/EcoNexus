import Constants from 'expo-constants';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { readMobileEnvironment } from './environment';

// In Expo Go the LAN address can change each time the computer reconnects.
function localEndpoint(value: string | undefined) {
  if (typeof __DEV__ === 'undefined' || !__DEV__ || Platform.OS === 'web' ||
      (process.env.EXPO_PUBLIC_ENV || 'development') !== 'development') return value;
  const host = Constants.expoConfig?.hostUri?.split(':')[0];
  if (!host || !/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)[\d.]+$/.test(host)) return value;
  return value?.replace(/^http:\/\/10\.0\.2\.2(?=:|\/|$)/, 'http://' + host);
}

// Expo inlines these direct property accesses into the bundle.
const settings = readMobileEnvironment(
  {
    environment: process.env.EXPO_PUBLIC_ENV,
    apiUrl: localEndpoint(process.env.EXPO_PUBLIC_API_URL),
    socketUrl: localEndpoint(process.env.EXPO_PUBLIC_SOCKET_URL),
  },
  typeof __DEV__ !== 'undefined' && __DEV__,
  Platform.OS,
  Constants.expoConfig?.hostUri
);

export const env = {
  ...settings,
  APP_NAME: 'EcoNexus',
  APP_LINK_BASE_URL: process.env.EXPO_PUBLIC_APP_LINK_BASE_URL || '',
  GOOGLE_WEB_CLIENT_ID: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || '',
  GOOGLE_IOS_CLIENT_ID: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID || '',
  GOOGLE_ANDROID_CLIENT_ID: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID || '',
};
export default env;
