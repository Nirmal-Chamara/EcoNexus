import React, { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useForm, Controller } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useAuth } from '../../hooks/useAuth';
import { userService } from '../../services/user.service';
import { FormInput } from '../../components/forms/FormInput';
import { ProfileForm } from './ProfileForm';
import { mapApiError } from '../../utils/errorMapper';

// ─── Validation Schema ────────────────────────────────────────────────────────
const changePasswordSchema = z
  .object({
    oldPassword: z.string().min(1, 'Current password is required'),
    newPassword: z
      .string()
      .min(8, 'New password must be at least 8 characters')
      .max(72, 'New password must be 72 characters or fewer')
      .regex(/[A-Z]/, 'Must include at least one uppercase letter')
      .regex(/[a-z]/, 'Must include at least one lowercase letter')
      .regex(/[0-9]/, 'Must include at least one number'),
    confirmPassword: z.string().min(1, 'Please confirm your new password'),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: "Passwords don't match",
    path: ['confirmPassword'],
  })
  .refine((d) => d.oldPassword !== d.newPassword, {
    message: 'New password must be different from the current password',
    path: ['newPassword'],
  });

type ChangePasswordForm = z.infer<typeof changePasswordSchema>;

function PasswordRequirements({ password }: { password: string }) {
  const checks = [
    password.length >= 8 && password.length <= 72,
    /[A-Z]/.test(password),
    /[a-z]/.test(password),
    /[0-9]/.test(password),
  ];
  const score = checks.filter(Boolean).length;

  return (
    <View style={styles.requirements}>
      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel="Password requirements met"
        accessibilityValue={{ min: 0, now: score, max: checks.length }}
        style={styles.bars}
      >
        {checks.map((_, index) => (
          <View key={index} style={[styles.bar, index < score && styles.filled]} />
        ))}
      </View>
      <Text style={styles.hint}>
        {score === checks.length
          ? 'All four password requirements met.'
          : 'Use 8 to 72 characters with uppercase and lowercase letters and a number.'}
      </Text>
    </View>
  );
}

export default function ChangePasswordScreen() {
  const { signOut } = useAuth();
  const [isSaving, setIsSaving] = useState(false);

  const {
    control,
    handleSubmit,
    setFocus,
    formState: { errors },
  } = useForm<ChangePasswordForm>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      oldPassword: '',
      newPassword: '',
      confirmPassword: '',
    },
  });

  const onSubmit = async (data: ChangePasswordForm) => {
    setIsSaving(true);
    try {
      await userService.changePassword({
        oldPassword: data.oldPassword,
        newPassword: data.newPassword,
      });
      // Server increments token_version → all existing sessions are invalidated.
      // Force the user to log in again with the new password.
      await signOut();
      Alert.alert(
        'Password Changed',
        'Your password has been updated. Please sign in again with your new password.',
        undefined,
        { cancelable: false }
      );
    } catch (error: unknown) {
      Alert.alert(
        'Error',
        mapApiError(
          error,
          'Failed to change password. Please check your current password and try again.'
        )
      );
    } finally {
      setIsSaving(false);
    }
  };

  const submit = () => void handleSubmit(onSubmit)();

  return (
    <ProfileForm
      title="Privacy & Security"
      heading="Change Password"
      description="You will need to sign in again after saving."
      badge={<Ionicons name="shield-checkmark-outline" size={26} color="#047857" />}
      submitTitle={isSaving ? 'Changing Password\u2026' : 'Change Password'}
      onSubmit={submit}
      saving={isSaving}
      testID="change-pwd"
      submitTestID="change-pwd-submit-btn"
    >
      <Controller
        control={control}
        name="oldPassword"
        render={({ field: { onChange, onBlur, value, ref } }) => (
          <FormInput
            ref={ref}
            label="Current Password"
            placeholder="Current password"
            icon="lock-closed-outline"
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            error={errors.oldPassword?.message}
            isPassword
            autoComplete="current-password"
            returnKeyType="next"
            onSubmitEditing={() => setFocus('newPassword')}
            testID="change-pwd-old-input"
          />
        )}
      />
      <Controller
        control={control}
        name="newPassword"
        render={({ field: { onChange, onBlur, value, ref } }) => (
          <View>
            <FormInput
              ref={ref}
              label="New Password"
              placeholder="New password"
              icon="key-outline"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={errors.newPassword?.message}
              isPassword
              autoComplete="new-password"
              returnKeyType="next"
              onSubmitEditing={() => setFocus('confirmPassword')}
              testID="change-pwd-new-input"
            />
            <PasswordRequirements password={value} />
          </View>
        )}
      />
      <Controller
        control={control}
        name="confirmPassword"
        render={({ field: { onChange, onBlur, value, ref } }) => (
          <FormInput
            ref={ref}
            label="Confirm New Password"
            placeholder="Repeat new password"
            icon="lock-closed-outline"
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            error={errors.confirmPassword?.message}
            isPassword
            autoComplete="new-password"
            returnKeyType="done"
            onSubmitEditing={submit}
            testID="change-pwd-confirm-input"
          />
        )}
      />
    </ProfileForm>
  );
}

const styles = StyleSheet.create({
  requirements: { marginTop: 8, gap: 6 },
  bars: { flexDirection: 'row', gap: 5 },
  bar: { flex: 1, height: 4, borderRadius: 2, backgroundColor: '#E5E7EB' },
  filled: { backgroundColor: '#059669' },
  hint: { fontSize: 13, lineHeight: 18, color: '#4B5563' },
});
