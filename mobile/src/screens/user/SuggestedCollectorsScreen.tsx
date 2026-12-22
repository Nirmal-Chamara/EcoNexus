import React, { useCallback, useState } from 'react';
import { View, Text, TextInput, ScrollView, RefreshControl, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { UserTabParamList } from '../../navigation/UserNavigator';
import { apiClient } from '../../services/api';
import { getMyListings, errorMessage } from '../../services/waste.service';
import type { WasteListing } from '../../types/waste';
import { SafeMapView, SafeMarker } from '../../components/common/SafeMapView';
import { Contact, Partner, Point, style as s } from '../../components/common/PartnerTools';
import CurrentLocation from '../../components/common/CurrentLocation';
import Chip from '../../components/waste/Chip';
import Button from '../../components/waste/Button';

function distance(a: Point, b: Point) {
  const rad = Math.PI / 180;
  return (
    12742 *
    Math.asin(
      Math.min(
        1,
        Math.sqrt(
          Math.sin(((a.latitude - b.latitude) * rad) / 2) ** 2 +
            Math.cos(a.latitude * rad) *
              Math.cos(b.latitude * rad) *
              Math.sin(((a.longitude - b.longitude) * rad) / 2) ** 2
        )
      )
    )
  );
}
export default function SuggestedCollectorsScreen({
  navigation,
}: BottomTabScreenProps<UserTabParamList, 'Explore'>) {
  const [partners, setPartners] = useState<Partner[]>([]),
    [origin, setOrigin] = useState<Point>(),
    [radius, setRadius] = useState(0),
    [role, setRole] = useState('All'),
    [query, setQuery] = useState(''),
    [selected, select] = useState('');
  const [loading, setLoading] = useState(true),
    [error, setError] = useState(''),
    [tick, refresh] = useState(0),
    [drag, setDrag] = useState(false);
  const [target, setTarget] = useState<Partner>(),
    [list, setList] = useState<WasteListing[]>([]),
    [ids, setIds] = useState<string[]>([]);
  useFocusEffect(
    useCallback(() => {
      let active = true;
      setLoading(true);
      apiClient
        .get('/partners')
        .then((r) => {
          if (active) {
            setPartners(r.data.data);
            setError('');
          }
        })
        .catch((e) => {
          if (active) setError(errorMessage(e));
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }, [tick])
  );
  const rows = partners
    .map((p) => ({ ...p, km: origin ? distance(origin, p) : 0 }))
    .filter(
      (p) =>
        (role === 'All' || (role === 'Centers') === (p.role === 'RECYCLING_CENTER')) &&
        (!radius || p.km <= radius) &&
        [p.name, p.address, ...p.categories]
          .join(' ')
          .toLowerCase()
          .includes(query.toLowerCase().trim())
    )
    .sort((a, b) => a.km - b.km);
  const center = origin || { latitude: 7.87, longitude: 80.77 };
  const span = radius ? radius / 40 : 6;
  async function choose(p: Partner) {
    try {
      const listings = await getMyListings();
      setList(listings.filter((l) => l.status === 'active'));
      setIds([]);
      setTarget(p);
    } catch (e) {
      Alert.alert(errorMessage(e));
    }
  }
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: '#F1FAF6' }}>
      <ScrollView
        scrollEnabled={!drag}
        contentContainerStyle={{ gap: 14, padding: 18, paddingBottom: 60 }}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={() => refresh((t) => t + 1)} />
        }
      >
        <Text style={s.tag}>ECONEXUS / EXPLORE</Text>
        <Text style={{ ...s.title, fontSize: 25 }}>Collectors & centers</Text>
        <TextInput
          style={s.input}
          value={query}
          accessibilityLabel="Search directory"
          placeholder="Search town, partner or material"
          onChangeText={setQuery}
        />
        <View style={s.row}>
          {['All', 'Collectors', 'Centers'].map((r) => (
            <Chip key={r} label={r} selected={r === role} onPress={() => setRole(r)} />
          ))}
        </View>
        <CurrentLocation
          allowPinOnly
          onUse={(_, point) => {
            setOrigin(point);
            setRadius(15);
          }}
        />
        <Text style={s.small}>
          Tap the map to set your search point. Distances are straight-line estimates from that
          point.
        </Text>
        <View style={s.row}>
          {[0, 1, 5, 15, 50, 100, 250].map((k) => (
            <Chip
              key={k}
              label={k ? k + ' km' : 'Any distance'}
              selected={radius === k}
              onPress={() => {
                if (k && !origin) {
                  Alert.alert('Choose a point on the map or use current location.');
                  return;
                }
                setRadius(k);
              }}
            />
          ))}
        </View>
        <View
          onTouchStart={() => setDrag(true)}
          onTouchEnd={() => setDrag(false)}
          onTouchCancel={() => setDrag(false)}
        >
          <SafeMapView
            testID="directory-map"
            key={JSON.stringify([origin, radius])}
            style={{ height: 265 }}
            initialRegion={{ ...center, latitudeDelta: span, longitudeDelta: span }}
            onPress={(e) => {
              if (e.nativeEvent.action === 'marker-press') return;
              setOrigin(e.nativeEvent.coordinate);
              if (!radius) setRadius(15);
            }}
          >
            {origin && <SafeMarker coordinate={origin} title="Search point" pinColor="blue" />}
            {rows.map((p) => (
              <SafeMarker
                key={p.id}
                coordinate={{ latitude: p.latitude, longitude: p.longitude }}
                title={p.name}
                pinColor={p.role === 'COLLECTOR' ? 'green' : 'orange'}
                onPress={(e) => {
                  e.stopPropagation();
                  select(p.id);
                }}
              />
            ))}
          </SafeMapView>
        </View>
        <Text style={s.title}>{rows.length} available partners</Text>
        {!!error && (
          <>
            <Text>{error}</Text>
            <Button label="Retry" onPress={() => refresh((t) => t + 1)} />
          </>
        )}
        {!loading && !error && !rows.length && (
          <Text>
            No published partners match. Try another area or any distance. Partners can publish
            their business location in Profile.
          </Text>
        )}
        {[...rows]
          .sort((a, b) => Number(b.id === selected) - Number(a.id === selected))
          .map((p) => (
            <View key={p.id} style={[s.card, selected === p.id && { borderColor: '#008461' }]}>
              <Text style={s.tag}>
                {p.role === 'COLLECTOR'
                  ? 'COLLECTOR'
                  : p.offers_pickup
                    ? 'CENTER / DROP-OFF OR PICKUP'
                    : 'CENTER / DROP-OFF'}{' '}
                {origin ? ' · ' + p.km.toFixed(2) + ' km' : ''}
              </Text>
              <Text style={s.title}>{p.name}</Text>
              <Contact {...p} />
              {!!p.categories.length && <Text>{p.categories.join(', ')}</Text>}
              <Text style={s.small}>
                {p.rates ? 'Indicative rates: ' + p.rates : 'Call to discuss rates.'}
              </Text>
              <Button label="Request directly" onPress={() => choose(p)} />
              {target?.id === p.id && (
                <>
                  <Text>
                    Choose your active listings. Call to agree on terms before confirming.
                  </Text>
                  {list.map((l) => (
                    <Chip
                      key={l.id}
                      label={l.title + ' · ' + l.quantity + ' ' + l.unit}
                      selected={ids.includes(l.id)}
                      onPress={() =>
                        setIds((old) =>
                          old.includes(l.id) ? old.filter((x) => x !== l.id) : [...old, l.id]
                        )
                      }
                    />
                  ))}
                  {!list.length ? (
                    <Button
                      label="Create a listing"
                      onPress={() =>
                        navigation.navigate('Activity', {
                          screen: 'AddListing',
                          params: { partner: p },
                          initial: false,
                        })
                      }
                    />
                  ) : (
                    <Button
                      label="Schedule request"
                      disabled={!ids.length || ids.length > 20}
                      onPress={() =>
                        navigation.navigate('Activity', {
                          screen: 'RequestCollection',
                          params: { listingIds: ids, partner: p },
                          initial: false,
                        })
                      }
                    />
                  )}
                </>
              )}
            </View>
          ))}
      </ScrollView>
    </SafeAreaView>
  );
}
