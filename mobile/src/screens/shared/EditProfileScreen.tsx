import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Alert, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import { useForm, Controller } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useAuth } from '../../hooks/useAuth';
import { userService } from '../../services/user.service';
import { FormInput } from '../../components/forms/FormInput';
import { ProfileForm } from './ProfileForm';
import { mapApiError } from '../../utils/errorMapper';
import { editProfileSchema, editProfileSchemaForPhone } from '../../schemas/contact.schema';

// ─── Validation Schema ────────────────────────────────────────────────────────
type EditProfileForm = z.infer<typeof editProfileSchema>;

// ─── EditProfileScreen ────────────────────────────────────────────────────────
export default function EditProfileScreen() {
  const { user, updateUser } = useAuth();
  const navigation = useNavigation();
  const [isSaving, setIsSaving] = useState(false);

  const {
    control,
    handleSubmit,
    reset,
    setError,
    setFocus,
    formState: { errors, isDirty, dirtyFields },
  } = useForm<EditProfileForm>({
    resolver: zodResolver(editProfileSchemaForPhone(user?.phone ?? '')),
    defaultValues: {
      name: user?.name ?? '',
      phone: user?.phone ?? '',
    },
  });

  // Re-seed form when user changes (e.g. after a hot reload)
  useEffect(() => {
    reset({ name: user?.name ?? '', phone: user?.phone ?? '' });
  }, [reset, user?.name, user?.phone]);

  useEffect(() => {
    if (!isDirty || isSaving) return;

    return navigation.addListener('beforeRemove', (event) => {
      event.preventDefault();
      Alert.alert('Discard changes?', 'Your unsaved profile changes will be lost.', [
        { text: 'Keep editing', style: 'cancel' },
        {
          text: 'Discard',
          style: 'destructive',
          onPress: () => navigation.dispatch(event.data.action),
        },
      ]);
    });
  }, [isDirty, isSaving, navigation]);

  const onSubmit = async (data: EditProfileForm) => {
    if (!isDirty) {
      navigation.goBack();
      return;
    }
    setIsSaving(true);
    try {
      const updated = await userService.updateMe({
        ...(dirtyFields.name ? { name: data.name } : {}),
        ...(dirtyFields.phone ? { phone: data.phone || null } : {}),
      });
      updateUser({ name: updated.name, phone: updated.phone ?? null });
      reset({ name: updated.name, phone: updated.phone ?? '' });
      Alert.alert('Profile Updated', 'Your profile has been saved successfully.', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (error: unknown) {
      if (
        axios.isAxiosError<{ code?: string }>(error) &&
        error.response?.data.code === 'PHONE_EXISTS'
      ) {
        setError('phone', { message: 'This phone number is already in use.' });
      } else {
        Alert.alert('Error', mapApiError(error, 'Failed to update profile. Please try again.'));
      }
    } finally {
      setIsSaving(false);
    }
  };

  const initials = (user?.name ?? '')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join('') || 'U';

  return (
    <ProfileForm
      title="Edit Profile"
      heading="Personal Information"
      description="Update your name and phone number."
      badge={<Text style={styles.initials}>{initials}</Text>}
      submitTitle={isSaving ? 'Saving\u2026' : 'Save Changes'}
      onSubmit={() => void handleSubmit(onSubmit)()}
      saving={isSaving}
      disabled={!isDirty}
      testID="edit-profile"
      submitTestID="edit-profile-save-btn"
    >
      <Controller
        control={control}
        name="name"
        render={({ field: { onChange, onBlur, value, ref } }) => (
          <FormInput
            ref={ref}
            label="Full Name"
            icon="person-outline"
            placeholder="Your full name"
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            error={errors.name?.message}
            autoCapitalize="words"
            returnKeyType="next"
            onSubmitEditing={() => setFocus('phone')}
            testID="edit-profile-name-input"
          />
        )}
      />

      <Controller
        control={control}
        name="phone"
        render={({ field: { onChange, onBlur, value, ref } }) => (
          <FormInput
            ref={ref}
            label="Phone Number (optional)"
            icon="call-outline"
            accessibilityHint="Include your country code. Saving a number does not verify ownership."
            placeholder="+94 77 123 4567"
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            error={errors.phone?.message}
            keyboardType="phone-pad"
            returnKeyType="done"
            testID="edit-profile-phone-input"
          />
        )}
      />

      <View>
        <Text style={styles.label}>Email Address</Text>
        <View style={styles.emailRow}>
          <Ionicons name="mail-outline" size={19} color="#64748B" />
          <Text selectable style={styles.email}>{user?.email}</Text>
          <Ionicons name="lock-closed-outline" size={17} color="#64748B" />
        </View>
        <Text style={styles.hint}>Contact support to change your email address.</Text>
      </View>
    </ProfileForm>
  );
}

const styles = StyleSheet.create({
  initials: { fontSize: 18, fontWeight: '800', color: '#047857' },
  label: { fontSize: 14, fontWeight: '600', color: '#1F2937', marginBottom: 7 },
  emailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 50,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: '#F3F4F6',
  },
  email: { flex: 1, fontSize: 15, color: '#4B5563' },
  hint: { fontSize: 13, lineHeight: 18, marginTop: 6, color: '#4B5563' },
});
