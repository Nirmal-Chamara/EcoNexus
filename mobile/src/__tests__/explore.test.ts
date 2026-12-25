import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { expect, jest, test } from '@jest/globals';
import SuggestedCollectorsScreen from '../screens/user/SuggestedCollectorsScreen';
import { apiClient } from '../services/api';

jest.mock('../services/api', () => ({ apiClient: { get: jest.fn(), post: jest.fn() } }));
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (effect: React.EffectCallback) =>
    jest.requireActual<typeof React>('react').useEffect(effect, [effect]),
}));
jest.mock('expo-location', () => ({}));
jest.mock('@expo/vector-icons/Ionicons', () => 'Ionicons');
jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: 'View' }));

function setup() {
  const navigate = jest.fn();
  const props = { navigation: { navigate } } as unknown as React.ComponentProps<
    typeof SuggestedCollectorsScreen
  >;
  return { ...render(React.createElement(SuggestedCollectorsScreen, props)), navigate };
}
jest.setTimeout(25000);

test('searches materials and opens listings from nearby haulers', async () => {
  jest.mocked(apiClient.get).mockResolvedValueOnce({
    data: {
      data: [
        {
          user_id: '1',
          organization_name: 'City Center',
          accepted_categories: [{ name: 'Glass' }],
        },
      ],
    },
  });
  jest.mocked(apiClient.post).mockResolvedValueOnce({
    data: { data: [{ name: 'Sam', within_km: 4, completed_pickups: 3 }] },
  });
  const screen = setup();
  await screen.findByText('City Center');
  fireEvent.changeText(screen.getByLabelText('Search directory'), 'plastic');
  expect(screen.queryByText('City Center')).toBeNull();
  fireEvent.changeText(screen.getByLabelText('Search directory'), 'glass');
  expect(screen.getByText('City Center')).toBeTruthy();
  fireEvent.press(screen.getByText('Haulers'));
  await screen.findByText('Sam');
  fireEvent.press(screen.getByText('Choose listing'));
  expect(screen.navigate).toHaveBeenCalledWith('Activity', { screen: 'MyListings' });
});
test('retries a failed directory request and shows an empty directory', async () => {
  jest
    .mocked(apiClient.get)
    .mockRejectedValueOnce(new Error('Offline'))
    .mockResolvedValueOnce({ data: { data: [] } });
  const screen = setup();
  await screen.findByText('Offline');
  fireEvent.press(screen.getByText('Retry'));
  expect(await screen.findByText(/No active recycling centers/)).toBeTruthy();
});
