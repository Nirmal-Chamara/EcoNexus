import React, { useState, useCallback } from 'react';
import {
  Alert,
  Linking,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { apiClient } from '../../services/api';
import { errorMessage } from '../../services/waste.service';
import AppText from '../../components/waste/AppText';
import Card from '../../components/waste/Card';
import Button from '../../components/waste/Button';
import Chip from '../../components/waste/Chip';
import { colors } from '../../theme/wasteTheme';

type Pickup = {
  id: string;
  status: string;
  waste_type: string;
  address_text: string;
  updated_at: string;
  scheduled_time: string | null;
  actual_weight: number | null;
  points_awarded: number | null;
  driver: string | null;
  phone: string | null;
};
type Home = {
  points: number;
  kg: number;
  pickups: number;
  joined: string | null;
  paper: number;
  participants: number;
  offers: number;
  requests: Pickup[];
};
type Voucher = { id: string; title: string; code: string | null; expires_at: string; cost: number };
type Message = { visitor: string | null; mine: boolean; time: string; body: string };
type Offer = {
  id: string;
  title: string;
  area: string;
  kind: string;
  description: string;
  mine: boolean;
  closed: boolean;
  messages: Message[];
};
export type Panel =
  | 'Recycling Guide'
  | 'Donate / Reuse'
  | 'Voucher Perks'
  | 'Past Activity'
  | 'Notifications'
  | 'Active Pickups';

function useDirectory<T>(path: string) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [refresh, setRefresh] = useState(0);
  const reload = () => setRefresh((n) => n + 1);
  useFocusEffect(
    useCallback(() => {
      const controller = new AbortController();
      setLoading(true);
      setError('');
      if (refresh === 0) setData(undefined);
      apiClient
        .get<{ data: T }>('/community/' + path, { signal: controller.signal })
        .then((r) => {
          if (!controller.signal.aborted) setData(r.data.data);
        })
        .catch((e) => {
          if (!controller.signal.aborted) setError(errorMessage(e));
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
      return () => controller.abort();
    }, [path, refresh])
  );
  return { data, error, loading, reload };
}
export function useHome() {
  return useDirectory<Home>('home');
}
function useAction(reload: () => void) {
  const [busy, setBusy] = useState(false);
  async function run(path: string, body = {}, done?: () => void) {
    if (busy) return;
    setBusy(true);
    try {
      await apiClient.post('/community/' + path, body);
      done?.();
      reload();
    } catch (e) {
      Alert.alert('Could not save', errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return { busy, run };
}
export function PickupCard({ item, track }: { item: Pickup; track: (id: string) => void }) {
  const phone = item.phone?.replace(/[^+0-9]/g, '');
  function contact(scheme: string) {
    Linking.openURL(scheme + phone).catch(() => Alert.alert('No compatible app is available.'));
  }
  return (
    <Card style={s.stack}>
      <AppText variant="label" color={colors.primary}>
        {item.status.replace(/_/g, ' ')}
      </AppText>
      <AppText variant="section">{item.waste_type}</AppText>
      <AppText>{item.address_text}</AppText>
      {item.scheduled_time && (
        <AppText variant="muted">{new Date(item.scheduled_time).toLocaleString()}</AppText>
      )}
      {item.actual_weight != null && (
        <AppText>
          {item.actual_weight} kg · {item.points_awarded ?? 0} points
        </AppText>
      )}
      {!!item.driver && <AppText variant="bodyStrong">{item.driver}</AppText>}
      <View style={s.row}>
        {!!phone && (
          <>
            <Button variant="soft" label="Call" onPress={() => contact('tel:')} />
            <Button variant="soft" label="SMS" onPress={() => contact('sms:')} />
          </>
        )}
        <Button
          label={finished(item) ? 'View details' : 'Track pickup'}
          onPress={() => track(item.id)}
        />
      </View>
    </Card>
  );
}
export function finished(p: Pickup) {
  return ['COMPLETED', 'CANCELLED'].includes(p.status);
}
const materials = [
  [
    'Plastic',
    'Empty and rinse bottles and tubs. Separate soft films and check which resin types your center accepts.',
  ],
  [
    'Paper',
    'Keep newspapers, office paper and magazines dry. Remove plastic covers and greasy sections.',
  ],
  ['Cardboard', 'Flatten boxes and remove tape and foam. Keep food-stained cardboard separate.'],
  [
    'Glass',
    'Empty bottles and jars. Separate lids. Check with the center before bringing broken glass, mirrors or ceramics.',
  ],
  ['Metal', 'Empty cans and rinse away residue. Keep aerosol cans separate.'],
  [
    'E-Waste',
    'Keep electronics separate from household recycling. Take batteries and devices to a dedicated collection point.',
  ],
  ['Textiles', 'Wash and dry usable clothing. Offer wearable items for reuse.'],
];
function Guide({ list, explore }: { list: () => void; explore: () => void }) {
  const [term, setTerm] = useState('');
  const quiz = [
    { item: 'An empty water bottle made of PET', answer: 'Plastic' },
    { item: 'A flattened shipping box', answer: 'Cardboard' },
    { item: 'An old newspaper', answer: 'Paper' },
    { item: 'An aluminium drink can', answer: 'Metal' },
    { item: 'An empty jam jar', answer: 'Glass' },
  ];
  const [index, setIndex] = useState(0);
  const [choice, setChoice] = useState('');
  const [score, setScore] = useState(0);
  const question = quiz[index];
  const [expanded, setExpanded] = useState('');
  const results = materials.filter((m) =>
    m.join(' ').toLowerCase().includes(term.trim().toLowerCase())
  );
  return (
    <>
      <TextInput
        style={s.input}
        placeholderTextColor={colors.textMuted}
        placeholder="Search glass, bottles, paper…"
        value={term}
        onChangeText={setTerm}
      />
      {!term.trim() && (
        <Card tone="mint" style={s.stack}>
          <AppText variant="section">Sorting practice</AppText>
          {question ? (
            <>
              <AppText>
                Item {index + 1} of {quiz.length} / {score} correct
              </AppText>
              <AppText variant="bodyStrong">{question.item}</AppText>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {quiz.map((q) => (
                  <Chip
                    key={q.answer}
                    label={q.answer}
                    selected={choice === q.answer}
                    onPress={() => {
                      if (choice) return;
                      setChoice(q.answer);
                      if (q.answer === question.answer) setScore((n) => n + 1);
                    }}
                  />
                ))}
              </View>
              {!!choice && (
                <>
                  <AppText variant="bodyStrong">
                    {choice === question.answer
                      ? 'Correct!'
                      : 'Sort this as ' + question.answer + '.'}
                  </AppText>
                  <AppText>{materials.find((m) => m[0] === question.answer)?.[1]}</AppText>
                  <Button
                    label={index === quiz.length - 1 ? 'See score' : 'Next item'}
                    onPress={() => {
                      setChoice('');
                      setIndex((n) => n + 1);
                    }}
                  />
                </>
              )}
            </>
          ) : (
            <>
              <AppText>
                {score} of {quiz.length} correct
              </AppText>
              <Button
                label="Try again"
                onPress={() => {
                  setScore(0);
                  setIndex(0);
                }}
              />
            </>
          )}
        </Card>
      )}
      <AppText variant="muted">Local rules vary. Check accepted materials before drop-off.</AppText>
      <View style={s.row}>
        <Button label="Find centers" onPress={explore} />
        <Button label="List waste" variant="soft" onPress={list} />
      </View>
      {!results.length && <AppText>No matching material. Try another term.</AppText>}
      {results.map(([title, tip]) => (
        <Card key={title} style={s.stack}>
          <Chip
            label={title}
            selected={expanded === title}
            onPress={() => setExpanded(expanded === title ? '' : title)}
          />
          {(expanded === title || !!term.trim()) && <AppText>{tip}</AppText>}
        </Card>
      ))}
    </>
  );
}

function Vouchers({ home }: { home: ReturnType<typeof useHome> }) {
  const items = useDirectory<Voucher[]>('vouchers');
  const { busy, run } = useAction(() => {
    items.reload();
    home.reload();
  });
  return (
    <>
      <AppText variant="title">{home.data?.points ?? '—'} EcoPoints</AppText>
      <AppText>Earn points from verified pickups. Redeemed codes stay here.</AppText>
      {items.loading && <AppText>Checking vouchers…</AppText>}
      {!!items.error && <Button label="Retry vouchers" onPress={items.reload} />}
      {items.data?.length === 0 && <AppText>No partner vouchers are available yet.</AppText>}
      {items.data?.map((v) => (
        <Card key={v.id} style={s.stack}>
          <AppText variant="section">{v.title}</AppText>
          <AppText>
            {v.cost} points · Expires {new Date(v.expires_at).toLocaleDateString()}
          </AppText>
          {v.code ? (
            <AppText selectable variant="bodyStrong">
              Your code · {v.code}
            </AppText>
          ) : (
            <Button
              label="Redeem"
              disabled={busy || (home.data?.points ?? 0) < v.cost}
              onPress={() =>
                Alert.alert(
                  'Redeem voucher?',
                  'Spend ' + v.cost + ' EcoPoints on ' + v.title + '?',
                  [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Redeem', onPress: () => run('vouchers/' + v.id) },
                  ]
                )
              }
            />
          )}
        </Card>
      ))}
    </>
  );
}

function Conversation({
  item,
  visitor,
  messages,
  reload,
}: {
  item: Offer;
  visitor: string | null;
  messages: Message[];
  reload: () => void;
}) {
  const [body, setBody] = useState('');
  const { busy, run } = useAction(reload);
  return (
    <View style={s.stack}>
      {messages.map((m, i) => (
        <AppText key={i}>
          <AppText variant="bodyStrong">
            {m.mine ? 'You' : item.mine ? 'Interested member' : 'Owner'} ·{' '}
          </AppText>
          {m.body}
        </AppText>
      ))}
      {!item.closed && (
        <>
          <TextInput
            style={s.input}
            placeholderTextColor={colors.textMuted}
            placeholder="Private message"
            maxLength={500}
            value={body}
            onChangeText={setBody}
          />
          <Button
            label="Send message"
            disabled={busy || !body.trim()}
            onPress={() =>
              run('offers/' + item.id + '/messages', { visitor, body }, () => setBody(''))
            }
          />
        </>
      )}
    </View>
  );
}

function Exchange() {
  const items = useDirectory<Offer[]>('offers');
  const { busy, run } = useAction(items.reload);
  const [form, setForm] = useState(false);
  const [mine, setMine] = useState(false);
  const [kind, setKind] = useState('donate');
  const [title, setTitle] = useState('');
  const [area, setArea] = useState('');
  const [description, setDescription] = useState('');
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState('');
  const results = items.data?.filter(
    (o) =>
      (mine ? o.mine || o.messages.length : !o.closed) &&
      [o.title, o.area, o.description, o.kind]
        .join(' ')
        .toLowerCase()
        .includes(search.toLowerCase())
  );
  return (
    <>
      <View style={s.row}>
        <Button label={form ? 'Cancel' : 'List an item'} onPress={() => setForm(!form)} />
        <Button variant="soft" label="Refresh" onPress={items.reload} />
      </View>
      {form && (
        <Card style={s.stack}>
          <AppText variant="section">Offer a free item</AppText>
          <View style={s.row}>
            {['donate', 'reuse'].map((k) => (
              <Chip
                key={k}
                label={k === 'donate' ? 'Donate' : 'Reuse'}
                selected={k === kind}
                onPress={() => setKind(k)}
              />
            ))}
          </View>
          <AppText variant="muted">
            These details are public to members. Use a town only and leave out personal contact
            information.
          </AppText>
          <TextInput
            style={s.input}
            placeholderTextColor={colors.textMuted}
            placeholder="Item name"
            maxLength={90}
            value={title}
            onChangeText={setTitle}
          />
          <TextInput
            style={s.input}
            placeholderTextColor={colors.textMuted}
            placeholder="Town"
            maxLength={80}
            value={area}
            onChangeText={setArea}
          />
          <TextInput
            style={s.input}
            placeholderTextColor={colors.textMuted}
            placeholder="Condition and details"
            multiline
            maxLength={500}
            value={description}
            onChangeText={setDescription}
          />
          <Button
            label="Publish offer"
            disabled={busy || ![title, area, description].every((v) => v.trim())}
            onPress={() =>
              run('offers', { title, area, kind, description }, () => {
                setForm(false);
                setMine(true);
                setSearch('');
                setTitle('');
                setArea('');
                setDescription('');
              })
            }
          />
        </Card>
      )}
      <View style={s.row}>
        <Chip label="Browse" selected={!mine} onPress={() => setMine(false)} />
        <Chip label="My items & chats" selected={mine} onPress={() => setMine(true)} />
      </View>
      <TextInput
        style={s.input}
        placeholderTextColor={colors.textMuted}
        placeholder="Search items or towns"
        value={search}
        onChangeText={setSearch}
      />
      {items.loading && <AppText>Loading offers…</AppText>}
      {!!items.error && <AppText color={colors.danger}>{items.error}</AppText>}
      {!items.loading && results?.length === 0 && <AppText>No matching offers yet.</AppText>}
      {results?.map((o) => (
        <Card key={o.id} style={s.stack}>
          <AppText variant="label" color={colors.primary}>
            {o.kind} · {o.area}
            {o.mine ? ' · Yours' : ''}
            {o.closed ? ' · Closed' : ''}
          </AppText>
          <AppText variant="section">{o.title}</AppText>
          <AppText>{o.description}</AppText>
          <Button
            variant="soft"
            label={open === o.id ? 'Hide messages' : 'Messages (' + o.messages.length + ')'}
            onPress={() => setOpen(open === o.id ? '' : o.id)}
          />
          {open === o.id && (
            <>
              {o.mine && !o.messages.length && <AppText>No messages yet.</AppText>}
              {Array.from(new Set(o.mine ? o.messages.map((m) => m.visitor) : [null])).map(
                (v, i) => (
                  <View key={v ?? 'owner'} style={s.thread}>
                    {o.mine && <AppText variant="label">Conversation {i + 1}</AppText>}
                    <Conversation
                      item={o}
                      visitor={v}
                      messages={o.messages.filter((m) => m.visitor === v)}
                      reload={items.reload}
                    />
                  </View>
                )
              )}
            </>
          )}
          {o.mine && !o.closed && (
            <Button
              label="Close offer"
              variant="dangerText"
              disabled={busy}
              onPress={() =>
                Alert.alert(
                  'Close this offer?',
                  'It will disappear from browsing and stop receiving messages.',
                  [
                    { text: 'Cancel' },
                    { text: 'Close offer', onPress: () => run('offers/' + o.id + '/close') },
                  ]
                )
              }
            />
          )}
        </Card>
      ))}
    </>
  );
}

export function HomePanel({
  panel,
  close,
  home,
  track,
  list,
  explore,
}: {
  panel: Panel;
  close: () => void;
  home: ReturnType<typeof useHome>;
  track: (id: string) => void;
  list: () => void;
  explore: () => void;
}) {
  const rows = home.data?.requests.filter(
    (p) => panel === 'Notifications' || finished(p) === (panel === 'Past Activity')
  );
  return (
    <Modal visible onRequestClose={close} animationType="slide">
      <SafeAreaView style={s.page}>
        <View style={s.heading}>
          <AppText variant="section">{panel}</AppText>
          <Button label="Done" variant="linkText" onPress={close} />
        </View>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={s.content}
          refreshControl={
            panel === 'Donate / Reuse' || panel === 'Recycling Guide' ? undefined : (
              <RefreshControl refreshing={home.loading} onRefresh={home.reload} />
            )
          }
        >
          {panel === 'Recycling Guide' ? (
            <Guide list={list} explore={explore} />
          ) : panel === 'Donate / Reuse' ? (
            <Exchange />
          ) : panel === 'Voucher Perks' ? (
            <Vouchers home={home} />
          ) : (
            <>
              {panel === 'Notifications' && (
                <AppText variant="muted">Latest pickup updates</AppText>
              )}
              {!!home.error && <Button label="Retry" onPress={home.reload} />}
              {rows?.length === 0 && <AppText>No pickups here yet.</AppText>}
              {rows?.map((p) => (
                <View key={p.id} style={s.stack}>
                  <AppText variant="caption">{new Date(p.updated_at).toLocaleString()}</AppText>
                  <PickupCard item={p} track={track} />
                </View>
              ))}
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}
const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
  heading: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
  },
  content: { padding: 18, gap: 15, paddingBottom: 50 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 9 },
  input: {
    borderRadius: 14,
    borderColor: colors.border,
    borderWidth: 1,
    padding: 14,
    color: colors.ink,
    backgroundColor: colors.surface,
  },
  stack: { gap: 10 },
  thread: { borderTopWidth: 1, borderColor: colors.border, paddingTop: 12, gap: 10 },
});
