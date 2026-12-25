import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { Button } from '../../components/common/Button';
import GoogleLogo from '../../components/common/GoogleLogo';
import type { GoogleEnrollment } from '../../hooks/useGoogleAuth';
import { partnerDetails } from '../../schemas/auth.schema';
import type { PartnerDetails, PublicEnrollmentRole } from '../../types/user';
import { mapApiError } from '../../utils/errorMapper';
import PartnerField, { partnerFields } from './PartnerField';

const roles = [
  ['USER', 'Household'],
  ['COLLECTOR', 'Collector'],
  ['RECYCLING_CENTER', 'Recycling Center'],
] as const;

export default function GoogleRegistration({ enrollment }: { enrollment: GoogleEnrollment }) {
  const [role, setRole] = useState<PublicEnrollmentRole | undefined>(
    roles.find(([id]) => id === enrollment.initialRole)?.[0]
  );
  const [details, setDetails] = useState<PartnerDetails>({
    organizationName: '', registrationNo: '', documentUrl: '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const partner = role && role !== 'USER';

  const submit = async () => {
    if (!role) return;
    const parsed = partnerDetails.safeParse(details);
    if (partner && !parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }
    setSaving(true);
    setError('');
    try {
      await enrollment.submit(role, partner && parsed.success ? parsed.data : undefined);
    } catch (err) {
      setError(mapApiError(err, 'Could not create your account. Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.page} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <GoogleLogo size={28} />
        <Text style={styles.title}>Finish Google registration</Text>
        <Text style={styles.description}>Choose how you will use EcoNexus.</Text>
        {roles.map(([id, label]) => (
          <Pressable key={id} accessibilityRole="radio" accessibilityState={{ checked: id === role }}
            disabled={saving} style={[styles.option, role === id && styles.selected]}
            onPress={() => { setRole(id); setError(''); }}>
            <Text style={styles.label}>{label}</Text>
          </Pressable>
        ))}
        {partner && (
          <>
            <Text style={styles.description}>An admin will review your registration before activation.</Text>
            {partnerFields.map(name => (
              <PartnerField key={name} name={name} value={details[name]}
                onChange={value => setDetails(current => ({ ...current, [name]: value }))} />
            ))}
          </>
        )}
        {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
        <Button title={partner ? 'Submit for review' : 'Create Account'} disabled={!role}
          loading={saving} onPress={submit} style={styles.action} />
        <Button title="Cancel" variant="ghost" disabled={saving} onPress={enrollment.cancel} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F8FAF9' },
  content: { paddingHorizontal: 24, paddingVertical: 56, maxWidth: 560, width: '100%', alignSelf: 'center' },
  title: { fontSize: 23, fontWeight: '700', color: '#0F172A', marginTop: 16 },
  description: { fontSize: 15, color: '#475569', marginVertical: 12, lineHeight: 21 },
  option: { borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 12, backgroundColor: 'white', padding: 16, marginBottom: 8 },
  selected: { borderColor: '#059669', backgroundColor: '#D1FAE5' },
  label: { fontSize: 16, color: '#064E3B', fontWeight: '600' },
  action: { marginTop: 20 },
  error: { color: '#B91C1C', marginTop: 12 },
});
