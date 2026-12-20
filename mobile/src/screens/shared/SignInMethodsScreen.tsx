import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useAuth } from '../../hooks/useAuth';
import { useGoogleAuth } from '../../hooks/useGoogleAuth';
import { userService } from '../../services/user.service';
import { mapApiError } from '../../utils/errorMapper';

export default function SignInMethodsScreen() {
  const { user, forceLogout } = useAuth();
  const [methods, setMethods] = useState<{ hasPassword: boolean; googleLinked: boolean } | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(null);
    userService
      .getSignInMethods()
      .then((data) => {
        if (active) setMethods(data);
      })
      .catch((error) => {
        if (active) setLoadError(mapApiError(error, 'Unable to load sign-in methods.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user?.id, retry]);

  const connectIdentity = useCallback(
    async (idToken: string, nonce: string) => {
      try {
        await userService.linkGoogle({ idToken, nonce, currentPassword: password });
        await forceLogout('SIGN_IN_METHOD_CHANGED');
      } finally {
        setPassword('');
      }
    },
    [password, forceLogout]
  );

  const google = useGoogleAuth({ onIdentity: connectIdentity });

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.card}>
        <View style={styles.headerRow}>
          <View style={styles.iconCircle}>
            <Ionicons name="key-outline" size={22} color="#059669" />
          </View>
          <View style={styles.headerText}>
            <Text style={styles.title}>Sign-in methods</Text>
            <Text style={styles.description}>{user?.email}</Text>
          </View>
        </View>

        {loading ? <ActivityIndicator accessibilityLabel="Loading sign-in methods" color="#059669" /> : null}

        {loadError ? (
          <View style={styles.sectionGap}>
            <View style={styles.errorBanner}>
              <Ionicons name="alert-circle-outline" size={18} color="#DC2626" />
              <Text accessibilityRole="alert" style={styles.errorText}>
                {loadError}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Retry"
              style={styles.secondaryButton}
              onPress={() => setRetry((value) => value + 1)}
            >
              <Text style={styles.secondaryButtonText}>Retry</Text>
            </Pressable>
          </View>
        ) : null}

        {methods ? (
          <View style={styles.sectionGap}>
            <View style={styles.statusList}>
              <View style={styles.statusRow}>
                <Text style={styles.statusLabel}>
                  Password: {methods.hasPassword ? 'Configured' : 'Not configured'}
                </Text>
                <View style={[styles.badge, methods.hasPassword ? styles.badgeSuccess : styles.badgeMuted]}>
                  <Text style={[styles.badgeText, methods.hasPassword ? styles.badgeTextSuccess : styles.badgeTextMuted]}>
                    {methods.hasPassword ? 'ACTIVE' : 'NONE'}
                  </Text>
                </View>
              </View>
              <View style={styles.divider} />
              <View style={styles.statusRow}>
                <Text style={styles.statusLabel}>
                  Google: {methods.googleLinked ? 'Connected' : 'Not connected'}
                </Text>
                <View style={[styles.badge, methods.googleLinked ? styles.badgeSuccess : styles.badgeMuted]}>
                  <Text style={[styles.badgeText, methods.googleLinked ? styles.badgeTextSuccess : styles.badgeTextMuted]}>
                    {methods.googleLinked ? 'LINKED' : 'NOT LINKED'}
                  </Text>
                </View>
              </View>
            </View>

            {methods.googleLinked ? (
              <View style={styles.successBanner}>
                <Ionicons name="checkmark-circle" size={20} color="#059669" />
                <Text style={styles.successText}>
                  Your Google identity is connected. Your existing sign-in methods remain available.
                </Text>
              </View>
            ) : methods.hasPassword ? (
              <View style={styles.sectionGap}>
                <Text style={styles.description}>
                  Confirm your current password, then choose the Google account with the same email.
                  Connecting Google signs out existing sessions; sign in again afterward.
                </Text>
                <View style={styles.inputWrapper}>
                  <Ionicons name="lock-closed-outline" size={18} color="#6B7280" style={styles.inputIcon} />
                  <TextInput
                    accessibilityLabel="Current account password"
                    placeholder="Current password"
                    placeholderTextColor="#9CA3AF"
                    secureTextEntry
                    autoCapitalize="none"
                    autoCorrect={false}
                    textContentType="password"
                    value={password}
                    onChangeText={setPassword}
                    editable={!google.isLoading}
                    style={styles.input}
                  />
                </View>
                {!google.isConfigured ? (
                  <Text style={styles.description}>
                    Google sign-in is unavailable for this build.
                  </Text>
                ) : null}
                {google.error ? (
                  <View style={styles.errorBanner}>
                    <Ionicons name="alert-circle-outline" size={18} color="#DC2626" />
                    <Text accessibilityRole="alert" style={styles.errorText}>
                      {google.error}
                    </Text>
                  </View>
                ) : null}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Connect Google"
                  accessibilityState={{
                    disabled: !password || !google.isConfigured || google.isLoading,
                    busy: google.isLoading,
                  }}
                  disabled={!password || !google.isConfigured || google.isLoading}
                  style={({ pressed }) => [
                    styles.primaryButton,
                    (!password || !google.isConfigured || google.isLoading) && styles.buttonDisabled,
                    pressed && styles.buttonPressed,
                  ]}
                  onPress={() => {
                    google.clearError();
                    void google.promptGoogleSignIn();
                  }}
                >
                  {google.isLoading ? (
                    <ActivityIndicator color="#FFFFFF" size="small" />
                  ) : (
                    <Text style={styles.primaryButtonText}>Connect Google</Text>
                  )}
                </Pressable>
              </View>
            ) : (
              <Text style={styles.description}>
                An existing sign-in method must be verified before another identity can be connected.
              </Text>
            )}
          </View>
        ) : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F1FAF6' },
  container: { flexGrow: 1, padding: 20, backgroundColor: '#F1FAF6' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    padding: 20,
    gap: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: { flex: 1 },
  title: { fontSize: 20, fontWeight: '800', color: '#065F46' },
  description: { fontSize: 13, lineHeight: 20, color: '#4B5563' },
  sectionGap: { gap: 14 },
  statusList: {
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 16,
    paddingHorizontal: 14,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
  divider: { height: 1, backgroundColor: '#E5E7EB' },
  statusLabel: { fontSize: 14, fontWeight: '600', color: '#1F2937' },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  badgeSuccess: { backgroundColor: '#DCFCE7' },
  badgeMuted: { backgroundColor: '#F3F4F6' },
  badgeText: { fontSize: 10, fontWeight: '700' },
  badgeTextSuccess: { color: '#059669' },
  badgeTextMuted: { color: '#6B7280' },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 50,
  },
  inputIcon: { marginRight: 10 },
  input: { flex: 1, fontSize: 15, color: '#111827', padding: 0 },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 12,
    padding: 12,
  },
  errorText: { flex: 1, fontSize: 13, color: '#DC2626', lineHeight: 18 },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: 14,
    padding: 14,
  },
  successText: { flex: 1, fontSize: 13, color: '#065F46', lineHeight: 20 },
  primaryButton: {
    backgroundColor: '#059669',
    borderRadius: 24,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  primaryButtonText: { fontSize: 15, fontWeight: '700', color: '#FFFFFF' },
  secondaryButton: {
    backgroundColor: '#F3F4F6',
    borderRadius: 24,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  secondaryButtonText: { fontSize: 14, fontWeight: '700', color: '#1F2937' },
  buttonDisabled: { opacity: 0.55 },
  buttonPressed: { opacity: 0.9 },
});
