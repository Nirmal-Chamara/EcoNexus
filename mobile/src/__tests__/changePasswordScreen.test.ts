import React from 'react';
import { afterEach, beforeEach, expect, it, jest } from '@jest/globals';
import { Alert } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';
import ChangePasswordScreen from '../screens/shared/ChangePasswordScreen';
import { useAuth } from '../hooks/useAuth';
import { userService } from '../services/user.service';

const mockGoBack = jest.fn();
const signOut = jest.fn<() => Promise<void>>();
jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({ goBack: mockGoBack }) }));
jest.mock('../hooks/useAuth', () => ({ useAuth: jest.fn() }));
jest.mock('../services/user.service', () => ({ userService: { changePassword: jest.fn() } }));

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  jest.mocked(useAuth).mockReturnValue({ signOut } as never);
});

afterEach(() => { jest.restoreAllMocks(); });

it('reveals only the selected password and masks it again', () => {
  const screen = render(React.createElement(ChangePasswordScreen));
  fireEvent.press(screen.getByLabelText('Show new password'));
  expect(screen.getByTestId('change-pwd-new-input').props.secureTextEntry).toBe(false);
  expect(screen.getByTestId('change-pwd-old-input').props.secureTextEntry).toBe(true);
  expect(screen.getByTestId('change-pwd-confirm-input').props.secureTextEntry).toBe(true);
  fireEvent.press(screen.getByLabelText('Hide new password'));
  expect(screen.getByTestId('change-pwd-new-input').props.secureTextEntry).toBe(true);
});

it('checks the password rules and confirmation before submitting and signing out', async () => {
  jest.mocked(userService.changePassword).mockResolvedValue({ message: 'Updated' });
  const screen = render(React.createElement(ChangePasswordScreen));
  fireEvent.changeText(screen.getByTestId('change-pwd-old-input'), 'Current1');
  fireEvent.changeText(screen.getByTestId('change-pwd-new-input'), 'NewValue');
  expect(screen.getByLabelText('Password requirements met').props.accessibilityValue.now).toBe(3);
  fireEvent.changeText(screen.getByTestId('change-pwd-new-input'), 'NewValue2');
  expect(screen.getByLabelText('Password requirements met').props.accessibilityValue.now).toBe(4);
  fireEvent.changeText(screen.getByTestId('change-pwd-confirm-input'), 'Mismatch1');
  await act(async () => { fireEvent.press(screen.getByTestId('change-pwd-submit-btn')); });
  expect(screen.getByText("Passwords don't match")).toBeTruthy();
  expect(userService.changePassword).not.toHaveBeenCalled();
  expect(signOut).not.toHaveBeenCalled();

  await act(async () => {
    fireEvent.changeText(screen.getByTestId('change-pwd-confirm-input'), 'NewValue2');
  });
  await act(async () => { fireEvent.press(screen.getByTestId('change-pwd-submit-btn')); });
  expect(userService.changePassword).toHaveBeenCalledWith({
    oldPassword: 'Current1', newPassword: 'NewValue2',
  });
  expect(signOut).toHaveBeenCalledTimes(1);
});
