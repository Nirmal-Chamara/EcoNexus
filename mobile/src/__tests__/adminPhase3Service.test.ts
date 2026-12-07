import { expect, jest, test, beforeEach } from '@jest/globals';
import { adminService } from '../services/admin.service';

const mockRequest = jest.fn<(...args: unknown[]) => Promise<unknown>>();

jest.mock('../services/api', () => ({
  apiClient: {
    get: (...args: unknown[]) => mockRequest('GET', ...args),
    post: (...args: unknown[]) => mockRequest('POST', ...args),
    put: (...args: unknown[]) => mockRequest('PUT', ...args),
    patch: (...args: unknown[]) => mockRequest('PATCH', ...args),
  },
}));

beforeEach(() => {
  mockRequest.mockReset();
  mockRequest.mockResolvedValue({ data: { message: 'ok', data: [] } });
});

const cases: [string, string, () => Promise<unknown>][] = [
  ['GET', '/admin/categories', () => adminService.getCategories()],
  [
    'POST',
    '/admin/categories',
    () => adminService.createCategory({ name: 'Organic', points_per_kg: 12 }),
  ],
  ['PUT', '/admin/categories/1', () => adminService.updateCategory(1, { is_active: false })],
  ['GET', '/admin/reward-rules', () => adminService.getRewardRules()],
  ['PUT', '/admin/reward-rules/1', () => adminService.updateRewardRule(1, { points_per_kg: 20 })],
  ['GET', '/admin/flagged-listings', () => adminService.getFlaggedListings({ status: 'PENDING' })],
  [
    'PATCH',
    '/admin/flagged-listings/flag-1',
    () => adminService.moderateFlaggedListing('flag-1', 'REMOVE_LISTING', 'Unsafe item'),
  ],
  ['GET', '/admin/settings', () => adminService.getSettings()],
  [
    'PUT',
    '/admin/settings',
    () => adminService.updateSettings([{ key: 'capacity_warning_pct', value: 85 }]),
  ],
  ['GET', '/admin/reports', () => adminService.getReports('week')],
];

test.each(cases)('%s %s calls the expected admin endpoint', async (method, url, call) => {
  await call();
  expect(mockRequest.mock.calls[0]?.slice(0, 2)).toEqual([method, url]);
});
