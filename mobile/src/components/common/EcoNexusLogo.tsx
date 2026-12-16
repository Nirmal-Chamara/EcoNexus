import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import type { ImageStyle, StyleProp, ViewStyle } from 'react-native';

interface LogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  style?: StyleProp<ImageStyle>;
  containerStyle?: StyleProp<ViewStyle>;
}

const SIZES = { sm: 40, md: 128, lg: 168, xl: 224 };

// Keep the original artwork intact. Compact headers show only the central emblem.
export function EcoNexusMark({ size = 40 }: { size?: number }) {
  const scale = size / 660;
  return (
    <View style={{ width: size, height: size, overflow: 'hidden', borderRadius: size / 6 }}>
      <Image
        source={require('../../../assets/logo.png')}
        accessibilityLabel="EcoNexus Logo"
        style={{ width: 1254 * scale, height: 1254 * scale, left: -304 * scale, top: -154 * scale }}
      />
    </View>
  );
}

export function EcoNexusLogo({ size = 'md', style, containerStyle }: LogoProps) {
  if (size === 'sm') {
    return <View style={[styles.container, containerStyle]}><EcoNexusMark /></View>;
  }
  const dimensions = { width: SIZES[size], height: SIZES[size], borderRadius: 16 };
  return (
    <View style={[styles.container, containerStyle]}>
      <Image
        source={require('../../../assets/logo.png')}
        style={[dimensions, style]}
        resizeMode="contain"
        accessibilityLabel="EcoNexus Logo"
      />
    </View>
  );
}

export default EcoNexusLogo;

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});

