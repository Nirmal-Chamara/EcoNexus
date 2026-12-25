import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Image, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import AppText from '../../components/waste/AppText';
import Button from '../../components/waste/Button';
import Card from '../../components/waste/Card';
import StatusBadge from '../../components/waste/StatusBadge';
import { colors, radii } from '../../theme/wasteTheme';
import type { WasteListing } from '../../types/waste';
import { deleteListing, errorMessage, getListing } from '../../services/waste.service';

const SIZE_LABEL: Record<string, string> = {
  small: 'Small Bag',
  medium: 'Medium Bin',
  bulk: 'Bulk Crate',
};

type Props = {
  id: string;
  onRequest: () => void;
  onEdit: () => void;
  onTrack: (requestId: string) => void;
  onDeleted: () => void;
};

export default function ListingDetailScreen({ id, onRequest, onEdit, onTrack, onDeleted }: Props) {
  const [item, setItem] = useState<WasteListing | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItem(await getListing(id));
    } catch (e) {
      setError(errorMessage(e, 'Could not load this listing.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  // Reloads when you come back from editing
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const confirmDelete = () => {
    Alert.alert('Delete listing?', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setDeleting(true);
          try {
            await deleteListing(id);
            onDeleted();
          } catch (e) {
            Alert.alert('Could not delete', errorMessage(e, 'Please try again.'));
            setDeleting(false);
          }
        },
      },
    ]);
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (error || !item) {
    return (
      <View style={[styles.center, styles.centerPadded]}>
        <AppText variant="bodyStrong">Could not load this listing</AppText>
        <AppText variant="muted" style={styles.centerText}>
          {error}
        </AppText>
        <Button label="Try again" variant="soft" onPress={load} />
      </View>
    );
  }

  const images = item.images ?? [];
  const editable = item.status === 'draft' || item.status === 'active';
  const requestId = item.request_id;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {/* Photos */}
      {images.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.photoRow}
        >
          {images.map((img, i) => (
            <View key={`${img.url}-${i}`} style={styles.photoBox}>
              <Image source={{ uri: img.url }} style={styles.photo} />
              {!!img.label && (
                <View style={styles.photoLabel}>
                  <AppText variant="caption" color={colors.white}>
                    {img.label}
                  </AppText>
                </View>
              )}
            </View>
          ))}
        </ScrollView>
      ) : (
        <View style={[styles.photoBox, styles.photoEmpty]}>
          <Ionicons name="image-outline" size={36} color={colors.primary} />
        </View>
      )}

      {/* Title */}
      <View style={styles.block}>
        <View style={styles.rowBetween}>
          <AppText variant="caption">{item.listing_code ? `#${item.listing_code}` : ''}</AppText>
          <StatusBadge status={item.status} />
        </View>
        <AppText variant="title">{item.title}</AppText>
        <AppText variant="muted">{item.category_name}</AppText>
      </View>

      {/* Facts */}
      <Card style={styles.facts}>
        <Row label="Weight" value={`${Number(item.quantity)} ${item.unit}`} />
        {item.container_size && (
          <Row label="Container" value={SIZE_LABEL[item.container_size] ?? item.container_size} />
        )}
        <Row label="Cleaned and rinsed" value={item.is_cleaned ? 'Yes' : 'No'} />
        <Row label="Sorted by material" value={item.is_sorted ? 'Yes' : 'No'} />
        {item.created_at && (
          <Row
            label="Listed on"
            value={new Date(item.created_at).toLocaleDateString('en-US', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            })}
          />
        )}
      </Card>

      {!!item.description && (
        <View style={styles.block}>
          <AppText variant="section">Instructions for collector</AppText>
          <Card>
            <AppText variant="body">{item.description}</AppText>
          </Card>
        </View>
      )}

      {/* Reward */}
      <Card tone="amber">
        <AppText variant="label" color={colors.amberText}>
          Estimated impact reward
        </AppText>
        <AppText variant="number">+{item.estimated_points ?? 0} EcoPoints</AppText>
        <AppText variant="caption">Final points depend on the verified weight at pickup.</AppText>
      </Card>

      {/* Actions */}
      {item.status === 'active' && (
        <Button label="Request Collection" icon="car-outline" onPress={onRequest} />
      )}
      {(item.status === 'requested' || item.status === 'scheduled') && !!requestId && (
        <Button
          label={item.status === 'scheduled' ? 'Track Live Hauler' : 'View Request'}
          icon="navigate-outline"
          onPress={() => onTrack(requestId)}
        />
      )}
      {editable && (
        <View style={styles.actions}>
          <Button label="Edit" variant="soft" onPress={onEdit} style={styles.flex} />
          <Button
            label="Delete"
            variant="dangerText"
            loading={deleting}
            onPress={confirmDelete}
            style={styles.flex}
          />
        </View>
      )}
    </ScrollView>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.rowBetween}>
      <AppText variant="muted">{label}</AppText>
      <AppText variant="bodyStrong">{value}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, paddingBottom: 40, gap: 16 },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  centerPadded: { padding: 24, gap: 12 },
  centerText: { textAlign: 'center' },
  flex: { flex: 1 },
  block: { gap: 6 },
  facts: { gap: 12 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  photoRow: { gap: 10 },
  photoBox: { width: 280, height: 200, borderRadius: radii.lg, overflow: 'hidden' },
  photo: { width: '100%', height: '100%' },
  photoEmpty: {
    width: '100%',
    backgroundColor: colors.mint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoLabel: {
    position: 'absolute',
    left: 10,
    bottom: 10,
    backgroundColor: colors.overlay,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: radii.pill,
  },
  actions: { flexDirection: 'row', gap: 8 },
});