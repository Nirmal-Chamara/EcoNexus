import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import Ionicons from '@expo/vector-icons/Ionicons';
import { authService } from '../../services/auth.service';
import { resetPasswordSchema } from '../../schemas/auth.schema';
import { mapApiError } from '../../utils/errorMapper';

type FormData = { token: string; newPassword: string; confirmPassword: string };

interface Props {
  navigation?: { navigate: (screen: string) => void; goBack: () => void };
  route?: { params?: { token?: string } };
}

export default function ResetPasswordScreen({ navigation, route }: Props) {
  const navigationTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  React.useEffect(() => () => { if (navigationTimer.current) clearTimeout(navigationTimer.current); }, []);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const initialToken = route?.params?.token || '';
  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { token: initialToken, newPassword: '', confirmPassword: '' },
  });

  React.useEffect(() => {
    if (route?.params?.token) {
      setValue('token', route.params.token);
    }
  }, [route?.params?.token, setValue]);

  const submit = async ({ token, newPassword }: FormData) => {
    setSubmitError(null);
    try {
      await authService.resetPassword(token.trim(), newPassword);
      setIsSuccess(true);
      navigationTimer.current = setTimeout(() => {
        navigation?.navigate('Login');
      }, 1500);
    } catch (error: unknown) {
      setSubmitError(
        mapApiError(error, 'The reset code is invalid or expired. Request a new code.')
      );
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <View style={styles.header}>
            <View style={styles.iconCircle}>
              <Ionicons name="shield-checkmark-outline" size={28} color="#059669" />
            </View>
            <Text style={styles.title}>Choose a new password</Text>
            <Text style={styles.description}>
              Enter the code from your email. Reset codes expire after 15 minutes.
            </Text>
          </View>

          <View style={styles.sectionGap}>
            <Controller
              control={control}
              name="token"
              render={({ field: { onChange, onBlur, value } }) => (
                <View style={styles.fieldGroup}>
                  <Text style={styles.label}>Reset code</Text>
                  <View style={[styles.inputWrapper, errors.token?.message ? styles.inputError : null]}>
                    <Ionicons name="key-outline" size={18} color="#6B7280" style={styles.inputIcon} />
                    <TextInput
                      accessibilityLabel="Reset code"
                      placeholder="Paste the code from your email"
                      placeholderTextColor="#9CA3AF"
                      value={value}
                      onChangeText={onChange}
                      onBlur={onBlur}
                      autoCapitalize="none"
                      autoCorrect={false}
                      style={styles.input}
                    />
                  </View>
                  {errors.token?.message ? (
                    <Text style={styles.errorText}>{errors.token.message}</Text>
                  ) : null}
                </View>
              )}
            />

            <Controller
              control={control}
              name="newPassword"
              render={({ field: { onChange, onBlur, value } }) => (
                <View style={styles.fieldGroup}>
                  <Text style={styles.label}>New password</Text>
                  <View
                    style={[
                      styles.inputWrapper,
                      errors.newPassword?.message ? styles.inputError : null,
                    ]}
                  >
                    <Ionicons name="lock-closed-outline" size={18} color="#6B7280" style={styles.inputIcon} />
                    <TextInput
                      accessibilityLabel="New password"
                      placeholder="Enter new password"
                      placeholderTextColor="#9CA3AF"
                      value={value}
                      onChangeText={onChange}
                      onBlur={onBlur}
                      secureTextEntry={!showNewPassword}
                      autoCapitalize="none"
                      autoCorrect={false}
                      style={styles.input}
                    />
                    <TouchableOpacity
                      onPress={() => setShowNewPassword((v) => !v)}
                      style={styles.eyeButton}
                      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    >
                      <Ionicons
                        name={showNewPassword ? 'eye-off-outline' : 'eye-outline'}
                        size={18}
                        color="#6B7280"
                      />
                    </TouchableOpacity>
                  </View>
                  {errors.newPassword?.message ? (
                    <Text style={styles.errorText}>{errors.newPassword.message}</Text>
                  ) : null}
                </View>
              )}
            />

            <Controller
              control={control}
              name="confirmPassword"
              render={({ field: { onChange, onBlur, value } }) => (
                <View style={styles.fieldGroup}>
                  <Text style={styles.label}>Confirm new password</Text>
                  <View
                    style={[
                      styles.inputWrapper,
                      errors.confirmPassword?.message ? styles.inputError : null,
                    ]}
                  >
                    <Ionicons name="lock-closed-outline" size={18} color="#6B7280" style={styles.inputIcon} />
                    <TextInput
                      accessibilityLabel="Confirm new password"
                      placeholder="Re-enter new password"
                      placeholderTextColor="#9CA3AF"
                      value={value}
                      onChangeText={onChange}
                      onBlur={onBlur}
                      secureTextEntry={!showConfirmPassword}
                      autoCapitalize="none"
                      autoCorrect={false}
                      style={styles.input}
                    />
                    <TouchableOpacity
                      onPress={() => setShowConfirmPassword((v) => !v)}
                      style={styles.eyeButton}
                      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    >
                      <Ionicons
                        name={showConfirmPassword ? 'eye-off-outline' : 'eye-outline'}
                        size={18}
                        color="#6B7280"
                      />
                    </TouchableOpacity>
                  </View>
                  {errors.confirmPassword?.message ? (
                    <Text style={styles.errorText}>{errors.confirmPassword.message}</Text>
                  ) : null}
                </View>
              )}
            />

            {submitError ? (
              <View style={styles.errorBanner}>
                <Ionicons name="alert-circle-outline" size={18} color="#DC2626" />
                <Text style={styles.errorBannerText}>{submitError}</Text>
              </View>
            ) : null}

            {isSuccess ? (
              <View style={styles.successBanner}>
                <Ionicons name="checkmark-circle" size={20} color="#059669" />
                <Text style={styles.success}>
                  Password reset successfully! Redirecting to sign in...
                </Text>
              </View>
            ) : null}

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={isSuccess ? 'Success!' : 'Reset password'}
              accessibilityState={{ disabled: isSubmitting || isSuccess, busy: isSubmitting }}
              disabled={isSubmitting || isSuccess}
              style={({ pressed }) => [
                styles.primaryButton,
                (isSubmitting || isSuccess) && styles.buttonDisabled,
                pressed && styles.buttonPressed,
              ]}
              onPress={() => void handleSubmit(submit)()}
            >
              {isSubmitting ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.primaryButtonText}>
                  {isSuccess ? 'Success!' : 'Reset password'}
                </Text>
              )}
            </Pressable>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back"
            style={styles.ghostButton}
            onPress={() => navigation?.goBack()}
          >
            <Ionicons name="arrow-back" size={16} color="#059669" />
            <Text style={styles.ghostButtonText}>Back</Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: '#F8FAF9' },
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
    backgroundColor: '#F8FAF9',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    padding: 24,
    gap: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  header: {
    alignItems: 'center',
    gap: 8,
  },
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#DCFCE7',
    borderWidth: 1.5,
    borderColor: '#BBF7D0',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: '#065F46',
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  description: {
    fontSize: 14,
    color: '#4B5563',
    textAlign: 'center',
    lineHeight: 20,
  },
  sectionGap: {
    gap: 14,
  },
  fieldGroup: {
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#374151',
  },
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
  inputError: {
    borderColor: '#DC2626',
  },
  inputIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: '#111827',
    padding: 0,
  },
  eyeButton: {
    paddingLeft: 8,
  },
  errorText: {
    fontSize: 12,
    color: '#DC2626',
  },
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
  errorBannerText: {
    flex: 1,
    fontSize: 13,
    color: '#DC2626',
  },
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
  success: {
    flex: 1,
    fontSize: 14,
    color: '#065F46',
    lineHeight: 20,
  },
  primaryButton: {
    backgroundColor: '#059669',
    borderRadius: 24,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    marginTop: 6,
    shadowColor: '#059669',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 4,
    elevation: 2,
  },
  primaryButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonPressed: {
    opacity: 0.9,
  },
  ghostButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 44,
    paddingVertical: 8,
  },
  ghostButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#059669',
  },
});
