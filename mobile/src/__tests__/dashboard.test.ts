import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { expect, jest, test } from '@jest/globals';
import type { Panel } from '../screens/user/HomePanel';
import { HomePanel } from '../screens/user/HomePanel';
import { apiClient } from '../services/api';
import { NotificationsButton } from '../screens/shared/NotificationsScreen';
import {
  collectorUpdates,
  facilityUpdates,
  householdUpdates,
} from '../services/notification.service';

jest.mock('../services/api', () => ({ apiClient: { get: jest.fn(), post: jest.fn() } }));
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (effect: React.EffectCallback) =>
    jest.requireActual<typeof React>('react').useEffect(effect, [effect]),
}));
jest.mock('expo-location', () => ({}));
jest.mock('@expo/vector-icons/Ionicons', () => 'Ionicons');
jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: 'View' }));

jest.setTimeout(25000);
function setup(panel: Panel) {
  const list = jest.fn();
  const props = {
    panel,
    list,
    track: jest.fn(),
    close: jest.fn(),
    explore: jest.fn(),
    home: { data: undefined, error: '', loading: false, reload: jest.fn() },
  };
  return { ...render(React.createElement(HomePanel, props)), list, close: props.close };
}
test('guide supports material lookup and starts a listing without a network call', () => {
  const screen = setup('Recycling Guide');
  fireEvent.changeText(screen.getByPlaceholderText(/Search glass/), 'bottles');
  expect(screen.getByText('Plastic')).toBeTruthy();
  expect(screen.queryByText('Textiles')).toBeNull();
  fireEvent.press(screen.getByText('List waste'));
  expect(screen.list).toHaveBeenCalled();
  fireEvent.press(screen.getByText('Done'));
  expect(screen.close).toHaveBeenCalled();
});
test('donation form publishes a real offer payload and reloads the directory', async () => {
  jest.mocked(apiClient.get).mockResolvedValue({ data: { data: [] } });
  jest.mocked(apiClient.post).mockResolvedValue({ data: { data: {} } });
  const screen = setup('Donate / Reuse');
  await screen.findByText('No matching offers yet.');
  fireEvent.press(screen.getByText('List an item'));
  fireEvent.changeText(screen.getByPlaceholderText('Item name'), 'Lamp');
  fireEvent.changeText(screen.getByPlaceholderText('Town'), 'Galle');
  fireEvent.changeText(screen.getByPlaceholderText('Condition and details'), 'Working');
  fireEvent.press(screen.getByText('Publish offer'));
  await waitFor(() =>
    expect(apiClient.post).toHaveBeenCalledWith('/community/offers', {
      kind: 'donate',
      title: 'Lamp',
      area: 'Galle',
      description: 'Working',
    })
  );
  await waitFor(() => expect(screen.queryByText('Publish offer')).toBeNull());
});
test('shows empty reward inventory without invented deals', async () => {
  jest.mocked(apiClient.get).mockResolvedValue({ data: { data: [] } });
  const screen = setup('Voucher Perks');
  expect(await screen.findByText('No partner vouchers are available yet.')).toBeTruthy();
});

function openUpdates(load: typeof householdUpdates) {
  const onSelect = jest.fn();
  const screen = render(React.createElement(NotificationsButton, { load, onSelect }));
  fireEvent.press(screen.getByLabelText('Notifications'));
  return { ...screen, onSelect };
}

test('household notifications open the selected pickup and dismiss the panel', async () => {
  const pickup = {
    id: 'pickup-1',
    status: 'COMPLETED',
    updated_at: '2026-01-01T12:00:00Z',
    waste_type: 'Paper',
  };
  jest.mocked(apiClient.get).mockResolvedValueOnce({ data: { data: { requests: [pickup] } } });
  const screen = openUpdates(householdUpdates);
  fireEvent.press(await screen.findByText('Pickup completed'));
  expect(apiClient.get).toHaveBeenLastCalledWith('/community/home');
  expect(screen.onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: pickup.id }));
  expect(screen.queryByText('Recent updates')).toBeNull();
});

test('collector notifications retry failed requests and show an empty inbox', async () => {
  jest
    .mocked(apiClient.get)
    .mockRejectedValueOnce(new Error('Offline'))
    .mockResolvedValueOnce({ data: { data: [] } });
  const screen = openUpdates(collectorUpdates);
  fireEvent.press(await screen.findByText('Try again'));
  expect(await screen.findByText('No notifications yet.')).toBeTruthy();
  expect(apiClient.get).toHaveBeenLastCalledWith('/collector/pickups');
  fireEvent.press(screen.getByText('Done'));
  expect(screen.queryByText('No notifications yet.')).toBeNull();
});

test('facility notifications distinguish verification and intake updates', async () => {
  jest.mocked(apiClient.get).mockResolvedValueOnce({
    data: {
      data: {
        profile: { verification_status: 'APPROVED' },
        recent_intake: [
          { id: 'record-1', category_name: 'Glass', quantity_kg: 20, status: 'SORTED' },
        ],
      },
    },
  });
  const screen = openUpdates(facilityUpdates);
  expect(await screen.findByText('Facility verification approved')).toBeTruthy();
  expect(apiClient.get).toHaveBeenLastCalledWith('/recycling/dashboard');
  fireEvent.press(screen.getByText('Intake sorted'));
  expect(screen.onSelect).toHaveBeenCalledWith(
    expect.objectContaining({ kind: 'intake', id: 'record-1' })
  );
});
