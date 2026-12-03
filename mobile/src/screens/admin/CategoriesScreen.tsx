import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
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
  dangerSoft: '#FEE2E2',
  white: '#FFFFFF',
  overlay: 'rgba(15, 23, 42, 0.5)',
};

export default function CategoriesScreen() {
  const navigation = useNavigation();
  const [categories, setCategories] = useState<AdminCategoryWithRule[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [modalVisible, setModalVisible] = useState(false);
  const [editing, setEditing] = useState<AdminCategoryWithRule | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [icon, setIcon] = useState('♻️');
  const [pointsPerKg, setPointsPerKg] = useState('10');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadCategories = useCallback(async () => {
    try {
      setError(null);
      const res = await adminService.getCategories();
      setCategories(res.data);
    } catch (err) {
      setError(mapApiError(err, 'Failed to load categories.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadCategories();
  }, [loadCategories]);

  const openCreateModal = () => {
    setEditing(null);
    setName('');
    setDescription('');
    setIcon('♻️');
    setPointsPerKg('10');
    setIsActive(true);
    setModalVisible(true);
  };

  const openEditModal = (cat: AdminCategoryWithRule) => {
    setEditing(cat);
    setName(cat.name);
    setDescription(cat.description ?? '');
    setIcon(cat.icon ?? '♻️');
    setPointsPerKg(String(cat.points_per_kg ?? 10));
    setIsActive(cat.is_active);
    setModalVisible(true);
  };

  const handleSave = async () => {
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      Alert.alert('Validation Error', 'Category name must be at least 2 characters.');
      return;
    }
    const pts = Number(pointsPerKg);
    if (Number.isNaN(pts) || pts < 0) {
      Alert.alert('Validation Error', 'Points per kg must be a non-negative number.');
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await adminService.updateCategory(editing.id, {
          name: trimmed,
          description: description.trim() || undefined,
          icon: icon.trim() || '♻️',
          points_per_kg: pts,
          is_active: isActive,
        });
      } else {
        await adminService.createCategory({
          name: trimmed,
          description: description.trim() || undefined,
          icon: icon.trim() || '♻️',
          points_per_kg: pts,
          is_active: isActive,
        });
      }
      setModalVisible(false);
      await loadCategories();
    } catch (err) {
      Alert.alert('Save Failed', mapApiError(err, 'Could not save category.'));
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
          <Text style={styles.title}>Waste Categories</Text>
          <Text style={styles.subtitle}>Global materials & active status</Text>
        </View>
        <TouchableOpacity onPress={openCreateModal} style={styles.addBtn}>
          <Ionicons name="add" size={18} color={PALETTE.white} />
          <Text style={styles.addBtnText}>Add</Text>
        </TouchableOpacity>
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
                void loadCategories();
              }}
              tintColor={PALETTE.primary}
            />
          }
        >
          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          {categories.map((cat) => (
            <TouchableOpacity
              key={cat.id}
              style={styles.card}
              onPress={() => openEditModal(cat)}
              activeOpacity={0.85}
            >
              <View style={styles.cardLeft}>
                <Text style={styles.iconText}>{cat.icon || '♻️'}</Text>
                <View style={styles.cardInfo}>
                  <Text style={styles.catName}>{cat.name}</Text>
                  <Text style={styles.catDesc} numberOfLines={2}>
                    {cat.description || 'No description provided'}
                  </Text>
                  <Text style={styles.catMeta}>
                    {cat.points_per_kg} pts/kg • LKR {cat.estimated_value_per_kg}/kg
                  </Text>
                </View>
              </View>

              <View
                style={[
                  styles.statusBadge,
                  cat.is_active ? styles.badgeActive : styles.badgeInactive,
                ]}
              >
                <Text
                  style={[
                    styles.statusText,
                    cat.is_active ? styles.statusTextActive : styles.statusTextInactive,
                  ]}
                >
                  {cat.is_active ? 'ACTIVE' : 'INACTIVE'}
                </Text>
              </View>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}

      <Modal visible={modalVisible} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {editing ? `Edit ${editing.name}` : 'New Waste Category'}
            </Text>

            <Text style={styles.label}>Category Name</Text>
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder="e.g. Organic"
            />

            <Text style={styles.label}>Description</Text>
            <TextInput
              style={styles.input}
              value={description}
              onChangeText={setDescription}
              placeholder="Accepted items and condition"
            />

            <View style={styles.rowInputs}>
              <View style={styles.halfCol}>
                <Text style={styles.label}>Icon Emoji</Text>
                <TextInput style={styles.input} value={icon} onChangeText={setIcon} />
              </View>
              <View style={styles.halfCol}>
                <Text style={styles.label}>Base Points / kg</Text>
                <TextInput
                  style={styles.input}
                  value={pointsPerKg}
                  onChangeText={setPointsPerKg}
                  keyboardType="numeric"
                />
              </View>
            </View>

            <View style={styles.switchRow}>
              <Text style={styles.label}>Active on Platform</Text>
              <Switch
                value={isActive}
                onValueChange={setIsActive}
                trackColor={{ true: PALETTE.primary }}
              />
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setModalVisible(false)}
                disabled={saving}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={handleSave} disabled={saving}>
                <Text style={styles.saveBtnText}>{saving ? 'Saving...' : 'Save'}</Text>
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
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: PALETTE.primary,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    gap: 4,
  },
  addBtnText: { color: PALETTE.white, fontWeight: '700', fontSize: 13 },
  centerBox: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  listContent: { padding: 16, gap: 12 },
  errorText: { color: PALETTE.danger, fontSize: 13, marginBottom: 8 },
  card: {
    backgroundColor: PALETTE.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: PALETTE.border,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardLeft: { flexDirection: 'row', alignItems: 'center', flex: 1, gap: 12, marginRight: 8 },
  iconText: { fontSize: 28 },
  cardInfo: { flex: 1 },
  catName: { fontSize: 15, fontWeight: '700', color: PALETTE.text },
  catDesc: { fontSize: 12, color: PALETTE.muted, marginTop: 2 },
  catMeta: { fontSize: 11, fontWeight: '600', color: PALETTE.primary, marginTop: 4 },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  badgeActive: { backgroundColor: PALETTE.primarySoft },
  badgeInactive: { backgroundColor: PALETTE.dangerSoft },
  statusText: { fontSize: 10, fontWeight: '800' },
  statusTextActive: { color: PALETTE.primary },
  statusTextInactive: { color: PALETTE.danger },
  modalBackdrop: {
    flex: 1,
    backgroundColor: PALETTE.overlay,
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: PALETTE.card,
    borderRadius: 16,
    padding: 18,
  },
  modalTitle: { fontSize: 17, fontWeight: '800', color: PALETTE.text, marginBottom: 12 },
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
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 14,
  },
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
