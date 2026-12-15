import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useFonts } from 'expo-font';
import {
  Poppins_500Medium,
  Poppins_600SemiBold,
  Poppins_700Bold,
} from '@expo-google-fonts/poppins';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold } from '@expo-google-fonts/inter';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import CreateListingScreen from '../screens/user/CreateListingScreen';
import type { UserTabParamList } from './UserNavigator';
import MyListingsScreen from '../screens/user/MyListingsScreen';
import WasteCategoryScreen from '../screens/user/WasteCategoryScreen';
import WasteKitScreen from '../screens/user/WasteKitScreen';
import { colors, fonts } from '../theme/wasteTheme';
import ListingDetailScreen from '../screens/user/ListingDetailScreen';

export type WasteStackParamList = {
  Kit: undefined;
  MyListings: undefined;
  Categories: undefined;
  AddListing: { categoryId?: number; categoryName?: string } | undefined;
  RequestCollection: { listingIds: string[] };
  ListingDetail: { id: string };
  EditListing: { id: string };
};

const Stack = createNativeStackNavigator<WasteStackParamList>();

const styles = StyleSheet.create({
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8FAF9',
  },
  placeholderText: {
    fontSize: 16,
    color: '#475569',
  },
});

function Placeholder({ label }: { label: string }) {
  return (
    <View style={styles.centerContainer}>
      <Text style={styles.placeholderText}>{label}</Text>
    </View>
  );
}

function CategoriesRoute({
  navigation,
}: NativeStackScreenProps<WasteStackParamList, 'Categories'>) {
  return (
    <WasteCategoryScreen
      onSelect={(c) =>
        navigation.navigate('AddListing', { categoryId: c.id, categoryName: c.name })
      }
    />
  );
}

export default function WasteNavigator() {
  // Fonts are loaded here for now; move this to App.tsx once the whole app uses them.
  const [fontsLoaded] = useFonts({
    Poppins_500Medium,
    Poppins_600SemiBold,
    Poppins_700Bold,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
  });

  if (!fontsLoaded) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <Stack.Navigator
      initialRouteName="MyListings"
      screenOptions={{
        headerStyle: { backgroundColor: colors.background },
        headerShadowVisible: false,
        headerTintColor: colors.ink,
        headerTitleStyle: { fontFamily: fonts.headingSemi, fontSize: 17 },
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="Kit" component={WasteKitScreen} options={{ title: 'Design kit' }} />
      <Stack.Screen
        name="MyListings"
        component={MyListingsScreen}
        options={{ title: 'My Waste Listings' }}
      />
      <Stack.Screen
        name="Categories"
        component={CategoriesRoute}
        options={{ title: 'Choose a category' }}
      />
      <Stack.Screen name="AddListing" options={{ title: 'Create Listing' }}>
        {({ navigation }) => (
          <CreateListingScreen
            onDone={(id, goNext) =>
              goNext
                ? navigation.replace('RequestCollection', { listingIds: [id] })
                : navigation.replace('MyListings')
            }
          />
        )}
      </Stack.Screen>
      <Stack.Screen name="RequestCollection" options={{ title: 'Create Collection Request' }}>
        {() => <Placeholder label="Pickup location & schedule" />}
      </Stack.Screen>
           <Stack.Screen name="EditListing" options={{ title: 'Edit Listing' }}>
        {({ route, navigation }) => (
          <CreateListingScreen listingId={route.params.id} onDone={() => navigation.goBack()} />
        )}
      </Stack.Screen>
      <Stack.Screen name="ListingDetail" options={{ title: 'Listing' }}>
        {({ route, navigation }) => (
          <ListingDetailScreen
            id={route.params.id}
            onRequest={() => navigation.navigate('RequestCollection', { listingIds: [route.params.id] })}
            onEdit={() => navigation.navigate('EditListing', { id: route.params.id })}
            onTrack={(requestId) =>
              (
                navigation.getParent() as BottomTabNavigationProp<UserTabParamList> | undefined
              )?.navigate('TrackTab', { pickupId: requestId })
            }
            onDeleted={() => navigation.goBack()}
          />
        )}
      </Stack.Screen>
    </Stack.Navigator>
  );
}
