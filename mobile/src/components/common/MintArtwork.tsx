import React from 'react';
import { StyleSheet, View, Text } from 'react-native';
import Svg, {
  G,
  Circle,
  Rect,
  Ellipse,
  Use,
  Path,
  Defs,
  LinearGradient,
  RadialGradient,
  Stop,
} from 'react-native-svg';
import { EcoNexusMark } from './EcoNexusLogo';
import { fontFamily } from '../../theme/typography';

export function MintBackground({ intro = false }: { intro?: boolean }) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" viewBox="0 0 360 760" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="base" x1="0%" y1="0%" x2="45%" y2="100%">
            <Stop offset="0" stopColor="#ECFDF5" />
            <Stop offset=".58" stopColor={intro ? '#E0F2FE' : '#FFFFFF'} />
            <Stop offset="1" stopColor={intro ? '#064E3B' : '#E0F2FE'} />
          </LinearGradient>
          <RadialGradient id="mint">
            <Stop offset="0" stopColor="#A7F3D0" />
            <Stop offset="1" stopColor="#A7F3D0" stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="sky">
            <Stop offset="0" stopColor="#E0F2FE" />
            <Stop offset="1" stopColor="#E0F2FE" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect width="360" height="760" fill="url(#base)" />
        <Ellipse cx="0" cy="0" rx="340" ry="370" fill="url(#sky)" />
        <Ellipse cx="360" cy="0" rx="325" ry="375" fill="url(#mint)" />
        <Ellipse cx="0" cy="760" rx="390" ry="290" fill="url(#mint)" opacity=".45" />
      </Svg>
    </View>
  );
}

export function MintBrand({ compact = false }: { compact?: boolean }) {
  return (
    <View style={[styles.brand, !compact && styles.stacked]}>
      <EcoNexusMark size={compact ? 34 : 48} />
      <Text style={styles.name}>EcoNexus</Text>
    </View>
  );
}
const styles = StyleSheet.create({
  brand: { alignItems: 'center', flexDirection: 'row', gap: 8 },
  stacked: { flexDirection: 'column', gap: 4, marginBottom: 12 },
  name: { fontFamily: fontFamily.headingSemi, color: '#064E3B', fontSize: 20, letterSpacing: -0.6 },
});

function ArtworkDefs() {
  return (
    <Defs>
      <LinearGradient id="land" x2="0%" y2="100%">
        <Stop offset="0" stopColor="#10b981" />
        <Stop offset="1" stopColor="#064e3b" />
      </LinearGradient>
      <LinearGradient id="water" x2="0%" y2="100%">
        <Stop offset="0" stopColor="#fff" />
        <Stop offset="1" stopColor="#a7f3d0" />
      </LinearGradient>
      <G id="pine">
        <Path d="M0 0V-92" stroke="currentColor" strokeWidth="4" />
        <Path
          fill="currentColor"
          d="M0-119L-19-69L-10-73L-28-35L-16-42L-34-6L0-15L34-6L16-42L28-35L10-73L19-69Z"
        />
      </G>
      <G id="house">
        <Path fill="#ecfdf5" d="M0 0V-14L10-22L20-14V0Z" />
        <Path fill="#a7f3d0" d="M20 0V-14H38V0Z" />
        <Path fill="#064e3b" d="M10-23H29L40-13H19ZM6 0V-9H12V0ZM24-10H30V-5H24Z" />
      </G>
      <G id="van">
        <Ellipse cx="55" cy="65" rx="54" ry="5" fill="#064e3b" opacity=".4" />
        <Rect x="3" y="8" width="65" height="47" rx="7" fill="#ecfdf5" />
        <Path fill="#a7f3d0" d="M3 42H68V56H3Z" />
        <Path fill="#acf847" d="M71 22H92L107 41V57H71Z" />
        <Path fill="#064e3b" d="M77 26H90L101 41H77Z" />
        <Rect x="0" y="53" width="110" height="6" rx="3" fill="#131b2e" />
        <Path fill="#fff" d="M99 44H107V49H99Z" />
        <Circle cx="22" cy="57" r="10" fill="#131b2e" />
        <Circle cx="89" cy="57" r="10" fill="#131b2e" />
        <Circle cx="22" cy="57" r="4" fill="#e2e8f0" />
        <Circle cx="89" cy="57" r="4" fill="#e2e8f0" />
        <Path fill="#006c49" d="M25 34Q19 16 47 15Q47 38 28 36L40 22Z" />
      </G>
    </Defs>
  );
}
export function Valley() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 360 600" preserveAspectRatio="none">
      <ArtworkDefs />
      <G>
        <Circle cx="226" cy="131" r="69" fill="#fff" opacity=".32" />
        <Circle cx="226" cy="131" r="49" fill="#fff" />
        <Path
          fill="#fff"
          opacity=".69"
          d="M15 102Q20 95 39 96Q58 75 77 99L133 103ZM200 143Q270 139 289 127Q312 120 322 139L383 146Z"
        />
      </G>
      <G fill="none" stroke="#064e3b" strokeWidth="1.9" strokeLinecap="round">
        <Path d="M101 70q9-2 14 6q4-9 12-10M139 54q5-1 9 4q3-6 9-6M140 90q6-2 11 4q3-6 8-6" />
      </G>
      <G>
        <Path
          fill="#a7f3d0"
          d="M-50 115L12 130L59 111L87 132L107 128L178 172L238 146L264 156L325 114L430 138V300H-50Z"
        />
        <Path
          fill="#10b981"
          opacity=".55"
          d="M-50 127Q15 114 115 173T275 164L356 141L420 119V314H-50Z"
        />
        <Path fill="#059669" d="M-50 182Q37 140 144 207Q216 230 313 174L430 175V270H-50Z" />
      </G>
      <Path fill="url(#land)" d="M-10 180Q88 245 193 216L370 177V601H-10Z" />
      <Path
        fill="url(#water)"
        d="M86 215Q289 211 201 232Q136 244 210 251Q353 264 209 297Q77 326 212 361L335 426H46Q-18 345 151 291Q295 260 183 255Q107 243 185 231Q266 213 86 215"
      />
      <G stroke="#fff" opacity=".65" strokeLinecap="round">
        <Path d="M155 300h39m-65 10h40m-60 13h31m71-42h34m-47-64h22" />
      </G>
      <G>
        <Use href="#house" transform="translate(84 220) scale(.69)" />
        <Use href="#house" transform="translate(116 223) scale(.5)" />
        <Use href="#house" transform="translate(255 206) scale(.52)" />
        <G color="#006c49">
          <Use href="#pine" transform="translate(52 241) scale(.75)" />
          <Use href="#pine" transform="translate(73 237) scale(.42)" />
          <Use href="#pine" transform="translate(314 239) scale(.82)" />
          <Use href="#pine" transform="translate(286 230) scale(.5)" />
        </G>
      </G>
      <Path fill="#064e3b" d="M0 247Q57 282 133 277L34 340Q279 355 360 240V608H0Z" />
      <Path d="M-18 351Q176 398 397 289" stroke="#d5f7e6" strokeWidth="16" fill="none" />

      <G color="#064e3b">
        <Use href="#pine" transform="translate(18 365) scale(1.52)" />
        <Use href="#pine" transform="translate(348 334) scale(1.44)" />
        <Use href="#pine" transform="translate(308 340) scale(.76)" />
      </G>
    </Svg>
  );
}
export function CollectionTruck({ landscape = false }: { landscape?: boolean }) {
  return (
    <Svg width="100%" height="100%" viewBox={landscape ? '0 0 170 167' : '0 0 111 73'}>
      <ArtworkDefs />
      {landscape ? (
        <G>
          <Circle fill="#047857" cx="112" cy="127" r="104" />
          <Circle fill="#059669" cx="121" cy="133" r="83" />
          <Circle fill="#a7f3d0" opacity=".7" cx="116" cy="56" r="18" />
          <Path fill="#006c49" d="M0 133L84 60L126 98L186 57V180H0Z" />
          <Use href="#pine" color="#064e3b" transform="translate(151 138) scale(.87)" />
          <Use href="#pine" color="#064e3b" transform="translate(42 135) scale(.55)" />
          <Path d="M0 151Q128 114 195 146V172H0Z" fill="#10b981" />
          <Use href="#van" transform="translate(25 75) scale(.98)" />
        </G>
      ) : (
        <Use href="#van" />
      )}
    </Svg>
  );
}

export function ForestBackground() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id="forest" x1="0%" y1="0%" x2="100%" y2="55%">
            <Stop offset="0" stopColor="#064E3B" />
            <Stop offset=".65" stopColor="#006C49" />
            <Stop offset="1" stopColor="#059669" />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#forest)" />
      </Svg>
    </View>
  );
}
