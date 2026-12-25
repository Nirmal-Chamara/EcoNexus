import React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { Button } from '../../components/common/Button';

interface ProfileFormProps {
  title: string;
  heading: string;
  description: string;
  badge: React.ReactNode;
  children: React.ReactNode;
  submitTitle: string;
  onSubmit: () => void;
  saving: boolean;
  disabled?: boolean;
  testID: string;
  submitTestID: string;
}

export function ProfileForm({
  title, heading, description, badge, children,
  submitTitle, onSubmit, saving, disabled, testID, submitTestID,
}: ProfileFormProps) {
  const navigation = useNavigation();
  const insets = React.useContext(SafeAreaInsetsContext);
  const goBack = () => navigation.goBack();

  return (
    <KeyboardAvoidingView
      style={[styles.screen, { paddingTop: insets?.top ?? 0 }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <TouchableOpacity
            onPress={goBack}
            style={styles.back}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            testID={testID + '-back-btn'}
          >
            <Ionicons name="arrow-back" size={21} color="#1F2937" />
          </TouchableOpacity>
          <Text accessibilityRole="header" style={styles.title}>{title}</Text>
        </View>

        <View style={styles.card}>
          <View style={styles.intro}>
            <View style={styles.badge}>{badge}</View>
            <View style={styles.introText}>
              <Text style={styles.heading}>{heading}</Text>
              <Text style={styles.description}>{description}</Text>
            </View>
          </View>
          {children}
          <Button
            title={submitTitle}
            style={[styles.submit, disabled && styles.disabled]}
            foregroundColor={disabled ? '#376757' : '#FFFFFF'}
            onPress={onSubmit}
            loading={saving}
            disabled={disabled}
            testID={submitTestID}
          />
        </View>
        <Button
          title="Cancel"
          variant="ghost"
          foregroundColor="#4B5563"
          onPress={goBack}
          testID={testID + '-cancel-btn'}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F8FAF9' },
  content: { width: '100%', maxWidth: 560, alignSelf: 'center', padding: 16, paddingBottom: 36 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 },
  back: {
    width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E5E7EB',
  },
  title: { flex: 1, fontSize: 18, fontWeight: '800', color: '#111827' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    padding: 18,
    gap: 16,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  intro: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    borderBottomWidth: 1, borderBottomColor: '#E5E7EB', paddingBottom: 16,
  },
  badge: {
    width: 48, height: 48, borderRadius: 24,
    backgroundColor: '#DCFCE7', alignItems: 'center', justifyContent: 'center',
  },
  introText: { flex: 1, gap: 3 },
  heading: { fontSize: 19, fontWeight: '800', color: '#065F46' },
  description: { fontSize: 13, lineHeight: 19, color: '#4B5563' },
  disabled: { backgroundColor: '#D1E9DF', opacity: 1 },
  submit: { backgroundColor: '#047857', borderRadius: 26, marginTop: 4 },
});
