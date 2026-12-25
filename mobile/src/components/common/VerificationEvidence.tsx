import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  Pressable,
  Platform,
  StyleSheet,
  Image,
  ActivityIndicator,
} from 'react-native';
import { apiClient } from '../../services/api';
import { mapApiError } from '../../utils/errorMapper';

export type Evidence = {
  id: string;
  organization_name: string | null;
  registration_no: string | null;
  evidence_version: string | null;
  member_no: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  files: { id: string; mime: string }[];
};
export default function VerificationEvidence({
  verificationId,
  onLoaded,
}: {
  verificationId?: string;
  onLoaded?: (record: Evidence | undefined) => void;
}) {
  const path = verificationId ? '/verification/admin/' + verificationId : '/verification/me';
  const [record, setRecord] = useState<Evidence>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState('');
  const load = useCallback(async () => {
    setBusy(true);
    setError('');
    onLoaded?.(undefined);
    setPreview('');
    try {
      const {
        data: { data: r },
      } = await apiClient.get<{ data: Evidence }>(path);
      setRecord(r);
      onLoaded?.(r);
    } catch (e) {
      setError(mapApiError(e, 'Could not load documents.'));
    } finally {
      setBusy(false);
    }
  }, [path, onLoaded, verificationId]);
  useEffect(() => {
    void load();
  }, [load]);
  async function openFile(id: string) {
    setBusy(true);
    setError('');
    setPreview('');
    try {
      const {
        data: { data },
      } = await apiClient.get(path + '/files/' + id, { timeout: 60000 });
      const uri = 'data:' + data.mime + ';base64,' + data.base64;
      if (data.mime !== 'application/pdf') {
        setPreview(uri);
        return;
      }
      if (Platform.OS === 'web') {
        const a = document.createElement('a');
        a.href = uri;
        a.download = 'document.pdf';
        a.click();
        return;
      }
      const { File, Paths } = await import('expo-file-system');
      const sharing = await import('expo-sharing');
      const pdf = new File(Paths.cache, 'verification-' + id + '.pdf');
      await pdf.write(data.base64, { encoding: 'base64' });
      try {
        await sharing.shareAsync(pdf.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' });
      } finally {
        if (pdf.exists) await pdf.delete();
      }
    } catch (e) {
      setError(mapApiError(e, 'Could not open this document.'));
    } finally {
      setBusy(false);
    }
  }
  function action(label: string, press: () => void, disabled = false) {
    return (
      <Pressable
        key={label}
        accessibilityRole="button"
        disabled={busy || disabled}
        onPress={press}
        style={[s.button, (busy || disabled) && s.dim]}
      >
        <Text style={s.label}>{label}</Text>
      </Pressable>
    );
  }
  return (
    <View style={s.card}>
      <Text style={s.heading}>Supporting documents</Text>
      {record && (
        <>
          <Text>
            {record.files.length
              ? record.files.length + ' uploaded'
              : 'No files attached at registration'}
          </Text>
          {verificationId &&
            record.files.map((f, i) =>
              action(
                (f.mime === 'application/pdf' ? 'Export PDF' : 'View photo') + ' ' + (i + 1),
                () => openFile(f.id)
              )
            )}
          {!!preview && (
            <>
              <Image source={{ uri: preview }} resizeMode="contain" style={s.preview} />
              {action('Close photo', () => setPreview(''))}
            </>
          )}
        </>
      )}
      {busy && <ActivityIndicator />}
      {!!error && (
        <Text accessibilityRole="alert" style={s.error}>
          {error}
        </Text>
      )}
      {!!error && action('Retry', load)}
    </View>
  );
}
const s = StyleSheet.create({
  card: {
    alignSelf: 'stretch',
    padding: 18,
    borderRadius: 18,
    backgroundColor: '#fff',
    gap: 12,
    marginBottom: 18,
  },
  heading: { fontSize: 18, fontWeight: '700', color: '#12392f' },
  input: {
    padding: 12,
    borderWidth: 1,
    borderRadius: 12,
    borderColor: '#B9D9CD',
    color: '#12392f',
  },
  button: { backgroundColor: '#00694E', padding: 13, borderRadius: 12 },
  label: { textAlign: 'center', fontWeight: '600', color: 'white' },
  dim: { opacity: 0.45 },
  preview: { height: 380, width: '100%' },
  error: { color: '#AE2533' },
});
