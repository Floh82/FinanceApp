import Ionicons from '@expo/vector-icons/Ionicons';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { testFinnhub } from '@/api/sources/finnhub';
import { testFmp } from '@/api/sources/fmp';
import { SOURCE_NAMES } from '@/api/sources/types';
import { Button, Card, Muted } from '@/components/ui';
import { radius, space, usePalette } from '@/constants/theme';
import { getKey, loadKeys, maskKey, setKey, type KeyedSource } from '@/lib/api-keys';
import { clearQueue } from '@/lib/enrichment';
import { useApp, utcDay } from '@/store/app-store';

const INFO: Record<KeyedSource, { signup: string; limits: string; strengths: string }> = {
  finnhub: {
    signup: 'https://finnhub.io/register',
    limits: 'Gratis: ca. 60 Abfragen/Minute, nur private Nutzung',
    strengths: 'Kurse und Kennzahlen; stark bei US-Aktien',
  },
  fmp: {
    signup: 'https://site.financialmodelingprep.com/register',
    limits: 'Gratis: 250 Abfragen/Tag (≈ 120 Aktien), Tagesschlusskurse',
    strengths: 'Bilanzkennzahlen (KGV, KBV, Dividende, Buchwert)',
  },
};

export function KeyedSourceCard({ id }: { id: KeyedSource }) {
  const { c } = usePalette();
  const enabled = useApp((s) => s.sourcesEnabled[id]);
  const fmpUsage = useApp((s) => s.fmpUsage);
  const [draft, setDraft] = useState('');
  const [editing, setEditing] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [, setLoaded] = useState(false);

  useEffect(() => {
    loadKeys().then(() => setLoaded(true));
  }, []);

  const info = INFO[id];
  const current = getKey(id);

  const save = async () => {
    const key = draft.trim();
    if (!key) return;
    setBusy(true);
    setStatus(null);
    try {
      await (id === 'finnhub' ? testFinnhub(key) : testFmp(key));
      await setKey(id, key);
      setStatus({ ok: true, text: 'Schlüssel geprüft und gespeichert.' });
      setDraft('');
      setEditing(false);
    } catch (e) {
      setStatus({ ok: false, text: e instanceof Error ? e.message : 'Prüfung fehlgeschlagen' });
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    await setKey(id, '');
    clearQueue();
    setStatus(null);
  };

  return (
    <Card style={{ marginBottom: space.md }}>
      <View style={styles.head}>
        <Text style={{ color: c.text, fontWeight: '800', fontSize: 16, flex: 1 }}>{SOURCE_NAMES[id]}</Text>
        <View style={[styles.pill, { backgroundColor: enabled ? c.upSoft : c.cardAlt }]}>
          <Text style={{ color: enabled ? c.up : c.textMuted, fontWeight: '700', fontSize: 12 }}>
            {enabled ? 'aktiv' : 'nicht eingerichtet'}
          </Text>
        </View>
      </View>
      <Muted style={{ marginTop: 4 }}>{info.strengths}</Muted>
      <Muted style={{ fontSize: 12 }}>{info.limits}</Muted>
      {id === 'fmp' && enabled ? (
        <Muted style={{ fontSize: 12, marginTop: 2 }}>
          Heute verbraucht: {fmpUsage.day === utcDay() ? fmpUsage.calls : 0} / 250 Abfragen
        </Muted>
      ) : null}

      {enabled && !editing ? (
        <View style={{ marginTop: space.md }}>
          <Text style={{ color: c.textMuted, fontSize: 13 }}>Schlüssel: {maskKey(current)}</Text>
          <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.sm }}>
            <Button label="Ändern" variant="secondary" onPress={() => setEditing(true)} style={{ flex: 1 }} />
            <Button label="Entfernen" variant="danger" onPress={remove} style={{ flex: 1 }} />
          </View>
        </View>
      ) : (
        <View style={{ marginTop: space.md }}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder="API-Schlüssel einfügen"
            placeholderTextColor={c.textMuted}
            autoCapitalize="none"
            autoCorrect={false}
            secureTextEntry
            style={[styles.input, { color: c.text, backgroundColor: c.cardAlt }]}
          />
          <Button
            label="Prüfen & speichern"
            icon="key-outline"
            onPress={save}
            loading={busy}
            disabled={!draft.trim()}
            style={{ marginTop: space.sm }}
          />
          <Pressable onPress={() => WebBrowser.openBrowserAsync(info.signup)} style={styles.link}>
            <Ionicons name="open-outline" size={14} color={c.accent} />
            <Text style={{ color: c.accent, fontWeight: '600', marginLeft: 4 }}>Kostenlosen Schlüssel holen</Text>
          </Pressable>
        </View>
      )}

      {status ? (
        <Text style={{ color: status.ok ? c.up : c.down, marginTop: space.sm, fontWeight: '600' }}>{status.text}</Text>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center' },
  pill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  input: { borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: 12, fontSize: 15 },
  link: { flexDirection: 'row', alignItems: 'center', marginTop: space.md },
});
