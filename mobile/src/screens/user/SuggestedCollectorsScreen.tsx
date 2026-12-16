import { useCallback, useState } from 'react';
import { Alert, FlatList, Linking, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import * as Location from 'expo-location';
import Ionicons from '@expo/vector-icons/Ionicons';
import type { UserTabParamList } from '../../navigation/UserNavigator';
import { apiClient } from '../../services/api';
import { errorMessage } from '../../services/waste.service';
import AppText from '../../components/waste/AppText';
import Button from '../../components/waste/Button';
import Chip from '../../components/waste/Chip';
import Card from '../../components/waste/Card';
import { colors } from '../../theme/wasteTheme';

const cities = [
  { label: 'Colombo', latitude: 6.9271, longitude: 79.8612 },
  { label: 'Ratnapura', latitude: 6.6828, longitude: 80.3992 },
];

type Center = {
  user_id: string;
  organization_name: string;
  contact_phone: string | null;
  address_text: string | null;
  latitude: number | null;
  longitude: number | null;
  accepted_categories: { name: string }[];
};
type Hauler = {
  name: string;
  vehicle_type: string | null;
  capacity: number | null;
  completed_pickups: number;
  within_km: number;
};
type Result = Center | Hauler;

function distance(origin: (typeof cities)[number], center: Center) {
  if (center.latitude == null || center.longitude == null) return Infinity;
  const rad = Math.PI / 180;
  const a =
    Math.sin(((center.latitude - origin.latitude) * rad) / 2) ** 2 +
    Math.cos(origin.latitude * rad) *
      Math.cos(center.latitude * rad) *
      Math.sin(((center.longitude - origin.longitude) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(a)));
}

async function open(url: string) {
  try {
    await Linking.openURL(url);
  } catch {
    Alert.alert('Could not open link', 'Check that a compatible app is installed.');
  }
}

export default function SuggestedCollectorsScreen({
  navigation,
}: BottomTabScreenProps<UserTabParamList, 'Explore'>) {
  const [origin, setOrigin] = useState(cities[0]);
  const [locating, setLocating] = useState(false);
  const [haulers, setHaulers] = useState(false);
  const [query, setQuery] = useState('');
  const [rows, setRows] = useState<Result[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const refresh = () => setOrigin((point) => ({ ...point }));

  useFocusEffect(
    useCallback(() => {
      const controller = new AbortController();
      const config = { signal: controller.signal };
      async function load() {
        setLoading(true);
        setError('');
        setRows([]);
        try {
          const response = haulers
            ? await apiClient.post<{ data: Hauler[] }>(
                '/collector/nearby',
                { latitude: origin.latitude, longitude: origin.longitude },
                config
              )
            : await apiClient.get<{ data: Center[] }>('/recycling/public/centers', config);
          if (!controller.signal.aborted) setRows(response.data.data);
        } catch (e) {
          if (!controller.signal.aborted)
            setError(errorMessage(e, 'Could not load the directory.'));
        } finally {
          if (!controller.signal.aborted) setLoading(false);
        }
      }
      void load();
      return () => controller.abort();
    }, [origin, haulers])
  );

  async function locate() {
    setLocating(true);
    try {
      if (
        !(await Location.requestForegroundPermissionsAsync()).granted ||
        !(await Location.hasServicesEnabledAsync())
      ) {
        Alert.alert('Location unavailable', 'Enable location access or select a city.');
        return;
      }
      const { coords } = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      setOrigin({ label: 'Near me', latitude: coords.latitude, longitude: coords.longitude });
    } catch {
      Alert.alert('No location found', 'Choose a city or try again outdoors.');
    } finally {
      setLocating(false);
    }
  }

  const term = query.trim().toLowerCase();
  const results = rows
    .filter((row) => {
      if ('user_id' in row)
        return (
          !haulers &&
          [row.organization_name, row.address_text, ...row.accepted_categories.map((c) => c.name)]
            .join(' ')
            .toLowerCase()
            .includes(term)
        );
      return (
        haulers &&
        [row.name, row.vehicle_type?.replace(/_/g, ' ')].join(' ').toLowerCase().includes(term)
      );
    })
    .sort((a, b) =>
      'user_id' in a && 'user_id' in b ? distance(origin, a) - distance(origin, b) : 0
    );

  function renderItem({ item }: { item: Result }) {
    if (!('user_id' in item))
      return (
        <Card style={styles.card}>
          <View style={styles.row}>
            <Ionicons name="car-outline" size={23} color={colors.primary} />
            <AppText variant="section">{item.name}</AppText>
          </View>
          <AppText color={colors.primary}>Available within {item.within_km} km</AppText>
          <AppText variant="muted">
            {item.vehicle_type?.replace(/_/g, ' ') || 'Hauler'}
            {item.capacity ? ' Â· ' + item.capacity + ' kg capacity' : ''} Â·{' '}
            {item.completed_pickups} pickups
          </AppText>
        </Card>
      );
    const km = distance(origin, item);
    const destination = Number.isFinite(km)
      ? item.latitude + ',' + item.longitude
      : item.address_text;
    const phone = item.contact_phone?.replace(/[^+0-9]/g, '');
    return (
      <Card style={styles.card}>
        <AppText variant="section">{item.organization_name}</AppText>
        {Number.isFinite(km) && <AppText color={colors.primary}>{km.toFixed(1)} km away</AppText>}
        {!!item.address_text && <AppText variant="muted">{item.address_text}</AppText>}
        {!!item.accepted_categories.length && (
          <AppText>{item.accepted_categories.map((c) => c.name).join(' Â· ')}</AppText>
        )}
        <View style={styles.row}>
          {!!destination && (
            <Button
              label="Directions"
              icon="navigate-outline"
              onPress={() =>
                open(
                  'https://www.google.com/maps/dir/?api=1&destination=' +
                    encodeURIComponent(destination)
                )
              }
            />
          )}
          {!!phone && (
            <Button
              label="Call"
              variant="soft"
              icon="call-outline"
              onPress={() => open('tel:' + phone)}
            />
          )}
        </View>
      </Card>
    );
  }

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <FlatList<Result>
        contentContainerStyle={styles.page}
        keyboardShouldPersistTaps="handled"
        refreshing={loading}
        onRefresh={refresh}
        data={results}
        renderItem={renderItem}
        keyExtractor={(r, i) => ('user_id' in r ? r.user_id : 'hauler-' + i)}
        ListHeaderComponent={
          <View style={styles.header}>
            <AppText variant="title">Explore</AppText>
            <View style={styles.row}>
              <Chip
                label="Centers"
                selected={!haulers}
                onPress={() => {
                  setHaulers(false);
                  setQuery('');
                }}
              />
              <Chip
                label="Haulers"
                selected={haulers}
                onPress={() => {
                  setHaulers(true);
                  setQuery('');
                }}
              />
            </View>
            <View style={styles.search}>
              <Ionicons name="search-outline" size={20} color={colors.textMuted} />
              <TextInput
                style={styles.input}
                accessibilityLabel="Search directory"
                value={query}
                onChangeText={setQuery}
                placeholder={haulers ? 'Name or vehicle' : 'Center, area or material'}
                placeholderTextColor={colors.textMuted}
              />
            </View>
            <View style={styles.row}>
              {cities.map((city) => (
                <Chip
                  key={city.label}
                  label={city.label}
                  selected={city.label === origin.label}
                  onPress={() => setOrigin(city)}
                />
              ))}
              <Button
                label="Near me"
                variant="linkText"
                loading={locating}
                disabled={locating}
                icon="locate-outline"
                onPress={locate}
              />
            </View>
            <AppText variant="muted">
              {haulers ? 'Available within 50 km' : 'Nearest centers first'} Â· {origin.label}
            </AppText>
            {haulers && (
              <Card tone="mint" style={styles.card}>
                <AppText variant="bodyStrong">Need a pickup?</AppText>
                <AppText>
                  Select an active listing to request collection. Requests are open to available
                  haulers.
                </AppText>
                <Button
                  label="Choose listing"
                  onPress={() => navigation.navigate('Activity', { screen: 'MyListings' })}
                />
              </Card>
            )}
          </View>
        }
        ListEmptyComponent={
          <Card style={styles.card}>
            <AppText>
              {loading
                ? 'Searchingâ€¦'
                : error ||
                  (term
                    ? 'No matches. Try a different search.'
                    : haulers
                      ? 'No available haulers within 50 km. Try another location.'
                      : 'No active recycling centers are listed yet.')}
            </AppText>
            {!loading && (
              <Button
                variant="soft"
                label={term && !error ? 'Clear search' : 'Retry'}
                onPress={term && !error ? () => setQuery('') : refresh}
              />
            )}
          </Card>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  page: { padding: 18, gap: 14, paddingBottom: 36 },
  header: { gap: 14 },
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  card: { gap: 10 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    paddingHorizontal: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
  },
  input: { flex: 1, color: colors.ink, fontSize: 16, minHeight: 50 },
});
