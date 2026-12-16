import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, spacing, typography } from '../../theme';
import env from '../../config/env';
import { setNetworkOffline, subscribeNetworkStatus } from '../../services/networkStatus';

export default function NetworkStatusBanner() {
  const [offline, setOffline] = useState(false);

  useEffect(() => subscribeNetworkStatus(setOffline), []);

  useEffect(() => {
    if (!offline) return;
    const controller = new AbortController();
    let retry: ReturnType<typeof setTimeout>;
    async function checkConnection() {
      try {
        const response = await fetch(env.API_URL + '/health', { signal: controller.signal });
        if (response.ok && (await response.json()).status === 'ok') {
          if (!controller.signal.aborted) setNetworkOffline(false);
          return;
        }
      } catch {
        // Retry only the health check, never the original user action.
      }
      if (!controller.signal.aborted) retry = setTimeout(checkConnection, 15000);
    }
    retry = setTimeout(checkConnection, 5000);
    return () => {
      clearTimeout(retry);
      controller.abort();
    };
  }, [offline]);

  if (!offline) return null;

  return (
    <View
      accessible
      accessibilityRole="alert"
      accessibilityLiveRegion="assertive"
      style={styles.banner}
    >
      <Text style={styles.title}>Unable to reach EcoNexus</Text>
      <Text style={styles.message}>
        Checking the connection automatically. Please retry your action once connected.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    backgroundColor: colors.warningSurface,
    borderBottomColor: colors.warning,
    borderBottomWidth: 1,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  title: { ...typography.label, color: colors.warning },
  message: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
});
