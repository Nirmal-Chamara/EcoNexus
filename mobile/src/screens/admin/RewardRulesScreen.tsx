import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';

import { adminService } from '../../services/admin.service';
import type { AdminCategoryWithRule } from '../../services/admin.service';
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
  overlay: 'rgba(15, 23, 42, 0.5)',
};

export default function RewardRulesScreen() {
  const navigation = useNavigation();
  const [rules, setRules] = useState<AdminCategoryWithRule[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [selected, setSelected] = useState<AdminCategoryWithRule | null>(null);
  const [points, setPoints] = useState('');
  const [valueLkr, setValueLkr] = useState('');
  const [co2, setCo2] = useState('');
  const [landfill, setLandfill] = useState('');
  const [multiplier, setMultiplier] = useState('');
  const [saving, setSaving] = useState(false);

  const loadRules = useCallback(async () => {
    try {
      setError(null);
      const res = await adminService.getRewardRules();
      setRules(res.data);
    } catch (err) {
      setError(mapApiError(err, 'Failed to load reward rules.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadRules();
  }, [loadRules]);

  const openEditor = (item: AdminCategoryWithRule) => {
    setSelected(item);
    setPoints(String(item.points_per_kg));
    setValueLkr(String(item.estimated_value_per_kg));
    setCo2(String(item.co2_saved_per_kg));
    setLandfill(String(item.landfill_saved_per_kg));
    setMultiplier(String(item.completion_multiplier));
  };

  const handleSave = async () => {
    if (!selected) return;
    const payload = {
      points_per_kg: Number(points),
      estimated_value_per_kg: Number(valueLkr),
      co2_saved_per_kg: Number(co2),
      landfill_saved_per_kg: Number(landfill),
      completion_multiplier: Number(multiplier),
    };

    if (Object.values(payload).some((val) => Number.isNaN(val) || val < 0)) {
      Alert.alert('Validation Error', 'All numeric fields must be 0 or greater.');
      return;
    }

    setSaving(true);
    try {
      await adminService.updateRewardRule(selected.id, payload);
      setSelected(null);
      await loadRules();
    } catch (err) {
      Alert.alert('Update Failed', mapApiError(err, 'Could not update reward rule.'));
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
          <Text style={styles.title}>Reward & Value Rules</Text>
          <Text style={styles.subtitle}>Points, LKR estimates & CO₂ factors (FR27)</Text>
        </View>
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={PALETTE.primary} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                void loadRules();
              }}
              tintColor={PALETTE.primary}
            />
          }
        >
          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          {rules.map((item) => (
            <TouchableOpacity
              key={item.id}
              style={styles.card}
              onPress={() => openEditor(item)}
              activeOpacity={0.85}
            >
              <View style={styles.cardTop}>
                <View style={styles.cardTitleRow}>
                  <Text style={styles.iconText}>{item.icon || '♻️'}</Text>
                  <Text style={styles.catName}>{item.name}</Text>
                </View>
                <View style={styles.editPill}>
                  <Ionicons name="create-outline" size={14} color={PALETTE.primary} />
                  <Text style={styles.editPillText}>Edit</Text>
                </View>
              </View>

              <View style={styles.metricsRow}>
                <View style={styles.metricBox}>
                  <Text style={styles.metricLabel}>POINTS / KG</Text>
                  <Text style={styles.metricValue}>{item.points_per_kg} pts</Text>
                </View>
                <View style={styles.metricBox}>
                  <Text style={styles.metricLabel}>VALUE / KG</Text>
                  <Text style={styles.metricValue}>LKR {item.estimated_value_per_kg}</Text>
                </View>
                <View style={styles.metricBox}>
                  <Text style={styles.metricLabel}>CO₂ SAVED / KG</Text>
                  <Text style={styles.metricValue}>{item.co2_saved_per_kg} kg</Text>
                </View>
              </View>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}

      <Modal visible={Boolean(selected)} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {selected ? `${selected.icon || '♻️'} ${selected.name} Rules` : ''}
            </Text>

            <View style={styles.rowInputs}>
              <View style={styles.halfCol}>
                <Text style={styles.label}>Points / kg</Text>
                <TextInput
                  style={styles.input}
                  value={points}
                  onChangeText={setPoints}
                  keyboardType="numeric"
                />
              </View>
              <View style={styles.halfCol}>
                <Text style={styles.label}>Est. Value (LKR/kg)</Text>
                <TextInput
                  style={styles.input}
                  value={valueLkr}
                  onChangeText={setValueLkr}
                  keyboardType="numeric"
                />
              </View>
            </View>

            <View style={styles.rowInputs}>
              <View style={styles.halfCol}>
                <Text style={styles.label}>CO₂ Saved (kg/kg)</Text>
                <TextInput
                  style={styles.input}
                  value={co2}
                  onChangeText={setCo2}
                  keyboardType="numeric"
                />
              </View>
              <View style={styles.halfCol}>
                <Text style={styles.label}>Landfill Saved (m³/kg)</Text>
                <TextInput
                  style={styles.input}
                  value={landfill}
                  onChangeText={setLandfill}
                  keyboardType="numeric"
                />
              </View>
            </View>

            <Text style={styles.label}>Completion Multiplier</Text>
            <TextInput
              style={styles.input}
              value={multiplier}
              onChangeText={setMultiplier}
              keyboardType="numeric"
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setSelected(null)}
                disabled={saving}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={handleSave} disabled={saving}>
                <Text style={styles.saveBtnText}>{saving ? 'Saving...' : 'Save Rule'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
  listContent: { padding: 16, gap: 12 },
  errorText: { color: PALETTE.danger, fontSize: 13, marginBottom: 8 },
  card: {
    backgroundColor: PALETTE.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: PALETTE.border,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  cardTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconText: { fontSize: 22 },
  catName: { fontSize: 15, fontWeight: '700', color: PALETTE.text },
  editPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: PALETTE.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  editPillText: { fontSize: 12, fontWeight: '700', color: PALETTE.primary },
  metricsRow: { flexDirection: 'row', gap: 8 },
  metricBox: {
    flex: 1,
    backgroundColor: PALETTE.bg,
    borderRadius: 10,
    padding: 8,
  },
  metricLabel: { fontSize: 9, fontWeight: '700', color: PALETTE.muted },
  metricValue: { fontSize: 13, fontWeight: '800', color: PALETTE.text, marginTop: 2 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: PALETTE.overlay,
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: { backgroundColor: PALETTE.card, borderRadius: 16, padding: 18 },
  modalTitle: { fontSize: 17, fontWeight: '800', color: PALETTE.text, marginBottom: 10 },
  label: { fontSize: 12, fontWeight: '700', color: PALETTE.muted, marginBottom: 4, marginTop: 8 },
  input: {
    borderWidth: 1,
    borderColor: PALETTE.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
    color: PALETTE.text,
  },
  rowInputs: { flexDirection: 'row', gap: 10 },
  halfCol: { flex: 1 },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 18 },
  cancelBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: PALETTE.border,
  },
  cancelBtnText: { color: PALETTE.muted, fontWeight: '700' },
  saveBtn: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: PALETTE.primary,
  },
  saveBtnText: { color: PALETTE.white, fontWeight: '700' },
});
