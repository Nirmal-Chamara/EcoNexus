import React, { useState, useEffect, useRef } from 'react';
import { Linking, View } from 'react-native';
import * as Location from 'expo-location';
import AppText from '../waste/AppText';
import Button from '../waste/Button';

type Point = { latitude: number; longitude: number };
type Result = { point: Point; address: string; recent: boolean; accuracy: number | null };
type Props = {
  onUse: (address: string, point: Point) => void;
  allowPinOnly?: boolean;
  disabled?: boolean;
};

async function timed<T>(task: Promise<T>, ms: number) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      task,
      new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), ms);
      }),
    ]);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export default function CurrentLocation({ onUse, allowPinOnly, disabled }: Props) {
  const [result, setResult] = useState<Result>();
  const [hint, setHint] = useState('');
  const [settings, setSettings] = useState(false);
  const [busy, setBusy] = useState(false);
  const version = useRef(0);
  useEffect(
    () => () => {
      version.current++;
    },
    []
  );
  async function find() {
    const token = ++version.current;
    setBusy(true);
    setHint('');
    setSettings(false);
    setResult(undefined);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (token !== version.current) return;
      if (!permission.granted) {
        setSettings(!permission.canAskAgain);
        setHint('Allow location access while using EcoNexus, or type your address.');
        return;
      }
      if (!(await Location.hasServicesEnabledAsync())) {
        setHint('Turn on device location and retry, or type your address.');
        return;
      }
      const live = await timed(
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
        12000
      );
      const fix =
        live ??
        (await timed(
          Location.getLastKnownPositionAsync({ maxAge: 120000, requiredAccuracy: 100 }),
          2000
        ));
      if (token !== version.current) return;
      if (!fix) {
        setHint('No location found. Try again outdoors or type your address.');
        return;
      }
      const { latitude, longitude, accuracy } = fix.coords;
      const point = { latitude, longitude };
      const place = (await timed(Location.reverseGeocodeAsync(point), 6000))?.[0];
      if (token !== version.current) return;
      const street = [place?.streetNumber, place?.street].filter(Boolean).join(' ');
      const parts = [
        street || place?.name,
        place?.district,
        place?.city,
        place?.region,
        place?.postalCode,
        place?.country,
      ].filter(Boolean);
      const address = (place?.formattedAddress || Array.from(new Set(parts)).join(', '))
        .trim()
        .slice(0, 300);
      setResult({ point, address, recent: !live, accuracy });
    } catch {
      if (token === version.current)
        setHint('Location unavailable. Retry or enter the address manually.');
    } finally {
      if (token === version.current) setBusy(false);
    }
  }
  return (
    <View style={{ alignSelf: 'stretch', gap: 8 }}>
      <Button
        icon="locate-outline"
        variant="soft"
        label={busy ? 'Finding location...' : 'Use current location'}
        disabled={disabled || busy}
        onPress={find}
      />
      {!!hint && <AppText variant="muted">{hint}</AppText>}
      {settings && (
        <Button
          variant="linkText"
          label="Open app settings"
          onPress={() =>
            Linking.openSettings().catch(() =>
              setHint('Open your device settings to allow location access.')
            )
          }
        />
      )}
      {result && (
        <View style={{ padding: 14, borderRadius: 14, backgroundColor: '#E2F7EE', gap: 8 }}>
          <AppText variant="bodyStrong">
            {result.recent ? 'Recent location (under 2 minutes old)' : 'Current location'}
            {result.accuracy != null
              ? ' / accuracy about ' + Math.round(result.accuracy) + ' m'
              : ''}
          </AppText>
          <AppText>
            {result.address || 'No street address found. Enter the address manually.'}
          </AppText>
          <AppText variant="muted">
            {result.point.latitude.toFixed(5)}, {result.point.longitude.toFixed(5)}
          </AppText>
          {!!result.address && (
            <Button
              disabled={disabled}
              label={allowPinOnly ? 'Use this address and pin' : 'Use this address'}
              onPress={() => {
                onUse(result.address, result.point);
                setResult(undefined);
              }}
            />
          )}
          {allowPinOnly && (
            <Button
              disabled={disabled}
              variant="soft"
              label="Use pin only"
              onPress={() => {
                onUse('', result.point);
                setResult(undefined);
              }}
            />
          )}
          <Button variant="linkText" label="Dismiss" onPress={() => setResult(undefined)} />
        </View>
      )}
    </View>
  );
}
