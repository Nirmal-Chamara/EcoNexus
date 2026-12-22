import type { Partner } from '../components/common/PartnerTools';
import { RequestCollectionScreen, RequestDetailsScreen } from '../screens/user/WasteRequestScreens';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import CreateListingScreen from '../screens/user/CreateListingScreen';
import MyListingsScreen from '../screens/user/MyListingsScreen';
import WasteCategoryScreen from '../screens/user/WasteCategoryScreen';
import { colors, fonts } from '../theme/wasteTheme';
import ListingDetailScreen from '../screens/user/ListingDetailScreen';

export type WasteStackParamList = {
  RequestDetails: { id: string };
  MyListings: undefined;
  Categories: undefined;
  AddListing:
    | { partner?: Partner; categoryId?: number; categoryName?: string; photoUri?: string }
    | undefined;
  RequestCollection: { partner?: Partner; listingIds: string[] };
  ListingDetail: { id: string };
  EditListing: { id: string };
};

const Stack = createNativeStackNavigator<WasteStackParamList>();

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
        {({ navigation, route }) => (
          <CreateListingScreen
            key={route.params?.photoUri}
            initialPhoto={route.params?.photoUri}
            initialCategory={route.params?.categoryId}
            onDone={(id, goNext) =>
              goNext
                ? navigation.replace('RequestCollection', {
                    listingIds: [id],
                    partner: route.params?.partner,
                  })
                : navigation.replace('MyListings')
            }
          />
        )}
      </Stack.Screen>
      <Stack.Screen
        name="RequestCollection"
        component={RequestCollectionScreen}
        options={{ title: 'Request Collection' }}
      />
      <Stack.Screen
        name="RequestDetails"
        component={RequestDetailsScreen}
        options={{ title: 'Live Pickup Track' }}
      />
      <Stack.Screen name="EditListing" options={{ title: 'Edit Listing' }}>
        {({ route, navigation }) => (
          <CreateListingScreen listingId={route.params.id} onDone={() => navigation.goBack()} />
        )}
      </Stack.Screen>
      <Stack.Screen name="ListingDetail" options={{ title: 'Listing' }}>
        {({ route, navigation }) => (
          <ListingDetailScreen
            id={route.params.id}
            onRequest={() =>
              navigation.navigate('RequestCollection', { listingIds: [route.params.id] })
            }
            onEdit={() => navigation.navigate('EditListing', { id: route.params.id })}
            onTrack={(id) => navigation.navigate('RequestDetails', { id })}
            onDeleted={() => navigation.goBack()}
          />
        )}
      </Stack.Screen>
    </Stack.Navigator>
  );
}
