import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';

import { adminService } from '../../services/admin.service';
import type { SystemSettingItem } from '../../services/admin.service';
import { mapApiError } from '../../utils/errorMapper';

const PALETTE = {
  bg: '#F8FAFC',
  card: '#FFFFFF',
  border: '#E2E8F0',
  text: '#0F172A',
  muted: '#64748B',
  primary: '#059669',
  danger: '#DC2626',
  white: '#FFFFFF',
};

interface NoticeConfig {
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'alert';
  active: boolean;
}

export default function SettingsScreen() {
  const navigation = useNavigation();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [capacityWarnPct, setCapacityWarnPct] = useState('80');
  const [matchingRadiusKm, setMatchingRadiusKm] = useState('25');
  const [pickupExpiryHours, setPickupExpiryHours] = useState('48');
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [noticeActive, setNoticeActive] = useState(false);
  const [noticeTitle, setNoticeTitle] = useState('OPERATIONAL NOTICE');
  const [noticeMessage, setNoticeMessage] = useState('');

  const applySettings = (rows: SystemSettingItem[]) => {
    const map = new Map<string, unknown>(rows.map((r) => [r.key, r.value]));
    if (map.has('capacity_warning_pct')) {
      setCapacityWarnPct(String(map.get('capacity_warning_pct')));
    }
    if (map.has('max_matching_radius_km')) {
      setMatchingRadiusKm(String(map.get('max_matching_radius_km')));
    }
    if (map.has('pickup_expiry_hours')) {
      setPickupExpiryHours(String(map.get('pickup_expiry_hours')));
    }
    if (map.has('maintenance_mode')) {
      setMaintenanceMode(Boolean(map.get('maintenance_mode')));
    }
    const notice = map.get('operational_notice') as Partial<NoticeConfig> | undefined;
    if (notice && typeof notice === 'object') {
      setNoticeActive(Boolean(notice.active));
      setNoticeTitle(notice.title || 'OPERATIONAL NOTICE');
      setNoticeMessage(notice.message || '');
    }
  };

  const loadSettings = useCallback(async () => {
    try {
      setError(null);
      const res = await adminService.getSettings();
      applySettings(res.data);
    } catch (err) {
      setError(mapApiError(err, 'Failed to load system settings.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  const handleSave = async () => {
    const cap = Number(capacityWarnPct);
    const rad = Number(matchingRadiusKm);
    const exp = Number(pickupExpiryHours);

    if (
      Number.isNaN(cap) ||
      cap < 1 ||
      cap > 100 ||
      Number.isNaN(rad) ||
      rad < 1 ||
      Number.isNaN(exp) ||
      exp < 1
    ) {
      Alert.alert('Validation Error', 'Enter valid positive thresholds (capacity 1–100%).');
      return;
    }

    setSaving(true);
    try {
      await adminService.updateSettings([
        { key: 'capacity_warning_pct', value: cap },
        { key: 'max_matching_radius_km', value: rad },
        { key: 'pickup_expiry_hours', value: exp },
        { key: 'maintenance_mode', value: maintenanceMode },
        {
          key: 'operational_notice',
          value: {
            title: noticeTitle.trim() || 'OPERATIONAL NOTICE',
            message: noticeMessage.trim() || 'Normal operations across all sectors.',
            severity: noticeActive ? 'warning' : 'info',
            active: noticeActive,
          },
        },
      ]);
      Alert.alert('Saved', 'Platform configuration updated successfully.');
    } catch (err) {
      Alert.alert('Save Failed', mapApiError(err, 'Could not update settings.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={20} color={PALETTE.text} />
        </TouchableOpacity>
        <View style={styles.headerTextWrap}>
          <Text style={styles.title}>System Settings</Text>
          <Text style={styles.subtitle}>Platform thresholds & operational banner</Text>
        </View>
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={PALETTE.primary} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                void loadSettings();
              }}
              tintColor={PALETTE.primary}
            />
          }
        >
          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Operational Thresholds</Text>

            <Text style={styles.label}>Facility Capacity Warning (%)</Text>
            <TextInput
              style={styles.input}
              value={capacityWarnPct}
              onChangeText={setCapacityWarnPct}
              keyboardType="numeric"
            />

            <Text style={styles.label}>Max Collector Matching Radius (km)</Text>
            <TextInput
              style={styles.input}
              value={matchingRadiusKm}
              onChangeText={setMatchingRadiusKm}
              keyboardType="numeric"
            />

            <Text style={styles.label}>Unaccepted Pickup Expiry (hours)</Text>
            <TextInput
              style={styles.input}
              value={pickupExpiryHours}
              onChangeText={setPickupExpiryHours}
              keyboardType="numeric"
            />

            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>Maintenance Mode</Text>
              <Switch
                value={maintenanceMode}
                onValueChange={setMaintenanceMode}
                trackColor={{ true: PALETTE.danger }}
              />
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Admin Operational Notice Banner</Text>

            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>Show Banner on Dashboard</Text>
              <Switch
                value={noticeActive}
                onValueChange={setNoticeActive}
                trackColor={{ true: PALETTE.primary }}
              />
            </View>

            <Text style={styles.label}>Banner Title</Text>
            <TextInput style={styles.input} value={noticeTitle} onChangeText={setNoticeTitle} />

            <Text style={styles.label}>Banner Message</Text>
            <TextInput
              style={[styles.input, styles.multilineInput]}
              value={noticeMessage}
              onChangeText={setNoticeMessage}
              multiline
            />
          </View>

          <TouchableOpacity
            style={styles.saveBtn}
            onPress={() => void handleSave()}
            disabled={saving}
          >
            <Text style={styles.saveBtnText}>
              {saving ? 'Saving Configuration...' : 'Save System Settings'}
            </Text>
          </TouchableOpacity>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: PALETTE.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 52,
    paddingBottom: 14,
    backgroundColor: PALETTE.card,
    borderBottomWidth: 1,
    borderBottomColor: PALETTE.border,
  },
  backBtn: { padding: 6, marginRight: 10 },
  headerTextWrap: { flex: 1 },
  title: { fontSize: 18, fontWeight: '800', color: PALETTE.text },
  subtitle: { fontSize: 12, color: PALETTE.muted },
  centerBox: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  content: { padding: 16, gap: 14 },
  errorText: { color: PALETTE.danger, fontSize: 13 },
  card: {
    backgroundColor: PALETTE.card,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: PALETTE.border,
  },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: PALETTE.text, marginBottom: 8 },
  label: { fontSize: 12, fontWeight: '700', color: PALETTE.muted, marginTop: 10, marginBottom: 4 },
  input: {
    borderWidth: 1,
    borderColor: PALETTE.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
    color: PALETTE.text,
  },
  multilineInput: { minHeight: 72, textAlignVertical: 'top' },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
  },
  switchLabel: { fontSize: 14, fontWeight: '600', color: PALETTE.text },
  saveBtn: {
    backgroundColor: PALETTE.primary,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 24,
  },
  saveBtnText: { color: PALETTE.white, fontSize: 15, fontWeight: '800' },
});
