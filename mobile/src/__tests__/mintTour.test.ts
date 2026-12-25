import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { expect, jest, test } from '@jest/globals';
import OnboardingScreen from '../screens/auth/OnboardingScreen';

jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: 'View' }));
jest.mock('@expo/vector-icons/Ionicons', () => 'Ionicons');

test('Mint tour advances and returns without losing enrollment actions', () => {
  const onComplete = jest.fn<() => void>();
  const onSignIn = jest.fn<() => void>();
  const onSkip = jest.fn<() => void>();
  const screen = render(React.createElement(OnboardingScreen, { onSignIn, onSkip, onComplete }));
  fireEvent.press(screen.getByText('Continue'));
  expect(screen.getByText('Choose a pickup time')).toBeTruthy();
  fireEvent.press(screen.getByLabelText('Previous slide'));
  expect(screen.getByText('It starts with sorting')).toBeTruthy();
  fireEvent.press(screen.getByLabelText('See your impact'));
  fireEvent.press(screen.getByText('Get started'));
  expect(onComplete).toHaveBeenCalledTimes(1);
  fireEvent.press(screen.getByText('Skip'));
  expect(onSkip).toHaveBeenCalledTimes(1);
  fireEvent.press(screen.getByText('Already have an account? Sign in'));
  expect(onSignIn).toHaveBeenCalledTimes(1);
});
