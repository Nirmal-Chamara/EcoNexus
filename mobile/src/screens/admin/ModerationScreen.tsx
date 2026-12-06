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
import type { FlaggedListingItem, FlagStatus } from '../../services/admin.service';
import { mapApiError } from '../../utils/errorMapper';

const PALETTE = {
  bg: '#F8FAFC',
  card: '#FFFFFF',
  border: '#E2E8F0',
  text: '#0F172A',
  muted: '#64748B',
  primary: '#059669',
  primarySoft: '#DCFCE7',
  warn: '#B45309',
  warnSoft: '#FEF3C7',
  danger: '#DC2626',
  dangerSoft: '#FEE2E2',
  white: '#FFFFFF',
  overlay: 'rgba(15, 23, 42, 0.5)',
};

const FILTERS: { label: string; value: FlagStatus | '' }[] = [
  { label: 'Pending', value: 'PENDING' },
  { label: 'Removed', value: 'REMOVED' },
  { label: 'Dismissed', value: 'DISMISSED' },
  { label: 'All', value: '' },
];

export default function ModerationScreen() {
  const navigation = useNavigation();
  const [statusFilter, setStatusFilter] = useState<FlagStatus | ''>('PENDING');
  const [items, setItems] = useState<FlaggedListingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [removeTarget, setRemoveTarget] = useState<FlaggedListingItem | null>(null);
  const [reviewNote, setReviewNote] = useState('');
  const [busy, setBusy] = useState(false);

  const loadFlags = useCallback(async () => {
    try {
      setError(null);
      const res = await adminService.getFlaggedListings({ status: statusFilter });
      setItems(res.data);
    } catch (err) {
      setError(mapApiError(err, 'Failed to load flagged listings.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    setLoading(true);
    void loadFlags();
  }, [loadFlags]);

  const handleDismiss = async (flag: FlaggedListingItem) => {
    setBusy(true);
    try {
      await adminService.moderateFlaggedListing(flag.id, 'DISMISS', 'Reviewed and dismissed');
      await loadFlags();
    } catch (err) {
      Alert.alert('Action Failed', mapApiError(err, 'Could not dismiss flag.'));
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmRemove = async () => {
    if (!removeTarget) return;
    if (!reviewNote.trim()) {
      Alert.alert('Reason Required', 'Enter a moderation note before removing the listing.');
      return;
    }
    setBusy(true);
    try {
      await adminService.moderateFlaggedListing(
        removeTarget.id,
        'REMOVE_LISTING',
        reviewNote.trim()
      );
      setRemoveTarget(null);
      setReviewNote('');
      await loadFlags();
    } catch (err) {
      Alert.alert('Action Failed', mapApiError(err, 'Could not remove listing.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={20} color={PALETTE.text} />
        </TouchableOpacity>
        <View style={styles.headerTextWrap}>
          <Text style={styles.title}>Listing Moderation</Text>
          <Text style={styles.subtitle}>Review flagged waste & reuse listings (FR28)</Text>
        </View>
      </View>

      <View style={styles.filterRow}>
        {FILTERS.map((f) => (
          <TouchableOpacity
            key={f.label}
            style={[styles.filterChip, statusFilter === f.value && styles.filterChipActive]}
            onPress={() => setStatusFilter(f.value)}
          >
            <Text style={[styles.filterText, statusFilter === f.value && styles.filterTextActive]}>
              {f.label}
            </Text>
          </TouchableOpacity>
        ))}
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
                void loadFlags();
              }}
              tintColor={PALETTE.primary}
            />
          }
        >
          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          {items.length === 0 ? (
            <View style={styles.emptyBox}>
              <Ionicons name="shield-checkmark-outline" size={40} color={PALETTE.primary} />
              <Text style={styles.emptyTitle}>No flagged listings</Text>
              <Text style={styles.emptySub}>All items in this queue are clear.</Text>
            </View>
          ) : (
            items.map((item) => (
              <View key={item.id} style={styles.card}>
                <View style={styles.cardTop}>
                  <Text style={styles.listingTitle}>{item.listing_title}</Text>
                  <View style={styles.statusPill}>
                    <Text style={styles.statusPillText}>{item.status}</Text>
                  </View>
                </View>

                <Text style={styles.metaText}>
                  {item.category_name} • {item.listing_quantity} {item.listing_unit} • Owner:{' '}
                  {item.owner_name}
                </Text>
                <Text style={styles.reasonText}>Flag Reason: {item.reason}</Text>
                {item.details ? <Text style={styles.detailsText}>{item.details}</Text> : null}

                {item.status === 'PENDING' ? (
                  <View style={styles.actionsRow}>
                    <TouchableOpacity
                      style={styles.dismissBtn}
                      onPress={() => void handleDismiss(item)}
                      disabled={busy}
                    >
                      <Text style={styles.dismissBtnText}>Dismiss Flag</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.removeBtn}
                      onPress={() => {
                        setRemoveTarget(item);
                        setReviewNote('');
                      }}
                      disabled={busy}
                    >
                      <Text style={styles.removeBtnText}>Remove Listing</Text>
                    </TouchableOpacity>
                  </View>
                ) : item.review_note ? (
                  <Text style={styles.noteText}>Note: {item.review_note}</Text>
                ) : null}
              </View>
            ))
          )}
        </ScrollView>
      )}

      <Modal visible={Boolean(removeTarget)} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Remove Flagged Listing</Text>
            <Text style={styles.modalSub}>
              Specify why &ldquo;{removeTarget?.listing_title}&rdquo; is being removed:
            </Text>
            <TextInput
              style={styles.input}
              value={reviewNote}
              onChangeText={setReviewNote}
              placeholder="e.g. Prohibited hazardous material"
              multiline
            />
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setRemoveTarget(null)}
                disabled={busy}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.confirmRemoveBtn}
                onPress={() => void handleConfirmRemove()}
                disabled={busy}
              >
                <Text style={styles.removeBtnText}>{busy ? 'Removing...' : 'Confirm Remove'}</Text>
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
  filterRow: { flexDirection: 'row', padding: 12, gap: 8 },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: PALETTE.card,
    borderWidth: 1,
    borderColor: PALETTE.border,
  },
  filterChipActive: { backgroundColor: PALETTE.primary, borderColor: PALETTE.primary },
  filterText: { fontSize: 12, fontWeight: '700', color: PALETTE.muted },
  filterTextActive: { color: PALETTE.white },
  centerBox: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  listContent: { padding: 16, gap: 12 },
  errorText: { color: PALETTE.danger, fontSize: 13 },
  emptyBox: { alignItems: 'center', paddingVertical: 48, gap: 8 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: PALETTE.text },
  emptySub: { fontSize: 13, color: PALETTE.muted },
  card: {
    backgroundColor: PALETTE.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: PALETTE.border,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  listingTitle: { fontSize: 15, fontWeight: '700', color: PALETTE.text, flex: 1, marginRight: 8 },
  statusPill: {
    backgroundColor: PALETTE.warnSoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusPillText: { fontSize: 10, fontWeight: '800', color: PALETTE.warn },
  metaText: { fontSize: 12, color: PALETTE.muted, marginTop: 4 },
  reasonText: { fontSize: 13, fontWeight: '700', color: PALETTE.danger, marginTop: 6 },
  detailsText: { fontSize: 12, color: PALETTE.text, marginTop: 4 },
  noteText: { fontSize: 12, color: PALETTE.muted, marginTop: 8, fontStyle: 'italic' },
  actionsRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  dismissBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: PALETTE.border,
    alignItems: 'center',
  },
  dismissBtnText: { fontSize: 13, fontWeight: '700', color: PALETTE.text },
  removeBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: PALETTE.danger,
    alignItems: 'center',
  },
  removeBtnText: { fontSize: 13, fontWeight: '700', color: PALETTE.white },
  modalBackdrop: {
    flex: 1,
    backgroundColor: PALETTE.overlay,
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: { backgroundColor: PALETTE.card, borderRadius: 16, padding: 18 },
  modalTitle: { fontSize: 17, fontWeight: '800', color: PALETTE.text },
  modalSub: { fontSize: 13, color: PALETTE.muted, marginTop: 4, marginBottom: 10 },
  input: {
    borderWidth: 1,
    borderColor: PALETTE.border,
    borderRadius: 10,
    padding: 10,
    minHeight: 72,
    textAlignVertical: 'top',
    color: PALETTE.text,
  },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 14 },
  cancelBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: PALETTE.border,
  },
  cancelBtnText: { color: PALETTE.muted, fontWeight: '700' },
  confirmRemoveBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: PALETTE.danger,
  },
});
