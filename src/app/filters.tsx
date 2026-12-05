import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Button, Card, Muted, SectionLabel } from '@/components/ui';
import { radius, space, tabular, usePalette } from '@/constants/theme';
import { fmtNumber } from '@/lib/format';
import { EMPTY_CRITERIA, type FilterCriteria } from '@/lib/valuation';
import { useApp } from '@/store/app-store';

type NumKey = Exclude<keyof FilterCriteria, 'profitableOnly' | 'aboveSma200'>;

interface NumField {
  key: NumKey;
  label: string;
  help: string;
  unit?: string;
  step: number;
  min: number;
  max: number;
  default: number;
  digits: number;
  prefix: '≤' | '≥';
}

const GROUPS: { title: string; fields: NumField[] }[] = [
  {
    title: 'Bewertung',
    fields: [
      { key: 'peMax', label: 'KGV (Kurs-Gewinn-Verhältnis)', help: 'Wie viele Jahresgewinne kostet die Aktie? Unter 15 gilt oft als günstig.', step: 1, min: 1, max: 100, default: 15, digits: 0, prefix: '≤' },
      { key: 'forwardPeMax', label: 'Erwartetes KGV', help: 'KGV auf Basis der erwarteten Gewinne der nächsten 12 Monate.', step: 1, min: 1, max: 100, default: 15, digits: 0, prefix: '≤' },
      { key: 'pbMax', label: 'KBV (Kurs-Buchwert-Verhältnis)', help: 'Unter 1 = Aktie kostet weniger als ihr bilanzielles Eigenkapital.', step: 0.1, min: 0.1, max: 20, default: 1.5, digits: 1, prefix: '≤' },
      { key: 'pegMax', label: 'PEG-Ratio', help: 'KGV im Verhältnis zum erwarteten Gewinnwachstum. Unter 1 = Wachstum günstig bezahlt.', step: 0.1, min: 0.1, max: 5, default: 1, digits: 1, prefix: '≤' },
      { key: 'grahamUpsideMin', label: 'Potenzial zur Graham-Zahl', unit: '%', help: 'Fairer Wert nach Benjamin Graham (√ 22,5 × Gewinn × Buchwert). Positiv = Kurs liegt darunter.', step: 5, min: -50, max: 200, default: 0, digits: 0, prefix: '≥' },
    ],
  },
  {
    title: 'Dividende & Größe',
    fields: [
      { key: 'dividendMin', label: 'Dividendenrendite', unit: '%', help: 'Jährliche Ausschüttung im Verhältnis zum Kurs.', step: 0.5, min: 0, max: 15, default: 3, digits: 1, prefix: '≥' },
      { key: 'marketCapMinBn', label: 'Börsenwert', unit: 'Mrd.', help: 'Mindestgröße des Unternehmens (in Handelswährung). Filtert Nebenwerte aus.', step: 1, min: 0, max: 1000, default: 5, digits: 0, prefix: '≥' },
    ],
  },
  {
    title: 'Kursverlauf & Gesamtbewertung',
    fields: [
      { key: 'belowHighMin', label: 'Abstand zum 52-Wochen-Hoch', unit: '%', help: 'Wie weit ist die Aktie mindestens vom Jahreshoch gefallen?', step: 5, min: 0, max: 90, default: 20, digits: 0, prefix: '≥' },
      { key: 'scoreMin', label: 'Value-Score', help: 'Gesamtnote 0–100 aus KGV, KBV, Graham-Zahl, PEG, Dividende und Abstand zum Hoch.', step: 5, min: 0, max: 100, default: 60, digits: 0, prefix: '≥' },
    ],
  },
];

export default function FiltersScreen() {
  const { c } = usePalette();
  const stored = useApp((s) => s.criteria);
  const setCriteria = useApp((s) => s.setCriteria);
  const savePreset = useApp((s) => s.savePreset);
  const [draft, setDraft] = useState<FilterCriteria>(stored);
  const [name, setName] = useState('');

  const update = (patch: Partial<FilterCriteria>) => setDraft((d) => ({ ...d, ...patch }));

  const apply = () => {
    setCriteria(draft);
    router.back();
  };

  const save = () => {
    setCriteria(draft);
    savePreset(name || 'Eigener Filter');
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    router.back();
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        <Muted>
          Aktiviere die gewünschten Kriterien und lege die Grenzwerte fest. Eine Aktie erscheint nur, wenn sie alle aktiven
          Kriterien erfüllt.
        </Muted>

        {GROUPS.map((g) => (
          <View key={g.title}>
            <SectionLabel>{g.title}</SectionLabel>
            <Card style={{ paddingVertical: space.xs }}>
              {g.fields.map((f, i) => (
                <NumberRow
                  key={f.key}
                  field={f}
                  value={draft[f.key]}
                  last={i === g.fields.length - 1}
                  onChange={(v) => update({ [f.key]: v } as Partial<FilterCriteria>)}
                />
              ))}
            </Card>
          </View>
        ))}

        <SectionLabel>Qualität & Trend</SectionLabel>
        <Card style={{ paddingVertical: space.xs }}>
          <ToggleRow
            label="Nur profitable Unternehmen"
            help="Gewinn je Aktie (12 Monate) größer als null."
            value={draft.profitableOnly}
            onChange={(v) => update({ profitableOnly: v })}
          />
          <ToggleRow
            label="Kurs über 200-Tage-Linie"
            help="Langfristiger Aufwärtstrend intakt – vermeidet „fallende Messer“."
            value={draft.aboveSma200}
            onChange={(v) => update({ aboveSma200: v })}
            last
          />
        </Card>

        <View style={{ marginTop: space.xl, gap: space.sm }}>
          <Button label="Filter anwenden" icon="checkmark" onPress={apply} />
          <Button label="Alle Kriterien zurücksetzen" variant="secondary" icon="refresh" onPress={() => setDraft(EMPTY_CRITERIA)} />
        </View>

        <SectionLabel>Als eigene Strategie speichern</SectionLabel>
        <Card>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="Name, z. B. „Meine Dividendenstrategie“"
            placeholderTextColor={c.textMuted}
            style={[styles.input, { color: c.text, backgroundColor: c.cardAlt }]}
            returnKeyType="done"
          />
          <Button label="Speichern & anwenden" icon="bookmark-outline" variant="secondary" onPress={save} style={{ marginTop: space.md }} />
          <Muted style={{ marginTop: space.sm }}>Gespeicherte Strategien erscheinen im Screener. Lange drücken zum Löschen.</Muted>
        </Card>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function NumberRow({
  field: f,
  value,
  onChange,
  last,
}: {
  field: NumField;
  value: number | null;
  onChange: (v: number | null) => void;
  last?: boolean;
}) {
  const { c } = usePalette();
  const enabled = value !== null;
  const stepBy = (dir: number) => {
    const next = Math.round(((value ?? f.default) + dir * f.step) * 100) / 100;
    onChange(Math.max(f.min, Math.min(f.max, next)));
    Haptics.selectionAsync().catch(() => {});
  };

  return (
    <View style={[styles.row, !last && { borderBottomColor: c.border, borderBottomWidth: StyleSheet.hairlineWidth }]}>
      <View style={styles.rowHead}>
        <View style={{ flex: 1, paddingRight: space.md }}>
          <Text style={{ color: c.text, fontWeight: '600', fontSize: 15 }}>{f.label}</Text>
          <Muted style={{ fontSize: 12, marginTop: 2 }}>{f.help}</Muted>
        </View>
        <Switch
          value={enabled}
          onValueChange={(on) => onChange(on ? f.default : null)}
          trackColor={{ true: c.accent, false: c.cardAlt }}
          thumbColor="#FFFFFF"
        />
      </View>
      {enabled ? (
        <View style={styles.stepper}>
          <StepBtn icon="remove" onPress={() => stepBy(-1)} />
          <Text style={[{ color: c.text, fontSize: 20, fontWeight: '800', minWidth: 110, textAlign: 'center' }, tabular]}>
            {f.prefix} {fmtNumber(value, f.digits)}
            {f.unit ? ` ${f.unit}` : ''}
          </Text>
          <StepBtn icon="add" onPress={() => stepBy(1)} />
        </View>
      ) : null}
    </View>
  );
}

function StepBtn({ icon, onPress }: { icon: 'add' | 'remove'; onPress: () => void }) {
  const { c } = usePalette();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={icon === 'add' ? 'Erhöhen' : 'Verringern'}
      style={({ pressed }) => [styles.stepBtn, { backgroundColor: c.accentSoft, opacity: pressed ? 0.6 : 1 }]}>
      <Ionicons name={icon} size={22} color={c.accent} />
    </Pressable>
  );
}

function ToggleRow({
  label,
  help,
  value,
  onChange,
  last,
}: {
  label: string;
  help: string;
  value: boolean;
  onChange: (v: boolean) => void;
  last?: boolean;
}) {
  const { c } = usePalette();
  return (
    <View style={[styles.row, !last && { borderBottomColor: c.border, borderBottomWidth: StyleSheet.hairlineWidth }]}>
      <View style={styles.rowHead}>
        <View style={{ flex: 1, paddingRight: space.md }}>
          <Text style={{ color: c.text, fontWeight: '600', fontSize: 15 }}>{label}</Text>
          <Muted style={{ fontSize: 12, marginTop: 2 }}>{help}</Muted>
        </View>
        <Switch value={value} onValueChange={onChange} trackColor={{ true: c.accent, false: c.cardAlt }}
          thumbColor="#FFFFFF" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { paddingVertical: space.md },
  rowHead: { flexDirection: 'row', alignItems: 'center' },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: space.md, gap: space.md },
  stepBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  input: { borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: 12, fontSize: 15 },
});
