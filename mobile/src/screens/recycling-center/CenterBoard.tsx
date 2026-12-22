import { Discussions } from '../../components/common/PartnerTools';
import React, { useCallback, useState } from 'react';
import { Alert, RefreshControl, ScrollView, Text, TextInput, View } from 'react-native';
import { useFocusEffect, useNavigation, NavigationProp } from '@react-navigation/native';
import { apiClient } from '../../services/api';
import { recyclingService as service } from '../../services/recycling.service';
import { getCategories, errorMessage } from '../../services/waste.service';
import type { DashboardSummary, IntakeRecord } from '../../types/recyclingCenter';
import { Action, s } from '../collector/Dispatch';
import { useAuth } from '../../context/AuthContext';
type Material = { id: number; name: string };
type Delivery = { id: string; name: string; actual_weight: number; materials: Material[] };
function Receive({ d, reload }: { d: Delivery; reload: () => void }) {
  const [weights, set] = useState<Record<number, string>>(
    d.materials.length === 1 ? { [d.materials[0].id]: String(d.actual_weight) } : {}
  );
  const [busy, setBusy] = useState(false);
  async function receive() {
    setBusy(true);
    try {
      await apiClient.post('/delivery/' + d.id + '/receive', { weights });
      reload();
    } catch (e) {
      Alert.alert('Cannot receive delivery', errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <View style={s.card}>
      <Text style={s.tag}>
        #{d.id.slice(0, 8).toUpperCase()} / {d.name}
      </Text>
      <Text style={s.title}>{Number(d.actual_weight)} kg verified at pickup</Text>
      {d.materials.map((m) => (
        <View key={m.id}>
          <Text>{m.name} (kg)</Text>
          <TextInput
            style={s.input}
            keyboardType="decimal-pad"
            value={weights[m.id] || ''}
            onChangeText={(v) => set({ ...weights, [m.id]: v })}
          />
        </View>
      ))}
      <Action
        title="Confirm receipt"
        disabled={busy}
        onPress={() =>
          Alert.alert(
            'Confirm physical delivery?',
            'This completes the household pickup and records intake.',
            [{ text: 'Back' }, { text: 'Receive', onPress: receive }]
          )
        }
      />
    </View>
  );
}
export default function CenterBoard({ mode }: { mode: 'Operations' | 'Incoming' | 'Processing' }) {
  const nav = useNavigation<NavigationProp<Record<string, undefined>>>();
  const { user } = useAuth();
  const [summary, setSummary] = useState<DashboardSummary>();
  const [incoming, setIncoming] = useState<Delivery[]>([]),
    [records, setRecords] = useState<IntakeRecord[]>([]);
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [tick, setTick] = useState(0);
  const [categories, setCategories] = useState<Material[]>([]),
    [category, setCategory] = useState<number>(),
    [kg, setKg] = useState(''),
    [manual, setManual] = useState(false);
  const reload = () => setTick((t) => t + 1);
  useFocusEffect(
    useCallback(() => {
      let active = true;
      let timer: ReturnType<typeof setTimeout>;
      async function load() {
        try {
          const [deliveries, rows, dash] = await Promise.all([
            apiClient.get('/delivery/incoming'),
            service.getIntakeRecords(),
            mode === 'Operations' ? service.getDashboard() : undefined,
          ]);
          if (active) {
            setIncoming(deliveries.data.data);
            setRecords(rows);
            setSummary(dash);
            setError('');
          }
        } catch (e) {
          if (active) setError(errorMessage(e));
        } finally {
          if (active) timer = setTimeout(load, 20000);
        }
      }
      setError('Loading...');
      void load();
      return () => {
        active = false;
        clearTimeout(timer);
      };
    }, [mode, tick])
  );
  async function run(fn: () => Promise<unknown>) {
    setBusy(true);
    try {
      await fn();
      reload();
    } catch (e) {
      Alert.alert('Could not save', errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <ScrollView
      style={s.bg}
      contentContainerStyle={s.page}
      refreshControl={<RefreshControl refreshing={busy} onRefresh={reload} />}
    >
      <Text style={s.tag}>RECYCLING CENTER</Text>
      <Text style={s.heading}>
        {mode === 'Operations' ? summary?.profile.organization_name || user?.name || mode : mode}
      </Text>
      {mode === 'Operations' && (
        <View style={s.row}>
          {['Capacity', 'AcceptedCategories', 'VerificationStatus'].map((k, i) => (
            <Action
              key={k}
              light
              title={['Capacity', 'Materials', 'Verification'][i]}
              onPress={() => nav.navigate(k)}
            />
          ))}
        </View>
      )}
      {error ? (
        <View style={s.card}>
          <Text>{error}</Text>
          <Action title="Refresh" onPress={reload} />
        </View>
      ) : (
        <>
          {summary && (
            <View style={s.card}>
              <Text style={s.title}>
                {Number(summary.intake_summary.total_kg_all_time)} kg received
              </Text>
              <Text>Last 30 days: {Number(summary.intake_summary.kg_last_30_days)} kg</Text>
              <Text>{incoming.length} deliveries awaiting receipt</Text>
              <Action
                title="Review deliveries"
                onPress={() => nav.getParent()?.navigate('IncomingMaterials')}
              />
            </View>
          )}
          {mode === 'Incoming' && (
            <>
              <Discussions center revision={tick} onChange={reload} />
              <Text style={s.title}>Awaiting receipt ({incoming.length})</Text>
              {incoming.map((d) => (
                <Receive key={d.id} d={d} reload={reload} />
              ))}
              <Action
                light
                title={manual ? 'Close manual intake' : 'Record separate walk-in intake'}
                onPress={async () => {
                  if (manual) return setManual(false);
                  try {
                    setCategories(await getCategories());
                    setManual(true);
                  } catch (e) {
                    Alert.alert(errorMessage(e));
                  }
                }}
              />
              {manual && (
                <View style={s.card}>
                  <View style={s.row}>
                    {categories.map((m) => (
                      <Action
                        key={m.id}
                        title={m.name}
                        light={category !== m.id}
                        onPress={() => setCategory(m.id)}
                      />
                    ))}
                  </View>
                  <TextInput
                    style={s.input}
                    placeholder="Weight (kg)"
                    keyboardType="decimal-pad"
                    value={kg}
                    onChangeText={setKg}
                  />
                  <Action
                    title="Save intake"
                    disabled={busy || !category || !(+kg > 0)}
                    onPress={() =>
                      run(async () => {
                        await service.createIntake({ category_id: category!, quantity_kg: +kg });
                        setManual(false);
                        setKg('');
                      })
                    }
                  />
                </View>
              )}
            </>
          )}
          <Text style={s.title}>{summary ? 'Recent intake' : 'Intake records'}</Text>
          {!records.length && <Text>No intake recorded yet.</Text>}
          {(summary ? records.slice(0, 5) : records).map((r) => (
            <View key={r.id} style={s.card}>
              <Text style={s.tag}>
                {r.status} {r.delivery_ref ? ' / #' + r.delivery_ref.slice(0, 8).toUpperCase() : ''}
              </Text>
              <Text style={s.title}>
                {r.category_name} · {Number(r.quantity_kg)} kg
              </Text>
              <Text>{new Date(r.received_at).toLocaleString()}</Text>
              {mode !== 'Operations' && r.status !== 'PROCESSED' && (
                <Action
                  disabled={busy}
                  title={r.status === 'RECEIVED' ? 'Mark sorted' : 'Mark processed'}
                  onPress={() =>
                    run(() =>
                      service.updateIntakeStatus(
                        r.id,
                        r.status === 'RECEIVED' ? 'SORTED' : 'PROCESSED'
                      )
                    )
                  }
                />
              )}
            </View>
          ))}
        </>
      )}
    </ScrollView>
  );
}
