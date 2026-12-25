import React from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AppText from '../waste/AppText';

interface Props {
  title: string;
  close: () => void;
  children: React.ReactNode;
  refreshControl?: React.ComponentProps<typeof ScrollView>['refreshControl'];
}

export function DashboardSheet({ title, close, refreshControl, children }: Props) {
  return (
    <Modal visible transparent animationType="fade" onRequestClose={close}>
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={close} />
        <SafeAreaView edges={['bottom']} style={styles.sheet}>
          <View style={styles.header}>
            <AppText accessibilityRole="header" variant="section" style={styles.title}>
              {title}
            </AppText>
            <Pressable accessibilityRole="button" onPress={close} style={styles.done}>
              <AppText variant="button" color="#047857">
                Done
              </AppText>
            </Pressable>
          </View>
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            refreshControl={refreshControl}
          >
            {children}
          </ScrollView>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(15, 23, 42, 0.42)',
  },
  // Web modals render outside the phone frame in App.tsx.
  sheet: {
    width: '100%',
    maxWidth: 430,
    maxHeight: '84%',
    backgroundColor: '#F8FAF9',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 6,
    backgroundColor: '#FFFFFF',
    borderBottomColor: '#E2E8F0',
    borderBottomWidth: 1,
  },
  title: { flex: 1 },
  done: { minHeight: 44, minWidth: 48, alignItems: 'center', justifyContent: 'center' },
  scroll: { flexGrow: 0 },
  content: { padding: 16, gap: 12, paddingBottom: 24 },
});
