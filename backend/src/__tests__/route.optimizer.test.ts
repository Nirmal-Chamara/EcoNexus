import {
  DEFAULT_REGIONAL_HUB,
  optimizeMultiStopRoute,
  RouteStop,
} from '../algorithms/routing/routeOptimizer';

describe('Multi-Stop TSP Route Optimizer (routeOptimizer.ts)', () => {
  const start = { latitude: 6.9271, longitude: 79.8612 }; // Colombo Fort

  it('returns empty plan cleanly when no active stops exist', () => {
    const plan = optimizeMultiStopRoute(start, []);

    expect(plan.totalStops).toBe(0);
    expect(plan.orderedStops).toEqual([]);
    expect(plan.totalDistanceMeters).toBe(0);
    expect(plan.estimatedTotalMinutes).toBe(0);
    expect(plan.destinationHub.name).toBe(DEFAULT_REGIONAL_HUB.name);
  });

  it('orders nearest pickup stop before farther stop and reaches hub', () => {
    const farStop: RouteStop = {
      id: 'stop-far',
      latitude: 6.75,
      longitude: 80.2,
      addressText: 'Ratnapura Outskirts',
    };
    const nearStop: RouteStop = {
      id: 'stop-near',
      latitude: 6.91,
      longitude: 79.88,
      addressText: 'Borella Sector',
    };

    const plan = optimizeMultiStopRoute(start, [farStop, nearStop]);

    expect(plan.totalStops).toBe(2);
    expect(plan.orderedStops[0].id).toBe('stop-near');
    expect(plan.orderedStops[0].stopOrder).toBe(1);
    expect(plan.orderedStops[1].id).toBe('stop-far');
    expect(plan.orderedStops[1].stopOrder).toBe(2);
    expect(plan.totalDistanceMeters).toBeLessThanOrEqual(plan.naiveDistanceMeters);
    expect(plan.distanceSavedMeters).toBeGreaterThanOrEqual(0);
  });

  it('improves crossed 4-stop sequence via 2-opt and maintains non-decreasing ETAs', () => {
    const crossedStops: RouteStop[] = [
      { id: 's1', latitude: 6.72, longitude: 80.35 }, // Near Ratnapura hub
      { id: 's2', latitude: 6.92, longitude: 79.88 }, // Near start Colombo
      { id: 's3', latitude: 6.79, longitude: 80.18 }, // Mid-south corridor
      { id: 's4', latitude: 6.87, longitude: 79.96 }, // Suburb closer to Colombo
    ];

    const plan = optimizeMultiStopRoute(start, crossedStops);

    expect(plan.orderedStops).toHaveLength(4);
    expect(plan.orderedStops.map((s) => s.stopOrder)).toEqual([1, 2, 3, 4]);
    expect(plan.totalDistanceMeters).toBeLessThan(plan.naiveDistanceMeters);
    expect(plan.distanceSavedKm).toBeGreaterThan(0);

    for (let i = 1; i < plan.orderedStops.length; i++) {
      expect(plan.orderedStops[i].etaMinutes).toBeGreaterThanOrEqual(
        plan.orderedStops[i - 1].etaMinutes
      );
    }
    expect(plan.destinationHub.name).toBe('GreenTech Regional Hub #04');
  });
});
