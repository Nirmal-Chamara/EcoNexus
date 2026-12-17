import { useCallback, useState } from 'react';
import { Alert, ScrollView, Share, StyleSheet, TextInput, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeMapView, SafeMarker } from '../../components/common/SafeMapView';
import QRCode from 'react-native-qrcode-svg';
import * as Location from 'expo-location';
import type { WasteStackParamList } from '../../navigation/WasteNavigator';
import AppText from '../../components/waste/AppText';
import Button from '../../components/waste/Button';
import Card from '../../components/waste/Card';
import { colors } from '../../theme/wasteTheme';
import { apiClient } from '../../services/api';
import { errorMessage } from '../../services/waste.service';

type Pickup = {
  verification_pin?: string; collector_name?: string;
  id: string;
  status: string;
  pickup_address: string;
  pickup_date: string;
  time_slot: string;
  pickup_lat: number | null;
  pickup_lng: number | null;
  events: { status: string; note: string | null; created_at: string }[];
  items: { id: string; title: string; quantity: number; unit: string }[];
};

function localDate(offset: number) {
  const day = new Date();
  day.setDate(day.getDate() + offset);
  return new Date(day.getTime() - day.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export function RequestCollectionScreen({
  route,
  navigation,
}: NativeStackScreenProps<WasteStackParamList, 'RequestCollection'>) {
  const { listingIds } = route.params;
  const [address, setAddress] = useState('');
  const [date, setDate] = useState(localDate(1));
  const [slot, setSlot] = useState('morning');
  const [pin, setPin] = useState<{ pickupLat: number; pickupLng: number }>();
  const [busy, setBusy] = useState(false);

  const [showMap, setShowMap] = useState(false);
  const [touchingMap, setTouchingMap] = useState(false);
  const [mapKey, setMapKey] = useState(0);

  const [locationHint, setLocationHint] = useState('');

  function placePin(coords: { latitude: number; longitude: number }) {
    setPin({ pickupLat: coords.latitude, pickupLng: coords.longitude });
    setMapKey((k) => k + 1);
    setLocationHint('');
  }

  async function locateCurrent() {
    if (!(await Location.hasServicesEnabledAsync())) {
      setLocationHint('Turn on device location or tap the map to choose a pickup point.');
      return;
    }
    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
      const fix = await Promise.race([
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
        new Promise<null>((resolve) => {
          timeout = setTimeout(() => resolve(null), 12000);
        }),
      ]);
      if (fix) {
        placePin(fix.coords);
        return;
      }
    } catch {
      // Android can report an unavailable fix even with location services enabled.
    } finally {
      clearTimeout(timeout);
    }

    const recent = await Location.getLastKnownPositionAsync({
      maxAge: 120000,
      requiredAccuracy: 100,
    }).catch(() => null);
    if (recent) {
      Alert.alert(
        'Use recent location?',
        'GPS is unavailable. This location is under two minutes old. Check the pin before submitting.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Use recent location', onPress: () => placePin(recent.coords) },
        ]
      );
      return;
    }
    setLocationHint('No GPS fix yet. Retry, search for an address or tap the map.');
  }

  async function locate(byAddress: boolean) {
    setBusy(true);
    setShowMap(true);
    setLocationHint('');
    try {
      if (!(await Location.requestForegroundPermissionsAsync()).granted) {
        Alert.alert('Location access off', 'Tap the map to set the pickup point manually.');
        return;
      }
      if (!byAddress) {
        await locateCurrent();
        return;
      }
      const coords = (await Location.geocodeAsync(address.trim()))[0];
      if (!coords) {
        Alert.alert('Address not found', 'Tap the map to set the pickup point.');
        return;
      }
      placePin(coords);
    } catch (e) {
      Alert.alert('Could not attach location', errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    setBusy(true);
    try {
      const result = await apiClient.post('/waste/requests', {
        listingIds,
        pickupAddress: address.trim(),
        pickupDate: date,
        timeSlot: slot,
        ...pin,
      });
      navigation.replace('RequestDetails', { id: result.data.data.id });
    } catch (e) {
      Alert.alert('Could not request collection', errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView
      scrollEnabled={!touchingMap}
      contentContainerStyle={styles.page}
      keyboardShouldPersistTaps="handled"
    >
      <AppText variant="title">Schedule pickup</AppText>
      <AppText>
        {listingIds.length} {listingIds.length === 1 ? 'listing' : 'listings'} selected
      </AppText>
      <AppText variant="label">Pickup address</AppText>
      <TextInput
        style={styles.field}
        placeholder="House number, street and town"
        placeholderTextColor={colors.textMuted}
        value={address}
        onChangeText={(text) => {
          setAddress(text);
          setPin(undefined);
        }}
        maxLength={300}
      />
      <AppText variant="label">Pickup point</AppText>
      <Button
        variant="soft"
        disabled={busy || address.trim().length < 5}
        label="Find address on map"
        onPress={() => locate(true)}
      />
      <View style={styles.options}>
        <Button
          variant="linkText"
          disabled={busy}
          label="Use current location"
          onPress={() => locate(false)}
        />
        {!showMap && (
          <Button variant="linkText" label="Pick on map" onPress={() => setShowMap(true)} />
        )}
      </View>
      {!!locationHint && <AppText variant="muted">{locationHint}</AppText>}
      {showMap && (
        <>
          <AppText>
            {pin
              ? 'Drag the map to explore. Tap anywhere or hold and drag the pin to move it.'
              : 'Zoom in and tap your pickup point.'}
          </AppText>
          <View
            onTouchStart={() => setTouchingMap(true)}
            onTouchEnd={(event) => {
              if (event.nativeEvent.touches.length === 0) setTouchingMap(false);
            }}
            onTouchCancel={() => setTouchingMap(false)}
          >
            <SafeMapView
              scrollEnabled
              zoomEnabled
              key={mapKey}
              style={styles.map}
              initialRegion={{
                latitude: pin?.pickupLat ?? 7.87,
                longitude: pin?.pickupLng ?? 80.77,
                latitudeDelta: pin ? 0.012 : 6,
                longitudeDelta: pin ? 0.012 : 6,
              }}
              onPress={({ nativeEvent: { coordinate } }) => {
                setLocationHint('');
                setPin({ pickupLat: coordinate.latitude, pickupLng: coordinate.longitude });
              }}
            >
              {pin && (
                <SafeMarker
                  draggable
                  onDragEnd={({ nativeEvent: { coordinate } }) => {
                    setLocationHint('');
                    setPin({ pickupLat: coordinate.latitude, pickupLng: coordinate.longitude });
                    setTouchingMap(false);
                  }}
                  coordinate={{ latitude: pin.pickupLat, longitude: pin.pickupLng }}
                />
              )}
            </SafeMapView>
          </View>
        </>
      )}
      <AppText variant="label">Pickup date (YYYY-MM-DD)</AppText>
      <TextInput style={styles.field} value={date} onChangeText={setDate} maxLength={10} />
      <AppText variant="label">Time slot</AppText>
      <View style={styles.options}>
        {['morning', 'afternoon', 'evening'].map((time) => (
          <Button
            key={time}
            label={time}
            variant={slot === time ? 'primary' : 'soft'}
            onPress={() => setSlot(time)}
          />
        ))}
      </View>
      <Button
        label="Request collection"
        loading={busy}
        disabled={
          !pin ||
          busy ||
          address.trim().length < 5 ||
          !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
          date < localDate(0)
        }
        onPress={submit}
      />
    </ScrollView>
  );
}

export function RequestDetailsScreen({
  route,
}: NativeStackScreenProps<WasteStackParamList, 'RequestDetails'>) {
  const path = '/waste/requests/' + route.params.id;
  const [pickup, setPickup] = useState<Pickup>();
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [busy, setBusy] = useState(false);
  useFocusEffect(
    useCallback(() => {
      if (refresh > 0) setError('');
      let active = true;
      let timer: ReturnType<typeof setTimeout>;
      async function load() {
        try {
          const { data } = await apiClient.get<{ data: Pickup }>(path);
          if (!active) return;
          setPickup(data.data);
          setError('');
          if (['completed', 'cancelled'].includes(data.data.status)) return;
        } catch (e) {
          if (active) setError(errorMessage(e));
        }
        if (active) timer = setTimeout(load, 15000);
      }
      void load();
      return () => {
        active = false;
        clearTimeout(timer);
      };
    }, [path, refresh])
  );

  async function cancel() {
    setBusy(true);
    try {
      const { data } = await apiClient.put<{ data: Pickup }>(path + '/cancel');
      setPickup(data.data);
      setRefresh((n) => n + 1);
    } catch (e) {
      Alert.alert('Could not cancel', errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.page}>
      {!!error && (
        <Card>
          <AppText color={colors.danger}>{error}</AppText>
          <Button label="Retry" onPress={() => setRefresh((n) => n + 1)} />
        </Card>
      )}
      {!pickup && !error && <AppText>Loading pickup...</AppText>}
      {pickup && (
        <>
          <Card tone="mint">
            <AppText variant="title">{pickup.status.replace(/_/g, ' ').toUpperCase()}</AppText>
            <AppText>
              {pickup.pickup_date.slice(0, 10)} Ãƒâ€šÃ‚Â· {pickup.time_slot}
            </AppText>
            <AppText>{pickup.pickup_address}</AppText>
            {!!pickup.collector_name && pickup.status!=='cancelled' && <AppText>Collector: {pickup.collector_name}</AppText>}
            {!!pickup.verification_pin && <><AppText variant="section">Pickup PIN: {pickup.verification_pin}</AppText><AppText>Give this code to the collector at handover.</AppText></>}
          </Card>
          {pickup.items.map((item) => (
            <AppText key={item.id}>
              {item.title} Ãƒâ€šÃ‚Â· {item.quantity} {item.unit}
            </AppText>
          ))}
          <AppText variant="section">Pickup timeline</AppText>
          {pickup.events.map((event, i) => (
            <Card key={i}>
              <AppText variant="bodyStrong">{event.note || event.status}</AppText>
              <AppText variant="muted">{new Date(event.created_at).toLocaleString()}</AppText>
            </Card>
          ))}
          {!['cancelled', 'completed'].includes(pickup.status) && (
            <>
              <View style={styles.code}>
                <QRCode value={pickup.id} size={155} />
                <AppText variant="caption">Pickup request ID</AppText>
              </View>
              <Button
                label="Share location"
                onPress={() =>
                  Share.share({
                    message:
                      'https://maps.google.com/?q=' +
                      encodeURIComponent(
                        pickup.pickup_lat != null && pickup.pickup_lng != null
                          ? pickup.pickup_lat + ',' + pickup.pickup_lng
                          : pickup.pickup_address
                      ),
                  }).catch((e) => Alert.alert('Could not share', errorMessage(e)))
                }
              />
            </>
          )}
          {['pending', 'accepted'].includes(pickup.status) && (
            <Button
              label="Cancel request"
              variant="dangerText"
              loading={busy}
              disabled={busy}
              onPress={() =>
                Alert.alert('Cancel pickup?', 'Your listings will become active again.', [
                  { text: 'Keep pickup', style: 'cancel' },
                  { text: 'Cancel request', style: 'destructive', onPress: cancel },
                ])
              }
            />
          )}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  map: { height: 230 },
  page: { padding: 20, gap: 14 },
  field: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    padding: 16,
    color: colors.ink,
  },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  code: {
    alignItems: 'center',
    padding: 20,
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: 16,
  },
});
