# 📈 Aktien-Radar

Eine App für **iOS und Android**, mit der du Aktienkurse beobachtest und mit eigenen Filtern **günstige, unterbewertete Aktien** findest. Gebaut mit Expo (React Native): eine Codebasis für beide Systeme.

| Watchlist | Screener | Filter | Detailansicht |
|---|---|---|---|
| ![Watchlist](docs/screenshots/1-watchlist.png) | ![Screener](docs/screenshots/2-screener.png) | ![Filter](docs/screenshots/3-filter.png) | ![Detail](docs/screenshots/4-detail.png) |

*(Die Screenshots zeigen Testdaten.)*

## Funktionen

**Watchlist**
- Kurs, Tagesänderung, Value-Score und Position in der 52-Wochen-Spanne auf einen Blick
- Übersicht: durchschnittliche Tagesänderung, Gewinner/Verlierer, Anzahl günstiger Aktien
- Sortieren nach eigener Reihenfolge, Tagesänderung oder Score; Bearbeiten-Modus zum Umordnen und Entfernen

**Screener – unterbewertete Aktien finden**
- Märkte: Österreich (Wiener Börse), Deutschland (DAX), Europa (Euro Stoxx), Schweiz (SMI), USA (Dow Jones, Tech/Nasdaq), deine Watchlist oder eine eigene Liste
- Fertige Strategien: *Value klassisch*, *Dividenden-Perlen*, *Gefallene Qualität*, *Wachstum zum fairen Preis*, *Top Value-Score*
- Eigene Filter mit leicht verständlichen Erklärungen:
  KGV, erwartetes KGV, KBV, PEG, Potenzial zur Graham-Zahl, Dividendenrendite, Börsenwert, Abstand zum 52-Wochen-Hoch, Value-Score, „nur profitabel“ und „über 200-Tage-Linie“
- Eigene Filter als Strategie speichern (lange drücken zum Löschen)
- Ergebnisse sortierbar nach Score, KGV, Dividende, Abstand zum Hoch oder Tagesänderung

**Detailansicht**
- Interaktiver Chart (1 Tag bis 5 Jahre), mit dem Finger über den Chart fahren zeigt den Kurs an dieser Stelle
- Value-Score mit Aufschlüsselung je Kennzahl
- Kennzahlen, Graham-Zahl, 200-Tage-Linie, 52-Wochen-Spanne
- Analysten-Kursziel und -Empfehlung, Qualitätskennzahlen (Eigenkapitalrendite, Marge, Wachstum, Verschuldung, Beta)
- Unternehmensbeschreibung

**Weiteres**
- Suche nach Name, Kürzel oder ISIN
- Heller und dunkler Modus (automatisch oder fest)
- Automatische Aktualisierung (beim Öffnen und im wählbaren Intervall) sowie Pull-to-Refresh
- Alle Einstellungen, Listen und zuletzt geladene Kurse bleiben auf dem Gerät gespeichert

## Der Value-Score (0–100)

| Kennzahl | Gewicht | 100 % günstig bei | 0 % (teuer) bei |
|---|---|---|---|
| KGV | 25 % | ≤ 8 | ≥ 30 (oder Verlust) |
| Graham-Zahl √(22,5 × EPS × Buchwert/Aktie) | 20 % | Kurs 30 % darunter | Kurs 50 % darüber |
| KBV | 15 % | ≤ 1 | ≥ 5 |
| PEG (KGV ÷ erwartetes Gewinnwachstum) | 15 % | ≤ 0,8 | ≥ 2,5 |
| Abstand zum 52-Wochen-Hoch | 15 % | ≥ 40 % darunter | am Hoch |
| Dividendenrendite | 10 % | ≥ 5 % | 0 % |

Ab 65 Punkten gilt eine Aktie als **günstig**, unter 40 als **teuer**. Fehlende Kennzahlen werden ausgelassen und die Gewichte neu verteilt. Der Score bewertet nur den Preis, nicht die Qualität des Unternehmens.

## Datenquelle und Aktualität

Die Kurse kommen von **Yahoo Finance**. Es ist kein API-Schlüssel und kein Konto nötig.
- Die Kurse sind tagesaktuell, je nach Börse bis zu 15 Minuten verzögert.
- Kurse und Charts kommen über einen frei zugänglichen Endpunkt.
- Fundamentaldaten (KGV, KBV, Dividende …) brauchen ein Sitzungs-Cookie. Die App holt es automatisch und bestätigt in der EU auch den Zustimmungsdialog von Yahoo. Klappt das einmal nicht, zeigt die App weiterhin die Kurse an und weist mit einem Hinweis darauf hin, dass Fundamentaldaten fehlen. Unter *Mehr → Verbindung neu aufbauen* kannst du es erneut versuchen.
- Yahoo Finance ist eine inoffizielle Schnittstelle. Yahoo kann sie ohne Vorankündigung ändern. Die Datenanbindung steckt daher gebündelt in `src/api/yahoo.ts` und lässt sich bei Bedarf gegen einen anderen Anbieter tauschen.

### Zusätzliche Quellen und Konsens

Für eine möglichst verlässliche Bewertung kann die App zwei weitere Anbieter abfragen. Für beide brauchst du einen kostenlosen API-Schlüssel, den du unter *Mehr → Datenquellen* einträgst. Die App prüft den Schlüssel und speichert ihn verschlüsselt im sicheren Speicher des Geräts (Keychain bzw. Keystore).

| Quelle | Gratis-Kontingent | Liefert |
|---|---|---|
| Yahoo Finance | ohne Schlüssel | Kurse, Charts, Kennzahlen |
| Finnhub | ca. 60 Abfragen/Minute | Kurs und Kennzahlen, stark bei US-Aktien |
| Financial Modeling Prep | 250 Abfragen/Tag (≈ 120 Aktien) | Bilanzkennzahlen (KGV, KBV, Dividende, Buchwert) |

So bildet die App den Konsens:
- Für jede Kennzahl (KGV, KBV, Dividende, Gewinn und Buchwert je Aktie, 52-Wochen-Hoch/-Tief, Börsenwert) nimmt die App den **Median** aller verfügbaren Quellen.
- Liegen mindestens drei Werte vor, verwirft sie **Ausreißer**, die mehr als 50 % vom Median abweichen.
- Die **Einigkeit** wird bewertet: hoch bei höchstens 5 % Abweichung, mittel bei höchstens 20 %, sonst niedrig.
- Value-Score, Filter und Screener rechnen mit den Konsenswerten. Der angezeigte Kurs bleibt der aktuelle Yahoo-Kurs.
- Die Detailansicht zeigt unter *Datenqualität & Quellen* alle Einzelwerte nebeneinander.

Die Abfragen laufen gedrosselt im Hintergrund, damit die Gratis-Kontingente reichen:
- Ergebnisse gelten 12 Stunden.
- Hat eine Quelle ein Symbol nicht im Angebot, merkt sich die App das 7 Tage lang.
- Ist ein Kontingent erschöpft, pausiert die App diese Quelle automatisch.

Die Gratis-Tarife decken vor allem US-Aktien vollständig ab. Bei europäischen Werten liefert oft nur Yahoo Daten.

### Weiterführende Analysen

Die Detailansicht verlinkt jede Aktie zu **TradingView** (technische Analyse), **Morningstar** (Fair Value, Sterne-Rating) und **Aktienfinder** (Dividendenhistorie). Die Seiten öffnen sich im integrierten Browser. Bei Morningstar und Aktienfinder führt der Link über eine Suche direkt zur passenden Seite, weil diese Seiten keine einheitlichen Adressen nach Börsenkürzel haben.

## App starten (zum Ausprobieren)

Voraussetzung: [Node.js](https://nodejs.org) (Version 20 oder neuer) auf dem Computer und die App **Expo Go** auf dem Smartphone ([iOS](https://apps.apple.com/app/expo-go/id982107779) / [Android](https://play.google.com/store/apps/details?id=host.exp.exponent)).

```bash
npm install
npx expo start
```

Danach den angezeigten QR-Code scannen: unter iOS mit der Kamera-App, unter Android direkt in Expo Go. Die App läuft dann sofort auf dem Smartphone.

> Hinweis: Die Web-Version (`npx expo start --web`) startet zwar, bekommt aber wegen der Browser-Sicherheitsregeln (CORS) keine Kursdaten von Yahoo. Nutze die App daher auf iOS oder Android.

## Dauerhaft installieren / veröffentlichen

Die Builds laufen in der Cloud über [EAS Build](https://docs.expo.dev/build/introduction/). Xcode oder Android Studio sind dafür nicht nötig.

```bash
npx eas-cli@latest login
npx eas-cli@latest build --profile preview --platform android   # APK zum direkten Installieren
npx eas-cli@latest build --profile production --platform ios    # für App Store / TestFlight
```

- **Android:** Die APK aus dem Preview-Build lässt sich direkt auf dem Gerät installieren.
- **iOS:** Für eine dauerhafte Installation (TestFlight oder App Store) brauchst du ein Apple-Developer-Konto.

## Entwicklung

```bash
npm run typecheck   # TypeScript-Prüfung
npx expo lint       # Lint
npm test            # Unit-Tests (Bewertungslogik, Filter, Datenaufbereitung)
```

Projektstruktur:

```
src/
  app/                 Bildschirme (Expo Router)
    (tabs)/            Watchlist, Screener, Suche, Mehr
    stock/[symbol].tsx Detailansicht
    filters.tsx        Filter-Editor
  api/                 Datenanbindung (Yahoo Finance)
  lib/valuation.ts     Value-Score, Graham-Zahl, Filterlogik
  data/universes.ts    Aktienlisten der Märkte
  store/               App-Zustand (dauerhaft gespeichert)
  components/          UI-Bausteine (Chart, Aktienzeile, Karten …)
tests/                 Unit-Tests
```

Die Datei `Basic` enthält den früheren Streamlit-Prototyp („Compounder Engine“). Sie bleibt als Referenz erhalten.

## Haftungsausschluss

Die App dient ausschließlich der Information und ist **keine Anlageberatung**. Alle Angaben ohne Gewähr. Kennzahlen und Scores ersetzen keine eigene Analyse.
