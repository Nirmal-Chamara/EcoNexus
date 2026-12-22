import React, { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { CollectorTabParamList } from '../../navigation/CollectorNavigator';
import { pickupService } from '../../services/pickup.service';
import { collectorService } from '../../services/collector.service';
import { useAuth } from '../../context/AuthContext';
import { errorMessage } from '../../services/waste.service';
import { Action, s } from './Dispatch';

export default function DashboardScreen() {
  const nav = useNavigation<BottomTabNavigationProp<CollectorTabParamList>>();
  const { user } = useAuth();
  const [summary, setSummary] = useState<{
    open: number;
    assigned: number;
    delivery: number;
    completed: number;
    kg: number;
  }>();
  const [error, setError] = useState('');
  const [tick, reload] = useState(0);
  const refresh = () => reload((n) => n + 1);
  useFocusEffect(
    useCallback(() => {
      let active = true;
      let timer: ReturnType<typeof setTimeout>;
      async function load() {
        try {
          const [open, mine] = await Promise.all([
            pickupService.getOpenPickups(),
            collectorService.getAssignedPickups(),
          ]);
          if (!active) return;
          const completed = mine.filter((j) => j.status === 'COMPLETED');
          setSummary({
            open: open.length,
            assigned: mine.filter(
              (j) => j.status === 'ACCEPTED' || (j.status === 'IN_TRANSIT' && !j.verified_at)
            ).length,
            delivery: mine.filter((j) => j.status === 'IN_TRANSIT' && j.verified_at).length,
            completed: completed.length,
            kg: completed.reduce((sum, j) => sum + Number(j.actual_weight || 0), 0),
          });
          setError('');
        } catch (e) {
          if (active) setError(errorMessage(e));
        } finally {
          if (active) timer = setTimeout(load, 20000);
        }
      }
      void load();
      return () => {
        active = false;
        clearTimeout(timer);
      };
    }, [tick])
  );
  return (
    <ScrollView
      style={s.bg}
      contentContainerStyle={s.page}
      refreshControl={<RefreshControl refreshing={!summary && !error} onRefresh={refresh} />}
    >
      <Text style={s.tag}>COLLECTOR OVERVIEW</Text>
      <Text style={s.heading}>Hello, {user?.name || 'Collector'}</Text>
      {error ? (
        <View style={s.card}>
          <Text>{error}</Text>
          <Action title="Retry" onPress={refresh} />
        </View>
      ) : summary ? (
        <>
          <View style={[s.card, { backgroundColor: '#064E3B', padding: 24 }]}>
            <Text style={{ color: '#B9F6DF', fontWeight: '700' }}>OPEN ACROSS ALL AREAS</Text>
            <Text style={{ color: 'white', fontWeight: '800', fontSize: 40 }}>{summary.open}</Text>
            <Action
              light
              title="Browse requests"
              onPress={() =>
                nav.navigate('RequestsTab', {
                  screen: 'RequestsList',
                  params: { view: 'All', at: Date.now() },
                })
              }
            />
          </View>
          <Text style={s.title}>Your workload</Text>
          <View style={s.row}>
            {[
              [summary.assigned, 'To collect'],
              [summary.delivery, 'In transit'],
            ].map(([n, label]) => (
              <View key={label} style={[s.card, { flex: 1 }]}>
                <Text style={s.heading}>{n}</Text>
                <Text style={s.body}>{label}</Text>
              </View>
            ))}
          </View>
          <Action
            title="Direct requests and discussions"
            onPress={() =>
              nav.navigate('RequestsTab', {
                screen: 'RequestsList',
                params: { view: 'Discussions', at: Date.now() },
              })
            }
          />
          <Action
            title="Manage assigned pickups"
            onPress={() =>
              nav.navigate('RequestsTab', {
                screen: 'RequestsList',
                params: { view: 'Assigned', at: Date.now() },
              })
            }
          />
          <View style={s.card}>
            <Text style={s.tag}>ALL TIME</Text>
            <Text style={s.heading}>{Number(summary.kg.toFixed(2))} kg delivered</Text>
            <Text>{summary.completed} completed pickups</Text>
            <Action light title="View history" onPress={() => nav.navigate('HistoryTab')} />
          </View>
        </>
      ) : (
        <Text>Loading overview...</Text>
      )}
      <Action light title="Explore pickup map" onPress={() => nav.navigate('ServiceArea')} />
    </ScrollView>
  );
}
