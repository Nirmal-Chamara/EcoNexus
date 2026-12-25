import Ionicons from '@expo/vector-icons/Ionicons';
import VerificationEvidence, { type Evidence } from '../../components/common/VerificationEvidence';
/**
 * VerificationDetailScreen.tsx
 *
 * Admin screen: full detail view for a single verification request.
 *
 * Features:
 *  • Applicant profile card (avatar, name, email, requested role)
 *  • Organization details (name, registration number, document link)
 *  • Review note text area
 *  • APPROVE / REJECT action buttons with confirmation alerts
 *  • Loading state during submission
 *  • Optimistic status update in the card after processing
 *  • Auto-navigates back after successful action
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  ActivityIndicator,
  Linking,
  Platform,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { adminService } from '../../services/admin.service';
import type { VerificationRequest, VerificationStatus } from '../../services/admin.service';
import type { AdminVerificationsStackParamList } from '../../navigation/AdminStackNavigator';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import type { UserRole } from '../../types/user';
import { approvalBlocker } from '../../utils/verification';
import { partnerDetails } from '../../schemas/auth.schema';
import { mapApiError } from '../../utils/errorMapper';

// ─── Types ────────────────────────────────────────────────────────────────────

type NavProp = NativeStackNavigationProp<AdminVerificationsStackParamList, 'VerificationDetail'>;
type RoutePropType = RouteProp<AdminVerificationsStackParamList, 'VerificationDetail'>;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getStatusColor(status: VerificationStatus): string {
  switch (status) {
    case 'PENDING':
      return colors.warning;
    case 'APPROVED':
      return colors.success;
    case 'REJECTED':
      return colors.error;
    default:
      return colors.textMuted;
  }
}

function getStatusLabel(status: VerificationStatus): string {
  switch (status) {
    case 'PENDING':
      return 'Pending Review';
    case 'APPROVED':
      return 'Approved';
    case 'REJECTED':
      return 'Rejected';
    default:
      return status;
  }
}

function getRoleLabel(role: UserRole): string {
  switch (role) {
    case 'COLLECTOR':
      return 'Waste Collector';
    case 'RECYCLING_CENTER':
      return 'Recycling Center';
    default:
      return role;
  }
}

function getRoleColor(role: UserRole): string {
  switch (role) {
    case 'COLLECTOR':
      return colors.roleCollector;
    case 'RECYCLING_CENTER':
      return colors.roleCenter;
    default:
      return colors.textMuted;
  }
}

function getInitials(name: string): string {
  return name
    .trim()
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

// ─── InfoRow ─────────────────────────────────────────────────────────────────

function InfoRow({
  icon,
  label,
  value,
  valueColor,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  value: string;
  valueColor?: string;
}) {
  return (
    <View style={styles.infoRow}>
      <Ionicons name={icon} size={21} color="#047857" />
      <View style={styles.infoContent}>
        <Text style={styles.infoLabel}>{label}</Text>
        <Text style={[styles.infoValue, valueColor ? { color: valueColor } : undefined]}>
          {value}
        </Text>
      </View>
    </View>
  );
}

// ─── VerificationDetailScreen ─────────────────────────────────────────────────

export default function VerificationDetailScreen() {
  const { verification } = useRoute<RoutePropType>().params;
  return <VerificationReview key={verification.id} verification={verification} />;
}

function VerificationReview({ verification }: { verification: VerificationRequest }) {
  const navigation = useNavigation<NavProp>();
  const [decision, setDecision] = useState<VerificationStatus | null>(null);
  const item = decision ? { ...verification, status: decision } : verification;
  const [reviewNote, setReviewNote] = useState('');
  const [submitting, setSubmitting] = useState<'APPROVED' | 'REJECTED' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const navigationTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (navigationTimer.current) clearTimeout(navigationTimer.current);
    };
  }, []);

  const documentUrl = partnerDetails.shape.documentUrl.safeParse(item.document_url).data;
  const blocker = approvalBlocker(item);
  const isProcessed = item.status !== 'PENDING';

  // ── Process ────────────────────────────────────────────────────────────────
  const handleProcess = useCallback(
    (decision: 'APPROVED' | 'REJECTED') => {
      if (isProcessed || submitting || (decision === 'APPROVED' && blocker)) return;
      if (decision === 'REJECTED' && !reviewNote.trim()) {
        setError('Enter a reason before rejecting this verification.');
        return;
      }
      if (reviewNote.trim().length > 500) {
        setError('Review notes must be 500 characters or fewer.');
        return;
      }
      const verb = decision === 'APPROVED' ? 'approve' : 'reject';
      const style = decision === 'APPROVED' ? 'default' : 'destructive';

      const executeDecision = async () => {
        try {
          setSubmitting(decision);
          setError(null);
          const result = await adminService.processVerification(item.id, {
            evidence_version: item.evidence_version ?? undefined,
            status: decision,
            review_note: reviewNote.trim() || undefined,
          });
          // Update local state
          setDecision(decision);
          setSuccessMessage(
            decision === 'APPROVED'
              ? 'Approved. EcoNexus ID ' + (result.member_no ?? 'issued')
              : 'Verification rejected successfully.'
          );
          navigationTimer.current = setTimeout(() => navigation.goBack(), 3500);
        } catch (error: unknown) {
          setError(mapApiError(error, `Failed to ${verb} request.`));
        } finally {
          setSubmitting(null);
        }
      };

      if (Platform.OS === 'web') {
        const confirmMsg =
          decision === 'APPROVED'
            ? `Are you sure you want to approve this verification request?\n\nApproving will grant ${item.user_name} the ${getRoleLabel(item.requested_role)} role and activate their account.`
            : `Are you sure you want to reject this request?\n\nReason: "${reviewNote.trim()}"`;
        const confirmed = typeof window !== 'undefined' ? window.confirm(confirmMsg) : true;
        if (confirmed) {
          void executeDecision();
        }
        return;
      }

      Alert.alert(
        `${decision === 'APPROVED' ? 'Approve' : 'Reject'} Request`,
        decision === 'APPROVED'
          ? `Approving will grant ${item.user_name} the ${getRoleLabel(item.requested_role)} role and activate their account.`
          : `Rejecting will deny ${item.user_name}'s request. You can provide a reason in the review note.`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: decision === 'APPROVED' ? 'Approve' : 'Reject',
            style,
            onPress: executeDecision,
          },
        ]
      );
    },
    [item.id, item.user_name, item.requested_role, reviewNote, navigation, isProcessed, submitting, blocker]
  );

  const openDocument = useCallback(() => {
    if (documentUrl) {
      Linking.openURL(documentUrl).catch(() =>
        Alert.alert('Error', 'Could not open the document link.')
      );
    }
  }, [documentUrl]);

  // ─────────────────────────────────────────────────────────────────────────
  const statusColor = getStatusColor(item.status);
  const roleColor = getRoleColor(item.requested_role);
  const initials = getInitials(item.user_name);

  return (
    <View style={styles.screen}>
      {/* ── Back Bar ──────────────────────────────────────────────────────── */}
      <View style={styles.topBar}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
          testID="back-btn"
        >
          <Text style={styles.backArrow}>‹</Text>
          <Text style={styles.backLabel}>Queue</Text>
        </TouchableOpacity>

        {/* Current status pill */}
        <View
          style={[
            styles.statusPill,
            { backgroundColor: statusColor + '22', borderColor: statusColor },
          ]}
        >
          <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
          <Text style={[styles.statusPillText, { color: statusColor }]}>
            {getStatusLabel(item.status)}
          </Text>
        </View>
      </View>

      {successMessage ? (
        <View style={styles.successToast} accessible accessibilityLiveRegion="polite">
          <Text style={styles.successToastText}>{successMessage}</Text>
        </View>
      ) : null}

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* ── Applicant Card ───────────────────────────────────────────── */}
        <View style={styles.applicantCard}>
          <View style={[styles.avatarRing, { borderColor: roleColor }]}>
            <View style={[styles.avatar, { backgroundColor: roleColor + '22' }]}>
              <Text style={[styles.avatarInitials, { color: roleColor }]}>{initials}</Text>
            </View>
          </View>

          <Text style={styles.applicantName}>{item.user_name}</Text>
          <Text style={styles.applicantEmail}>{item.user_email}</Text>

          {/* Requested Role pill */}
          <View
            style={[styles.rolePill, { backgroundColor: roleColor + '22', borderColor: roleColor }]}
          >
            <Text style={[styles.rolePillText, { color: roleColor }]}>
              Requesting: {getRoleLabel(item.requested_role)}
            </Text>
          </View>

          <Text style={styles.submittedDate}>📅 Submitted {formatDate(item.created_at)}</Text>
        </View>

        {/* ── Organization Details ─────────────────────────────────────── */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Organization Details</Text>
          <View style={styles.infoCard}>
            {item.organization_name && (
              <InfoRow
                icon="business-outline"
                label="Organization Name"
                value={item.organization_name}
              />
            )}
            {item.member_no && (
              <>
                <View style={styles.divider} />
                <InfoRow
                  icon="id-card-outline"
                  label="Registration Number"
                  value={item.member_no}
                />
              </>
            )}
            {item.registration_no && (
              <>
                <View style={styles.divider} />
                <InfoRow
                  icon="document-text-outline"
                  label="Official permit or certificate"
                  value={item.registration_no}
                />
              </>
            )}
            <View style={styles.divider} />
            <InfoRow icon="finger-print-outline" label="Request ID" value={item.id} />
          </View>
        </View>

        {/* ── Document ─────────────────────────────────────────────────── */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Supporting Document</Text>
          {documentUrl ? (
            <TouchableOpacity
              style={styles.docBtn}
              onPress={openDocument}
              activeOpacity={0.75}
              testID="open-document-btn"
            >
              <Text style={styles.docIcon}>📄</Text>
              <View style={styles.docContent}>
                <Text style={styles.docTitle}>View Document</Text>
                <Text style={styles.docUrl} numberOfLines={1}>
                  {item.document_url}
                </Text>
              </View>
              <Text style={styles.docChevron}>›</Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.noDocBanner}>
              <Text style={styles.noDocText}>No valid HTTPS document link was submitted.</Text>
            </View>
            <Text style={styles.docChevron}>›</Text>
          </TouchableOpacity>
        )}
        {!ready && !isProcessed && (
          <Text style={styles.noDocText}>
            This application is missing required registration details or documents.
          </Text>
        )}

        {/* ── Error Banner ─────────────────────────────────────────────── */}
        {error ? (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText}>⚠️ {error}</Text>
          </View>
        ) : null}

        {/* ── Review Note ──────────────────────────────────────────────── */}
        {!isProcessed && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Review Note (required for rejection)</Text>
            <Text style={styles.sectionHint}>
              A reason is required to reject a verification. Notes are recorded in the audit log.
            </Text>
            <TextInput
              style={styles.noteInput}
              value={reviewNote}
              onChangeText={setReviewNote}
              placeholder="Add a review note…"
              placeholderTextColor={colors.textMuted}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
              autoCapitalize="sentences"
              testID="review-note-input"
            />
          </View>
        )}

        {/* ── Actions ──────────────────────────────────────────────────── */}
        {!isProcessed ? (
          <View style={styles.actionsSection}>
            {blocker && <Text style={styles.noDocText}>{blocker}</Text>}
            <TouchableOpacity
              style={[styles.approveBtn, submitting || !!blocker ? styles.btnDisabled : undefined]}
              onPress={() => handleProcess('APPROVED')}
              disabled={!!submitting || !!blocker}
              activeOpacity={0.8}
              testID="approve-btn"
            >
              {submitting === 'APPROVED' ? (
                <ActivityIndicator color={colors.textInverse} size="small" />
              ) : (
                <>
                  <Ionicons name="checkmark-circle-outline" size={23} color="#FFFFFF" />
                  <Text style={styles.approveBtnText}>Approve Request</Text>
                </>
              )}
            </TouchableOpacity>

            {/* Reject */}
            <TouchableOpacity
              style={[styles.rejectBtn, submitting || !proof ? styles.btnDisabled : undefined]}
              onPress={() => handleProcess('REJECTED')}
              disabled={!!submitting || !proof}
              activeOpacity={0.8}
              testID="reject-btn"
            >
              {submitting === 'REJECTED' ? (
                <ActivityIndicator color={colors.error} size="small" />
              ) : (
                <>
                  <Ionicons name="close-circle-outline" size={23} color="#DC2626" />
                  <Text style={styles.rejectBtnText}>Reject Request</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        ) : (
          // Already processed — show outcome banner
          <View
            style={[
              styles.outcomeBanner,
              { backgroundColor: statusColor + '11', borderColor: statusColor + '44' },
            ]}
          >
            <Ionicons
              name={item.status === 'APPROVED' ? 'checkmark-circle' : 'close-circle'}
              size={28}
              color={statusColor}
            />
            <View style={styles.outcomeContent}>
              <Text style={[styles.outcomeTitle, { color: statusColor }]}>
                {item.status === 'APPROVED' ? 'Request Approved' : 'Request Rejected'}
              </Text>
              <Text style={styles.outcomeText}>
                This verification request has already been processed and cannot be changed.
              </Text>
            </View>
          </View>
        )}

        <Text style={styles.footer}>EcoNexus Admin · Verification ID: {item.id.slice(0, 8)}…</Text>
      </ScrollView>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F1FAF6' },
  scroll: { flex: 1 },
  scrollContent: { paddingBottom: 48 },

  // Top bar
  topBar: {
    paddingTop: 48,
    paddingHorizontal: 16,
    paddingBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  backArrow: { fontSize: 26, color: '#059669', lineHeight: 30, marginRight: 2 },
  backLabel: { fontSize: 14, fontWeight: '700', color: '#059669' },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    borderWidth: 1,
  },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusPillText: { fontSize: 11, fontWeight: '700' },
  successToast: {
    marginHorizontal: 16,
    marginBottom: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#A7F3D0',
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  successToastText: { fontSize: 12, fontWeight: '600', color: '#15803D', textAlign: 'center' },

  // Applicant card
  applicantCard: {
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 20,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    paddingVertical: 24,
    paddingHorizontal: 20,
    shadowColor: '#000000',
    shadowOpacity: 0.04,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  avatarRing: {
    width: 88,
    height: 88,
    borderRadius: 44,
    borderWidth: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  avatar: {
    width: 76,
    height: 76,
    borderRadius: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: { fontSize: 28, fontWeight: '700' },
  applicantName: { fontSize: 20, fontWeight: '800', color: '#0F172A', marginBottom: 4 },
  applicantEmail: { fontSize: 13, color: '#64748B', marginBottom: 14 },
  rolePill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    marginBottom: 12,
  },
  rolePillText: { fontSize: 12, fontWeight: '700' },
  submittedDate: { fontSize: 11, color: '#64748B' },

  // Sections
  section: { marginHorizontal: 16, marginBottom: 20 },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 8,
    marginLeft: 4,
  },
  sectionHint: { fontSize: 11, color: '#64748B', marginBottom: 12, marginLeft: 4 },

  // Info Card
  infoCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOpacity: 0.03,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    gap: 12,
  },
  infoIcon: { fontSize: 18, width: 24, textAlign: 'center' },
  infoContent: { flex: 1 },
  infoLabel: { fontSize: 11, color: '#64748B', marginBottom: 2, fontWeight: '500' },
  infoValue: { fontSize: 14, fontWeight: '600', color: '#0F172A' },
  divider: { height: 1, backgroundColor: '#E2E8F0', marginLeft: 52 },

  // Document
  docBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingVertical: 14,
    paddingHorizontal: 16,
    gap: 12,
  },
  docIcon: { fontSize: 22 },
  docContent: { flex: 1, minWidth: 0 },
  docTitle: { fontSize: 13, fontWeight: '700', color: '#059669' },
  docUrl: { fontSize: 11, color: '#64748B', marginTop: 2 },
  docChevron: { fontSize: 20, color: '#059669', lineHeight: 24 },
  noDocBanner: {
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 12,
    padding: 14,
  },
  noDocText: { fontSize: 12, fontWeight: '600', color: '#B45309' },

  // Error
  errorBanner: {
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FECACA',
    marginHorizontal: 16,
    marginBottom: 16,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  errorText: { fontSize: 12, color: '#DC2626' },

  // Review Note
  noteInput: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 12,
    fontSize: 13,
    color: '#0F172A',
    minHeight: 100,
  },

  // Actions
  actionsSection: { marginHorizontal: 16, marginBottom: 20, gap: 10 },
  approveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#059669',
    borderRadius: 14,
    height: 52,
    gap: 10,
  },
  approveBtnIcon: { fontSize: 20 },
  approveBtnText: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },
  rejectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 14,
    height: 52,
    gap: 10,
  },
  rejectBtnIcon: { fontSize: 20 },
  rejectBtnText: { fontSize: 14, fontWeight: '700', color: '#DC2626' },
  btnDisabled: { opacity: 0.5 },

  // Outcome Banner
  outcomeBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginHorizontal: 16,
    marginBottom: 20,
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    backgroundColor: '#FFFFFF',
  },
  outcomeEmoji: { fontSize: 28 },
  outcomeContent: { flex: 1 },
  outcomeTitle: { fontSize: 16, fontWeight: '700', marginBottom: 4 },
  outcomeText: { fontSize: 12, color: '#64748B' },

  // Footer
  footer: {
    fontSize: 11,
    color: '#94A3B8',
    textAlign: 'center',
    marginTop: 8,
    paddingHorizontal: 16,
  },
});
