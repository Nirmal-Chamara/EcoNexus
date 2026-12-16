import { CollectorModel, UpdateCollectorProfileDto } from '../models/collector.model';
import { AppError } from '../utils/AppError';
import { emitCollectorLocation } from '../sockets/pickup.socket';

export class CollectorService {
  /**
   * Update collector's GPS coordinates
   */
  static async updateLocation(collectorId: string, lat: number, lng: number) {
    const profile = await CollectorModel.updateLocation(collectorId, lat, lng);

    // Emit live location update to customers tracking this collector
    try {
      emitCollectorLocation(collectorId, { latitude: lat, longitude: lng });
    } catch {
      // Non-blocking
    }

    return profile;
  }

  /**
   * Update collector profile details (vehicle, capacity, availability)
   */
  static async updateProfile(collectorId: string, data: UpdateCollectorProfileDto) {
    return await CollectorModel.updateProfile(collectorId, data);
  }

  /**
   * Fetch collector profile information
   */
  static async getProfile(collectorId: string) {
    const profile = await CollectorModel.getProfile(collectorId);
    if (!profile) {
      // Return a default profile skeleton if not yet populated
      return {
        user_id: collectorId,
        vehicle_type: null,
        vehicle_capacity: null,
        is_available: false,
        rating: 0,
        completed_pickups: 0,
        service_area_radius_km: 8.5,
        primary_zone: 'Ratnapura Central & East',
        sub_zones: ['Kuruwita North', 'Kahawatta Road Corridor'],
        accepted_waste_streams: ['plastic', 'paper', 'metal', 'ewaste'],
        operating_days: ['MON', 'TUE', 'WED', 'THU', 'FRI'],
        shift_start: '08:00 AM',
        shift_end: '05:30 PM',
      };
    }
    return profile;
  }

  /**
   * Get all pickups assigned to this collector
   */
  static async getAssignedPickups(collectorId: string) {
    return await CollectorModel.getAssignedPickups(collectorId);
  }

  /**
   * Get collector summary performance stats
   */
  static async getStats(collectorId: string) {
    return await CollectorModel.getStats(collectorId);
  }
}
