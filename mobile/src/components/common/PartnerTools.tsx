import React, { useCallback, useState } from 'react';
import {
  Alert,
  Image,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { apiClient } from '../../services/api';
import { errorMessage } from '../../services/waste.service';
import { SafeMapView, SafeMarker } from './SafeMapView';
import CurrentLocation from './CurrentLocation';
import Button from '../waste/Button';

export type Point = { latitude: number; longitude: number };
export type Partner = Point & {
  id: string;
  role: 'COLLECTOR' | 'RECYCLING_CENTER';
  name: string;
  phone: string;
  address: string;
  rates: string;
  offers_pickup: boolean;
  published: boolean;
  categories: string[];
};
type Item = {
  title: string;
  quantity: number;
  unit: string;
  description?: string;
  clean: boolean;
  sorted: boolean;
};
type Preview = { images?: string[] | null; items?: Item[] | null; notes?: string | null };
type Deal = Preview &
  Partial<Point> & {
    id: string;
    stage: string;
    state: string;
    request_id: string;
    status: string;
    transport: string;
    name: string;
    phone?: string;
    address?: string;
    waste_type: string;
    estimated_weight?: number;
    actual_weight?: number;
    confirmed: boolean;
    other_confirmed: boolean;
    scheduled_time?: string;
  };
export const style = StyleSheet.create({
  card: {
    backgroundColor: '#FFF',
    borderRadius: 18,
    padding: 16,
    gap: 12,
    borderColor: '#D5EAE1',
    borderWidth: 1,
  },
  title: { fontSize: 18, fontWeight: '700', color: '#10372C' },
  small: { color: '#476157', lineHeight: 20 },
  input: {
    backgroundColor: '#F5FAF7',
    padding: 13,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#D3E4DC',
    color: '#10372C',
  },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tag: { color: '#047857', fontWeight: '700', fontSize: 12 },
});
function showAlert(title: string, message?: string) {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.alert(message ? `${title}\n\n${message}` : title);
  } else {
    Alert.alert(title, message);
  }
}

function confirmAction(
  title: string,
  message: string,
  confirmLabel: string,
  onConfirm: () => void
) {
  if (Platform.OS === 'web') {
    const ok =
      typeof window !== 'undefined' && typeof window.confirm === 'function'
        ? window.confirm(`${title}\n\n${message}`)
        : true;
    if (ok) onConfirm();
    return;
  }
  Alert.alert(title, message, [
    { text: 'Back' },
    { text: confirmLabel, onPress: onConfirm },
  ]);
}

export function Contact({
  phone,
  address,
  latitude,
  longitude,
}: {
  phone?: string | null;
  address?: string | null;
  latitude?: number | null;
  longitude?: number | null;
}) {
  const destination = latitude != null && longitude != null ? latitude + ',' + longitude : address;
  const open = (url: string) =>
    Linking.openURL(url).catch(() => showAlert('Could not open this link.'));
  return (
    <View style={{ gap: 8 }}>
      {!!address && <Text style={style.small}>{address}</Text>}
      {!!phone && <Text selectable>{phone}</Text>}
      <View style={style.row}>
        {!!phone && (
          <Button
            label="Call"
            icon="call-outline"
            variant="soft"
            onPress={() => open('tel:' + phone.replace(/[^0-9+]/g, ''))}
          />
        )}
        {!!destination && (
          <>
            <Button
              label="Map"
              variant="soft"
              onPress={() =>
                open(
                  'https://www.google.com/maps/search/?api=1&query=' +
                    encodeURIComponent(destination)
                )
              }
            />
            <Button
              label="Route"
              icon="navigate-outline"
              variant="soft"
              onPress={() =>
                open(
                  'https://www.google.com/maps/dir/?api=1&destination=' +
                    encodeURIComponent(destination)
                )
              }
            />
          </>
        )}
      </View>
    </View>
  );
}
export function WastePreview({ value }: { value: Preview }) {
  const [photo, setPhoto] = useState('');
  return (
    <View style={{ gap: 8 }}>
      {value.items?.map((item, i) => (
        <View key={i}>
          <Text style={style.title}>
            {item.title} · {Number(item.quantity)} {item.unit}
          </Text>
          <Text style={style.small}>
            {item.clean ? 'Cleaned' : 'Not cleaned'} · {item.sorted ? 'Sorted' : 'Unsorted'}
          </Text>
          {!!item.description && <Text>{item.description}</Text>}
        </View>
      ))}
      {!!value.notes && <Text>{value.notes}</Text>}
      {value.images?.length ? (
        <ScrollView horizontal>
          {value.images.map((uri, i) => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={'Open waste photo ' + (i + 1)}
              key={i}
              onPress={() => setPhoto(uri)}
            >
              <Image
                source={{ uri }}
                style={{ width: 104, height: 100, borderRadius: 12, marginRight: 8 }}
              />
            </Pressable>
          ))}
        </ScrollView>
      ) : (
        <Text style={style.small}>No photos attached</Text>
      )}
      {!!photo && (
        <Modal visible onRequestClose={() => setPhoto('')}>
          <SafeAreaView style={{ flex: 1, padding: 16 }}>
            <Image source={{ uri: photo }} resizeMode="contain" style={{ flex: 1 }} />
            <Button label="Close photo" onPress={() => setPhoto('')} />
          </SafeAreaView>
        </Modal>
      )}
    </View>
  );
}
export async function discuss(id: string, centerId?: string) {
  await apiClient.post('/partners/discuss/' + id, { centerId });
  showAlert(
    'Discussion opened',
    'Call the other party and confirm the agreement in Discussions. Both sides must confirm before work starts.'
  );
}
function Discussion({ d, center, refresh }: { d: Deal; center: boolean; refresh: () => void }) {
  const [busy, setBusy] = useState(false),
    [pin, setPin] = useState(''),
    [kg, setKg] = useState('');
  async function run(action: string) {
    setBusy(true);
    try {
      if (action === 'verify')
        await apiClient.post('/partners/handover/' + d.request_id, {
          handshakePin: pin,
          actualWeight: Number(kg),
        });
      else await apiClient.post('/partners/agreements/' + d.id, { action });
      refresh();
    } catch (e) {
      showAlert('Could not update', errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <View style={style.card}>
      <Text style={style.tag}>
        #{d.request_id.slice(0, 8).toUpperCase()} /{' '}
        {d.stage === 'delivery'
          ? 'Collector delivery'
          : d.transport === 'dropoff'
            ? 'Household drop-off'
            : 'Pickup'}
      </Text>
      <Text style={style.title}>{d.name}</Text>
      {!!d.scheduled_time && d.stage === 'collection' && (
        <Text>{new Date(d.scheduled_time).toLocaleString()}</Text>
      )}
      <Text>
        {d.waste_type}{' '}
        {d.actual_weight
          ? ' · ' + d.actual_weight + ' kg verified'
          : d.estimated_weight
            ? ' · ' + d.estimated_weight + ' kg estimated'
            : ''}
      </Text>
      <WastePreview value={d} />
      <Contact {...d} />
      {d.state === 'waiting' ? (
        <>
          <Text>
            {d.other_confirmed ? 'They confirmed the call.' : 'Waiting for their confirmation.'}
          </Text>
          {d.confirmed ? (
            <Text style={style.tag}>You confirmed the agreement.</Text>
          ) : (
            <Button
              disabled={busy}
              label="Confirm phone agreement"
              onPress={() =>
                confirmAction(
                  'Did you both agree by phone?',
                  'Confirm only after agreeing on price, timing and transport. No price is recorded.',
                  'We agreed',
                  () => void run('confirm')
                )
              }
            />
          )}
          <Button
            variant="dangerText"
            disabled={busy}
            label="Decline"
            onPress={() =>
              confirmAction(
                'Decline agreement?',
                'A direct household request will be cancelled. Its listings will be available again.',
                'Decline',
                () => void run('decline')
              )
            }
          />
        </>
      ) : (
        <>
          <Text style={style.tag}>Agreement confirmed by both parties</Text>
          {center && d.stage === 'collection' && d.status === 'ACCEPTED' && (
            <>
              <Text>
                When the household hands over the waste, verify the pickup PIN and weight.
              </Text>
              <TextInput
                style={style.input}
                keyboardType="number-pad"
                placeholder="4-digit household PIN"
                value={pin}
                onChangeText={setPin}
                maxLength={4}
              />
              <TextInput
                style={style.input}
                keyboardType="decimal-pad"
                placeholder="Measured kg"
                value={kg}
                onChangeText={setKg}
              />
              <Button
                label="Verify handover"
                disabled={busy || !/^\d{4}$/.test(pin) || !(+kg > 0)}
                onPress={() => run('verify')}
              />
            </>
          )}
        </>
      )}
    </View>
  );
}
export function Discussions({
  request,
  center = false,
  onChange,
  revision = 0,
}: {
  request?: string;
  center?: boolean;
  onChange?: () => void;
  revision?: number;
}) {
  const [rows, setRows] = useState<Deal[]>([]),
    [error, setError] = useState(''),
    [tick, setTick] = useState(0);
  useFocusEffect(
    useCallback(() => {
      let live = true;
      let timer: ReturnType<typeof setTimeout>;
      async function load() {
        try {
          const r = await apiClient.get('/partners/agreements', { params: { request } });
          if (live) {
            setRows(r.data.data);
            setError('');
          }
        } catch (e) {
          if (live) setError(errorMessage(e));
        } finally {
          if (live) timer = setTimeout(load, 15000);
        }
      }
      void load();
      return () => {
        live = false;
        clearTimeout(timer);
      };
    }, [request, tick, revision])
  );
  return (
    <View style={{ gap: 10 }}>
      <Text style={style.title}>Discussions ({rows.length})</Text>
      {!!error && <Text>{error}</Text>}
      {!rows.length && !error && (
        <Text style={style.small}>
          Call to agree on terms. Both parties must confirm here before proceeding.
        </Text>
      )}
      {rows.map((d) => (
        <Discussion
          key={d.id}
          center={center}
          d={d}
          refresh={() => {
            setTick((t) => t + 1);
            onChange?.();
          }}
        />
      ))}
    </View>
  );
}
export function PartnerSettings() {
  const [d, set] = useState<Partner>(),
    [err, setErr] = useState(''),
    [busy, setBusy] = useState(false),
    [editing, edit] = useState(false);
  const load = useCallback(() => {
    apiClient
      .get('/partners/me')
      .then((r) => {
        const v = r.data.data;
        set({
          ...v,
          address: v.address || '',
          phone: v.phone || v.account_phone || '',
          rates: v.rates || '',
          offers_pickup: !!v.offers_pickup,
          published: !!v.published,
        });
        setErr('');
      })
      .catch((e) => setErr(errorMessage(e)));
  }, []);
  React.useEffect(load, [load]);
  if (!d)
    return err ? (
      <Button label="Retry business profile" onPress={load} />
    ) : (
      <Text>Loading business profile...</Text>
    );
  function change(p: Partial<Partner>) {
    set((prev) => prev && { ...prev, ...p });
  }
  async function save() {
    if (!d) return;
    setBusy(true);
    try {
      await apiClient.put('/partners/me', { ...d, phone: d.phone.replace(/[\s()-]/g, '') });
      edit(false);
      load();
      showAlert('Business profile saved');
    } catch (e) {
      showAlert('Could not save', errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <View style={style.card}>
      <Text style={style.title}>Business location</Text>
      <Text style={style.small}>
        {d.published ? 'Listed in Explore' : 'Hidden from Explore'} · Use a public business address
        and phone. Your live GPS stays separate.
      </Text>
      {editing ? (
        <>
          <TextInput
            style={style.input}
            placeholder="Business address"
            value={d.address}
            onChangeText={(address) => change({ address })}
          />
          <TextInput
            style={style.input}
            placeholder="Business phone"
            keyboardType="phone-pad"
            value={d.phone}
            onChangeText={(phone) => change({ phone })}
          />
          <CurrentLocation
            allowPinOnly
            onUse={(address, point) => change({ ...point, address: address || d.address })}
          />
          <Text>Tap to set your permanent business location.</Text>
          <SafeMapView
            key={String(d.latitude) + d.longitude}
            style={{ height: 250 }}
            initialRegion={{
              latitude: d.latitude ?? 7.87,
              longitude: d.longitude ?? 80.77,
              latitudeDelta: d.latitude == null ? 6 : 0.03,
              longitudeDelta: d.latitude == null ? 6 : 0.03,
            }}
            onPress={(e) =>
              change({
                latitude: e.nativeEvent.coordinate.latitude,
                longitude: e.nativeEvent.coordinate.longitude,
              })
            }
          >
            {d.latitude != null && (
              <SafeMarker coordinate={{ latitude: d.latitude, longitude: d.longitude }} />
            )}
          </SafeMapView>
          <Text>Indicative rates (optional). Include material, LKR per kg and who pays.</Text>
          <TextInput
            style={style.input}
            multiline
            maxLength={500}
            value={d.rates}
            placeholder="Example: We pay LKR 25/kg for paper"
            onChangeText={(rates) => change({ rates })}
          />
          {d.role === 'RECYCLING_CENTER' && (
            <View style={style.row}>
              <Text>Offer household pickup</Text>
              <Switch
                value={d.offers_pickup}
                onValueChange={(offers_pickup) => change({ offers_pickup })}
              />
            </View>
          )}
          <View style={style.row}>
            <Text>Publish in Explore</Text>
            <Switch value={d.published} onValueChange={(published) => change({ published })} />
          </View>
          <Button
            label="Save business profile"
            disabled={busy || d.latitude == null || d.address.trim().length < 5 || !d.phone}
            onPress={save}
          />
          <Button
            label="Cancel"
            variant="soft"
            onPress={() => {
              edit(false);
              load();
            }}
          />
        </>
      ) : (
        <Button label="Edit location & rates" onPress={() => edit(true)} />
      )}
    </View>
  );
}
