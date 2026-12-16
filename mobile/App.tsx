import { useFonts } from 'expo-font';
import {
  Poppins_500Medium,
  Poppins_600SemiBold,
  Poppins_700Bold,
} from '@expo-google-fonts/poppins';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold } from '@expo-google-fonts/inter';
import React, { useEffect } from 'react';
import { StyleSheet, View, Platform, DevSettings, Modal } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from './src/context/AuthContext';
import { ErrorBoundary } from './src/components/common/ErrorBoundary';
import RootNavigator from './src/navigation/RootNavigator';
import NetworkStatusBanner from './src/components/common/NetworkStatusBanner';
import ThemePreviewScreen from './src/screens/dev/ThemePreviewScreen';
import ComponentGalleryScreen from './src/screens/dev/ComponentGalleryScreen';
import { tokenStorage } from './src/services/tokenStorage';

const isWeb = Platform.OS === 'web';
const appBackgroundColor = '#F8FAFC';

function AppContent() {
  useEffect(() => {
    // Optional local development override: if EXPO_PUBLIC_DEV_TOKEN is configured
    const devToken = process.env.EXPO_PUBLIC_DEV_TOKEN;
    if (__DEV__ && devToken) {
      tokenStorage
        .getAccessToken()
        .then((existing) => {
          if (!existing) return tokenStorage.saveTokens(devToken, 'dev-refresh');
        })
        .catch(() => {});
    }
  }, []);

  return <RootNavigator />;
}

export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    Poppins_500Medium,
    Poppins_600SemiBold,
    Poppins_700Bold,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
  });

  const [showTokens, setShowTokens] = React.useState(false);
  const [showComponents, setShowComponents] = React.useState(false);

  React.useEffect(() => {
    if (__DEV__ && DevSettings?.addMenuItem) {
      DevSettings.addMenuItem('EcoNexus design tokens', () => setShowTokens(true));
      DevSettings.addMenuItem('EcoNexus component gallery', () => setShowComponents(true));
    }
  }, []);

  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider style={styles.safeArea}>
      <AuthProvider>
        <View style={styles.canvas}>
          <View style={styles.phoneFrame}>
            <NetworkStatusBanner />
            <ErrorBoundary>
              <AppContent />
            </ErrorBoundary>
            <StatusBar style="auto" />
          </View>
        </View>
      </AuthProvider>
      {__DEV__ && (
        <Modal visible={showComponents} onRequestClose={() => setShowComponents(false)}>
          <SafeAreaProvider>
            <ComponentGalleryScreen onClose={() => setShowComponents(false)} />
            <StatusBar style="light" />
          </SafeAreaProvider>
        </Modal>
      )}
      {__DEV__ && (
        <Modal visible={showTokens} onRequestClose={() => setShowTokens(false)}>
          <SafeAreaProvider>
            <ThemePreviewScreen onClose={() => setShowTokens(false)} />
            <StatusBar style="dark" />
          </SafeAreaProvider>
        </Modal>
      )}
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: isWeb ? '#0F172A' : appBackgroundColor,
  },
  canvas: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: isWeb ? '#0F172A' : appBackgroundColor,
    alignItems: 'center',
    justifyContent: 'center',
  },
  phoneFrame: {
    flex: 1,
    width: '100%',
    maxWidth: isWeb ? 430 : undefined,
    height: '100%',
    backgroundColor: appBackgroundColor,
    ...(isWeb
      ? {
          borderLeftWidth: 1,
          borderRightWidth: 1,
          borderColor: '#1E293B',
          overflow: 'hidden',
          shadowColor: '#000000',
          shadowOffset: { width: 0, height: 10 },
          shadowOpacity: 0.35,
          shadowRadius: 20,
        }
      : {}),
  },
});
