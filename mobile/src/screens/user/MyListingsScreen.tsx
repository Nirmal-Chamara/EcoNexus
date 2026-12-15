import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  StyleSheet,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import AppText from '../../components/waste/AppText';
import Button from '../../components/waste/Button';
import Card from '../../components/waste/Card';
import Chip from '../../components/waste/Chip';
import StatusBadge from '../../components/waste/StatusBadge';
import type { UserTabParamList } from '../../navigation/UserNavigator';
import type { WasteStackParamList } from '../../navigation/WasteNavigator';
import { colors, radii } from '../../theme/wasteTheme';
import type { WasteListing, WasteSummary } from '../../types/waste';
import {
  deleteListing,
  errorMessage,
  getMyListings,
  getSummary,
  updateListing,
} from '../../services/waste.service';

type Props = NativeStackScreenProps<WasteStackParamList, 'MyListings'>;
type Scope = 'active' | 'scheduled' | 'history' | 'drafts';

const TABS: { key: Scope; label: string }[] = [
  { key: 'active', label: 'Active' },
  { key: 'scheduled', label: 'Scheduled' },
  { key: 'history', label: 'History' },
  { key: 'drafts', label: 'Drafts' },
];

const SIZE_LABEL: Record<string, string> = {
  small: 'Small Bag',
  medium: 'Medium Bin',
  bulk: 'Bulk Crate',
};

const POINTS_PER_KG = 15; // placeholder, same rate the backend uses
const MAX_PER_REQUEST = 20; // the API accepts up to 20 listings in one request

const EMPTY_TEXT: Record<Scope, string> = {
  active: 'No active listings yet. Tap "+ New Waste" to list your first load.',
  scheduled: 'Nothing scheduled. Request a collection from an active listing.',
  history: 'Completed and cancelled listings will appear here.',
  drafts: 'Listings you save as a draft will appear here.',
};

export default function MyListingsScreen({ navigation }: Props) {
  const [scope, setScope] = useState<Scope>('active');
  const [listings, setListings] = useState<WasteListing[]>([]);
  const [summary, setSummary] = useState<WasteSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [selecting, setSelecting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const load = useCallback(async (s: Scope, spinner: boolean) => {
    if (spinner) setLoading(true);
    setError(null);
    try {
      const [list, sum] = await Promise.all([getMyListings(s), getSummary()]);
      setListings(list);
      setSummary(sum);
    } catch (e) {
      setError(errorMessage(e, 'Could not load your listings.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Runs when the screen opens, when you come back to it, and when the tab changes
  useFocusEffect(
    useCallback(() => {
      setSelecting(false);
      setSelectedIds([]);
      load(scope, true);
    }, [scope, load])
  );

  const onRefresh = () => {
    setRefreshing(true);
    load(scope, false);
  };

  const toggle = (id: string) =>
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= MAX_PER_REQUEST) {
        Alert.alert('Limit reached', `You can include up to ${MAX_PER_REQUEST} listings in one request.`);
        return prev;
      }
      return [...prev, id];
    });

  const stopSelecting = () => {
    setSelecting(false);
    setSelectedIds([]);
  };

  const confirmDelete = (item: WasteListing) => {
    Alert.alert('Delete listing?', `"${item.title}" will be removed. This cannot be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setBusyId(item.id);
          try {
            await deleteListing(item.id);
            await load(scope, false);
          } catch (e) {
            Alert.alert('Could not delete', errorMessage(e, 'Please try again.'));
          } finally {
            setBusyId(null);
          }
        },
      },
    ]);
  };

  // A draft becomes an active listing (the edit endpoint needs the full listing back)
  const publish = async (item: WasteListing) => {
    setBusyId(item.id);
    try {
      await updateListing(item.id, {
        categoryId: item.category_id,
        description: item.description || undefined,
        quantity: Number(item.quantity),
        unit: item.unit,
        containerSize: item.container_size ?? 'medium',
        isCleaned: !!item.is_cleaned,
        isSorted: !!item.is_sorted,
        pathway: item.pathway,
        status: 'active',
        photos: (item.images ?? []).map((p) => ({ url: p.url, label: p.label ?? undefined })),
      });
      await load(scope, false);
    } catch (e) {
      Alert.alert('Could not publish', errorMessage(e, 'Please try again.'));
    } finally {
      setBusyId(null);
    }
  };

  const counts = summary?.counts;
  const total = counts ? counts.active + counts.scheduled + counts.history + counts.drafts : 0;
  const recycledKg = summary?.recycled_kg ?? 0;
  const availableCount = listings.filter((l) => l.status === 'active').length;
  const selectedKg = listings
    .filter((l) => selectedIds.includes(l.id) && l.unit === 'kg')
    .reduce((sum, l) => sum + Number(l.quantity), 0);

  const header = (
    <View style={styles.header}>
      <View style={styles.statsRow}>
        <Stat label="Active" value={String(counts?.active ?? 0)} />
        <Stat label="Recycled" value={`${recycledKg} kg`} />
        <Stat label="Earned" value={`${Math.round(recycledKg * POINTS_PER_KG)} pts`} />
      </View>

      <View style={styles.rowBetween}>
        <AppText variant="section">My Listings ({total} Total)</AppText>
        <Button
          label="New Waste"
          icon="add"
          variant="lime"
          onPress={() => navigation.navigate('AddListing')}
          style={styles.newButton}
        />
      </View>

      <View style={styles.tabs}>
        {TABS.map((t) => (
          <Chip
            key={t.key}
            label={t.label}
            count={counts?.[t.key]}
            selected={scope === t.key}
            onPress={() => setScope(t.key)}
          />
        ))}
      </View>

      {scope === 'active' && availableCount >= 2 && (
        <View style={styles.selectRow}>
          <Button
            label={selecting ? 'Cancel selection' : 'Select several'}
            icon={selecting ? 'close' : 'checkbox-outline'}
            variant="linkText"
            onPress={() => (selecting ? stopSelecting() : setSelecting(true))}
          />
        </View>
      )}
    </View>
  );

  const footer = (
    <Card tone="mint" style={styles.historyCard}>
      <View style={styles.rowBetween}>
        <View style={styles.historyText}>
          <AppText variant="label">Recent recycling history</AppText>
          <AppText variant="number">{recycledKg} kg recycled</AppText>
          <AppText variant="caption">Your completed collections add up here.</AppText>
        </View>
        <Button label="View all" variant="linkText" onPress={() => setScope('history')} />
      </View>
    </Card>
  );

  return (
    <View style={styles.screen}>
      <FlatList
        style={styles.screen}
        contentContainerStyle={selecting ? styles.listWithBar : styles.list}
        data={loading ? [] : listings}
        extraData={[selecting, selectedIds]}
        keyExtractor={(l) => l.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        ListHeaderComponent={header}
        ListFooterComponent={loading ? undefined : footer}
        ListEmptyComponent={
          loading ? (
            <ActivityIndicator color={colors.primary} style={styles.loader} />
          ) : error ? (
            <Card tone="amber" style={styles.errorCard}>
              <AppText variant="bodyStrong">Could not load your listings</AppText>
              <AppText variant="muted">{error}</AppText>
              <Button label="Try again" variant="soft" onPress={() => load(scope, true)} />
            </Card>
          ) : (
            <Card style={styles.emptyCard}>
              <Ionicons name="leaf-outline" size={32} color={colors.primary} />
              <AppText variant="muted" style={styles.centerText}>
                {EMPTY_TEXT[scope]}
              </AppText>
            </Card>
          )
        }
        renderItem={({ item }) => {
          const selectable = selecting && item.status === 'active';
          return (
            <Pressable
              onPress={() =>
                selectable
                  ? toggle(item.id)
                  : navigation.navigate('ListingDetail', { id: item.id })
              }
            >
              <ListingCard
                item={item}
                busy={busyId === item.id}
                selecting={selecting}
                selected={selectedIds.includes(item.id)}
                onRequest={() => navigation.navigate('RequestCollection', { listingIds: [item.id] })}
                onEdit={() => navigation.navigate('EditListing', { id: item.id })}
                onTrack={() =>
                  item.request_id
                    ? navigation
                        .getParent<BottomTabNavigationProp<UserTabParamList>>()
                        ?.navigate('TrackTab', { pickupId: item.request_id })
                    : Alert.alert('No request found', 'This listing has no active collection request.')
                }
                onDelete={() => confirmDelete(item)}
                onPublish={() => publish(item)}
              />
            </Pressable>
          );
        }}
      />

      {selecting && (
        <View style={styles.bar}>
          <View style={styles.barText}>
            <AppText variant="bodyStrong">
              {selectedIds.length} selected · {selectedKg} kg
            </AppText>
            <AppText variant="caption">One collector visit for all of them</AppText>
          </View>
          <Button
            label="Request Collection"
            icon="car-outline"
            disabled={selectedIds.length === 0}
            onPress={() => navigation.navigate('RequestCollection', { listingIds: selectedIds })}
          />
        </View>
      )}
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Card style={styles.stat}>
      <AppText variant="caption">{label}</AppText>
      <AppText variant="number">{value}</AppText>
    </Card>
  );
}

type CardProps = {
  item: WasteListing;
  busy: boolean;
  selecting: boolean;
  selected: boolean;
  onRequest: () => void;
  onEdit: () => void;
  onTrack: () => void;
  onDelete: () => void;
  onPublish: () => void;
};

function ListingCard({
  item,
  busy,
  selecting,
  selected,
  onRequest,
  onEdit,
  onTrack,
  onDelete,
  onPublish,
}: CardProps) {
  const photo = item.images?.[0]?.url;
  const weight = `${Number(item.quantity)} ${item.unit}`;
  const size = item.container_size ? SIZE_LABEL[item.container_size] : null;
  const code = item.listing_code ? `#${item.listing_code}` : '';
  const showCheckbox = selecting && item.status === 'active';

  return (
    <Card style={[styles.card, showCheckbox && selected && styles.cardSelected]}>
      <View style={styles.cardTop}>
        {showCheckbox && (
          <Ionicons
            name={selected ? 'checkbox' : 'square-outline'}
            size={26}
            color={selected ? colors.primary : colors.textMuted}
          />
        )}
        {photo ? (
          <Image source={{ uri: photo }} style={styles.thumb} />
        ) : (
          <View style={[styles.thumb, styles.thumbEmpty]}>
            <Ionicons name="image-outline" size={24} color={colors.primary} />
          </View>
        )}
        <View style={styles.cardInfo}>
          <View style={styles.rowBetween}>
            <AppText variant="caption">{code}</AppText>
            <StatusBadge status={item.status} />
          </View>
          <AppText variant="section" numberOfLines={1}>
            {item.title}
          </AppText>
          <AppText variant="muted" numberOfLines={1}>
            {item.category_name} · {weight}
            {size ? ` · ${size}` : ''}
          </AppText>
        </View>
      </View>

      {!selecting && item.status === 'active' && (
        <View style={styles.actions}>
          <Button
            label="Request Collection"
            icon="car-outline"
            onPress={onRequest}
            disabled={busy}
            style={styles.flex}
          />
          <Button label="Edit" variant="soft" onPress={onEdit} disabled={busy} />
          <TrashButton onPress={onDelete} busy={busy} />
        </View>
      )}

      {!selecting && item.status === 'draft' && (
        <View style={styles.actions}>
          <Button
            label="Publish Listing"
            icon="cloud-upload-outline"
            variant="lime"
            onPress={onPublish}
            loading={busy}
            style={styles.flex}
          />
          <Button label="Edit" variant="soft" onPress={onEdit} disabled={busy} />
          <TrashButton onPress={onDelete} busy={busy} />
        </View>
      )}

      {!selecting && (item.status === 'requested' || item.status === 'scheduled') && (
        <Button
          label={item.status === 'scheduled' ? 'Track Live Hauler' : 'View Request'}
          icon="navigate-outline"
          onPress={onTrack}
        />
      )}
    </Card>
  );
}

function TrashButton({ onPress, busy }: { onPress: () => void; busy: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={busy} style={styles.trash}>
      <Ionicons name="trash-outline" size={20} color={colors.danger} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  list: { padding: 16, paddingBottom: 40, gap: 12 },
  listWithBar: { padding: 16, paddingBottom: 120, gap: 12 },
  header: { gap: 16, paddingBottom: 8 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  statsRow: { flexDirection: 'row', gap: 10 },
  stat: { flex: 1, padding: 12, gap: 2 },
  newButton: { paddingVertical: 10, paddingHorizontal: 14 },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  selectRow: { alignItems: 'flex-start' },
  historyCard: { marginTop: 8 },
  historyText: { flex: 1, gap: 2 },
  loader: { marginTop: 32 },
  errorCard: { gap: 8 },
  emptyCard: { alignItems: 'center', gap: 8, paddingVertical: 28 },
  centerText: { textAlign: 'center' },
  card: { gap: 12 },
  cardSelected: { borderWidth: 2, borderColor: colors.primary },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cardInfo: { flex: 1, gap: 4 },
  thumb: { width: 76, height: 76, borderRadius: radii.md },
  thumbEmpty: { backgroundColor: colors.mint, alignItems: 'center', justifyContent: 'center' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flex: { flex: 1 },
  trash: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.dangerSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  barText: { flex: 1 },
});