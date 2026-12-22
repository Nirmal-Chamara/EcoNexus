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

jest.mock('../components/common/SafeMapView', () => ({ SafeMapView: 'View', SafeMarker: 'View' }));
test('filters published partners by material, role and distance', async () => {
  const base = { latitude: 7, longitude: 80, address: 'Town', phone: '0710000000' };
  jest.mocked(apiClient.get).mockResolvedValueOnce({
    data: {
      data: [
        { ...base, id: '1', name: 'City Center', role: 'RECYCLING_CENTER', categories: ['Glass'] },
        { ...base, id: '2', name: 'Sam', latitude: 7.05, role: 'COLLECTOR', categories: [] },
      ],
    },
  });
  const screen = setup();
  await screen.findByText('City Center');
  const query = screen.getByLabelText('Search directory');
  fireEvent.changeText(query, 'glass');
  expect(screen.queryByText('Sam')).toBeNull();
  fireEvent.changeText(query, '');
  fireEvent.press(screen.getByText('Collectors'));
  expect(screen.queryByText('City Center')).toBeNull();
  fireEvent.press(screen.getByTestId('directory-map'), {
    nativeEvent: { coordinate: { latitude: 7, longitude: 80 } },
  });
  expect(screen.getByText('Sam')).toBeTruthy();
  fireEvent.press(screen.getByText('1 km'));
  expect(screen.queryByText('Sam')).toBeNull();
  fireEvent.press(screen.getByText('Any distance'));
  expect(screen.getByText('Sam')).toBeTruthy();
});
test('retries a failed directory request and shows an empty directory', async () => {
  jest
    .mocked(apiClient.get)
    .mockRejectedValueOnce(new Error('Offline'))
    .mockResolvedValueOnce({ data: { data: [] } });
  const screen = setup();
  await screen.findByText('Offline');
  fireEvent.press(screen.getByText('Retry'));
  expect(await screen.findByText(/No published partners/)).toBeTruthy();
});
