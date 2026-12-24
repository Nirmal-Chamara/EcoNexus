import { PartnerSettings } from '../../components/common/PartnerTools';
import CurrentLocation from '../../components/common/CurrentLocation';
import React, { useCallback, useState } from 'react';
import {
  Alert,
  Platform,
  Text,
  View,
  Pressable,
  ScrollView,
  TextInput,
  RefreshControl,
  StyleSheet,
} from 'react-native';
import { useFocusEffect, useNavigation, NavigationProp } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useAuth } from '../../hooks/useAuth';
import { userService } from '../../services/user.service';
import { apiClient } from '../../services/api';
import { errorMessage } from '../../services/waste.service';
import type { ProfileStackParamList } from '../../navigation/ProfileStackNavigator';
import Button from '../../components/waste/Button';
import { colors } from '../../theme/wasteTheme';

const roles = {
  USER: 'Household',
  COLLECTOR: 'Waste collector',
  RECYCLING_CENTER: 'Recycling center',
  ADMIN: 'Administrator',
};
type Stats = { kg: number; points: number; pickups: number };
export default function ProfileScreen() {
  const { user, signOut } = useAuth();
  const navigation = useNavigation<NavigationProp<ProfileStackParamList>>();
  const role = user?.role;
  const [me, setMe] = useState<Awaited<ReturnType<typeof userService.getMe>>>();
  const [stats, setStats] = useState<Stats>();
  const [address, setAddress] = useState('');
  const [editing, setEditing] = useState(false),
    [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(false),
    [error, setError] = useState('');
  const [tick, setTick] = useState(0);
  const refresh = () => setTick((t) => t + 1);
  useFocusEffect(
    useCallback(() => {
      let active = true;
      async function load() {
        setLoading(true);
        setError('');
        try {
          const profile = await userService.getMe();
          if (!active) return;
          setMe(profile);
          if (role === 'USER') {
            const r = await apiClient.get('/community/home');
            if (active) setStats(r.data.data);
          }
        } catch (e) {
          if (active) setError(errorMessage(e));
        } finally {
          if (active) setLoading(false);
        }
      }
      void load();
      return () => {
        active = false;
      };
    }, [tick, role])
  );
  async function save() {
    setSaving(true);
    try {
      const updated = await userService.updateMe({ address_text: address.trim() || null });
      setMe(updated);
      setEditing(false);
    } catch (e) {
      const msg = errorMessage(e);
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.alert(`Could not save address\n\n${msg}`);
      } else {
        Alert.alert('Could not save address', msg);
      }
    } finally {
      setSaving(false);
    }
  }
  function link(
    label: string,
    icon: React.ComponentProps<typeof Ionicons>['name'],
    onPress: () => void
  ) {
    return (
      <Pressable accessibilityRole="button" style={s.link} onPress={onPress}>
        <Ionicons name={icon} size={21} color={colors.primary} />
        <Text style={s.linkText}>{label}</Text>
        <Ionicons name="chevron-forward" size={17} color={colors.textMuted} />
      </Pressable>
    );
  }
  const go = (screen: string, child?: string) =>
    navigation
      .getParent<NavigationProp<Record<string, object | undefined>>>()
      ?.navigate(screen, child ? { screen: child } : undefined);
  const account = me || user;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <ScrollView
        contentContainerStyle={{ padding: 20, gap: 16 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={loading} onRefresh={refresh} />}
      >
        <View style={[s.card, { backgroundColor: '#064E3B' }]}>
          <Text style={{ color: '#BFF6DD', fontWeight: '700' }}>{role && roles[role]} profile</Text>
          <Text style={{ fontSize: 25, color: 'white', fontWeight: '800' }}>{account?.name}</Text>
          <Text style={{ color: '#D1FAE5' }}>{account?.email}</Text>
          {!!account?.member_no && (
            <Text selectable style={{ color: 'white' }}>
              EcoNexus ID {account.member_no}
            </Text>
          )}
        </View>
        {!!error && (
          <View style={s.card}>
            <Text>{error}</Text>
            <Button label="Retry" onPress={refresh} />
          </View>
        )}
        {role === 'USER' && (
          <>
            <View style={s.card}>
              <Text style={s.title}>Default pickup address</Text>
              {editing ? (
                <>
                  <CurrentLocation disabled={saving} onUse={setAddress} />
                  <TextInput
                    multiline
                    maxLength={300}
                    style={s.input}
                    value={address}
                    onChangeText={setAddress}
                    placeholder="House number, street, town"
                  />
                  <Button
                    disabled={saving || (!!address.trim() && address.trim().length < 5)}
                    label={address.trim() ? 'Save address' : 'Remove saved address'}
                    onPress={save}
                  />
                  <Button
                    label="Cancel"
                    variant="soft"
                    disabled={saving}
                    onPress={() => setEditing(false)}
                  />
                </>
              ) : (
                <>
                  <Text style={s.body}>
                    {me?.address_text || 'Save an address to fill in your next pickup request.'}
                  </Text>
                  <Button
                    disabled={!me}
                    label={me?.address_text ? 'Edit address' : 'Add address'}
                    variant="soft"
                    onPress={() => {
                      setAddress(me?.address_text || '');
                      setEditing(true);
                    }}
                  />
                </>
              )}
            </View>
            {stats && (
              <View style={s.card}>
                <Text style={s.title}>{stats.points} EcoPoints available</Text>
                <Text style={s.body}>
                  Earn 30 points per verified kilogram, rounded to the nearest point per pickup.
                  Redeeming vouchers spends points.
                </Text>
                <Text style={s.title}>Eco milestones</Text>
                <Text>
                  {stats.pickups} completed pickups · {Number(stats.kg.toFixed(2))} kg delivered
                </Text>
                {(
                  [
                    ['First delivery', stats.pickups >= 1],
                    ['10 kg delivered', stats.kg >= 10],
                    ['5 completed pickups', stats.pickups >= 5],
                  ] as const
                ).map(([label, earned]) => (
                  <View key={label} style={s.link}>
                    <Ionicons
                      name={earned ? 'checkmark-circle' : 'ellipse-outline'}
                      color={earned ? colors.primary : colors.textMuted}
                      size={22}
                    />
                    <Text>{label}</Text>
                  </View>
                ))}
                <Text style={s.body}>
                  Milestones track completed deliveries. They do not award extra points.
                </Text>
              </View>
            )}
          </>
        )}
        {(role === 'COLLECTOR' || role === 'RECYCLING_CENTER') && <PartnerSettings />}
        {role === 'COLLECTOR' && (
          <View style={s.card}>
            <Text style={s.title}>Collection operations</Text>
            {link('Service area & availability', 'map-outline', () => go('ServiceArea'))}
            {link('Pickup requests', 'car-outline', () => go('RequestsTab'))}
            {link('Delivery history', 'time-outline', () => go('HistoryTab'))}
          </View>
        )}
        {role === 'RECYCLING_CENTER' && (
          <View style={s.card}>
            <Text style={s.title}>Facility settings</Text>
            {link('Capacity', 'business-outline', () => go('Dashboard', 'Capacity'))}
            {link('Accepted materials', 'leaf-outline', () =>
              go('Dashboard', 'AcceptedCategories')
            )}
            {link('Incoming deliveries', 'cube-outline', () => go('IncomingMaterials'))}
            {link('Verification', 'shield-checkmark-outline', () =>
              go('Dashboard', 'VerificationStatus')
            )}
          </View>
        )}
        {role === 'ADMIN' && (
          <View style={s.card}>
            <Text style={s.title}>Administration</Text>
            {link('Manage accounts', 'people-outline', () => go('Users'))}
            {link('Review applications', 'shield-checkmark-outline', () => go('Verifications'))}
            {link('Reports', 'bar-chart-outline', () => go('Reports'))}
          </View>
        )}
        <View style={s.card}>
          <Text style={s.title}>Account & security</Text>
          {link('Edit profile', 'person-outline', () => navigation.navigate('EditProfile'))}
          {link('Sign-in methods', 'key-outline', () => navigation.navigate('SignInMethods'))}
          {link('Change password', 'lock-closed-outline', () =>
            navigation.navigate('ChangePassword')
          )}
        </View>
        <Button
          variant="dangerText"
          label="Sign out"
          onPress={() => {
            if (Platform.OS === 'web') {
              const confirmed =
                typeof window !== 'undefined' && typeof window.confirm === 'function'
                  ? window.confirm('Sign out of EcoNexus?')
                  : true;
              if (confirmed) {
                void signOut().catch(() => {
                  if (typeof window !== 'undefined') window.alert('Could not sign out');
                });
              }
              return;
            }
            Alert.alert('Sign out?', undefined, [
              { text: 'Cancel' },
              {
                text: 'Sign out',
                onPress: () => signOut().catch(() => Alert.alert('Could not sign out')),
              },
            ]);
          }}
        />
      </ScrollView>
    </SafeAreaView>
  );
}
const s = StyleSheet.create({
  card: { backgroundColor: 'white', padding: 19, borderRadius: 20, gap: 11 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 11, minHeight: 43 },
  title: { color: colors.ink, fontSize: 18, fontWeight: '700' },
  body: { fontSize: 15, lineHeight: 22, color: colors.textMuted },
  linkText: { flex: 1, color: colors.ink, fontSize: 15, fontWeight: '500' },
  input: {
    padding: 14,
    minHeight: 76,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.mintBorder,
    color: colors.ink,
  },
});
