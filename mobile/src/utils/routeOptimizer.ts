import type { OptimizedRoutePlan, OptimizedRouteStop, PickupRequest } from '../types/collector';

const EARTH_RADIUS_METERS = 6371000;
const AVG_URBAN_SPEED_KMH = 28;
const LOADING_MINUTES_PER_STOP = 4;

export const DEFAULT_HUB_DESTINATION = {
  name: 'GreenTech Regional Hub #04',
  latitude: 6.7056,
  longitude: 80.3847,
};

export function haversineMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return EARTH_RADIUS_METERS * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Offline client fallback multi-stop optimizer (Nearest-Neighbor) ending at GreenTech Regional Hub #04.
 */
export function optimizeAssignedPickupsLocally(
  start: { latitude: number; longitude: number },
  pickups: PickupRequest[],
  hub = DEFAULT_HUB_DESTINATION
): OptimizedRoutePlan {
  const activeStops = pickups.filter(
    (p) =>
      (p.status === 'ACCEPTED' || p.status === 'IN_TRANSIT') &&
      Number.isFinite(Number(p.latitude)) &&
      Number.isFinite(Number(p.longitude))
  );

  if (activeStops.length === 0) {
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

  let naiveDist = 0;
  let prev = start;
  for (const stop of activeStops) {
    naiveDist += haversineMeters(prev.latitude, prev.longitude, Number(stop.latitude), Number(stop.longitude));
    prev = { latitude: Number(stop.latitude), longitude: Number(stop.longitude) };
  }
  naiveDist += haversineMeters(prev.latitude, prev.longitude, hub.latitude, hub.longitude);
  const naiveDistanceMeters = Math.round(naiveDist);

  const remaining = [...activeStops];
  const ordered: PickupRequest[] = [];
  let cursor = start;

  while (remaining.length > 0) {
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < remaining.length; i++) {
      const dist = haversineMeters(
        cursor.latitude,
        cursor.longitude,
        Number(remaining[i].latitude),
        Number(remaining[i].longitude)
      );
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }
    const chosen = remaining.splice(bestIdx, 1)[0];
    ordered.push(chosen);
    cursor = { latitude: Number(chosen.latitude), longitude: Number(chosen.longitude) };
  }

  let cumulative = 0;
  let current = start;
  const orderedStops: OptimizedRouteStop[] = ordered.map((stop, idx) => {
    const lat = Number(stop.latitude);
    const lng = Number(stop.longitude);
    const leg = Math.round(haversineMeters(current.latitude, current.longitude, lat, lng));
    cumulative += leg;
    current = { latitude: lat, longitude: lng };
    const stopOrder = idx + 1;
    const etaMinutes = Math.round(
      (cumulative / 1000 / AVG_URBAN_SPEED_KMH) * 60 + stopOrder * LOADING_MINUTES_PER_STOP
    );
    return {
      id: stop.id,
      latitude: lat,
      longitude: lng,
      addressText: stop.address_text,
      wasteType: stop.waste_type,
      estimatedWeight: stop.estimated_weight !== null ? Number(stop.estimated_weight) : undefined,
      status: stop.status,
      stopOrder,
      legDistanceMeters: leg,
      cumulativeDistanceMeters: cumulative,
      etaMinutes,
    };
  });

  const last = orderedStops[orderedStops.length - 1];
  const hubLegMeters = Math.round(haversineMeters(last.latitude, last.longitude, hub.latitude, hub.longitude));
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
