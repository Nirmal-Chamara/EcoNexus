import {
  MintBackground,
  CollectionTruck,
  ForestBackground,
} from '../../components/common/MintArtwork';
import { SafeAreaView } from 'react-native-safe-area-context';
import { fontFamily } from '../../theme/typography';
import { HomePanel, finished, useHome } from './HomePanel';
import type { Panel } from './HomePanel';
import * as ImagePicker from 'expo-image-picker';
import { apiClient } from '../../services/api';
import { errorMessage } from '../../services/waste.service';
import Button from '../../components/waste/Button';
import React, { useState } from 'react';
import {
  Alert,
  RefreshControl,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useAuth } from '../../hooks/useAuth';

interface Props {
  navigation?: {
    navigate: (screen: string, params?: unknown) => void;
  };
}

export default function DashboardScreen({ navigation }: Props) {
  const { user, signOut } = useAuth();
  const displayName = user?.name ? user.name.split(' ')[0] : 'there';

  const home = useHome();
  const data = home.data;
  const [panel, setPanel] = useState<Panel>();
  const [joining, setJoining] = useState(false);
  const progress = Math.min(100, Math.floor((data?.paper ?? 0) * 20));
  const active = data?.requests.filter((p) => !finished(p)) ?? [];
  const close = () => setPanel(undefined);
  const track = (id: string) => {
    close();
    navigation?.navigate('Activity', { screen: 'RequestDetails', params: { id }, initial: false });
  };
  const handleJoinSprint = async () => {
    if (data?.joined) {
      handleStartListing();
      return;
    }
    setJoining(true);
    try {
      await apiClient.post('/community/sprint');
      home.reload();
    } catch (e) {
      Alert.alert('Could not join', errorMessage(e));
    } finally {
      setJoining(false);
    }
  };
  const camera = async () => {
    try {
      if (!(await ImagePicker.requestCameraPermissionsAsync()).granted) {
        Alert.alert(
          'Camera access off',
          'Allow camera access or add a photo from the listing form.'
        );
        return;
      }
      const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.7 });
      if (!result.canceled)
        navigation?.navigate('Activity', {
          screen: 'AddListing',
          params: { photoUri: result.assets[0].uri },
          initial: false,
        });
    } catch (e) {
      Alert.alert('Camera unavailable', errorMessage(e));
    }
  };

  const handleSignOut = () => {
    if (Platform.OS === 'web') {
      const confirmed =
        typeof window !== 'undefined'
          ? window.confirm('Are you sure you want to sign out of EcoNexus?')
          : true;
      if (confirmed) {
        signOut().catch(() => {});
      }
      return;
    }
    Alert.alert('Sign Out', 'Are you sure you want to sign out of EcoNexus?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: () => signOut().catch(() => {}) },
    ]);
  };

  const handleStartListing = () => {
    navigation?.navigate('Activity', { screen: 'AddListing', initial: false });
  };

  const handleViewMap = () => {
    navigation?.navigate('Explore');
  };

  const next = [...active].sort(
    (a, b) =>
      (a.scheduled_time ? Date.parse(a.scheduled_time) : Infinity) -
      (b.scheduled_time ? Date.parse(b.scheduled_time) : Infinity)
  )[0];
  const pickupDate = next?.scheduled_time ? new Date(next.scheduled_time) : null;
  const day =
    pickupDate?.toDateString() === new Date().toDateString()
      ? 'Today'
      : pickupDate?.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  const actions = [
    {
      title: 'List waste',
      icon: 'cube-outline',
      press: handleStartListing,
      bg: '#D5F7E6',
      color: '#006C49',
    },
    {
      title: 'Find centers',
      icon: 'map-outline',
      press: handleViewMap,
      bg: '#E0F2FE',
      color: '#0369A1',
    },
    {
      title: 'Donate',
      icon: 'heart-outline',
      press: () => setPanel('Donate / Reuse'),
      bg: '#FEF3C7',
      color: '#B45309',
    },
  ] as const;
  const stats = [
    { title: 'kg recycled', value: data?.kg, icon: 'leaf-outline', panel: 'Past Activity' },
    { title: 'Pickups', value: data?.pickups, icon: 'car-outline', panel: 'Past Activity' },
    { title: 'EcoPoints', value: data?.points, icon: 'star-outline', panel: 'Voucher Perks' },
  ] as const;
  const links = [
    { title: 'Recycling Guide', icon: 'book-outline', tone: actions[0] },
    { title: 'Voucher Perks', icon: 'pricetag-outline', tone: actions[2] },
    { title: 'Donate / Reuse', icon: 'heart-outline', tone: actions[1] },
  ] as const;
  return (
    <View style={styles.screen}>
      <MintBackground />
      <SafeAreaView edges={['top']} style={styles.screen}>
        <ScrollView
          refreshControl={<RefreshControl refreshing={home.loading} onRefresh={home.reload} />}
          style={styles.screen}
          contentContainerStyle={styles.container}
          showsVerticalScrollIndicator={false}
        >
          {panel && (
            <HomePanel
              panel={panel}
              close={close}
              home={home}
              track={track}
              list={() => {
                close();
                handleStartListing();
              }}
              explore={() => {
                close();
                handleViewMap();
              }}
            />
          )}
          {!!home.error && (
            <Button label="Dashboard unavailable - Retry" variant="soft" onPress={home.reload} />
          )}

          <View style={styles.row}>
            <View style={styles.greeting}>
              <Text style={styles.muted}>
                {new Date().toLocaleDateString('en-GB', {
                  weekday: 'long',
                  month: 'long',
                  day: 'numeric',
                })}
              </Text>
              <Text numberOfLines={1} style={styles.title}>
                Hello, {displayName}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Notifications"
              style={styles.round}
              onPress={() => setPanel('Notifications')}
            >
              <Ionicons name="notifications-outline" size={19} color="#064E3B" />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Profile"
              style={[styles.round, styles.avatar]}
              onPress={() => navigation?.navigate('ProfileTab')}
            >
              <Text style={styles.link}>{displayName.slice(0, 1).toUpperCase()}</Text>
            </Pressable>
          </View>
          <View style={styles.hero}>
            <ForestBackground />
            <View pointerEvents="none" style={styles.art}>
              <CollectionTruck landscape />
            </View>
            <View style={styles.heroCopy}>
              <Text style={styles.pill}>
                {next
                  ? 'Pickup Â· ' + next.status.replace(/_/g, ' ').toLowerCase()
                  : 'Doorstep collection'}
              </Text>
              <Text style={styles.heroTitle}>
                {pickupDate
                  ? day +
                    ', ' +
                    pickupDate.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
                  : next
                    ? 'Pickup requested'
                    : 'Ready to recycle?'}
              </Text>
              <Text style={styles.heroSub} numberOfLines={2}>
                {next ? next.waste_type.replace(/_/g, ' ') : 'Choose from your listings.'}
              </Text>
              <Pressable
                accessibilityRole="button"
                style={styles.cta}
                onPress={() =>
                  next ? track(next.id) : navigation?.navigate('Activity', { screen: 'MyListings' })
                }
              >
                <Text style={styles.ctaText}>{next ? 'Track pickup' : 'My listings'}</Text>
                <Ionicons name="arrow-forward" color="#064E3B" size={16} />
              </Pressable>
            </View>
          </View>
          {next && (
            <Pressable
              accessibilityRole="button"
              onPress={() => setPanel('Active Pickups')}
              style={styles.between}
            >
              <Text style={styles.link}>Active pickups ({active.length})</Text>
              <Text style={styles.link}>{next.phone ? 'Contact hauler' : 'View all'} &gt;</Text>
            </Pressable>
          )}
          <View style={styles.row}>
            {actions.map((a) => (
              <Pressable
                accessibilityRole="button"
                key={a.title}
                style={styles.action}
                onPress={a.press}
              >
                <View style={[styles.tile, { backgroundColor: a.bg }]}>
                  <Ionicons name={a.icon} color={a.color} size={21} />
                </View>
                <Text style={styles.caption}>{a.title}</Text>
              </Pressable>
            ))}
          </View>
          <View style={styles.between}>
            <Text style={styles.section}>Your impact</Text>
            <Pressable
              hitSlop={8}
              accessibilityRole="button"
              onPress={() => setPanel('Past Activity')}
            >
              <Text style={styles.link}>View activity</Text>
            </Pressable>
          </View>
          <View style={[styles.surface, styles.stats]}>
            {stats.map((a, i) => (
              <Pressable
                key={a.title}
                accessibilityRole="button"
                onPress={() => setPanel(a.panel)}
                style={[styles.action, i > 0 && styles.divider]}
              >
                <Ionicons name={a.icon} size={18} color="#006C49" />
                <Text numberOfLines={1} adjustsFontSizeToFit style={styles.value}>
                  {a.value?.toLocaleString() ?? '-'}
                </Text>
                <Text style={styles.muted}>{a.title}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={styles.section}>Discover &amp; learn</Text>
          <View style={[styles.surface, styles.menu]}>
            {links.map((item, i) => (
              <Pressable
                key={item.title}
                accessibilityRole="button"
                style={[styles.row, styles.menuItem, i > 0 && styles.rule]}
                onPress={() => setPanel(item.title)}
              >
                <View style={[styles.mini, { backgroundColor: item.tone.bg }]}>
                  <Ionicons name={item.icon} size={17} color={item.tone.color} />
                </View>
                <Text style={styles.menuText}>{item.title}</Text>
                <Ionicons name="chevron-forward" size={17} color="#475569" />
              </Pressable>
            ))}
          </View>
          {/* 8. Community Sprint Banner */}
          <View style={styles.sprintCard}>
            <View style={styles.sprintTopRow}>
              <View style={styles.sprintBadgeGroup}>
                <Ionicons
                  name="trophy-outline"
                  size={15}
                  color="#059669"
                  style={{ marginRight: 4 }}
                />
                <Text style={styles.sprintTagText}>COMMUNITY SPRINT</Text>
              </View>
              <View style={styles.sprintRewardBadge}>
                <Text style={styles.sprintRewardText}>{data?.participants ?? '-'} joined</Text>
              </View>
            </View>

            <Text style={styles.sprintTitle}>Divert 5 kg of Waste Paper</Text>
            <Text style={styles.sprintSubtitle}>
              Verified paper and cardboard from completed pickups count after you join.
            </Text>

            <View style={styles.sprintProgressRow}>
              <Text style={styles.sprintProgressText}>
                Progress: {data?.paper.toFixed(1) ?? '-'} kg / 5 kg
              </Text>
              <Text style={styles.sprintPercentText}>{progress}%</Text>
            </View>
            <View style={styles.sprintProgressBarTrack}>
              <View style={[styles.sprintProgressBarFill, { width: `${progress}%` }]} />
            </View>

            <View style={styles.sprintFooterRow}>
              <View style={styles.sprintTimeGroup}>
                <Ionicons
                  name="time-outline"
                  size={14}
                  color="#6B7280"
                  style={{ marginRight: 4 }}
                />
                <Text style={styles.sprintTimeText}>
                  {progress === 100 ? 'Goal reached' : data?.joined ? 'Joined' : 'Open to join'}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                disabled={joining || !data}
                accessibilityLabel={data?.joined ? 'List paper' : 'Join Sprint'}
                onPress={handleJoinSprint}
              >
                <Text style={styles.joinSprintLink}>
                  {data?.joined ? 'List paper' : joining ? 'Joining...' : 'Join Sprint'}
                </Text>
              </Pressable>
            </View>
          </View>

          {/* 9. Photo listing */}
          <View style={styles.smartSortingCard}>
            <View style={styles.smartSortingLeft}>
              <View style={styles.smartSortingIconBg}>
                <Ionicons name="scan-outline" size={24} color="#059669" />
              </View>
              <View style={styles.smartSortingTextCol}>
                <Text style={styles.smartSortingTitle}>Photo listing</Text>
                <Text style={styles.smartSortingDesc}>
                  Take a photo, then select the material to list it.
                </Text>
              </View>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Take a listing photo"
              style={styles.cameraIconCircle}
              onPress={camera}
            >
              <Ionicons name="camera-outline" size={20} color="#059669" />
            </Pressable>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Sign Out"
            style={styles.logout}
            onPress={handleSignOut}
          >
            <Ionicons name="log-out-outline" size={18} color="#475569" />
            <Text style={styles.muted}>Sign Out</Text>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}
const styles = StyleSheet.create({
  screen: { flex: 1 },
  container: { padding: 20, paddingBottom: 32, gap: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  greeting: { flex: 1 },
  muted: { fontFamily: fontFamily.body, color: '#475569', fontSize: 12 },
  title: {
    fontFamily: fontFamily.headingSemi,
    fontSize: 23,
    color: '#0F172A',
    letterSpacing: -0.7,
    marginTop: 3,
  },
  round: {
    backgroundColor: '#fff',
    borderRadius: 22,
    height: 40,
    width: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  avatar: { backgroundColor: '#D5F7E6', borderColor: '#A7F3D0' },
  hero: {
    backgroundColor: '#064E3B',
    borderRadius: 24,
    padding: 18,
    overflow: 'hidden',
    minHeight: 164,
    justifyContent: 'center',
  },
  art: { position: 'absolute', bottom: 0, right: -3, width: '46%', aspectRatio: 1.02 },
  heroCopy: { width: '63%', alignItems: 'flex-start' },
  pill: {
    fontFamily: fontFamily.bodyMedium,
    color: '#ECFDF5',
    backgroundColor: 'rgba(255,255,255,0.14)',
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 16,
    fontSize: 12,
  },
  heroTitle: {
    fontFamily: fontFamily.headingSemi,
    fontSize: 20,
    color: '#fff',
    lineHeight: 26,
    marginTop: 11,
    letterSpacing: -0.6,
  },
  heroSub: { fontFamily: fontFamily.body, fontSize: 12, color: '#D5F7E6', marginTop: 3 },
  cta: {
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    backgroundColor: '#ACF847',
    borderRadius: 12,
    paddingHorizontal: 13,
    minHeight: 40,
    marginTop: 16,
  },
  ctaText: { color: '#064E3B', fontSize: 13, fontFamily: fontFamily.bodySemi },
  action: { flex: 1, alignItems: 'center', gap: 5 },
  tile: { height: 42, width: 42, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  caption: { color: '#0F172A', fontFamily: fontFamily.bodySemi, fontSize: 12 },
  between: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 5,
  },
  link: { color: '#006C49', fontFamily: fontFamily.bodySemi, fontSize: 13 },
  section: {
    fontFamily: fontFamily.headingSemi,
    color: '#0F172A',
    fontSize: 17,
    letterSpacing: -0.4,
  },
  surface: {
    borderRadius: 20,
    borderColor: '#E2E8F0',
    backgroundColor: '#fff',
    borderWidth: 1,
    shadowColor: '#064E3B',
    shadowOpacity: 0.05,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 1,
  },
  stats: { flexDirection: 'row', paddingVertical: 14 },
  divider: { borderLeftWidth: 1, borderLeftColor: '#E2E8F0' },
  value: { fontFamily: fontFamily.headingSemi, fontSize: 20, lineHeight: 24, color: '#0F172A' },
  menu: { paddingHorizontal: 14 },
  menuItem: { paddingVertical: 10 },
  menuText: { flex: 1, fontFamily: fontFamily.bodyMedium, fontSize: 14, color: '#0F172A' },
  mini: { width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  rule: { borderTopWidth: 1, borderTopColor: '#E2E8F0' },
  logout: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
  },
  sprintCard: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: 20,
    padding: 16,
  },
  sprintTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sprintBadgeGroup: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sprintTagText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#059669',
    letterSpacing: 0.5,
  },
  sprintRewardBadge: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  sprintRewardText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#D97706',
  },
  sprintTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#111827',
    marginTop: 6,
  },
  sprintSubtitle: {
    fontSize: 11,
    color: '#6B7280',
    marginTop: 2,
  },
  sprintProgressRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  sprintProgressText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#374151',
  },
  sprintPercentText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#059669',
  },
  sprintProgressBarTrack: {
    height: 6,
    backgroundColor: '#E5E7EB',
    borderRadius: 3,
    marginTop: 4,
    overflow: 'hidden',
  },
  sprintProgressBarFill: {
    width: '60%',
    height: '100%',
    backgroundColor: '#10B981',
    borderRadius: 3,
  },
  sprintFooterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
  },
  sprintTimeGroup: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sprintTimeText: {
    fontSize: 11,
    color: '#6B7280',
  },
  joinSprintLink: {
    fontSize: 12,
    fontWeight: '700',
    color: '#059669',
  },

  // 9. Photo listing
  smartSortingCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 20,
    padding: 14,
  },
  smartSortingLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  smartSortingIconBg: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  smartSortingTextCol: {
    flex: 1,
  },
  smartSortingTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#111827',
  },
  smartSortingDesc: {
    fontSize: 11,
    color: '#6B7280',
    marginTop: 2,
    lineHeight: 15,
  },
  cameraIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
});
