export type PickupStatus =
  | 'PENDING'
  | 'ACCEPTED'
  | 'IN_TRANSIT'
  | 'COMPLETED'
  | 'CANCELLED';

export interface CollectorProfile {
  user_id: string;
  vehicle_type: string | null;
  vehicle_capacity: number | null;
  is_available: boolean;
  rating: number;
  completed_pickups: number;
  service_area_radius_km?: number;
  primary_zone?: string;
  sub_zones?: string[];
  accepted_waste_streams?: string[];
  operating_days?: string[];
  shift_start?: string;
  shift_end?: string;
  created_at?: string;
  updated_at?: string;
  latitude: number | null;
  longitude: number | null;
  name?: string;
  email?: string;
  phone?: string;
}

export interface UpdateCollectorProfileDto {
  vehicleType?: string;
  vehicleCapacity?: number;
  serviceAreaRadiusKm?: number;
  primaryZone?: string;
  subZones?: string[];
  acceptedWasteStreams?: string[];
  operatingDays?: string[];
  shiftStart?: string;
  shiftEnd?: string;
  isAvailable?: boolean;
}

export interface CollectorStats {
  completed_count: number;
  total_weight_kg: number;
  total_payout: number;
  total_points: number;
  active_count: number;
}

export interface UpdateLocationDto {
  latitude: number;
  longitude: number;
}

export interface PickupRequest {
  items?:{title:string;quantity:number;unit:string;description?:string;clean:boolean;sorted:boolean}[];
  delivery_center_id?: string | null;
  id: string;
  user_id: string;
  address_text: string;
  waste_type: string;
  estimated_weight: number | null;
  actual_weight?: number | null;
  payout_amount?: number | null;
  points_awarded?: number | null;
  verified_at?: string | null;
  images: string[] | null;
  status: PickupStatus;
  notes: string | null;
  scheduled_time: string | null;
  created_at: string;
  updated_at?: string;
  latitude: number;
  longitude: number;
  distance_meters?: number;
  // Allocation/User details when joined
  allocation_id?: string;
  assigned_at?: string;
  completed_at?: string | null;
  user_name?: string;
  user_phone?: string;
  user_email?: string;
  allocation?: {
    id: string;
    pickup_request_id: string;
    collector_id: string;
    assigned_at: string;
    status: string;
    completed_at?: string | null;
    collector_name?: string;
    collector_email?: string;
    collector_phone?: string;
  } | null;
}

export interface CreatePickupDto {
  latitude: number;
  longitude: number;
  address: string;
  wasteType: string;
  estimatedWeight?: number;
  notes?: string;
  images?: string[];
  scheduledTime?: string;
}

export interface OptimizedRouteStop {
  id: string;
  latitude: number;
  longitude: number;
  addressText?: string;
  wasteType?: string;
  estimatedWeight?: number;
  status?: string;
  stopOrder: number;
  legDistanceMeters: number;
  cumulativeDistanceMeters: number;
  etaMinutes: number;
}

export interface OptimizedRoutePlan {
  start: { latitude: number; longitude: number };
  destinationHub: { name: string; latitude: number; longitude: number };
  orderedStops: OptimizedRouteStop[];
  totalStops: number;
  totalDistanceMeters: number;
  totalDistanceKm: number;
  hubLegMeters: number;
  estimatedTotalMinutes: number;
  naiveDistanceMeters: number;
  distanceSavedMeters: number;
  distanceSavedKm: number;
}
