interface MobileSettings {
  environment?: string;
  apiUrl?: string;
  socketUrl?: string;
}

export function readMobileEnvironment(
  settings: MobileSettings,
  developmentBuild: boolean,
  platform: string,
  expoHostUri?: string
) {
  const environment = settings.environment || (developmentBuild ? 'development' : '');
  if (!['development', 'staging', 'production'].includes(environment))
    throw new Error(
      'EXPO_PUBLIC_ENV must explicitly identify staging or production for release builds'
    );
  if (!developmentBuild && environment === 'development')
    throw new Error('Release builds cannot use the development environment');
  const development = environment === 'development' && developmentBuild;
  const host = platform === 'android' ? '10.0.2.2' : 'localhost';
  // On a phone, localhost refers to the phone. Only use a private Expo LAN
  // address for local development, never a tunnel or a release endpoint.
  const lanHost = expoHostUri?.match(
    /^(?:10\.\d{1,3}|192\.168|172\.(?:1[6-9]|2\d|3[01]))\.\d{1,3}\.\d{1,3}(?=:\d+$|$)/
  )?.[0];
  const deviceHost = development && platform !== 'web' ? lanHost : undefined;
  function endpoint(configured: string | undefined, path: string) {
    if (!configured) return development ? 'http://' + (deviceHost || host) + ':4000' + path : '';
    if (!deviceHost) return configured;
    return configured.replace(/^http:\/\/(?:localhost|127\.0\.0\.1)(?=[:/]|$)/, 'http://' + deviceHost);
  }
  const apiUrl = endpoint(settings.apiUrl, '/api');
  const socketUrl = endpoint(settings.socketUrl, '');
  for (const [key, value] of [
    ['EXPO_PUBLIC_API_URL', apiUrl],
    ['EXPO_PUBLIC_SOCKET_URL', socketUrl],
  ]) {
    try {
      const url = new URL(value);
      if (
        !['http:', 'https:'].includes(url.protocol) ||
        url.username ||
        url.password ||
        url.search ||
        url.hash
      )
        throw new Error();
      if (
        !development &&
        (url.protocol !== 'https:' ||
          ['localhost', '127.0.0.1', '[::1]', '10.0.2.2'].includes(url.hostname))
      )
        throw new Error();
    } catch {
      throw new Error(
        `${key} must explicitly use a valid HTTPS deployment URL outside development`
      );
    }
  }
  return { API_URL: apiUrl, SOCKET_URL: socketUrl, ENV: environment, IS_DEV: development };
}
