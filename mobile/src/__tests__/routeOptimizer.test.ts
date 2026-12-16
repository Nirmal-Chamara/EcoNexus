import { describe, expect, test } from '@jest/globals';
import {
  DEFAULT_HUB_DESTINATION,
  optimizeAssignedPickupsLocally,
} from '../utils/routeOptimizer';
import type { PickupRequest } from '../types/collector';

function makePickup(
  id: string,
  status: PickupRequest['status'],
  latitude: number,
  longitude: number
): PickupRequest {
  return {
    id,
    user_id: 'user-1',
    address_text: `Address ${id}`,
    waste_type: 'PLASTIC',
    estimated_weight: 10,
    images: null,
    status,
    notes: null,
    scheduled_time: null,
    created_at: '2026-12-16T08:00:00Z',
    latitude,
    longitude,
  };
}

describe('optimizeAssignedPickupsLocally', () => {
  test('orders active pickups nearest-first, skips completed ones, and targets regional hub', () => {
    const start = { latitude: 6.9271, longitude: 79.8612 };
    const pickups: PickupRequest[] = [
      makePickup('done-1', 'COMPLETED', 6.9272, 79.8613),
      makePickup('far-1', 'ACCEPTED', 6.75, 80.2),
      makePickup('near-1', 'IN_TRANSIT', 6.91, 79.88),
    ];

    const plan = optimizeAssignedPickupsLocally(start, pickups);

    expect(plan.totalStops).toBe(2);
    expect(plan.orderedStops[0].id).toBe('near-1');
    expect(plan.orderedStops[0].stopOrder).toBe(1);
    expect(plan.orderedStops[1].id).toBe('far-1');
    expect(plan.orderedStops[1].stopOrder).toBe(2);
    expect(plan.totalDistanceKm).toBeGreaterThan(0);
    expect(plan.destinationHub.name).toBe(DEFAULT_HUB_DESTINATION.name);
  });
});
