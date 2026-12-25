import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { spacing } from '../../theme';
import GoogleLogo from './GoogleLogo';

interface GoogleSignInButtonProps {
  loading: boolean;
  onPress: () => void;
}

export default function GoogleSignInButton({ loading, onPress }: GoogleSignInButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Continue with Google"
      accessibilityState={{ disabled: loading, busy: loading }}
      disabled={loading}
      onPress={onPress}
      style={styles.button}
    >
      <GoogleLogo size={20} />
      <Text style={styles.label}>{loading ? 'Connecting...' : 'Continue with Google'}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 24,
    minHeight: 48,
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 2,
    elevation: 1,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1F2937',
  },
});
