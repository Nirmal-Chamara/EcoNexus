import { isEnrollmentRole, type EnrollmentRole } from './enrollment';

// Google authorizes this exact origin for the EcoNexus development web client.
// Expo's popup must return to the same origin that opened it.
export const GOOGLE_DEV_ORIGIN = 'http://localhost:8081';

export function googleWebRedirect(origin: string, development: boolean, override?: string) {
  if (override?.trim()) return override.trim();
  const local = /^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(origin);
  return development && local ? GOOGLE_DEV_ORIGIN : origin;
}

export function googleStartUrl(role?: string) {
  const intent = role === 'COLLECTOR' ? 'collector'
    : role === 'RECYCLING_CENTER' ? 'center'
    : role === 'USER' ? 'user' : 'login';
  return GOOGLE_DEV_ORIGIN + '/?googleStart=' + intent;
}

export function googleStartIntent(url: URL): EnrollmentRole | 'login' | null {
  if (url.origin !== GOOGLE_DEV_ORIGIN || url.pathname !== '/' || url.hash) return null;
  const intent = url.searchParams.get('googleStart');
  return isEnrollmentRole(intent) || intent === 'login' ? intent : null;
}
