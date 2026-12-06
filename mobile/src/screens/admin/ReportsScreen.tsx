import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import EcoNexusLogo from '../../components/common/EcoNexusLogo';
import { adminService } from '../../services/admin.service';
import type { AdminReportData, AdminReportPeriod } from '../../services/admin.service';
import { mapApiError } from '../../utils/errorMapper';

const PALETTE = {
  bg: '#F8FAFC',
  card: '#FFFFFF',
  border: '#E2E8F0',
  text: '#0F172A',
  muted: '#64748B',
  primary: '#059669',
  primarySoft: '#DCFCE7',
  danger: '#DC2626',
  white: '#FFFFFF',
  barTrack: '#E2E8F0',
};

const PERIOD_TABS: { label: string; value: AdminReportPeriod }[] = [
  { label: 'Last 7 Days', value: 'week' },
  { label: 'Last 30 Days', value: 'month' },
  { label: 'Quarter (90d)', value: 'quarter' },
];

export default function ReportsScreen() {
  const [selectedPeriod, setSelectedPeriod] = useState<AdminReportPeriod>('month');
  const [report, setReport] = useState<AdminReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadReports = useCallback(async () => {
    try {
      setError(null);
      const res = await adminService.getReports(selectedPeriod);
      setReport(res.data);
    } catch (err) {
      setError(mapApiError(err, 'Failed to load platform reports.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedPeriod]);

  useEffect(() => {
    setLoading(true);
    void loadReports();
  }, [loadReports]);

  const handleExport = async () => {
    if (!report) return;
    const summaryText = [
      `EcoNexus Platform Report (${report.period.toUpperCase()})`,
      `Generated: ${new Date(report.generatedAt).toLocaleString()}`,
      `Total Intake: ${report.summary.totalIntakeKg.toFixed(1)} kg (${report.summary.totalIntakeTons} t)`,
      `Processed Batches: ${report.summary.processedCount} / ${report.summary.intakeCount}`,
      `Completed Pickups: ${report.summary.completedPickups}`,
      `Estimated CO2 Saved: ${report.summary.totalCo2SavedKg} kg`,
      `New Users: ${report.summary.newUsers}`,
      `Pending Flags: ${report.summary.pendingFlags}`,
    ].join('\n');

    if (Platform.OS === 'web') {
      Alert.alert('Report Summary', summaryText);
      return;
    }

    try {
      await Share.share({ message: summaryText, title: 'EcoNexus Admin Report' });
    } catch (err) {
      Alert.alert('Export Failed', mapApiError(err, 'Could not share report.'));
    }
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.contentContainer}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            void loadReports();
          }}
          tintColor={PALETTE.primary}
        />
      }
    >
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <EcoNexusLogo size="sm" containerStyle={styles.logoContainer} />
          <View>
            <Text style={styles.brandTitle}>ECONEXUS</Text>
            <Text style={styles.brandSubtitle}>Live Reports & Telemetry</Text>
          </View>
        </View>
        <View style={styles.adminBadge}>
          <View style={styles.adminBadgeDot} />
          <Text style={styles.adminBadgeText}>LIVE DATA</Text>
        </View>
      </View>

      <View style={styles.periodTabs}>
        {PERIOD_TABS.map((tab) => (
          <TouchableOpacity
            key={tab.value}
            style={[styles.periodTab, selectedPeriod === tab.value && styles.periodTabActive]}
            onPress={() => setSelectedPeriod(tab.value)}
          >
            <Text
              style={[
                styles.periodTabText,
                selectedPeriod === tab.value && styles.periodTabTextActive,
              ]}
            >
              {tab.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={PALETTE.primary} />
        </View>
      ) : error ? (
        <Text style={styles.errorText}>{error}</Text>
      ) : report ? (
        <>
          <View style={styles.card}>
            <Text style={styles.cardMetaLabel}>TOTAL RECYCLING INTAKE</Text>
            <Text style={styles.heroValue}>
              {report.summary.totalIntakeTons} <Text style={styles.heroUnit}>tons</Text>
            </Text>
            <Text style={styles.subText}>
              {report.summary.totalIntakeKg.toFixed(1)} kg across {report.summary.intakeCount}{' '}
              shipments • {report.summary.totalCo2SavedKg} kg CO₂ avoided
            </Text>

            <View style={styles.kpiGrid}>
              <View style={styles.kpiItem}>
                <Text style={styles.kpiLabel}>PROCESSED</Text>
                <Text style={styles.kpiVal}>{report.summary.processedCount}</Text>
              </View>
              <View style={styles.kpiItem}>
                <Text style={styles.kpiLabel}>PICKUPS DONE</Text>
                <Text style={styles.kpiVal}>{report.summary.completedPickups}</Text>
              </View>
              <View style={styles.kpiItem}>
                <Text style={styles.kpiLabel}>NEW USERS</Text>
                <Text style={styles.kpiVal}>{report.summary.newUsers}</Text>
              </View>
              <View style={styles.kpiItem}>
                <Text style={styles.kpiLabel}>OPEN FLAGS</Text>
                <Text style={styles.kpiVal}>{report.summary.pendingFlags}</Text>
              </View>
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Category Breakdown & Impact</Text>
            {report.categoryBreakdown.map((cat) => (
              <View key={cat.id} style={styles.rowItem}>
                <Text style={styles.rowName}>
                  {cat.icon || '♻️'} {cat.name}
                </Text>
                <View style={styles.rowRight}>
                  <Text style={styles.rowPrimary}>{Number(cat.total_kg).toFixed(1)} kg</Text>
                  <Text style={styles.rowSub}>
                    {Number(cat.co2_saved_kg).toFixed(1)} kg CO₂ • LKR{' '}
                    {Math.round(Number(cat.estimated_value_lkr))}
                  </Text>
                </View>
              </View>
            ))}
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Recycling Center Capacity Utilization</Text>
            {report.centerUtilization.length === 0 ? (
              <Text style={styles.subText}>No recycling center profiles registered yet.</Text>
            ) : (
              report.centerUtilization.map((center) => (
                <View key={center.user_id} style={styles.centerRow}>
                  <View style={styles.centerTop}>
                    <Text style={styles.rowName}>{center.center_name}</Text>
                    <Text style={styles.rowPrimary}>{center.utilization_pct}%</Text>
                  </View>
                  <View style={styles.progressTrack}>
                    <View
                      style={[
                        styles.progressFill,
                        { width: `${Math.min(100, Math.max(0, center.utilization_pct))}%` },
                      ]}
                    />
                  </View>
                  <Text style={styles.rowSub}>
                    {center.current_intake_kg} / {center.total_capacity_kg} kg
                  </Text>
                </View>
              ))
            )}
          </View>

          <TouchableOpacity style={styles.exportBtn} onPress={() => void handleExport()}>
            <Ionicons name="share-outline" size={18} color={PALETTE.white} />
            <Text style={styles.exportBtnText}>Export Live Report Summary</Text>
          </TouchableOpacity>
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: PALETTE.bg },
  contentContainer: { padding: 16, paddingTop: 48, paddingBottom: 32, gap: 14 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logoContainer: { marginRight: 2 },
  brandTitle: { fontSize: 15, fontWeight: '800', color: PALETTE.text },
  brandSubtitle: { fontSize: 12, color: PALETTE.muted },
  adminBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: PALETTE.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 6,
  },
  adminBadgeDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: PALETTE.primary },
  adminBadgeText: { fontSize: 10, fontWeight: '800', color: PALETTE.primary },
  periodTabs: { flexDirection: 'row', gap: 8 },
  periodTab: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: PALETTE.card,
    borderWidth: 1,
    borderColor: PALETTE.border,
    alignItems: 'center',
  },
  periodTabActive: { backgroundColor: PALETTE.primary, borderColor: PALETTE.primary },
  periodTabText: { fontSize: 12, fontWeight: '700', color: PALETTE.muted },
  periodTabTextActive: { color: PALETTE.white },
  centerBox: { paddingVertical: 48, alignItems: 'center' },
  errorText: { color: PALETTE.danger, fontSize: 13 },
  card: {
    backgroundColor: PALETTE.card,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: PALETTE.border,
  },
  cardMetaLabel: { fontSize: 11, fontWeight: '800', color: PALETTE.muted, letterSpacing: 0.5 },
  heroValue: { fontSize: 32, fontWeight: '800', color: PALETTE.text, marginTop: 4 },
  heroUnit: { fontSize: 16, fontWeight: '600', color: PALETTE.muted },
  subText: { fontSize: 12, color: PALETTE.muted, marginTop: 4 },
  kpiGrid: { flexDirection: 'row', gap: 8, marginTop: 14 },
  kpiItem: {
    flex: 1,
    backgroundColor: PALETTE.bg,
    borderRadius: 10,
    padding: 10,
    alignItems: 'center',
  },
  kpiLabel: { fontSize: 9, fontWeight: '700', color: PALETTE.muted },
  kpiVal: { fontSize: 16, fontWeight: '800', color: PALETTE.text, marginTop: 2 },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: PALETTE.text, marginBottom: 10 },
  rowItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: PALETTE.border,
  },
  rowName: { fontSize: 13, fontWeight: '700', color: PALETTE.text },
  rowRight: { alignItems: 'flex-end' },
  rowPrimary: { fontSize: 13, fontWeight: '800', color: PALETTE.primary },
  rowSub: { fontSize: 11, color: PALETTE.muted, marginTop: 2 },
  centerRow: { marginBottom: 12 },
  centerTop: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  progressTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: PALETTE.barTrack,
    overflow: 'hidden',
  },
  progressFill: { height: 8, backgroundColor: PALETTE.primary, borderRadius: 4 },
  exportBtn: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    backgroundColor: PALETTE.primary,
    paddingVertical: 14,
    borderRadius: 12,
  },
  exportBtnText: { color: PALETTE.white, fontSize: 14, fontWeight: '800' },
});
