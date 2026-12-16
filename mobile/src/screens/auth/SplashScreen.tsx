import React from 'react';
import { StyleSheet, View } from 'react-native';
import { MintBackground, MintBrand } from '../../components/common/MintArtwork';
import Button from '../../components/waste/Button';

interface Props {
  onGetStarted?: () => void;
}

export default function SplashScreen({ onGetStarted }: Props) {
  return (
    <View style={styles.container}>
      <MintBackground />
      <MintBrand />
      {onGetStarted && (
        <Button label="Get Started" iconRight="arrow-forward" onPress={onGetStarted} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 20 },
});
