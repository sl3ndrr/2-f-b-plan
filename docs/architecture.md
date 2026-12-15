# Architektur

1. Vite lädt die JSON-Dateien über `scripts/data-loader.ts`, prüft ihre Schemas mit Ajv und stellt die Daten als virtuelles Modul bereit.
2. Die Domäne filtert den Modulbestand, bestimmt exklusive Auswahlen und berechnet Credit-Anteile. Sie kennt weder DOM noch Browserspeicher.
3. Der Store lädt Modus und Haken aus dem Browserspeicher. Er aktualisiert den Zustand und benachrichtigt seine Subscriber.
4. `src/main.ts` verbindet den Store mit den UI-Komponenten. Der Fortschritt wird einmal pro Änderung ermittelt und an Hero, Kacheln und Checkliste gereicht.
5. Die Modulliste hat eigene Render- und Aktualisierungspfade. Ein Haken in einem geteilten Modul wird an beiden Stellen aus demselben Zustand angezeigt.
6. Die Navigation wechselt per URL-Fragment zwischen Studienfortschritt und `#termine`. Semester und Termine liegen zusammen in `zfb2_schedule_v1`. Die Domäne berechnet Kalendertage aus lokalen Datumswerten und Zeitabstände aus Zeitstempeln. Die Anzeige aktualisiert sich zum Minutenwechsel und beim erneuten Anzeigen des Tabs.
7. JSON-Sicherungen der Version 1 können zusätzlich ein Feld `schedule` enthalten. Beim Import wird der gesamte Terminplan vor der Übernahme validiert. Fehlt das Feld, bleiben lokale Termine und Semestergrenzen erhalten.
8. Beim Umschalten zwischen voller und verkürzter Zeitachse bewegen sich Füllung, Heute-Markierung, Nachschreibebereich und Termine gemeinsam. Termine und Monatsnamen blenden an den Rändern ein und aus. Die Studienprognose blendet mit ihrem Platz in der Terminansicht ein und aus. Eine schnelle Umkehr setzt an der sichtbaren Zwischenposition an. Bei reduzierter Bewegung oder einem verborgenen Tab zeigt die Oberfläche direkt den Zielzustand.

`npm run check` prüft zusätzlich die Konsistenz zwischen den Dateien, die verbindlichen Plan-Summen und die Referenzwerte der Originalanwendung.
