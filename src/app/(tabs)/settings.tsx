import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { hasFundamentalAccess, resetSession } from '@/api/yahoo';
import { KeyedSourceCard } from '@/components/source-settings';
import { Button, Card, Chip, Muted, SectionLabel, Title } from '@/components/ui';
import { radius, space, usePalette } from '@/constants/theme';
import { DEFAULT_WATCHLIST } from '@/data/universes';
import { useApp, type ThemeMode } from '@/store/app-store';

const THEMES: { key: ThemeMode; label: string }[] = [
  { key: 'system', label: 'System' },
  { key: 'light', label: 'Hell' },
  { key: 'dark', label: 'Dunkel' },
];

const INTERVALS = [
  { min: 0, label: 'Aus' },
  { min: 1, label: '1 Min.' },
  { min: 5, label: '5 Min.' },
  { min: 15, label: '15 Min.' },
  { min: 60, label: '1 Std.' },
];

export default function SettingsScreen() {
  const { c } = usePalette();
  const s = useApp();
  // null = unverändert → gespeicherte Liste anzeigen
  const [draft, setDraft] = useState<string | null>(null);
  const customText = draft ?? s.customSymbols.join(', ');
  const access = hasFundamentalAccess();

  const saveCustom = () => {
    const list = customText
      .split(/[\s,;]+/)
      .map((x) => x.trim().toUpperCase())
      .filter(Boolean);
    s.setCustomSymbols([...new Set(list)]);
    setDraft(null);
    Alert.alert('Gespeichert', `${list.length} Symbole in der eigenen Screener-Liste.`);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        <Title sub="Einstellungen & Informationen">Mehr</Title>

        <SectionLabel>Darstellung</SectionLabel>
        <View style={styles.wrap}>
          {THEMES.map((t) => (
            <Chip key={t.key} label={t.label} active={s.themeMode === t.key} onPress={() => s.setThemeMode(t.key)} />
          ))}
        </View>

        <SectionLabel>Automatische Aktualisierung</SectionLabel>
        <View style={styles.wrap}>
          {INTERVALS.map((i) => (
            <Chip
              key={i.min}
              label={i.label}
              active={s.refreshMinutes === i.min}
              onPress={() => s.setRefreshMinutes(i.min)}
            />
          ))}
        </View>
        <Muted>
          Kurse werden beim Öffnen der App automatisch aktualisiert und – solange ein Bildschirm geöffnet ist – im gewählten
          Intervall. Zusätzlich kannst du jede Liste jederzeit nach unten ziehen.
        </Muted>

        <SectionLabel>Eigene Screener-Liste</SectionLabel>
        <Card>
          <Muted>Börsenkürzel durch Komma getrennt (Yahoo-Format, z. B. OMV.VI, SAP.DE, AAPL).</Muted>
          <TextInput
            value={customText}
            onChangeText={setDraft}
            multiline
            autoCapitalize="characters"
            autoCorrect={false}
            placeholder="OMV.VI, EBS.VI, SAP.DE …"
            placeholderTextColor={c.textMuted}
            style={[styles.input, { color: c.text, backgroundColor: c.cardAlt }]}
          />
          <Button label="Liste speichern" icon="save-outline" variant="secondary" onPress={saveCustom} style={{ marginTop: space.md }} />
        </Card>

        <SectionLabel>Datenquellen</SectionLabel>
        <Muted style={{ marginBottom: space.md }}>
          Je mehr Quellen aktiv sind, desto zuverlässiger die Bewertung: Die App bildet für jede Kennzahl den Median
          aller Quellen, sortiert Ausreißer aus und zeigt an, ob sich die Quellen einig sind. Die Schlüssel werden
          verschlüsselt auf dem Gerät gespeichert.
        </Muted>
        <Card style={{ marginBottom: space.md }}>
          <Text style={{ color: c.text, fontWeight: '800', fontSize: 16 }}>Yahoo Finance</Text>
          <Muted style={{ marginBottom: 4 }}>Hauptquelle für Kurse und Charts – immer aktiv, kein Schlüssel nötig</Muted>
          <Row
            label="Fundamentaldaten"
            value={access === true ? 'verbunden' : access === false ? 'eingeschränkt' : 'noch nicht geprüft'}
            color={access === true ? c.up : access === false ? c.warn : c.textMuted}
          />
          <Row label="Aktualität" value="tagesaktuell, je Börse bis zu 15 Min. verzögert" last />
          <Button
            label="Verbindung neu aufbauen"
            icon="refresh"
            variant="secondary"
            style={{ marginTop: space.md }}
            onPress={() => {
              resetSession();
              s.clearCache();
              s.clearRefData();
              Alert.alert('Zurückgesetzt', 'Die Kurse werden beim nächsten Öffnen einer Liste neu geladen.');
            }}
          />
        </Card>

        <KeyedSourceCard id="finnhub" />
        <KeyedSourceCard id="fmp" />

        <SectionLabel>So funktioniert der Value-Score</SectionLabel>
        <Card>
          <Muted style={{ fontSize: 14, lineHeight: 21 }}>
            Der Score (0–100) fasst sechs klassische Bewertungskennzahlen zusammen:{'\n'}
            • KGV (25 %) – günstig ab ca. 8, teuer ab 30{'\n'}
            • Graham-Zahl (20 %) – fairer Wert aus Gewinn und Buchwert{'\n'}
            • KBV (15 %) – günstig um 1, teuer ab 5{'\n'}
            • PEG (15 %) – KGV im Verhältnis zum erwarteten Wachstum{'\n'}
            • Abstand zum 52-Wochen-Hoch (15 %){'\n'}
            • Dividendenrendite (10 %){'\n\n'}
            Ab 65 Punkten gilt eine Aktie als „günstig“, unter 40 als „teuer“. Fehlende Kennzahlen werden ausgelassen. Sind
            mehrere Datenquellen aktiv, fließt für jede Kennzahl der Konsens (Median) aller Quellen ein. Der
            Score sagt nichts über die Qualität des Geschäftsmodells aus – prüfe daher immer auch Verschuldung, Margen und
            Wachstum in der Detailansicht.
          </Muted>
        </Card>

        <SectionLabel>Daten verwalten</SectionLabel>
        <Button
          label="Watchlist auf Standard zurücksetzen"
          variant="danger"
          icon="trash-outline"
          onPress={() =>
            Alert.alert('Watchlist zurücksetzen?', 'Deine Watchlist wird durch die Standardauswahl ersetzt.', [
              { text: 'Abbrechen', style: 'cancel' },
              {
                text: 'Zurücksetzen',
                style: 'destructive',
                onPress: () => useApp.setState({ watchlist: DEFAULT_WATCHLIST }),
              },
            ])
          }
        />

        <Muted style={{ marginTop: space.xl, textAlign: 'center' }}>
          Aktien-Radar 1.0{'\n'}Alle Angaben ohne Gewähr. Keine Anlageberatung.
        </Muted>
      </ScrollView>
    </SafeAreaView>
  );
}

function Row({ label, value, color, last }: { label: string; value: string; color?: string; last?: boolean }) {
  const { c } = usePalette();
  return (
    <View
      style={[
        styles.row,
        !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border },
      ]}>
      <Text style={{ color: c.text, fontWeight: '600' }}>{label}</Text>
      <Text style={{ color: color ?? c.textMuted, flexShrink: 1, textAlign: 'right', marginLeft: space.md }}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  input: {
    borderRadius: radius.md,
    padding: space.md,
    fontSize: 15,
    minHeight: 80,
    marginTop: space.md,
    textAlignVertical: 'top',
  },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10 },
});
