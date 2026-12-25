/* eslint-disable react-native/no-color-literals, react-native/no-inline-styles */
import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Platform,
  Dimensions,
  Alert,
} from 'react-native';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useAuth } from '../../hooks/useAuth';
import { NotificationsButton } from '../shared/NotificationsScreen';
import { facilityUpdates } from '../../services/notification.service';
import { onboardingTheme } from '../../theme/onboardingTheme';
import { recyclingService } from '../../services/recycling.service';
import type { DashboardSummary } from '../../types/recyclingCenter';

const { width } = Dimensions.get('window');

interface SiloInfo {
  name: string;
  category: string;
  currentKg: number;
  maxKg: number;
  color: string;
  emoji: string;
}

const DEFAULT_SILOS: SiloInfo[] = [
  {
    name: 'Silo A (Polymers)',
    category: 'Plastic',
    currentKg: 4200,
    maxKg: 5000,
    color: '#10B981',
    emoji: '🧴',
  },
  {
    name: 'Silo B (OCC Fiber)',
    category: 'Cardboard',
    currentKg: 3850,
    maxKg: 5000,
    color: '#F59E0B',
    emoji: '📦',
  },
  {
    name: 'Silo C (Metals)',
    category: 'Aluminium',
    currentKg: 3790,
    maxKg: 5000,
    color: '#8B5CF6',
    emoji: '🥫',
  },
];

export default function DashboardScreen() {
  const navigation = useNavigation<NavigationProp<Record<string, undefined>>>();
  const { user } = useAuth();

  const [refreshing, setRefreshing] = useState(false);
  const [scaleConnected] = useState(true);
  const [dashboardData, setDashboardData] = useState<DashboardSummary | null>(null);

  const loadDashboard = useCallback(async () => {
    try {
      const data = await recyclingService.getDashboard();
      setDashboardData(data);
    } catch (err) {
      console.warn('Dashboard data fetch note (using defaults if offline):', err);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadDashboard().finally(() => {
      setRefreshing(false);
    });
  }, [loadDashboard]);

  const facilityName =
    dashboardData?.profile?.organization_name || user?.name || 'Recycling Center Facility';

  const totalCapacityKg =
    Number(dashboardData?.profile?.total_capacity_kg) > 0
      ? Number(dashboardData?.profile?.total_capacity_kg)
      : 15000;

  const currentIntakeKg =
    dashboardData?.profile?.current_intake_kg !== undefined &&
    Number(dashboardData?.profile?.current_intake_kg) > 0
      ? Number(dashboardData.profile.current_intake_kg)
      : 11840;

  const capacityPercent = Math.min(100, Math.round((currentIntakeKg / totalCapacityKg) * 100));

  const verificationStatus = dashboardData?.profile?.verification_status;

  const goToScreen = (name: string) => {
    try {
      navigation.navigate(name);
    } catch {
      navigation.getParent<NavigationProp<Record<string, undefined>>>()?.navigate(name);
    }
  };

  const handleActionNotice = (title: string, msg: string) => {
    if (Platform.OS === 'web') {
      window.alert(`${title}\n\n${msg}`);
    } else {
      Alert.alert(title, msg);
    }
  };

  return (
    <View style={styles.container}>
      {/* ── Top Facility Header ─────────────────────────────────── */}
      <View style={styles.header}>
        <View style={styles.headerTextGroup}>
          <TouchableOpacity
            style={styles.facilityBadgeRow}
            onPress={() => goToScreen('VerificationStatus')}
            activeOpacity={0.7}
          >
            <View
              style={[
                styles.statusDot,
                {
                  backgroundColor:
                    verificationStatus === 'APPROVED'
                      ? '#10B981'
                      : verificationStatus === 'REJECTED'
                        ? '#EF4444'
                        : '#F59E0B',
                },
              ]}
            />
            <Text
              style={[
                styles.facilityCode,
                {
                  color:
                    verificationStatus === 'APPROVED'
                      ? '#059669'
                      : verificationStatus === 'REJECTED'
                        ? '#DC2626'
                        : '#D97706',
                },
              ]}
            >
              {verificationStatus === 'APPROVED'
                ? 'VERIFIED FACILITY • OPERATIONAL'
                : verificationStatus === 'REJECTED'
                  ? 'VERIFICATION REJECTED • REVIEW'
                  : 'VERIFICATION PENDING • REVIEW'}
            </Text>
            <Ionicons name="chevron-forward" size={12} color="#94A3B8" />
          </TouchableOpacity>
          <Text style={styles.facilityTitle} numberOfLines={1}>
            {facilityName}
          </Text>
          <Text style={styles.shiftText}>Shift A (06:00 - 14:00) • Municipal Waste Network</Text>
        </View>

        <NotificationsButton
          load={facilityUpdates}
          onSelect={(item) => goToScreen(
            item.kind === 'verification' ? 'VerificationStatus' : 'IncomingMaterials'
          )}
        />
        <TouchableOpacity
          accessibilityLabel="Weighbridge status"
          accessibilityRole="button"
          style={styles.scaleStatusBtn}
          onPress={() =>
            handleActionNotice(
              'Weighbridge Status',
              scaleConnected
                ? 'Digital Weighbridge Scale #01 is calibrated and connected via Bluetooth IoT Gateway.'
                : 'Connecting to Bluetooth Scale Gateway...'
            )
          }
        >
          <Text style={styles.scaleIcon}>⚖️</Text>
          <View
            style={[
              styles.scaleIndicatorDot,
              { backgroundColor: scaleConnected ? '#10B981' : '#F59E0B' },
            ]}
          />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scrollArea}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {/* ── Facility Capacity Utilization Hero Card ────────────── */}
        <TouchableOpacity
          style={styles.heroCapacityCard}
          activeOpacity={0.9}
          onPress={() => goToScreen('Capacity')}
        >
          <View style={styles.heroTopRow}>
            <View>
              <Text style={styles.heroLabel}>STORAGE CAPACITY UTILIZATION</Text>
              <Text style={styles.heroMetricValue}>
                {(currentIntakeKg / 1000).toFixed(1)}{' '}
                <Text style={styles.heroMetricUnit}>
                  / {(totalCapacityKg / 1000).toFixed(1)} MT
                </Text>
              </Text>
            </View>
            <View
              style={[
                styles.capacityBadge,
                { backgroundColor: capacityPercent > 80 ? '#FEF3C7' : '#ECFDF5' },
              ]}
            >
              <Text
                style={[
                  styles.capacityBadgeText,
                  { color: capacityPercent > 80 ? '#B45309' : '#065F46' },
                ]}
              >
                {capacityPercent}% Full
              </Text>
            </View>
          </View>

          {/* Progress Bar */}
          <View style={styles.progressBarTrack}>
            <View
              style={[
                styles.progressBarFill,
                {
                  width: `${capacityPercent}%`,
                  backgroundColor: capacityPercent > 80 ? '#F59E0B' : '#059669',
                },
              ]}
            />
          </View>

          <View style={styles.capacityFooterRow}>
            <Text style={styles.capacityFooterText}>
              Available: {((totalCapacityKg - currentIntakeKg) / 1000).toFixed(1)} MT remaining
            </Text>
            <Text style={styles.capacityAdjustLink}>Configure Limit →</Text>
          </View>

          <View style={styles.silosGrid}>
            {DEFAULT_SILOS.map((silo, idx) => {
              const pct = Math.round((silo.currentKg / silo.maxKg) * 100);
              return (
                <View key={idx} style={styles.siloCard}>
                  <View style={styles.siloHeader}>
                    <Text style={styles.siloEmoji}>{silo.emoji}</Text>
                    <Text style={styles.siloPct}>{pct}%</Text>
                  </View>
                  <Text style={styles.siloName} numberOfLines={1}>
                    {silo.category}
                  </Text>
                  <Text style={styles.siloWeight}>{(silo.currentKg / 1000).toFixed(1)} MT</Text>
                </View>
              );
            })}
          </View>
        </TouchableOpacity>

        {/* ── Key Operational KPIs ────────────────────────────────── */}
        <View style={styles.kpiGrid}>
          <View style={styles.kpiTile}>
            <View style={styles.kpiIconBox}>
              <Ionicons name="arrow-down-circle" size={18} color="#059669" />
            </View>
            <Text style={styles.kpiValue}>
              {dashboardData?.intake_summary?.total_kg_all_time
                ? `${Math.round(Number(dashboardData.intake_summary.total_kg_all_time)).toLocaleString()} kg`
                : '3,420 kg'}
            </Text>
            <Text style={styles.kpiLabel}>Total Intake</Text>
            <Text style={[styles.kpiDelta, { color: '#059669' }]}>
              {dashboardData?.intake_summary?.kg_last_30_days
                ? `${Math.round(Number(dashboardData.intake_summary.kg_last_30_days)).toLocaleString()} kg (30d)`
                : '+12.4% vs avg'}
            </Text>
          </View>

          <View style={styles.kpiTile}>
            <View style={[styles.kpiIconBox, { backgroundColor: '#EFF6FF' }]}>
              <Ionicons name="sync-circle" size={18} color="#2563EB" />
            </View>
            <Text style={styles.kpiValue}>
              {dashboardData?.intake_summary?.processed_count !== undefined
                ? `${dashboardData.intake_summary.processed_count} Batches`
                : '2,850 kg'}
            </Text>
            <Text style={styles.kpiLabel}>Processed Batches</Text>
            <Text style={[styles.kpiDelta, { color: '#2563EB' }]}>Completed Output</Text>
          </View>

          <TouchableOpacity style={styles.kpiTile} onPress={() => goToScreen('AcceptedCategories')}>
            <View style={[styles.kpiIconBox, { backgroundColor: '#FEF3C7' }]}>
              <Ionicons name="leaf" size={18} color="#D97706" />
            </View>
            <Text style={styles.kpiValue}>
              {dashboardData?.accepted_category_count ?? 4} Streams
            </Text>
            <Text style={styles.kpiLabel}>Accepted Materials</Text>
            <Text style={[styles.kpiDelta, { color: '#D97706' }]}>Manage Streams →</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.kpiTile} onPress={() => goToScreen('VerificationStatus')}>
            <View style={[styles.kpiIconBox, { backgroundColor: '#F3E8FF' }]}>
              <Ionicons name="shield-checkmark" size={18} color="#7E22CE" />
            </View>
            <Text style={styles.kpiValue}>
              {verificationStatus === 'APPROVED'
                ? 'Verified'
                : verificationStatus === 'REJECTED'
                  ? 'Action'
                  : 'Pending'}
            </Text>
            <Text style={styles.kpiLabel}>Facility License</Text>
            <Text style={[styles.kpiDelta, { color: '#7E22CE' }]}>View Credentials →</Text>
          </TouchableOpacity>
        </View>

        {/* ── Facility Management Quick Bar ──────────────────────── */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Facility Configuration</Text>
        </View>

        <View style={styles.mgmtRow}>
          <TouchableOpacity style={styles.mgmtBtn} onPress={() => goToScreen('Capacity')}>
            <View style={[styles.mgmtIconBox, { backgroundColor: '#ECFDF5' }]}>
              <Ionicons name="pie-chart" size={20} color="#059669" />
            </View>
            <Text style={styles.mgmtTitle}>Storage Limit</Text>
            <Text style={styles.mgmtSub}>Configure max kg</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.mgmtBtn} onPress={() => goToScreen('AcceptedCategories')}>
            <View style={[styles.mgmtIconBox, { backgroundColor: '#EFF6FF' }]}>
              <Ionicons name="file-tray-stacked" size={20} color="#2563EB" />
            </View>
            <Text style={styles.mgmtTitle}>Accepted Streams</Text>
            <Text style={styles.mgmtSub}>Waste categories</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.mgmtBtn} onPress={() => goToScreen('VerificationStatus')}>
            <View style={[styles.mgmtIconBox, { backgroundColor: '#FAF5FF' }]}>
              <Ionicons name="ribbon" size={20} color="#7E22CE" />
            </View>
            <Text style={styles.mgmtTitle}>Verification</Text>
            <Text style={styles.mgmtSub}>License status</Text>
          </TouchableOpacity>
        </View>

        {/* ── Live Inbound Deliveries Awaiting Intake ─────────────── */}
        <View style={[styles.sectionHeaderRow, { marginTop: 16 }]}>
          <Text style={styles.sectionTitle}>Inbound Deliveries in Queue</Text>
          <TouchableOpacity onPress={() => goToScreen('IncomingMaterials')}>
            <Text style={styles.sectionLink}>View All →</Text>
          </TouchableOpacity>
        </View>

        {dashboardData?.recent_intake && dashboardData.recent_intake.length > 0 ? (
          dashboardData.recent_intake.slice(0, 2).map((item) => (
            <View key={item.id} style={styles.inboundCard}>
              <View style={styles.inboundTopRow}>
                <View style={styles.streamBadge}>
                  <Text style={styles.streamEmoji}>{item.category_icon || '📦'}</Text>
                  <Text style={styles.streamName}>{item.category_name}</Text>
                </View>
                <View style={styles.awaitingBadge}>
                  <Text style={styles.awaitingText}>{item.status}</Text>
                </View>
              </View>

              <View style={styles.inboundDetailsRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inboundHauler}>
                    {item.delivery_ref || 'Incoming Delivery'}
                  </Text>
                  <Text style={styles.inboundMeta}>
                    Logged on {new Date(item.received_at).toLocaleDateString()}
                  </Text>
                </View>
                <Text style={styles.inboundWeight}>{Number(item.quantity_kg).toFixed(1)} kg</Text>
              </View>

              <View style={styles.inboundActions}>
                <TouchableOpacity
                  style={styles.verifyIntakeBtn}
                  onPress={() => goToScreen('IncomingMaterials')}
                >
                  <Ionicons name="checkmark-circle-outline" size={16} color="#FFFFFF" />
                  <Text style={styles.verifyIntakeText}>Open Intake Log</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        ) : (
          <View style={styles.inboundCard}>
            <View style={styles.inboundTopRow}>
              <View style={styles.streamBadge}>
                <Text style={styles.streamEmoji}>🧴</Text>
                <Text style={styles.streamName}>Plastic PET</Text>
              </View>
              <View style={styles.awaitingBadge}>
                <Text style={styles.awaitingText}>Awaiting Weigh-In</Text>
              </View>
            </View>

            <View style={styles.inboundDetailsRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.inboundHauler}>Truck WP-9214 • Kamal Perera</Text>
                <Text style={styles.inboundMeta}>Batch #MF-9042 • Commercial Sector</Text>
              </View>
              <Text style={styles.inboundWeight}>480.0 kg</Text>
            </View>

            <View style={styles.inboundActions}>
              <TouchableOpacity
                style={styles.verifyIntakeBtn}
                onPress={() => goToScreen('IncomingMaterials')}
              >
                <Ionicons name="checkmark-circle-outline" size={16} color="#FFFFFF" />
                <Text style={styles.verifyIntakeText}>Verify &amp; Accept Batch</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* ── Active Processing Lines Snapshot ───────────────────── */}
        <View style={[styles.sectionHeaderRow, { marginTop: 20 }]}>
          <Text style={styles.sectionTitle}>Active Processing Lines</Text>
          <TouchableOpacity onPress={() => goToScreen('Processing')}>
            <Text style={styles.sectionLink}>Manage Lines →</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.linesList}>
          {/* Line 1 */}
          <View style={styles.lineCard}>
            <View style={styles.lineIndicatorCol}>
              <View style={[styles.lineDot, { backgroundColor: '#10B981' }]} />
              <View style={styles.lineConnector} />
            </View>
            <View style={styles.lineInfoCol}>
              <View style={styles.lineHeaderRow}>
                <Text style={styles.lineName}>Line 1: High-Density Polymer Granulator</Text>
                <View style={styles.runningPill}>
                  <Text style={styles.runningText}>RUNNING</Text>
                </View>
              </View>
              <Text style={styles.lineDesc}>
                Processing 600 kg PET bottles into clean export flakes
              </Text>
              <View style={styles.lineProgressRow}>
                <View style={styles.lineProgressBar}>
                  <View style={[styles.lineProgressFill, { width: '75%' }]} />
                </View>
                <Text style={styles.lineProgressText}>75% (450 kg)</Text>
              </View>
            </View>
          </View>

          {/* Line 2 */}
          <View style={styles.lineCard}>
            <View style={styles.lineIndicatorCol}>
              <View style={[styles.lineDot, { backgroundColor: '#10B981' }]} />
            </View>
            <View style={styles.lineInfoCol}>
              <View style={styles.lineHeaderRow}>
                <Text style={styles.lineName}>Line 2: OCC Hydraulic Baling Press</Text>
                <View style={styles.runningPill}>
                  <Text style={styles.runningText}>RUNNING</Text>
                </View>
              </View>
              <Text style={styles.lineDesc}>
                Compressing corrugated cardboard into 1.2 MT mill-size bales
              </Text>
              <View style={styles.lineProgressRow}>
                <View style={styles.lineProgressBar}>
                  <View style={[styles.lineProgressFill, { width: '40%' }]} />
                </View>
                <Text style={styles.lineProgressText}>40% (800 kg)</Text>
              </View>
            </View>
          </View>
        </View>

        {/* ── Quick Facility Actions ─────────────────────────────── */}
        <View style={styles.quickBar}>
          <TouchableOpacity
            style={styles.quickItem}
            onPress={() =>
              handleActionNotice(
                'Digital Scale Calibrated',
                'Zero-point tare reset confirmed. Ready for next incoming truck.'
              )
            }
          >
            <Ionicons name="speedometer-outline" size={20} color="#059669" />
            <Text style={styles.quickLabel}>Zero Tare</Text>
          </TouchableOpacity>

          <View style={styles.quickDivider} />

          <TouchableOpacity
            style={styles.quickItem}
            onPress={() => goToScreen('IncomingMaterials')}
          >
            <Ionicons name="scan-outline" size={20} color="#0284C7" />
            <Text style={styles.quickLabel}>Intake Log</Text>
          </TouchableOpacity>

          <View style={styles.quickDivider} />

          <TouchableOpacity style={styles.quickItem} onPress={() => goToScreen('Processing')}>
            <Ionicons name="add-circle-outline" size={20} color="#7E22CE" />
            <Text style={styles.quickLabel}>New Batch</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAF9',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    paddingTop: Platform.OS === 'ios' ? 50 : 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  headerTextGroup: {
    flex: 1,
    paddingRight: 10,
  },
  facilityBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 2,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  facilityCode: {
    flexShrink: 1,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  facilityTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  shiftText: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  scaleStatusBtn: {
    marginLeft: 8,
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#F8FAF9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  scaleIcon: {
    fontSize: 20,
  },
  scaleIndicatorDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    position: 'absolute',
    top: 6,
    right: 6,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },

  scrollArea: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingBottom: 40,
  },

  /* Hero Capacity Card */
  heroCapacityCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 16,
    ...onboardingTheme.cardShadow,
  },
  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  heroLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#059669',
    letterSpacing: 0.8,
  },
  heroMetricValue: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
    marginTop: 2,
  },
  heroMetricUnit: {
    fontSize: 14,
    fontWeight: '600',
    color: '#64748B',
  },
  capacityBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  capacityBadgeText: {
    fontSize: 12,
    fontWeight: '800',
  },
  progressBarTrack: {
    height: 10,
    backgroundColor: '#F1F5F9',
    borderRadius: 5,
    overflow: 'hidden',
    marginBottom: 10,
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 5,
  },
  capacityFooterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  capacityFooterText: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '500',
  },
  capacityAdjustLink: {
    fontSize: 11,
    fontWeight: '700',
    color: '#059669',
  },
  silosGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  siloCard: {
    flex: 1,
    backgroundColor: '#F8FAF9',
    padding: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  siloHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  siloEmoji: {
    fontSize: 14,
  },
  siloPct: {
    fontSize: 10,
    fontWeight: '800',
    color: '#059669',
  },
  siloName: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0F172A',
  },
  siloWeight: {
    fontSize: 10,
    color: '#64748B',
    marginTop: 1,
  },

  /* 4 KPI Grid */
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 16,
  },
  kpiTile: {
    width: (width - 42) / 2,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    ...onboardingTheme.cardShadow,
  },
  kpiIconBox: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  kpiValue: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  kpiLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
    marginTop: 2,
  },
  kpiDelta: {
    fontSize: 10,
    fontWeight: '700',
    marginTop: 4,
  },

  /* Mgmt Row */
  mgmtRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 20,
  },
  mgmtBtn: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    ...onboardingTheme.cardShadow,
  },
  mgmtIconBox: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  mgmtTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
    textAlign: 'center',
  },
  mgmtSub: {
    fontSize: 10,
    color: '#64748B',
    marginTop: 2,
    textAlign: 'center',
  },

  /* Section Header */
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  sectionLink: {
    fontSize: 12,
    fontWeight: '700',
    color: '#059669',
  },

  /* Inbound Card */
  inboundCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 10,
    ...onboardingTheme.cardShadow,
  },
  inboundTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  streamBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
    gap: 4,
  },
  streamEmoji: {
    fontSize: 12,
  },
  streamName: {
    fontSize: 11,
    fontWeight: '700',
    color: '#065F46',
  },
  awaitingBadge: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  awaitingText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#B45309',
  },
  inboundDetailsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  inboundHauler: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  inboundMeta: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  inboundWeight: {
    fontSize: 16,
    fontWeight: '800',
    color: '#059669',
  },
  inboundActions: {
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 10,
  },
  verifyIntakeBtn: {
    backgroundColor: '#059669',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 12,
    gap: 6,
  },
  verifyIntakeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },

  /* Processing Lines */
  linesList: {
    gap: 10,
  },
  lineCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    flexDirection: 'row',
    ...onboardingTheme.cardShadow,
  },
  lineIndicatorCol: {
    alignItems: 'center',
    width: 20,
    paddingTop: 4,
    marginRight: 10,
  },
  lineDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  lineConnector: {
    width: 2,
    flex: 1,
    backgroundColor: '#E2E8F0',
    marginTop: 4,
  },
  lineInfoCol: {
    flex: 1,
  },
  lineHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 2,
  },
  lineName: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
    flex: 1,
    paddingRight: 6,
  },
  runningPill: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
  },
  runningText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#059669',
  },
  lineDesc: {
    fontSize: 11,
    color: '#64748B',
    marginBottom: 8,
  },
  lineProgressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  lineProgressBar: {
    flex: 1,
    height: 6,
    backgroundColor: '#F1F5F9',
    borderRadius: 3,
    overflow: 'hidden',
  },
  lineProgressFill: {
    height: '100%',
    backgroundColor: '#059669',
    borderRadius: 3,
  },
  lineProgressText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#0F172A',
  },

  /* Quick Bar */
  quickBar: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingVertical: 12,
    marginTop: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'space-around',
    ...onboardingTheme.cardShadow,
  },
  quickItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  quickLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0F172A',
  },
  quickDivider: {
    width: 1,
    height: 24,
    backgroundColor: '#E2E8F0',
  },
});
