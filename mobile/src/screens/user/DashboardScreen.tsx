import { HomePanel, PickupCard, finished, useHome } from './HomePanel';
import type { Panel } from './HomePanel';
import * as ImagePicker from 'expo-image-picker';
import { apiClient } from '../../services/api';
import { errorMessage } from '../../services/waste.service';
import Button from '../../components/waste/Button';
import React, { useState } from 'react';
import {
  Alert,
  RefreshControl,
  Dimensions,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useAuth } from '../../hooks/useAuth';

const { width } = Dimensions.get('window');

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

  return (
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
      {/* 1. Header Bar */}
      <View style={styles.headerBar}>
        <View style={styles.headerTitleGroup}>
          <Image
            source={require('../../../assets/logo.png')}
            style={styles.headerLogoImage}
            resizeMode="contain"
            accessibilityLabel="EcoNexus Logo"
          />
          <Text style={styles.headerTitle}>Home Dashboard</Text>
        </View>
        <View style={styles.headerRightActions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Notifications"
            style={styles.headerIconButton}
            onPress={() => setPanel('Notifications')}
          >
            <Ionicons name="notifications-outline" size={22} color="#1F2937" />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Profile"
            style={styles.headerAvatarWrapper}
            onPress={() => navigation?.navigate('ProfileTab')}
          >
            <View style={styles.headerAvatarCircle}>
              <Text style={styles.headerAvatarText}>{displayName.slice(0, 1).toUpperCase()}</Text>
            </View>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Sign Out"
            style={styles.headerLogoutButton}
            onPress={handleSignOut}
          >
            <Ionicons name="log-out-outline" size={20} color="#DC2626" />
          </Pressable>
        </View>
      </View>

      {/* 2. Greeting & Eco-Hero Level */}
      <View style={styles.greetingSection}>
        <View style={styles.greetingTextGroup}>
          <Text style={styles.greetingHeading}>Hello, {displayName}</Text>
          <Text style={styles.greetingSubtext}>Small actions today, greener tomorrow.</Text>
        </View>
        <View style={styles.ecoHeroBadge}>
          <Ionicons name="leaf" size={13} color="#065F46" style={{ marginRight: 4 }} />
          <Text style={styles.ecoHeroText}>EcoNexus</Text>
        </View>
      </View>

      {/* 3. Top Action Cards Carousel */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.actionCardsTrack}
      >
        {/* Card 1: List Your Waste (Dark Green Card) */}
        <View style={styles.listWasteCard}>
          <View style={styles.cardHeaderRow}>
            <View style={styles.circlePlusIcon}>
              <Ionicons name="add" size={22} color="#064E3B" />
            </View>
            <View style={styles.fastPickupBadge}>
              <Text style={styles.fastPickupText}>FAST PICKUP</Text>
            </View>
          </View>
          <Text style={styles.listWasteTitle}>List Your Waste</Text>
          <Text style={styles.listWasteSubtitle}>Add a photo and choose a material</Text>
          <Pressable
            onPress={handleStartListing}
            accessibilityRole="button"
            accessibilityLabel="Start Listing"
            style={styles.startListingButton}
          >
            <Text style={styles.startListingText}>Start Listing</Text>
          </Pressable>
        </View>

        {/* Card 2: Find Collection */}
        <View style={styles.findCollectionCard}>
          <View style={styles.compassCircle}>
            <Ionicons name="compass-outline" size={22} color="#0284C7" />
          </View>
          <Text style={styles.findCollectionTitle}>Find collectors</Text>
          <Text style={styles.findCollectionSubtitle}>Centers and haulers</Text>
          <Pressable
            onPress={handleViewMap}
            accessibilityRole="button"
            accessibilityLabel="View on Map"
            style={styles.viewMapButton}
          >
            <Text style={styles.viewMapText}>Explore nearby</Text>
          </Pressable>
        </View>
      </ScrollView>

      {/* 4. Your Impact Section */}
      <View style={styles.sectionHeader}>
        <View style={styles.sectionTitleRow}>
          <Ionicons name="leaf" size={17} color="#059669" style={{ marginRight: 6 }} />
          <Text style={styles.sectionTitle}>Your Impact</Text>
        </View>
        <Text style={styles.sectionDate}>All time</Text>
      </View>

      <View style={styles.impactRow}>
        {/* Impact Card 1 */}
        <View style={styles.impactCard}>
          <View style={[styles.impactIconCircle, { backgroundColor: '#DCFCE7' }]}>
            <Ionicons name="repeat-outline" size={16} color="#059669" />
          </View>
          <Text style={styles.impactNumber}>{data?.kg ?? '-'}</Text>
          <Text style={styles.impactLabel}>kg Recycled</Text>
          <View style={styles.impactBadgeGreen}>
            <Text style={styles.impactBadgeGreenText}>Verified</Text>
          </View>
        </View>

        {/* Impact Card 2 */}
        <View style={styles.impactCard}>
          <View style={[styles.impactIconCircle, { backgroundColor: '#E0F2FE' }]}>
            <Ionicons name="cube-outline" size={16} color="#0284C7" />
          </View>
          <Text style={styles.impactNumber}>{data?.pickups ?? '-'}</Text>
          <Text style={styles.impactLabel}>Pickups</Text>
          <Text style={styles.impactSubDetail}>Completed</Text>
        </View>

        {/* Impact Card 3 */}
        <View style={styles.impactCard}>
          <View style={[styles.impactIconCircle, { backgroundColor: '#FEF3C7' }]}>
            <Ionicons name="star" size={15} color="#D97706" />
          </View>
          <Text style={styles.impactNumber}>{data?.points ?? '-'}</Text>
          <Text style={styles.impactLabel}>EcoPoints</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Redeem EcoPoints"
            style={styles.redeemPill}
            onPress={() => setPanel('Voucher Perks')}
          >
            <Text style={styles.redeemPillText}>Redeem</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Active pickups</Text>
        <Button label="View all" variant="linkText" onPress={() => setPanel('Active Pickups')} />
      </View>
      {active[0] ? (
        <PickupCard item={active[0]} track={track} />
      ) : (
        data && (
          <Button
            label="Request collection from My Listings"
            variant="soft"
            onPress={() => navigation?.navigate('Activity', { screen: 'MyListings' })}
          />
        )
      )}

      {/* 7. Discover & Learn Section */}
      <Text style={styles.sectionTitleBlock}>Discover &amp; Learn</Text>
      <View style={styles.discoverGrid}>
        {/* Item 1 */}
        <Pressable
          accessibilityRole="button"
          style={styles.discoverCard}
          onPress={() => setPanel('Recycling Guide')}
        >
          <View style={[styles.discoverIconCircle, { backgroundColor: '#DCFCE7' }]}>
            <Ionicons name="book-outline" size={20} color="#059669" />
          </View>
          <Text style={styles.discoverTitle}>Recycling Guide</Text>
          <Text style={styles.discoverSubtext}>What can be sorted</Text>
        </Pressable>

        {/* Item 2 */}
        <Pressable
          accessibilityRole="button"
          style={styles.discoverCard}
          onPress={() => setPanel('Voucher Perks')}
        >
          <View style={[styles.discoverIconCircle, { backgroundColor: '#FEF3C7' }]}>
            <Ionicons name="pricetag-outline" size={20} color="#D97706" />
          </View>
          <Text style={styles.discoverTitle}>Voucher Perks</Text>
          <Text style={styles.discoverSubtext}>
            {data ? data.offers + ' available' : 'View vouchers'}
          </Text>
        </Pressable>

        {/* Item 3 */}
        <Pressable
          accessibilityRole="button"
          style={styles.discoverCard}
          onPress={() => setPanel('Donate / Reuse')}
        >
          <View style={[styles.discoverIconCircle, { backgroundColor: '#E0F2FE' }]}>
            <Ionicons name="cube-outline" size={20} color="#0284C7" />
          </View>
          <Text style={styles.discoverTitle}>Donate / Reuse</Text>
          <Text style={styles.discoverSubtext}>Community exchange</Text>
        </Pressable>

        {/* Item 4 */}
        <Pressable
          accessibilityRole="button"
          style={styles.discoverCard}
          onPress={() => setPanel('Past Activity')}
        >
          <View style={[styles.discoverIconCircle, { backgroundColor: '#CCFBF1' }]}>
            <Ionicons name="receipt-outline" size={20} color="#0D9488" />
          </View>
          <Text style={styles.discoverTitle}>Past Activity</Text>
          <Text style={styles.discoverSubtext}>Pickup history</Text>
        </Pressable>
      </View>

      {/* 8. Community Sprint Banner */}
      <View style={styles.sprintCard}>
        <View style={styles.sprintTopRow}>
          <View style={styles.sprintBadgeGroup}>
            <Ionicons name="trophy-outline" size={15} color="#059669" style={{ marginRight: 4 }} />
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
            <Ionicons name="time-outline" size={14} color="#6B7280" style={{ marginRight: 4 }} />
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
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#F8FAF9',
  },
  container: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 90,
    gap: 16,
  },

  // 1. Header Bar
  headerBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 8,
  },
  headerTitleGroup: {
    justifyContent: 'center',
  },
  headerLogoImage: {
    width: 90,
    height: 32,
    marginBottom: 2,
    alignSelf: 'flex-start',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#111827',
  },
  headerRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerLogoutButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerIconButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  headerAvatarWrapper: {
    position: 'relative',
  },
  headerAvatarCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#DCFCE7',
    borderWidth: 1.5,
    borderColor: '#10B981',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerAvatarText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#065F46',
  },

  // 2. Greeting Section
  greetingSection: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginTop: 4,
  },
  greetingTextGroup: {
    flex: 1,
  },
  greetingHeading: {
    fontSize: 22,
    fontWeight: '800',
    color: '#111827',
  },
  greetingSubtext: {
    fontSize: 13,
    color: '#6B7280',
    marginTop: 2,
  },
  ecoHeroBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 5,
    marginLeft: 8,
  },
  ecoHeroText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#065F46',
  },

  // 3. Top Action Cards Carousel
  actionCardsTrack: {
    paddingVertical: 4,
    gap: 14,
  },
  listWasteCard: {
    width: 260,
    backgroundColor: '#064E3B',
    borderRadius: 22,
    padding: 18,
    shadowColor: '#064E3B',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 3,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  circlePlusIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#A7F3D0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fastPickupBadge: {
    backgroundColor: '#047857',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  fastPickupText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#A7F3D0',
    letterSpacing: 0.5,
  },
  listWasteTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF',
    marginTop: 12,
  },
  listWasteSubtitle: {
    fontSize: 12,
    color: '#A7F3D0',
    marginTop: 2,
  },
  startListingButton: {
    backgroundColor: '#84CC16',
    borderRadius: 20,
    paddingVertical: 10,
    paddingHorizontal: 16,
    marginTop: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  startListingText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#064E3B',
  },

  findCollectionCard: {
    width: 200,
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    justifyContent: 'space-between',
  },
  compassCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#E0F2FE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  findCollectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
    marginTop: 10,
  },
  findCollectionSubtitle: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
  },
  viewMapButton: {
    marginTop: 14,
  },
  viewMapText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#059669',
  },

  // 4. Your Impact Section
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#111827',
  },
  sectionDate: {
    fontSize: 12,
    color: '#6B7280',
    fontWeight: '500',
  },
  impactRow: {
    flexDirection: 'row',
    gap: 10,
  },
  impactCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 18,
    padding: 12,
  },
  impactIconCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  impactNumber: {
    fontSize: 19,
    fontWeight: '800',
    color: '#111827',
    marginTop: 8,
  },
  impactLabel: {
    fontSize: 11,
    color: '#6B7280',
    marginTop: 1,
  },
  impactBadgeGreen: {
    backgroundColor: '#DCFCE7',
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
    alignSelf: 'flex-start',
    marginTop: 8,
  },
  impactBadgeGreenText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#059669',
  },
  impactSubDetail: {
    fontSize: 10,
    color: '#059669',
    fontWeight: '600',
    marginTop: 10,
  },
  redeemPill: {
    backgroundColor: '#FEF3C7',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 3,
    alignSelf: 'flex-start',
    marginTop: 8,
  },
  redeemPillText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#D97706',
  },

  // 5. Streak Banner

  // 6. Active Pickup Section

  driverInfo: {},

  // Stepper

  // 7. Discover & Learn
  sectionTitleBlock: {
    fontSize: 17,
    fontWeight: '800',
    color: '#111827',
  },
  discoverGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  discoverCard: {
    width: (width - 44) / 2,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 18,
    padding: 14,
  },
  discoverIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  discoverTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#111827',
  },
  discoverSubtext: {
    fontSize: 11,
    color: '#6B7280',
    marginTop: 2,
  },

  // 8. Community Sprint Banner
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
