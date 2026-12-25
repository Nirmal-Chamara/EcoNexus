import { describe, expect, it } from '@jest/globals';
import { readMobileEnvironment } from '../config/environment';

describe('mobile release configuration', () => {
  const settings = {
    environment: 'production',
    apiUrl: 'https://api.econexus.test/api',
    socketUrl: 'https://api.econexus.test',
  };
  it('requires an explicit release environment', () => {
    expect(() => readMobileEnvironment({}, false, 'android')).toThrow('EXPO_PUBLIC_ENV');
  });
  it('cannot select development for a release bundle', () => {
    expect(() =>
      readMobileEnvironment({ ...settings, environment: 'development' }, false, 'android')
    ).toThrow('development');
  });
  it('rejects misspelled environments', () => {
    expect(() => readMobileEnvironment({ ...settings, environment: 'prod' }, false, 'web')).toThrow(
      'EXPO_PUBLIC_ENV'
    );
  });
  it.each(['apiUrl', 'socketUrl'])('requires explicit %s', (key) => {
    expect(() => readMobileEnvironment({ ...settings, [key]: '' }, false, 'android')).toThrow(
      'HTTPS'
    );
  });
  it.each([
    'http://api.econexus.test',
    'https://localhost',
    'https://127.0.0.1',
    'https://10.0.2.2',
    'https://user:password@api.econexus.test',
  ])('rejects unsafe release URL %s', (apiUrl) => {
    expect(() => readMobileEnvironment({ ...settings, apiUrl }, false, 'android')).toThrow('HTTPS');
  });
  it.each(['staging', 'production'])('accepts an explicit HTTPS %s build', (environment) => {
    expect(readMobileEnvironment({ ...settings, environment }, false, 'android').IS_DEV).toBe(
      false
    );
  });
  it('keeps emulator defaults only for genuine development builds', () => {
    expect(readMobileEnvironment({}, true, 'android').API_URL).toBe('http://10.0.2.2:4000/api');
  });
  it.each(['android', 'ios'])('routes local %s registration through the Expo LAN host', platform => {
    const local = { apiUrl: 'http://localhost:4000/api', socketUrl: 'http://127.0.0.1:4000' };
    const config = readMobileEnvironment(local, true, platform, '192.168.1.25:8081');
    expect(config.API_URL).toBe('http://192.168.1.25:4000/api');
    expect(config.SOCKET_URL).toBe('http://192.168.1.25:4000');
  });

  it('preserves configured hosts and never sends API traffic to Expo tunnels', () => {
    const local = { apiUrl: 'http://localhost:4000/api' };
    const lan = '10.10.1.2:8081';
    expect(readMobileEnvironment(local, true, 'web', lan).API_URL).toBe(local.apiUrl);
    expect(readMobileEnvironment(local, true, 'ios', 'app.exp.direct:8081').API_URL).toBe(local.apiUrl);
    expect(readMobileEnvironment(settings, false, 'android', lan).API_URL).toBe(settings.apiUrl);
    expect(readMobileEnvironment({ apiUrl: settings.apiUrl }, true, 'android', lan).API_URL).toBe(settings.apiUrl);
  });

  it('applies release URL rules to a staging development client too', () => {
    expect(() => readMobileEnvironment({ environment: 'staging' }, true, 'android')).toThrow(
      'HTTPS'
    );
  });
});
