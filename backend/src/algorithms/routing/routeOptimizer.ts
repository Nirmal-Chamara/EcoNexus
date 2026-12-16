/**
 * routeOptimizer.ts
 *
 * Multi-stop TSP route optimizer for EcoNexus waste haulers.
 * Combines greedy Nearest-Neighbor construction with 2-opt local search
 * ending at the configured regional drop-off hub.
 */

import { calculateDistanceMeters } from '../matching/proximity';

export interface GeoPoint {
  latitude: number;
  longitude: number;
}

export interface RouteStop {
  id: string;
  latitude: number;
  longitude: number;
  addressText?: string;
  wasteType?: string;
  estimatedWeight?: number;
  status?: string;
}

export interface OptimizedStop extends RouteStop {
  stopOrder: number;
  legDistanceMeters: number;
  cumulativeDistanceMeters: number;
  etaMinutes: number;
}

export interface HubDestination extends GeoPoint {
  name: string;
}

export interface OptimizedRoutePlan {
  start: GeoPoint;
  destinationHub: HubDestination;
  orderedStops: OptimizedStop[];
  totalStops: number;
  totalDistanceMeters: number;
  totalDistanceKm: number;
  hubLegMeters: number;
  estimatedTotalMinutes: number;
  naiveDistanceMeters: number;
  distanceSavedMeters: number;
  distanceSavedKm: number;
}

export const DEFAULT_REGIONAL_HUB: HubDestination = {
  name: 'GreenTech Regional Hub #04',
  latitude: 6.7056,
  longitude: 80.3847,
};

const AVG_URBAN_SPEED_KMH = 28;
const LOADING_MINUTES_PER_STOP = 4;

/**
 * Computes total geodesic route distance from start through stops (and optional terminal hub).
 */
export function calculatePathDistanceMeters(
  start: GeoPoint,
  stops: RouteStop[],
  hub?: GeoPoint
): number {
  if (stops.length === 0) {
    return hub
      ? calculateDistanceMeters(start.latitude, start.longitude, hub.latitude, hub.longitude)
      : 0;
  }

  let total = 0;
  let prev: GeoPoint = start;

  for (const stop of stops) {
    total += calculateDistanceMeters(prev.latitude, prev.longitude, stop.latitude, stop.longitude);
    prev = stop;
  }

  if (hub) {
    total += calculateDistanceMeters(prev.latitude, prev.longitude, hub.latitude, hub.longitude);
  }

  return Math.round(total);
}

/**
 * Optimizes an array of active pickup stops using Nearest-Neighbor + 2-opt refinement.
 */
export function optimizeMultiStopRoute(
  start: GeoPoint,
  stops: RouteStop[],
  hub: HubDestination = DEFAULT_REGIONAL_HUB
): OptimizedRoutePlan {
  if (stops.length === 0) {
    return {
      start,
      destinationHub: hub,
      orderedStops: [],
      totalStops: 0,
      totalDistanceMeters: 0,
      totalDistanceKm: 0,
      hubLegMeters: 0,
      estimatedTotalMinutes: 0,
      naiveDistanceMeters: 0,
      distanceSavedMeters: 0,
      distanceSavedKm: 0,
    };
  }

  const naiveDistanceMeters = calculatePathDistanceMeters(start, stops, hub);

  // Step 1: Greedy Nearest-Neighbor ordering starting from hauler position
  const remaining = [...stops];
  let ordered: RouteStop[] = [];
  let cursor: GeoPoint = start;

  while (remaining.length > 0) {
    let bestIdx = 0;
    let bestDist = Infinity;

    for (let i = 0; i < remaining.length; i++) {
      const dist = calculateDistanceMeters(
        cursor.latitude,
        cursor.longitude,
        remaining[i].latitude,
        remaining[i].longitude
      );
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }

    const chosen = remaining.splice(bestIdx, 1)[0];
    ordered.push(chosen);
    cursor = chosen;
  }

  // Step 2: 2-opt local refinement across open path ending at hub
  if (ordered.length >= 3) {
    let bestTotal = calculatePathDistanceMeters(start, ordered, hub);
    let improved = true;
    let passes = 0;

    while (improved && passes < 50) {
      improved = false;
      passes++;

      for (let i = 0; i < ordered.length - 1; i++) {
        for (let k = i + 1; k < ordered.length; k++) {
          const candidate = [
            ...ordered.slice(0, i),
            ...ordered.slice(i, k + 1).reverse(),
            ...ordered.slice(k + 1),
          ];
          const candidateTotal = calculatePathDistanceMeters(start, candidate, hub);
          if (candidateTotal + 1 < bestTotal) {
            ordered = candidate;
            bestTotal = candidateTotal;
            improved = true;
          }
        }
      }
    }
  }

  // Step 3: Build per-stop telemetry, legs, and ETAs
  let cumulative = 0;
  let prev: GeoPoint = start;

  const orderedStops: OptimizedStop[] = ordered.map((stop, idx) => {
    const leg = Math.round(
      calculateDistanceMeters(prev.latitude, prev.longitude, stop.latitude, stop.longitude)
    );
    cumulative += leg;
    prev = stop;
    const stopOrder = idx + 1;
    const travelMins = (cumulative / 1000 / AVG_URBAN_SPEED_KMH) * 60;
    const etaMinutes = Math.round(travelMins + stopOrder * LOADING_MINUTES_PER_STOP);

    return {
      ...stop,
      stopOrder,
      legDistanceMeters: leg,
      cumulativeDistanceMeters: cumulative,
      etaMinutes,
    };
  });

  const lastStop = orderedStops[orderedStops.length - 1];
  const hubLegMeters = Math.round(
    calculateDistanceMeters(lastStop.latitude, lastStop.longitude, hub.latitude, hub.longitude)
  );
  const totalDistanceMeters = cumulative + hubLegMeters;
  const estimatedTotalMinutes = Math.round(
    (totalDistanceMeters / 1000 / AVG_URBAN_SPEED_KMH) * 60 +
      orderedStops.length * LOADING_MINUTES_PER_STOP
  );
  const distanceSavedMeters = Math.max(0, naiveDistanceMeters - totalDistanceMeters);

  return {
    start,
    destinationHub: hub,
    orderedStops,
    totalStops: orderedStops.length,
    totalDistanceMeters,
    totalDistanceKm: Number((totalDistanceMeters / 1000).toFixed(2)),
    hubLegMeters,
    estimatedTotalMinutes,
    naiveDistanceMeters,
    distanceSavedMeters,
    distanceSavedKm: Number((distanceSavedMeters / 1000).toFixed(2)),
  };
}
