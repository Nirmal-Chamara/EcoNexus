import { apiClient } from './api';
import { collectorService } from './collector.service';
import { recyclingService } from './recycling.service';
import type { PickupRequest } from '../types/collector';

export interface DashboardNotice {
  id: string;
  kind: 'pickup' | 'verification' | 'intake';
  title: string;
  detail: string;
  time?: string;
}

type Pickup = Pick<
  PickupRequest,
  'id' | 'status' | 'waste_type' | 'updated_at' | 'assigned_at' | 'completed_at' | 'created_at'
>;

const pickupTitles: Record<Pickup['status'], string> = {
  PENDING: 'Pickup requested',
  ACCEPTED: 'Pickup accepted',
  IN_TRANSIT: 'Pickup in transit',
  CANCELLED: 'Pickup cancelled',
  COMPLETED: 'Pickup completed',
};

function pickupUpdates(rows: Pickup[]): DashboardNotice[] {
  return rows
    .map((item) => ({
      id: item.id,
      kind: 'pickup' as const,
      title: pickupTitles[item.status] ?? 'Pickup updated',
      detail: item.waste_type,
      time: item.updated_at ?? item.completed_at ?? item.assigned_at ?? item.created_at,
    }))
    .sort((a, b) => Date.parse(b.time) - Date.parse(a.time));
}

// Show the latest state of each record from the signed-in account's own dashboard.
export async function householdUpdates() {
  const response = await apiClient.get<{ data: { requests: Pickup[] } }>('/community/home');
  return pickupUpdates(response.data.data.requests);
}

export async function collectorUpdates() {
  return pickupUpdates(await collectorService.getAssignedPickups());
}

export async function facilityUpdates(): Promise<DashboardNotice[]> {
  const { profile, recent_intake } = await recyclingService.getDashboard();
  const updates: DashboardNotice[] = [];
  if (profile.verification_status) {
    updates.push({
      id: 'verification',
      kind: 'verification',
      title: 'Facility verification ' + profile.verification_status.toLowerCase(),
      detail: 'View verification details',
    });
  }
  for (const item of recent_intake) {
    updates.push({
      id: item.id,
      kind: 'intake',
      title: 'Intake ' + item.status.toLowerCase(),
      detail: item.category_name + ' (' + item.quantity_kg + ' kg)',
      time: item.updated_at ?? item.received_at,
    });
  }
  return updates;
}
