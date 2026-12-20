import { useRoute, type RouteProp } from '@react-navigation/native';
import type { CollectorRequestsStackParamList } from '../../navigation/CollectorStackNavigator';
import React, { useCallback, useState, useRef, useEffect } from 'react';
import {
  Alert,
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  ScrollView,
  RefreshControl,
  Linking,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import * as Location from 'expo-location';
import { SafeMapView, SafeMarker } from '../../components/common/SafeMapView';
import { pickupService } from '../../services/pickup.service';
import { collectorService } from '../../services/collector.service';
import { apiClient } from '../../services/api';
import { errorMessage } from '../../services/waste.service';
import type { PickupRequest } from '../../types/collector';

type Point = { latitude: number; longitude: number };
type Hub = {
  id: string;
  name: string;
  address_text?: string;
  latitude?: number;
  longitude?: number;
};
type Area = { point?: Point; km: number; source?: string };
const AreaContext = React.createContext<{
  area: Area;
  setArea: React.Dispatch<React.SetStateAction<Area>>;
} | null>(null);
export function DispatchProvider({ children }: { children: React.ReactNode }) {
  const [area, setArea] = useState<Area>({ km: 50 });
  return <AreaContext.Provider value={{ area, setArea }}>{children}</AreaContext.Provider>;
}
export function Action({
  title,
  onPress,
  light = false,
  disabled = false,
}: {
  title: string;
  onPress: () => void;
  light?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.button,
        light && s.light,
        (pressed || disabled) && { opacity: 0.5 },
      ]}
    >
      <Text style={{ color: light ? '#075C46' : 'white', fontWeight: '700', textAlign: 'center' }}>
        {title}
      </Text>
    </Pressable>
  );
}
function directions(q: string) {
  Linking.openURL(
    'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(q)
  ).catch(() => Alert.alert('Could not open directions'));
}
function Job({
  job,
  refresh,
  hubs,
}: {
  job: PickupRequest;
  refresh: (claimed?: boolean) => void;
  hubs: Hub[];
}) {
  const [pin, setPin] = useState(''),
    [kg, setKg] = useState(''),
    [busy, setBusy] = useState(false);
  const open = job.status === 'PENDING',
    done = ['COMPLETED', 'CANCELLED'].includes(job.status);
  async function run(fn: () => Promise<unknown>) {
    setBusy(true);
    try {
      await fn();
      refresh(open);
    } catch (e) {
      Alert.alert('Pickup update failed', errorMessage(e));
      refresh();
    } finally {
      setBusy(false);
    }
  }
  return (
    <View style={s.card}>
      <Text style={s.tag}>
        #{job.id.slice(0, 8).toUpperCase()} / {job.status.replace('_', ' ')}{' '}
        {job.distance_meters != null
          ? '  /  ' + (Number(job.distance_meters) / 1000).toFixed(1) + ' km'
          : ''}
      </Text>
      <Text style={s.title}>
        {job.waste_type}{' '}
        {job.actual_weight || job.estimated_weight
          ? Number(job.actual_weight || job.estimated_weight) + ' kg'
          : ''}
      </Text>
      <Text style={s.body}>{job.address_text}</Text>
      {!!job.scheduled_time && <Text>{new Date(job.scheduled_time).toLocaleString()}</Text>}
      {!!job.user_name && <Text>{job.user_name}</Text>}
      {!!job.notes && <Text>{job.notes}</Text>}
      {!done && !open && (
        <View style={s.row}>
          <Action
            light
            title="Directions"
            onPress={() => directions(job.latitude!=null&&job.longitude!=null?job.latitude + ',' + job.longitude:job.address_text)}
          />
          {!!job.user_phone && (
            <Action
              light
              title="Call household"
              onPress={() => Linking.openURL('tel:' + job.user_phone)}
            />
          )}
        </View>
      )}
      {open ? (
        <Action
          title="Accept pickup"
          disabled={busy}
          onPress={() =>
            Alert.alert('Accept pickup?', job.address_text, [
              { text: 'Back' },
              { text: 'Accept', onPress: () => run(() => pickupService.acceptPickup(job.id)) },
            ])
          }
        />
      ) : !done && !job.verified_at ? (
        <>
          <Text style={s.tag}>At household handover</Text>
          <TextInput
            style={s.input}
            placeholder="4-digit household PIN"
            keyboardType="number-pad"
            maxLength={4}
            value={pin}
            onChangeText={setPin}
          />
          <TextInput
            style={s.input}
            placeholder="Measured weight (kg)"
            keyboardType="decimal-pad"
            value={kg}
            onChangeText={setKg}
          />
          <Action
            title="Verify & collect"
            disabled={busy || !/^\d{4}$/.test(pin) || !/^\d+(\.\d{1,2})?$/.test(kg) || +kg <= 0}
            onPress={() =>
              run(() =>
                pickupService.verifyWeighPickup(job.id, { handshakePin: pin, actualWeight: +kg })
              )
            }
          />
        </>
      ) : null}
      {job.verified_at && !done && (
        <>
          <Text style={s.title}>
            {job.delivery_center_id ? 'Awaiting center receipt' : 'Choose a recycling center'}
          </Text>
          {!hubs.length && <Text>No active centers available.</Text>}
          {hubs.map((h) => (
            <View key={h.id} style={{ gap: 6 }}>
              <Text>
                {h.name} {h.address_text || ''}
              </Text>
              {((h.latitude != null && h.longitude != null) || h.address_text) && (
                <Action
                  light
                  title="Center directions"
                  onPress={() =>
                    directions(
                      h.latitude != null && h.longitude != null
                        ? h.latitude + ',' + h.longitude
                        : h.address_text!
                    )
                  }
                />
              )}
              <Action
                disabled={busy || job.delivery_center_id === h.id}
                title={job.delivery_center_id === h.id ? 'Delivery assigned' : 'Send to ' + h.name}
                onPress={() =>
                  Alert.alert('Assign delivery?', h.name, [
                    { text: 'Back' },
                    {
                      text: 'Confirm',
                      onPress: () =>
                        run(() =>
                          apiClient.post('/delivery/' + job.id + '/send', { centerId: h.id })
                        ),
                    },
                  ])
                }
              />
            </View>
          ))}
        </>
      )}
    </View>
  );
}
export default function Dispatch({ mode }: { mode: 'Map' | 'History' | 'Collect' }) {
  const { area, setArea } = React.useContext(AreaContext)!;
  const { point, km } = area;

  const [tab, setTab] = useState(
    mode === 'Collect' ? 'All' : mode === 'History' ? 'Completed' : 'Nearby'
  );
  const route = useRoute<RouteProp<CollectorRequestsStackParamList, 'RequestsList'>>();
  const request = mode === 'Collect' ? route.params : undefined;
  useEffect(() => {
    if (request) {
      setTab(request.view);
      setSearch('');
      setJobs([]);
      setTick((t) => t + 1);
    }
  }, [request]);
  const [search, setSearch] = useState('');
  const all = tab === 'All';
  const nearby = tab === 'Nearby';
  const [jobs, setJobs] = useState<PickupRequest[]>([]),
    [hubs, setHubs] = useState<Hub[]>([]);
  const [loading, setLoading] = useState(true),
    [error, setError] = useState(''),
    [gps, setGps] = useState(''),
    [drag, setDrag] = useState(false);
  const [tick, setTick] = useState(0);
  const refresh = () => setTick((t) => t + 1);
  const locationVersion = useRef(0);
  const [available, setAvailable] = useState<boolean>();
  const [saving, setSaving] = useState(false);
  useFocusEffect(
    useCallback(() => {
      if (mode !== 'Map') return;
      let active = true;
      collectorService
        .getProfile()
        .then((profile) => {
          if (active) setAvailable(profile.is_available);
        })
        .catch(() => {
          if (active) setAvailable(undefined);
        });
      return () => {
        active = false;
      };
    }, [mode])
  );
  async function publish(enabled: boolean) {
    setSaving(true);
    try {
      if (enabled) {
        if (!(await Location.requestForegroundPermissionsAsync()).granted)
          throw new Error('Allow location access to go online.');
        const { coords } = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        await collectorService.updateLocation({
          latitude: coords.latitude,
          longitude: coords.longitude,
        });
      }
      const updated = await collectorService.updateProfile({ isAvailable: enabled });
      setAvailable(updated.is_available);
    } catch (e) {
      Alert.alert('Availability update failed', errorMessage(e));
    } finally {
      setSaving(false);
    }
  }
  const locating = useRef(false);
  const locate = useCallback(async () => {
    if (locating.current) return;
    locating.current = true;
    const version = ++locationVersion.current;
    const timeout = setTimeout(() => {
      if (version === locationVersion.current) {
        locationVersion.current++;
        locating.current = false;
        setGps('GPS timed out. Tap the map to search.');
      }
    }, 15000);
    setGps('Finding your location...');
    try {
      if (!(await Location.requestForegroundPermissionsAsync()).granted) throw Error();
      const { coords } = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      if (version !== locationVersion.current) return;
      setArea((a) => ({
        ...a,
        point: { latitude: coords.latitude, longitude: coords.longitude },
        source: 'Current location',
      }));
      setGps('');
    } catch {
      if (version !== locationVersion.current) return;
      setGps('GPS unavailable. Tap the map to choose a search point.');
    } finally {
      clearTimeout(timeout);
      if (version === locationVersion.current) locating.current = false;
    }
  }, [setArea]);
  useEffect(() => {
    if (nearby && !point) void locate();
  }, [nearby, point, locate]);
  useFocusEffect(
    useCallback(() => {
      let active = true;
      let timer: ReturnType<typeof setTimeout>;
      async function load() {
        try {
          if (nearby && !point) {
            setJobs([]);
            setError('');
            return;
          }
          const rows = all
            ? await pickupService.getOpenPickups()
            : nearby
              ? await pickupService.getNearbyPickups(point!.latitude, point!.longitude, km * 1000)
              : await collectorService.getAssignedPickups();
          if (!active) return;
          const filtered = rows.filter(
            (j) =>
              all ||
              nearby ||
              (tab === 'Completed'
                ? j.status === 'COMPLETED'
                : ['ACCEPTED', 'IN_TRANSIT'].includes(j.status))
          );
          setJobs(filtered);
          setError('');
          if (tab === 'Assigned' && filtered.some((j) => j.verified_at)) {
            const r = await apiClient.get('/delivery/centers');
            if (active) setHubs(r.data.data);
          }
        } catch (e) {
          if (active)
            setError(errorMessage(e, 'Could not reach EcoNexus. Check your connection and retry.'));
        } finally {
          if (active) {
            setLoading(false);
            timer = setTimeout(load, 20000);
          }
        }
      }
      setLoading(true);
      void load();
      return () => {
        active = false;
        clearTimeout(timer);
      };
    }, [point, km, tab, all, nearby, tick])
  );
  const visible =
    all && search.trim()
      ? jobs.filter((j) => j.address_text.toLowerCase().includes(search.trim().toLowerCase()))
      : jobs;
  const map = nearby && (mode === 'Map' || !point || !!gps);
  const center = point || { latitude: 7.87, longitude: 80.77 };
  const span = point ? km / 42 : 6;
  return (
    <ScrollView
      style={s.bg}
      contentContainerStyle={s.page}
      scrollEnabled={!drag}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={refresh} />}
    >
      <Text style={s.tag}>ECONEXUS / COLLECTOR</Text>
      <Text style={s.heading}>
        {mode === 'Map'
          ? 'Pickup map'
          : mode === 'History'
            ? 'Collection history'
            : 'Pickup requests'}
      </Text>
      {mode !== 'Map' && mode !== 'History' && (
        <View style={s.row}>
          {['All', 'Nearby', 'Assigned'].map((t) => (
            <Action
              key={t}
              title={t}
              light={tab !== t}
              onPress={() => {
                if (tab !== t) {
                  setJobs([]);
                  setTab(t);
                } else refresh();
              }}
            />
          ))}
        </View>
      )}
      {all && (
        <View style={{ gap: 8 }}>
          <TextInput
            accessibilityLabel="Filter by area"
            placeholder="Search by area or town"
            style={[s.input, { backgroundColor: 'white' }]}
            value={search}
            onChangeText={setSearch}
          />
          {!!search && <Action title="Clear location filter" light onPress={() => setSearch('')} />}
          <Text style={s.body}>
            All open requests, newest first. Choose Nearby to filter by distance.
          </Text>
        </View>
      )}
      {nearby && (
        <>
          <Text style={s.body}>
            {point
              ? area.source + ' · ' + point.latitude.toFixed(4) + ', ' + point.longitude.toFixed(4)
              : 'Choose a search point'}{' '}
          </Text>
          <View style={s.row}>
            {[15, 50, 100, 250, 500].map((n) => (
              <Action
                key={n}
                title={n + ' km'}
                light={km !== n}
                onPress={() => setArea((a) => ({ ...a, km: n }))}
              />
            ))}
          </View>
          <Action light title="Use current location" onPress={locate} />
          {!!gps && <Text>{gps}</Text>}
          {mode === 'Map' && (
            <View style={s.card}>
              <Text style={s.title}>
                Household visibility
                {available === undefined ? '' : available ? ' / Online' : ' / Offline'}
              </Text>
              <Text style={s.body}>
                Going online uses your current GPS position so nearby households can find you.
              </Text>
              <View style={s.row}>
                <Action
                  title={available ? 'Update GPS' : 'Go online'}
                  disabled={saving}
                  onPress={() => publish(true)}
                />
                <Action light title="Go offline" disabled={saving} onPress={() => publish(false)} />
              </View>
            </View>
          )}
          {map ? (
            <>
              <Text>Tap the map to search around that point.</Text>
              <View
                onTouchStart={() => setDrag(true)}
                onTouchEnd={() => setDrag(false)}
                onTouchCancel={() => setDrag(false)}
              >
                <SafeMapView
                  key={JSON.stringify(area)}
                  style={{ height: 310 }}
                  initialRegion={{ ...center, latitudeDelta: span, longitudeDelta: span }}
                  onPress={(e) => {
                    if (e.nativeEvent.action === 'marker-press') return;
                    locationVersion.current++;
                    locating.current = false;
                    setGps('');
                    setArea((a) => ({
                      ...a,
                      point: e.nativeEvent.coordinate,
                      source: 'Selected point',
                    }));
                  }}
                >
                  {point && <SafeMarker coordinate={point} title="Search point" pinColor="blue" />}
                  {!loading &&
                    !error &&
                    jobs.map((j) => (
                      <SafeMarker
                        key={j.id}
                        coordinate={{ latitude: j.latitude, longitude: j.longitude }}
                        title={j.waste_type + ' #' + j.id.slice(0, 8).toUpperCase()}
                        description={j.address_text}
                      />
                    ))}
                </SafeMapView>
              </View>
            </>
          ) : (
            <Text>Open Map to change your search point.</Text>
          )}
        </>
      )}
      {loading ? (
        <Text>Loading pickups...</Text>
      ) : error ? (
        <View style={s.card}>
          <Text style={{ color: '#B42318' }}>{error}</Text>
          <Action title="Retry" onPress={refresh} />
        </View>
      ) : (
        (!nearby || point) && (
          <>
            <Text style={s.title}>
              {all ? 'Open requests' : tab} ({visible.length})
            </Text>
            {!visible.length && (
              <Text style={s.body}>
                {all
                  ? jobs.length
                    ? 'No requests match this area.'
                    : 'No open requests right now.'
                  : nearby
                    ? 'No open pickups within ' +
                      km +
                      ' km. Expand your radius or change the map point.'
                    : 'No ' + tab.toLowerCase() + ' pickups.'}
              </Text>
            )}
            {visible.map((j) => (
              <Job
                key={j.id}
                job={j}
                hubs={hubs}
                refresh={(claimed) => {
                  if (claimed && mode !== 'Map') setTab('Assigned');
                  refresh();
                }}
              />
            ))}
          </>
        )
      )}
    </ScrollView>
  );
}
export const s = StyleSheet.create({
  bg: { flex: 1, backgroundColor: '#F1FAF6' },
  page: { padding: 18, paddingTop: 50, gap: 14, paddingBottom: 60 },
  heading: { fontSize: 27, fontWeight: '800', color: '#102D29' },
  title: { fontSize: 18, fontWeight: '700', color: '#153C35' },
  tag: { fontSize: 12, fontWeight: '700', color: '#047857' },
  body: { fontSize: 15, color: '#465B59' },
  card: {
    backgroundColor: '#fff',
    borderRadius: 20,
    borderColor: '#DCEBE5',
    borderWidth: 1,
    padding: 17,
    gap: 12,
  },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  button: {
    backgroundColor: '#00654C',
    paddingVertical: 13,
    paddingHorizontal: 12,
    borderRadius: 14,
  },
  light: { backgroundColor: '#DDF3EA' },
  input: {
    borderWidth: 1,
    borderColor: '#C7DED6',
    padding: 12,
    borderRadius: 12,
    color: '#123C34',
  },
});
