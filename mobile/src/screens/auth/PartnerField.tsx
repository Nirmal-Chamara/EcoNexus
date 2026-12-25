import React from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

export const partnerFields = ['organizationName', 'registrationNo', 'documentUrl'] as const;
type Field = typeof partnerFields[number];

export const partnerFieldLabels = {
  organizationName: 'Organization name',
  registrationNo: 'Registration number',
  documentUrl: 'Supporting document link',
};

export default function PartnerField({ name, value, onChange, error }: {
  name: Field;
  value?: string;
  onChange: (value: string) => void;
  error?: string;
}) {
  const link = name === 'documentUrl';
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{partnerFieldLabels[name]}</Text>
      <TextInput
        accessibilityLabel={partnerFieldLabels[name]}
        style={[styles.input, !!error && styles.invalid]}
        value={value}
        onChangeText={onChange}
        autoCorrect={false}
        autoCapitalize={name === 'organizationName' ? 'words' : 'none'}
        keyboardType={link ? 'url' : 'default'}
        placeholder={link ? 'https://example.org/document' : partnerFieldLabels[name]}
        placeholderTextColor="#64748B"
      />
      {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
      {link && <Text style={styles.hint}>
        Paste an HTTPS link to your registration document. Give the review team permission to view it.
      </Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { marginTop: 14, width: '100%' },
  label: { color: '#334155', fontWeight: '600', marginBottom: 6 },
  input: { color: '#0F172A', backgroundColor: '#FFF', borderColor: '#CBD5E1', borderWidth: 1,
    borderRadius: 12, paddingHorizontal: 14, minHeight: 48 },
  invalid: { borderColor: '#DC2626' },
  error: { color: '#B91C1C', marginTop: 4 },
  hint: { color: '#475569', fontSize: 13, lineHeight: 19, marginTop: 6 },
});
