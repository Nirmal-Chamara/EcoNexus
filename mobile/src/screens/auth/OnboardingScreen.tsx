import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  CollectionTruck,
  MintBackground,
  MintBrand,
  Valley,
} from '../../components/common/MintArtwork';
import Button from '../../components/waste/Button';
import { fontFamily } from '../../theme/typography';

interface Props {
  onComplete?: () => void | Promise<void>;
  onSkip?: () => void | Promise<void>;
  onSignIn?: () => void;
}
const slides = [
  ['It starts with sorting', 'Find out what goes together and what needs a separate collection.'],
  [
    'Choose a pickup time',
    'Add a photo, confirm your pickup point and choose a time that suits you.',
  ],
  ['See your impact', 'Follow each collection and see how many kilograms you have recycled.'],
];

export default function OnboardingScreen({ onComplete, onSkip, onSignIn }: Props) {
  const [step, setStep] = useState(0);
  const [reduced, setReduced] = useState(true);
  const position = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((value) => {
        if (mounted) setReduced(value);
      })
      .catch(() => {});
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);
  useEffect(() => {
    if (reduced) {
      position.setValue(step);
      opacity.setValue(1);
      return;
    }
    const useNativeDriver = Platform.OS !== 'web';
    const animation = Animated.parallel([
      Animated.timing(position, { toValue: step, duration: 360, useNativeDriver }),
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.55, duration: 70, useNativeDriver }),
        Animated.timing(opacity, { toValue: 1, duration: 150, useNativeDriver }),
      ]),
    ]);
    animation.start();
    return () => animation.stop();
  }, [opacity, position, reduced, step]);
  const swipe = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) =>
          Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
        onPanResponderRelease: (_, g) => {
          if (Math.abs(g.dx) > 36)
            setStep((n) => Math.min(slides.length - 1, Math.max(0, n + (g.dx < 0 ? 1 : -1))));
        },
      }),
    []
  );
  const last = step === slides.length - 1;
  return (
    <View style={s.base}>
      <MintBackground intro />
      <SafeAreaView style={s.fill}>
        <ScrollView contentContainerStyle={s.content} bounces={false}>
          <View style={s.row}>
            <MintBrand compact />
            <Pressable accessibilityRole="button" onPress={onSkip ?? onComplete} hitSlop={10}>
              <Text style={s.skip}>Skip</Text>
            </Pressable>
          </View>
          <View style={s.land} {...swipe.panHandlers}>
            <View pointerEvents="none" style={s.valley}>
              <Valley />
            </View>
            <Animated.View
              pointerEvents="none"
              style={[
                s.truck,
                {
                  transform: [
                    {
                      translateX: position.interpolate({
                        inputRange: [0, 1, 2],
                        outputRange: [0, 30, 60],
                      }),
                    },
                    {
                      translateY: position.interpolate({
                        inputRange: [0, 1, 2],
                        outputRange: [0, -4, -10],
                      }),
                    },
                    { rotate: '-8deg' },
                  ],
                },
              ]}
            >
              <CollectionTruck />
            </Animated.View>
            <Text style={s.title} adjustsFontSizeToFit numberOfLines={2}>
              Cleaner streets.{'\n'}
              <Text style={s.emphasis}>Greener days.</Text>
            </Text>
          </View>
          <View style={s.footer}>
            <View style={s.card}>
              <View style={s.row}>
                <View style={s.dots}>
                  {slides.map(([title], index) => (
                    <Pressable
                      key={title}
                      accessibilityRole="button"
                      accessibilityLabel={title}
                      accessibilityState={{ selected: index === step }}
                      onPress={() => setStep(index)}
                      style={s.dotTarget}
                    >
                      <View style={[s.dot, step === index && s.chosen]} />
                    </Pressable>
                  ))}
                </View>
                {step > 0 ? (
                  <Pressable
                    accessibilityLabel="Previous slide"
                    accessibilityRole="button"
                    onPress={() => setStep(step - 1)}
                    style={s.back}
                  >
                    <Ionicons name="arrow-back" size={18} color="#fff" />
                  </Pressable>
                ) : null}
              </View>
              <Animated.View accessibilityLiveRegion="polite" style={{ opacity }}>
                <Text style={s.heading}>{slides[step][0]}</Text>
                <Text style={s.body}>{slides[step][1]}</Text>
              </Animated.View>
              <Button
                label={last ? 'Get started' : 'Continue'}
                variant="lime"
                style={s.button}
                iconRight="arrow-forward"
                onPress={() => (last ? onComplete?.() : setStep(step + 1))}
              />
            </View>
            {onSignIn && (
              <Pressable accessibilityRole="button" onPress={onSignIn} style={s.sign}>
                <Text style={s.signText}>Already have an account? Sign in</Text>
              </Pressable>
            )}
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}
const s = StyleSheet.create({
  base: { flex: 1, backgroundColor: '#064E3B' },
  fill: { flex: 1 },
  content: { flexGrow: 1, paddingTop: 12 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    minHeight: 40,
  },
  skip: { color: '#006C49', fontFamily: fontFamily.bodySemi },
  land: { minHeight: 340, flexGrow: 1, overflow: 'hidden' },
  valley: { position: 'absolute', top: 72, left: 0, right: 0, bottom: '-53%' },
  truck: { position: 'absolute', bottom: '2%', left: '36%', width: '21%', aspectRatio: 1.52 },
  title: {
    fontFamily: fontFamily.headingSemi,
    fontSize: 36,
    lineHeight: 43,
    letterSpacing: -1.4,
    color: '#064E3B',
    paddingHorizontal: 22,
    marginTop: 18,
  },
  emphasis: { color: '#006C49' },
  footer: { backgroundColor: '#064E3B', paddingHorizontal: 15, paddingBottom: 10 },
  card: {
    backgroundColor: 'rgba(0,108,73,0.43)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.26)',
    borderRadius: 26,
    paddingTop: 10,
    paddingBottom: 18,
  },
  dots: { flexDirection: 'row', alignItems: 'center' },
  dotTarget: { paddingVertical: 15, paddingHorizontal: 7 },
  dot: { backgroundColor: 'rgba(255,255,255,0.45)', width: 7, height: 7, borderRadius: 9 },
  chosen: { backgroundColor: '#ACF847', width: 24 },
  back: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.13)',
  },
  heading: {
    fontFamily: fontFamily.headingSemi,
    fontSize: 21,
    color: 'white',
    paddingHorizontal: 20,
    marginTop: 6,
  },
  body: {
    fontFamily: fontFamily.body,
    fontSize: 14,
    lineHeight: 21,
    color: '#ECFDF5',
    marginHorizontal: 20,
    marginTop: 5,
    marginBottom: 16,
    minHeight: 48,
  },
  button: { marginHorizontal: 20 },
  sign: { alignItems: 'center', paddingVertical: 12 },
  signText: { fontFamily: fontFamily.bodyMedium, fontSize: 13, color: 'white' },
});
