import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { DashboardSheet } from '../../components/common/DashboardSheet';
import AppText from '../../components/waste/AppText';
import Button from '../../components/waste/Button';
import type { DashboardNotice } from '../../services/notification.service';

interface Props {
  load: () => Promise<DashboardNotice[]>;
  onSelect: (notice: DashboardNotice) => void;
}

export function NotificationsButton({ load, onSelect }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Notifications"
        style={styles.bell}
        hitSlop={3}
        onPress={() => setOpen(true)}
      >
        <Ionicons name="notifications-outline" size={20} color="#064E3B" />
      </Pressable>
      {open && (
        <DashboardSheet title="Notifications" close={() => setOpen(false)}>
          <NotificationsScreen
            load={load}
            onSelect={(notice) => {
              setOpen(false);
              onSelect(notice);
            }}
          />
        </DashboardSheet>
      )}
    </>
  );
}

const icons = {
  pickup: 'car-outline',
  intake: 'cube-outline',
  verification: 'shield-checkmark-outline',
} as const;

function NotificationsScreen({ load, onSelect }: Props) {
  const [items, setItems] = useState<DashboardNotice[]>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setFailed(false);
    load().then(
      (updates) => {
        if (active) setItems(updates);
      },
      () => {
        if (active) setFailed(true);
      }
    );
    return () => {
      active = false;
    };
  }, [load, attempt]);

  if (failed) {
    return (
      <>
        <AppText>Could not load notifications.</AppText>
        <Button label="Try again" onPress={() => setAttempt((n) => n + 1)} />
      </>
    );
  }
  if (!items) return <ActivityIndicator color="#047857" accessibilityLabel="Loading updates" />;
  if (!items.length) return <AppText variant="muted">No notifications yet.</AppText>;

  return (
    <>
      <AppText variant="label">Recent updates</AppText>
      {items.map((item) => (
        <Pressable
          key={item.id}
          style={styles.entry}
          accessibilityRole="button"
          onPress={() => onSelect(item)}
        >
          <View style={styles.icon}>
            <Ionicons name={icons[item.kind]} size={20} color="#047857" />
          </View>
          <View style={styles.copy}>
            <AppText variant="bodyStrong">{item.title}</AppText>
            <AppText variant="muted">{item.detail}</AppText>
            {!!item.time && (
              <AppText variant="caption">{new Date(item.time).toLocaleString()}</AppText>
            )}
          </View>
          <Ionicons name="chevron-forward" size={17} color="#64748B" />
        </Pressable>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  bell: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  entry: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#D1FAE5',
  },
  copy: { flex: 1, gap: 3 },
});
