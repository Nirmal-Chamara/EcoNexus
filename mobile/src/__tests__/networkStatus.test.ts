import React from 'react';
import { act, render } from '@testing-library/react-native';
import { beforeEach, expect, jest, test } from '@jest/globals';
import NetworkStatusBanner from '../components/common/NetworkStatusBanner';
import { resetNetworkStatusForTests, setNetworkOffline } from '../services/networkStatus';

beforeEach(() => {
  jest.clearAllMocks();
  resetNetworkStatusForTests();
});

test('offline banner appears when the API reports a network failure and clears on reconnect', () => {
  const screen = render(React.createElement(NetworkStatusBanner));
  expect(screen.queryByRole('alert')).toBeNull();

  act(() => setNetworkOffline(true));
  expect(screen.getByRole('alert')).toBeTruthy();
  expect(screen.getByText('Unable to reach EcoNexus')).toBeTruthy();

  act(() => setNetworkOffline(false));
  expect(screen.queryByRole('alert')).toBeNull();
});

test('checks the backend automatically after a network failure', async () => {
  jest.useFakeTimers();
  const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({ status: 'ok' }),
  } as Response);
  try {
    const screen = render(React.createElement(NetworkStatusBanner));
    act(() => setNetworkOffline(true));
    await act(async () => {
      await jest.advanceTimersByTimeAsync(5000);
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('alert')).toBeNull();
  } finally {
    fetchMock.mockRestore();
    jest.useRealTimers();
  }
});
