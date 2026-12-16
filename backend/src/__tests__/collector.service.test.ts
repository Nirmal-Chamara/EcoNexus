import { CollectorService } from '../services/collector.service';
import { CollectorModel } from '../models/collector.model';

jest.mock('../models/collector.model');
jest.mock('../sockets/pickup.socket');

describe('CollectorService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns default dispatch configuration skeleton when profile does not yet exist', async () => {
    (CollectorModel.getProfile as jest.Mock).mockResolvedValue(null);

    const profile = await CollectorService.getProfile('col-new');

    expect(profile).toMatchObject({
      user_id: 'col-new',
      is_available: false,
      service_area_radius_km: 8.5,
      primary_zone: 'Ratnapura Central & East',
      sub_zones: ['Kuruwita North', 'Kahawatta Road Corridor'],
      accepted_waste_streams: ['plastic', 'paper', 'metal', 'ewaste'],
      operating_days: ['MON', 'TUE', 'WED', 'THU', 'FRI'],
      shift_start: '08:00 AM',
      shift_end: '05:30 PM',
    });
  });

  it('forwards full dispatch config on updateProfile', async () => {
    const payload = {
      isAvailable: true,
      serviceAreaRadiusKm: 12,
      primaryZone: 'Colombo South',
      subZones: ['Dehiwala', 'Mount Lavinia'],
      acceptedWasteStreams: ['plastic', 'ewaste'],
      operatingDays: ['MON', 'WED', 'FRI'],
      shiftStart: '07:30 AM',
      shiftEnd: '04:30 PM',
    };
    (CollectorModel.updateProfile as jest.Mock).mockResolvedValue({
      user_id: 'col-1',
      ...payload,
    });

    const updated = await CollectorService.updateProfile('col-1', payload);

    expect(CollectorModel.updateProfile).toHaveBeenCalledWith('col-1', payload);
    expect(updated.serviceAreaRadiusKm).toBe(12);
  });

  it('returns certified weight, payout, points, and counts from getStats', async () => {
    const mockStats = {
      completed_count: 14,
      total_weight_kg: 185.5,
      total_payout: 96.4,
      total_points: 5565,
      active_count: 2,
    };
    (CollectorModel.getStats as jest.Mock).mockResolvedValue(mockStats);

    const stats = await CollectorService.getStats('col-1');

    expect(CollectorModel.getStats).toHaveBeenCalledWith('col-1');
    expect(stats).toEqual(mockStats);
  });
});
