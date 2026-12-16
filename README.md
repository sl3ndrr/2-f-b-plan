# Vincents Plan · Physik × Informatik

Interaktiver Fortschrittstracker für den Göttinger Zwei-Fächer-Bachelor mit Lehramtsoption. Die Anwendung zeigt Vincents 180-C-Plan oder alle erfassten Moduloptionen. Modulhaken, Termine und Semestergrenzen werden lokal im Browser gespeichert.

## Fortschritt prüfen und Module finden

Beim Öffnen und Neuladen ist **Vincents Plan** ausgewählt. Ein Wechsel zu **Alle Optionen** bleibt beim Blättern zwischen Studienfortschritt und Terminen erhalten.

Die Übersicht zählt pro Bereich höchstens die geforderten Credits. Sind 180 C erreicht, führen Hinweise auf offene Pflichtmodule oder ungeklärte Wahlgruppen direkt zur betroffenen Stelle. Erst wenn auch diese Anforderungen erfüllt sind, meldet die Übersicht **Checkliste erfüllt**.

**Vincents Plan** weist separat auf Credits außerhalb des Plans hin. Wählst du ein Modul, das eine ausgeblendete Alternative ersetzen würde, zeigt ein Dialog beide Modulcodes. Mehrfachwahlen aus früheren Speicherständen bleiben erhalten, bis du die Auswahl korrigierst.

Eine Fachkachel führt zur gefilterten Modulliste. **Alle Bereiche anzeigen** hebt den Fachfilter auf und lässt Suchbegriff und Statusfilter stehen. Auf kleineren Bildschirmen führt **Zur Modulliste** direkt zur Suche und den Filtern.

## Termine planen

1. **Termine** öffnen und über **Bearbeiten** den Semesterbeginn und das Semesterende festlegen. Beim ersten Start ist Oktober bis März oder April bis September vorausgewählt.
2. Unter **+ Neuer Termin** das Feld **Modul** öffnen. Nach Titel, Code oder Stichwort suchen und bei Bedarf den Fachbereich eingrenzen. Mit den Pfeiltasten und der Eingabetaste lässt sich ein Treffer auswählen. **Alle Optionen** erweitert die Auswahl für diesen Termin, ohne die Planansicht zu ändern. Ohne Modul ist ein eigener Titel erforderlich.
3. Die Art auswählen, etwa schriftliche oder mündliche Prüfung, Abgabe oder Präsentation. Datum und Uhrzeit eintragen, soweit bekannt. Für ein Modul sind mehrere Termine möglich.
4. Bei Bedarf **Alternativtermin** aufklappen und ein zweites Datum mit eigener optionaler Uhrzeit eintragen. Beide Zeitpunkte gehören zu einem Eintrag. Wenn beide feststehen, bestimmt der nächste noch ausstehende Zeitpunkt die Sortierung und den großen Countdown.
5. **Termin abhakbar** ist voreingestellt. Deaktiviere die Option für reine Informationstermine. Du kannst sie später beim Bearbeiten ändern. Einen erledigten Termin musst du dafür zuerst wieder öffnen.

Fehlt das Hauptdatum, steht der Eintrag unter **Datum offen**. Steht heute oder morgen ein Termin an, öffnet sich die Ansicht mit eingeklappter Gruppe. Kurzfristige Alternativen bleiben auch bei offenem Hauptdatum sichtbar. Du kannst die Gruppe bis zum nächsten Ansichtswechsel auf- oder zuklappen. Über **Datum eintragen** legst du den Termin später fest.

Der Countdown verwendet die lokale Zeit des Geräts. Ohne Uhrzeit zählt der Kalendertag bis Mitternacht. Über **Liste** und **Kacheln** wechselst du die Darstellung. Der Browser merkt sich die Auswahl.

Der Zeitstrahl zeigt heute und alle noch nicht abgehakten Haupt- und Alternativtermine ab Semesterbeginn. Liegt ein Datum nach dem Semesterende, reicht der farblich abgesetzte **Nachschreibezeitraum** bis zum letzten solchen Datum. Mit **Vergangene Zeit ausblenden** beginnt die Achse kurz vor heute und zeigt nur heutige und spätere Termine. Der Browser merkt sich die Auswahl. Terminliste und Semesterfortschritt bleiben unverändert. Ein Klick auf eine Markierung führt zum Eintrag oder öffnet eine Gruppe.

Über die Terminzeile oder Kachel lässt sich der Eintrag bearbeiten oder löschen. Ein Haken verschiebt Haupt- und Alternativtermin zusammen nach **Erledigt**. Der Fokus bleibt beim nächsten sichtbaren Eintrag, sofern vorhanden. Der Studienfortschritt bleibt davon unabhängig. Vergangene Termine lassen sich unter **Vergangen** aufklappen.

Mit **Studienprognose anzeigen** lässt sich in der Terminansicht ein möglicher Studienfortschritt einblenden. Die Prognose nimmt jedes Modul mit verknüpftem Termin im gewählten Modus einmal als bestanden an. Terminart, Datum, Alternativdatum und Erledigungsstatus spielen dabei keine Rolle. Bei exklusiven Wahlgruppen hat die tatsächlich abgehakte Auswahl Vorrang. Die Prognose ändert keine Haken und ist nach dem Neuladen wieder ausgeblendet.

## Farben und Animationen

Über die Palette neben **Daten** kannst du eine der acht Akzentfarben ausprobieren oder eine eigene Farbe wählen. **Übernehmen** speichert sie im Browser. **Abbrechen** stellt die bisherige Farbe wieder her. Die Helligkeit passt sich dem Hell- und Dunkelmodus an.

Mit dem letzten benötigten Haken startet die Abschlussfeier. Mit **Esc** oder **Zurück zum Plan** kannst du sie beenden und über **Noch einmal feiern** in der Übersicht erneut starten. Bei reduzierter Bewegung bestätigt eine kurze Meldung den Abschluss.

## Lokal starten

Für die lokale Entwicklung empfiehlt sich die [aktuelle LTS-Version von Node.js](https://nodejs.org/de/download). Der GitHub-Workflow prüft sowohl die neueste verfügbare LTS-Version (`lts/*`) als auch die Mindestversion 22.13.0. Die Node-Typen bleiben auf der 22er-Reihe.

Der LTS-Lauf verwendet npm 12. Unter Node.js 22.13.0 bleibt das mitgelieferte npm nutzbar.

`npm run typecheck` nutzt den nativen TypeScript-7-Compiler. ESLint verwendet die JavaScript-API von TypeScript 6 über das [Kompatibilitätspaket von Microsoft](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/#running-side-by-side-with-typescript-60).

Die folgenden Befehle installieren die Abhängigkeiten, starten den Entwicklungsserver und prüfen das Projekt. Für die Prüfung kannst du ein zweites Terminal verwenden.

```sh
npm ci
npm run dev
npm run check
```

Der Entwicklungsserver meldet die Adresse. `npm run build` erzeugt die Pages-Version in `dist/`. Mit `npm run build:single` entsteht `dist-single/index.html`, die sich direkt und offline öffnen lässt. Browser behandeln lokal geöffnete Dateien und die Pages-Adresse als separate Speicherbereiche.

## GitHub Pages

In den Repository-Einstellungen unter **Pages → Build and deployment → Source** einmalig **GitHub Actions** auswählen. Der Workflow prüft Branches und Pull Requests. Auf `main` veröffentlicht er nach erfolgreicher Prüfung den Build unter [sl3ndrr.github.io/2-f-b-plan/](https://sl3ndrr.github.io/2-f-b-plan/). Die Offline-Datei steht im Workflow als Download bereit.

## Daten pflegen

Module, Kategorien, Gruppen, Plan-Auswahl und Quellenhinweis liegen in `data/`. [Datenmodell](docs/data-model.md) und [Rezepte](docs/recipes.md) erläutern die Felder. Die [Architektur](docs/architecture.md) zeigt den Weg von den JSON-Dateien zur Anzeige. Bei fachlichen Unklarheiten siehe [offene Fragen](docs/open-questions.md).

## Browserprüfung und Screenshots

```sh
npm run build
npm run build:single
npx playwright install --only-shell chromium
npm run screenshots
```

Das Skript erzeugt je eine helle und dunkle Ansicht für 390×844, 768×1024, 1280×800, 1920×1080, 2560×1440, 3440×1440 und 3840×2160 sowie die Listen- und Kachelansichten des Terminplans mit Beispieldaten für Desktop und Mobilgeräte in `docs/screenshots/`. Es prüft unter anderem die Tastaturbedienung, Konflikte bei der Modulwahl, Speicherfehler, eine Liste mit 80 Terminen und den Start der Einzeldatei ohne Netz. Der CI-Lauf stellt die Screenshots als ZIP bereit.

## Fortschritt sichern oder zurücksetzen

Unter **Daten** lädt **Sichern** eine JSON-Datei mit Haken, Semester und Terminen herunter. **Laden** ersetzt diese Daten nach Bestätigung. Ältere Sicherungen ohne Terminplan ersetzen nur die Haken. Unbekannte Modul-IDs der Haken werden verworfen und gemeldet. **Fortschritt kopieren** übernimmt Gruppenstände und offene Pflichtmodule in die Zwischenablage. Die Druckansicht zeigt je nach Ansicht den Fortschrittsbericht oder die anstehenden Termine.

Kann der Browser die Haken nicht speichern, bleibt in beiden Ansichten ein Hinweis sichtbar. Mit **Jetzt sichern** kannst du vor dem Schließen eine Sicherungsdatei herunterladen. Der Hinweis verschwindet, sobald der Browser die Haken wieder speichern konnte.

**Plan abhaken** ersetzt nach Bestätigung die bisherige Auswahl durch alle Planmodule. **Zurücksetzen** löscht nach Bestätigung ausschließlich die Modulhaken. Semester, Termine, Modus und Theme bleiben gespeichert.

## Contributors

- [GPT Codex (OpenAI)](https://github.com/codex) – Repository-Umbau, Weiterentwicklung der Oberfläche, Tests und Dokumentation.
