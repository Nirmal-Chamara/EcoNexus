import { Contact, Discussions } from '../../components/common/PartnerTools';
import CurrentLocation from '../../components/common/CurrentLocation';
import { userService } from '../../services/user.service';
import { useCallback, useState, useEffect, useRef } from 'react';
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
  verification_pin?: string;
  collector_name?: string;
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
  const { listingIds, partner } = route.params;
  const [dropoff, setDropoff] = useState(partner?.role === 'RECYCLING_CENTER');
  const [phone, setPhone] = useState('');
  const contact = phone.replace(/[\s()-]/g, '');
  const [address, setAddress] = useState('');
  const [saved, setSaved] = useState('');
  const edited = useRef(false);
  useEffect(() => {
    let active = true;
    userService
      .getMe()
      .then((profile) => {
        if (!active) return;
        const value = profile.address_text || '';
        setPhone((old) => old || profile.phone || '');
        setSaved(value);
        if (!edited.current) setAddress(value);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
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

  async function locateAddress() {
    setBusy(true);
    setShowMap(true);
    setLocationHint('');
    try {
      if (!(await Location.requestForegroundPermissionsAsync()).granted) {
        Alert.alert('Location access off', 'Tap the map to set the pickup point manually.');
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
        pickupAddress: dropoff && partner ? partner.address : address.trim(),
        contactPhone: contact,
        transport: dropoff ? 'dropoff' : 'pickup',
        dispatchMode: partner ? 'specific' : 'smart',
        preferredCollectorId: partner?.id,
        pickupDate: date,
        timeSlot: slot,
        ...(!dropoff ? pin : {}),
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
      <AppText variant="title">{dropoff ? 'Schedule drop-off' : 'Schedule pickup'}</AppText>
      {partner && (
        <Card>
          <AppText variant="section">{partner.name}</AppText>
          <Contact {...partner} />
          {partner.role === 'RECYCLING_CENTER' && partner.offers_pickup && (
            <Button
              label={dropoff ? 'Switch to center pickup' : 'Switch to drop-off'}
              variant="soft"
              onPress={() => setDropoff(!dropoff)}
            />
          )}
        </Card>
      )}
      <AppText variant="label">Phone for agreement</AppText>
      <TextInput
        style={styles.field}
        keyboardType="phone-pad"
        value={phone}
        onChangeText={setPhone}
        placeholder="Your contact number"
      />
      <AppText>
        {partner
          ? 'Only the chosen partner receives this request.'
          : 'Active collectors can review your pickup address, phone, photos and materials. For a private request, choose a partner in Explore.'}{' '}
        Both sides must confirm the phone agreement.
      </AppText>
      <AppText>
        {listingIds.length} {listingIds.length === 1 ? 'listing' : 'listings'} selected
      </AppText>
      {!dropoff && (
        <>
          <AppText variant="label">Pickup address</AppText>
          <TextInput
            style={styles.field}
            placeholder="House number, street and town"
            placeholderTextColor={colors.textMuted}
            value={address}
            onChangeText={(text) => {
              edited.current = true;
              setAddress(text);
              setPin(undefined);
            }}
            maxLength={300}
          />
          {!!saved && (
            <Button
              variant="soft"
              label={address === saved ? 'Use another address' : 'Use saved address'}
              onPress={() => {
                edited.current = true;
                setAddress(address === saved ? '' : saved);
                setPin(undefined);
                setLocationHint('');
              }}
            />
          )}
          <AppText variant="label">Pickup point (optional)</AppText>
          <AppText>
            Without a pin, collectors can find this request under All by searching your address.
          </AppText>
          <Button
            variant="soft"
            disabled={busy || address.trim().length < 5}
            label="Find address on map"
            onPress={locateAddress}
          />
          <CurrentLocation
            disabled={busy}
            allowPinOnly
            onUse={(value, point) => {
              if (value) {
                edited.current = true;
                setAddress(value);
              }
              placePin(point);
              setShowMap(true);
              setLocationHint('Check the address and pin before requesting collection.');
            }}
          />
          <View style={styles.options}>
            {pin && (
              <Button
                label="Remove pin"
                variant="linkText"
                onPress={() => {
                  setPin(undefined);
                  setLocationHint('');
                }}
              />
            )}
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
        </>
      )}
      <AppText variant="label">{dropoff ? 'Drop-off' : 'Pickup'} date (YYYY-MM-DD)</AppText>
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
        label={dropoff ? 'Request drop-off' : 'Request collection'}
        loading={busy}
        disabled={
          busy ||
          !/^\+?[0-9]{9,15}$/.test(contact) ||
          (!dropoff && address.trim().length < 5) ||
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
              {pickup.pickup_date.slice(0, 10)} · {pickup.time_slot}
            </AppText>
            <AppText>{pickup.pickup_address}</AppText>
            {!!pickup.collector_name && pickup.status !== 'cancelled' && (
              <AppText>Partner: {pickup.collector_name}</AppText>
            )}
            {!!pickup.verification_pin && (
              <>
                <AppText variant="section">Pickup PIN: {pickup.verification_pin}</AppText>
                <AppText>Give this code to the collector at handover.</AppText>
              </>
            )}
          </Card>
          {!['completed', 'cancelled'].includes(pickup.status) && (
            <Discussions request={pickup.id} onChange={() => setRefresh((n) => n + 1)} />
          )}
          {pickup.items.map((item) => (
            <AppText key={item.id}>
              {item.title} · {item.quantity} {item.unit}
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
