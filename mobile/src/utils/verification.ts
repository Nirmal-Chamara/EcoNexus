import { partnerDetails } from '../schemas/auth.schema';
import type { PriorityVerificationItem } from '../services/admin.service';
import type { VerificationRequest } from '../types/verification';

export function dashboardRequest(item: PriorityVerificationItem): VerificationRequest {
  return {
    id: item.id,
    user_id: item.user_id,
    user_name: item.name,
    user_email: item.email,
    requested_role: item.requestedRole,
    organization_name: item.organizationName,
    registration_no: item.registrationNo,
    document_url: item.documentUrl,
    emailVerified: item.emailVerified,
    status: item.status,
    created_at: item.createdAt,
  };
}

export function approvalBlocker(item: VerificationRequest): string | null {
  const fields = partnerDetails.shape;
  if (!fields.organizationName.safeParse(item.organization_name).success) return 'Organization name required';
  if (!fields.registrationNo.safeParse(item.registration_no).success) return 'Registration number required';
  if (!fields.documentUrl.safeParse(item.document_url).success) return 'Document link required';
  if (!item.emailVerified) return 'Email verification pending';
  return null;
}
