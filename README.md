# Vincents Plan · Physik × Informatik

Interaktiver Fortschrittstracker für den Göttinger Zwei-Fächer-Bachelor mit Lehramtsoption. Die Anwendung zeigt Vincents 180-C-Plan oder alle erfassten Moduloptionen. Modulhaken, Termine und Semestergrenzen werden lokal im Browser gespeichert.

## Termine planen

1. **Termine** öffnen und über **Bearbeiten** den Semesterbeginn und das Semesterende festlegen. Beim ersten Start ist Oktober bis März oder April bis September vorausgewählt.
2. Unter **+ Neuer Termin** ein offenes Modul aus dem aktuellen Plan wählen. **Alle Optionen** erweitert die Auswahl. Ohne Modul ist ein eigener Titel erforderlich.
3. Die Art auswählen, etwa schriftliche oder mündliche Prüfung, Abgabe oder Präsentation. Datum und Uhrzeit eintragen, soweit bekannt. Für ein Modul sind mehrere Termine möglich.
4. Bei Bedarf **Alternativtermin** aufklappen und ein zweites Datum mit eigener optionaler Uhrzeit eintragen. Beide Zeitpunkte gehören zu einem Eintrag. Wenn beide feststehen, bestimmt der nächste noch ausstehende Zeitpunkt die Sortierung und den großen Countdown.
5. **Termin abhakbar** ist voreingestellt. Deaktiviere die Option für reine Informationstermine. Du kannst sie später beim Bearbeiten ändern. Einen erledigten Termin musst du dafür zuerst wieder öffnen.

Fehlt das Hauptdatum, steht der Eintrag unter **Datum offen** über den anstehenden Terminen. Über **Datum eintragen** kannst du den Termin später festlegen. Danach erscheint er automatisch in der passenden zeitlichen Gruppe. Ein bekanntes Alternativdatum bleibt auch bei offenem Hauptdatum auf dem Zeitstrahl sichtbar.

Der Countdown verwendet die lokale Zeit des Geräts. Ohne Uhrzeit zählt der Kalendertag bis Mitternacht. Über **Liste** und **Kacheln** wechselst du die Darstellung. Der Browser merkt sich die Auswahl.

Der Zeitstrahl zeigt heute und alle noch nicht abgehakten Haupt- und Alternativtermine ab Semesterbeginn. Liegt ein Datum nach dem Semesterende, reicht der farblich abgesetzte **Nachschreibezeitraum** bis zum letzten solchen Datum. Der Semesterfortschritt bezieht sich weiterhin auf die eingestellten Grenzen. Ein Klick auf eine Markierung führt zum Eintrag oder öffnet eine Gruppe.

Über die Terminzeile oder Kachel lässt sich der Eintrag bearbeiten oder löschen. Ein Haken verschiebt den ganzen Eintrag nach **Erledigt**. Der Studienfortschritt bleibt davon unabhängig. Vergangene Termine lassen sich unter **Vergangen** aufklappen.

## Lokal starten

Für die lokale Entwicklung empfiehlt sich die [aktuelle LTS-Version von Node.js](https://nodejs.org/de/download). Der GitHub-Workflow wählt bei jedem Lauf die neueste verfügbare LTS-Version (`lts/*`). Die Mindestversion des Projekts bleibt 22.13.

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

Animationen laufen mit normaler Geschwindigkeit. Bei systemweit reduzierter Bewegung sind sie deaktiviert.

## Browserprüfung und Screenshots

```sh
npm run build
npm run build:single
npx playwright install --only-shell chromium
npm run screenshots
```

Das Skript erzeugt je eine helle und dunkle Ansicht für 390×844, 1280×800, 1920×1080, 2560×1440, 3440×1440 und 3840×2160 sowie die Listen- und Kachelansichten des Terminplans mit Beispieldaten für Desktop und Mobilgeräte in `docs/screenshots/`. Es prüft außerdem horizontales Überlaufen, Spaltenpositionen, Terminfunktionen und den Start der Einzeldatei ohne Netz. Der CI-Lauf stellt die Screenshots als ZIP bereit.

## Fortschritt sichern oder zurücksetzen

Unter **Daten** lädt **Sichern** eine JSON-Datei mit Haken, Semester und Terminen herunter. **Laden** ersetzt diese Daten nach Bestätigung. Ältere Sicherungen ohne Terminplan ersetzen nur die Haken. Unbekannte Modul-IDs der Haken werden verworfen und gemeldet. **Fortschritt kopieren** übernimmt Gruppenstände und offene Pflichtmodule in die Zwischenablage. Die Druckansicht zeigt je nach Ansicht den Fortschrittsbericht oder die anstehenden Termine.

**Zurücksetzen** löscht nach Bestätigung ausschließlich die Modulhaken. Semester, Termine, Modus und Theme bleiben gespeichert.

## Contributors

- [GPT Codex (OpenAI)](https://github.com/codex) – Repository-Umbau, Weiterentwicklung der Oberfläche, Tests und Dokumentation.
