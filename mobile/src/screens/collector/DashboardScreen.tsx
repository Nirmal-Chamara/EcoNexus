import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Alert,
  Linking,
  Platform,
  Dimensions,
  Modal,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '../../context/AuthContext';
import { NotificationsButton } from '../shared/NotificationsScreen';
import { collectorUpdates } from '../../services/notification.service';
import { collectorService } from '../../services/collector.service';
import { pickupService } from '../../services/pickup.service';
import { collectorService } from '../../services/collector.service';
import { useAuth } from '../../context/AuthContext';
import { errorMessage } from '../../services/waste.service';
import { Action, s } from './Dispatch';

export default function DashboardScreen() {
  const nav = useNavigation<BottomTabNavigationProp<CollectorTabParamList>>();
  const { user } = useAuth();
  const [summary, setSummary] = useState<{
    open: number;
    assigned: number;
    delivery: number;
    completed: number;
    kg: number;
  }>();
  const [error, setError] = useState('');
  const [tick, reload] = useState(0);
  const refresh = () => reload((n) => n + 1);
  useFocusEffect(
    useCallback(() => {
      let active = true;
      let timer: ReturnType<typeof setTimeout>;
      async function load() {
        try {
          const [open, mine] = await Promise.all([
            pickupService.getOpenPickups(),
            collectorService.getAssignedPickups(),
          ]);
          if (!active) return;
          const completed = mine.filter((j) => j.status === 'COMPLETED');
          setSummary({
            open: open.length,
            assigned: mine.filter(
              (j) => j.status === 'ACCEPTED' || (j.status === 'IN_TRANSIT' && !j.verified_at)
            ).length,
            delivery: mine.filter((j) => j.status === 'IN_TRANSIT' && j.verified_at).length,
            completed: completed.length,
            kg: completed.reduce((sum, j) => sum + Number(j.actual_weight || 0), 0),
          });
          setError('');
        } catch (e) {
          if (active) setError(errorMessage(e));
        } finally {
          if (active) timer = setTimeout(load, 20000);
        }
      }
      void load();
      return () => {
        active = false;
        clearTimeout(timer);
      };
    }, [tick])
  );
  return (
    <ScrollView
      style={s.bg}
      contentContainerStyle={s.page}
      refreshControl={<RefreshControl refreshing={!summary && !error} onRefresh={refresh} />}
    >
      {/* ── Top Header ────────────────────────────────────────── */}
      <View style={styles.topHeader}>
        <View style={styles.headerTitleGroup}>
          <Text style={styles.brandSmall}>ECONEXUS</Text>
          <Text style={styles.dashboardTitle}>Collector Dashboard</Text>
        </View>
        <View style={styles.headerRightActions}>
          <NotificationsButton
            load={collectorUpdates}
            onSelect={(item) => navigation.navigate('RequestsTab', {
              screen: 'RequestDetails',
              params: { pickupId: item.id },
              initial: false,
            })}
          />
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Profile"
            style={styles.headerAvatar}
            hitSlop={3}
            onPress={() => navigation.navigate('ProfileTab', { screen: 'Profile' })}
          >
            <Text style={styles.headerAvatarText}>
              {(user?.name?.charAt(0) || profile?.name?.charAt(0) || 'C').toUpperCase()}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* ── Collector Profile & Stats Card ───────────────────── */}
      <View style={styles.profileCard}>
        <View style={styles.profileRow}>
          <View style={styles.avatarContainer}>
            <View style={styles.avatarCircle}>
              <Text style={styles.avatarEmoji}>👨‍✈️</Text>
            </View>
            <View
              style={[
                styles.onlineIndicatorBadge,
                { backgroundColor: profile?.is_available ? '#10B981' : '#9CA3AF' },
              ]}
            />
          </View>
          <Text style={s.title}>Your workload</Text>
          <View style={s.row}>
            {[
              [summary.assigned, 'To collect'],
              [summary.delivery, 'In transit'],
            ].map(([n, label]) => (
              <View key={label} style={[s.card, { flex: 1 }]}>
                <Text style={s.heading}>{n}</Text>
                <Text style={s.body}>{label}</Text>
              </View>
            ))}
          </View>
          <Action
            title="Direct requests and discussions"
            onPress={() =>
              nav.navigate('RequestsTab', {
                screen: 'RequestsList',
                params: { view: 'Discussions', at: Date.now() },
              })
            }
          />
          <Action
            title="Manage assigned pickups"
            onPress={() =>
              nav.navigate('RequestsTab', {
                screen: 'RequestsList',
                params: { view: 'Assigned', at: Date.now() },
              })
            }
          />
          <View style={s.card}>
            <Text style={s.tag}>ALL TIME</Text>
            <Text style={s.heading}>{Number(summary.kg.toFixed(2))} kg delivered</Text>
            <Text>{summary.completed} completed pickups</Text>
            <Action light title="View history" onPress={() => nav.navigate('HistoryTab')} />
          </View>
        </>
      ) : (
        <Text>Loading overview...</Text>
      )}
      <Action light title="Explore pickup map" onPress={() => nav.navigate('ServiceArea')} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC', // Crisp light background as shown in Figma
  },
  content: {
    padding: 16,
    paddingTop: Platform.OS === 'ios' ? 50 : 20,
    paddingBottom: 40,
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8FAFC',
    padding: 24,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#64748B',
    fontWeight: '500',
  },

  /* Top Header */
  topHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  brandSmall: {
    fontSize: 11,
    fontWeight: '800',
    color: '#059669', // Emerald
    letterSpacing: 0.8,
  },
  dashboardTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A', // Slate 900
    letterSpacing: -0.3,
  },
  headerRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerTitleGroup: { flex: 1, paddingRight: 8 },
  headerAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#D1FAE5',
    borderWidth: 1.5,
    borderColor: '#10B981',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerAvatarText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#065F46',
  },

  /* Collector Profile & Stats Card */
  profileCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    shadowColor: '#64748B',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  avatarContainer: {
    position: 'relative',
    marginRight: 12,
  },
  avatarCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarEmoji: {
    fontSize: 24,
  },
  onlineIndicatorBadge: {
    width: 12,
    height: 12,
    borderRadius: 6,
    position: 'absolute',
    bottom: 0,
    right: 0,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  profileDetails: {
    flex: 1,
  },
  nameVerifiedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  collectorName: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  verifiedCheck: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#059669',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: 'bold',
  },
  vehicleSectorText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
    marginTop: 2,
  },
  onlinePill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 6,
  },
  onlinePillActive: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  onlinePillInactive: {
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  gpsLiveText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#059669',
  },

  /* 3 Metric Tiles */
  metricsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  metricTile: {
    flex: 1,
    borderRadius: 14,
    padding: 12,
    alignItems: 'center',
  },
  metricLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
    marginBottom: 4,
  },
  metricValue: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  metricTotal: {
    fontSize: 12,
    color: '#94A3B8',
    fontWeight: '500',
  },
  metricUnit: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '500',
  },
  metricSubtitle: {
    fontSize: 11,
    fontWeight: '700',
    marginTop: 4,
  },

  /* Active Dispatch Banner (Forest Green Card) */
  dispatchCard: {
    backgroundColor: '#064E3B', // Deep forest green from Figma
    borderRadius: 20,
    padding: 18,
    marginBottom: 14,
    shadowColor: '#064E3B',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 4,
  },
  dispatchTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  dispatchIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dispatchDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#84CC16', // Lime green dot
  },
  dispatchHeaderLabel: {
    color: '#86EFAC',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  etaBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  etaText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '600',
  },
  dispatchAddressRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dispatchAddress: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 2,
  },
  dispatchSub: {
    fontSize: 12,
    color: '#A7F3D0',
  },
  launchGpsBtn: {
    backgroundColor: '#059669',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
  },
  launchGpsText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },

  /* Quick Utility Action Bar */
  quickBar: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    shadowColor: '#64748B',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  quickActionItem: {
    alignItems: 'center',
    flex: 1,
  },
  quickActionIcon: {
    fontSize: 18,
    color: '#0284C7',
    marginBottom: 4,
  },
  quickActionLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  quickBarDivider: {
    width: 1,
    height: 24,
    backgroundColor: '#E2E8F0',
  },

  /* Segment Tabs */
  tabsContainer: {
    flexDirection: 'row',
    backgroundColor: '#EEF2F6',
    borderRadius: 24,
    padding: 4,
    marginBottom: 14,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 20,
    gap: 6,
  },
  tabBtnActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  tabText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  tabTextActive: {
    color: '#0F172A',
    fontWeight: '800',
  },
  tabCounterPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 10,
  },
  counterActive: {
    backgroundColor: '#059669',
  },
  counterInactive: {
    backgroundColor: '#E2E8F0',
  },
  counterText: {
    fontSize: 10,
    fontWeight: '700',
  },

  /* Cards List & Order Cards */
  cardsList: {
    gap: 12,
  },
  orderCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    shadowColor: '#64748B',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  orderTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  orderCode: {
    fontSize: 11,
    fontWeight: '700',
    color: '#059669',
    letterSpacing: 0.3,
  },
  enRouteBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    gap: 4,
  },
  enRouteText: {
    color: '#059669',
    fontSize: 11,
    fontWeight: '700',
  },
  scheduledBadge: {
    backgroundColor: '#FEF9C3',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  scheduledText: {
    color: '#A16207',
    fontSize: 11,
    fontWeight: '700',
  },
  openPoolBadge: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  openPoolText: {
    color: '#2563EB',
    fontSize: 11,
    fontWeight: '700',
  },
  orderCustomerName: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 10,
  },

  /* Inventory Breakdown Box */
  inventoryBox: {
    flexDirection: 'row',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 10,
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    marginBottom: 12,
  },
  inventoryThumbPlaceholder: {
    width: 44,
    height: 44,
    borderRadius: 8,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  inventoryHeader: {
    fontSize: 9,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.5,
  },
  inventoryMaterials: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1E293B',
    marginTop: 1,
  },
  inventoryMeta: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  pointsHighlight: {
    fontSize: 12,
    fontWeight: '800',
    color: '#D97706',
  },
  cashHighlight: {
    fontSize: 11,
    color: '#059669',
    fontWeight: '600',
  },

  /* Action Buttons */
  cardActionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  subActionBtn: {
    flex: 1,
    backgroundColor: '#EEF2FF', // Soft lilac/blue
    paddingVertical: 10,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subActionBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#4338CA',
  },
  qrWeighBtn: {
    backgroundColor: '#064E3B', // Dark emerald
    paddingVertical: 12,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrWeighBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  instantClaimBtn: {
    backgroundColor: '#059669',
    paddingVertical: 12,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  instantClaimText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },

  /* Empty state */
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyIcon: {
    fontSize: 32,
    marginBottom: 8,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  emptyText: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 4,
  },

  /* Tier Banner */
  tierBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    borderRadius: 16,
    padding: 14,
    marginTop: 16,
    borderWidth: 1,
    borderColor: '#A7F3D0',
    gap: 12,
  },
  trophyCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tierTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#065F46',
  },
  tierSub: {
    fontSize: 11,
    color: '#047857',
    marginTop: 1,
  },
  tierPercent: {
    fontSize: 14,
    fontWeight: '800',
    color: '#059669',
  },
});
