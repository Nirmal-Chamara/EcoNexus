import React from 'react';
import { Alert, Linking } from 'react-native';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import DashboardScreen from '../screens/admin/DashboardScreen';
import VerificationDetailScreen from '../screens/admin/VerificationDetailScreen';
import { adminService } from '../services/admin.service';
import type { PriorityVerificationItem, VerificationRequest } from '../services/admin.service';
import { dashboardRequest } from '../utils/verification';

const mockNavigate = jest.fn();
let mockRequest: VerificationRequest;
const item: PriorityVerificationItem = {
  id: 'request-1', user_id: 'applicant-1', name: 'Alex', email: 'alex@example.org',
  status: 'PENDING', requestedRole: 'COLLECTOR', createdAt: '2026-11-16',
  organizationName: 'Green', registrationNo: 'REG-1', documentUrl: 'https://example.org/doc',
  emailVerified: true,
};

jest.mock('@expo/vector-icons/Ionicons', () => 'Icon');
jest.mock('../hooks/useAuth', () => ({ useAuth: () => ({ user: {}, signOut: jest.fn() }) }));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: mockNavigate, goBack: jest.fn() }),
  useRoute: () => ({ params: { verification: mockRequest } }),
  useFocusEffect: (fn: () => void) => require('react').useEffect(fn, [fn]),
}));
jest.mock('../services/admin.service', () => ({
  adminService: { getDashboardMetrics: jest.fn(), processVerification: jest.fn() },
}));

function dashboard(items: PriorityVerificationItem[]) {
  jest.mocked(adminService.getDashboardMetrics).mockResolvedValue({
    data: { priorityVerifications: items, pendingVerificationsCount: items.length },
  } as never);
  return render(React.createElement(DashboardScreen));
}

beforeEach(() => {
  jest.clearAllMocks();
  mockRequest = dashboardRequest(item);
  jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, buttons) => {
    buttons?.find((button) => button.text === 'Approve')?.onPress?.();
  });
});
afterEach(() => { jest.restoreAllMocks(); });

test('an empty queue shows no sample applicants', async () => {
  const screen = dashboard([]);
  expect(await screen.findByText('All queues clear')).toBeTruthy();
  expect(screen.queryByLabelText(/^Approve /)).toBeNull();
});

test.each([
  [{ registrationNo: ' ' }, 'Registration number required'],
  [{ organizationName: null }, 'Organization name required'],
  [{ documentUrl: null }, 'Document link required'],
  [{ documentUrl: 'https://?' }, 'Document link required'],
  [{ documentUrl: 'http://example.org/doc' }, 'Document link required'],
  [{ emailVerified: false }, 'Email verification pending'],
] as const)('blocks approval in both views for %j', async (change, reason) => {
  const pending = { ...item, ...change };
  const screen = dashboard([pending]);
  expect(await screen.findByText(reason)).toBeTruthy();
  fireEvent.press(screen.getByLabelText('Approve Alex'));
  expect(Alert.alert).not.toHaveBeenCalled();
  fireEvent.press(screen.getByLabelText('Review Alex'));
  mockRequest = dashboardRequest(pending);
  expect(mockNavigate).toHaveBeenCalledWith('Verifications', {
    screen: 'VerificationDetail', initial: false, params: { verification: mockRequest },
  });
  screen.unmount();
  const detail = render(React.createElement(VerificationDetailScreen));
  expect(detail.getByText(reason)).toBeTruthy();
  fireEvent.press(detail.getByTestId('approve-btn'));
  expect(adminService.processVerification).not.toHaveBeenCalled();
});

test('a complete center request opens its document and can be approved', async () => {
  mockRequest.requested_role = 'RECYCLING_CENTER';
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  const screen = render(React.createElement(VerificationDetailScreen));
  fireEvent.press(screen.getByTestId('open-document-btn'));
  expect(open).toHaveBeenCalledWith('https://example.org/doc');
  await act(async () => { fireEvent.press(screen.getByTestId('approve-btn')); });
  await waitFor(() => expect(adminService.processVerification).toHaveBeenCalledWith(
    item.id, expect.objectContaining({ status: 'APPROVED' })
  ));
});
