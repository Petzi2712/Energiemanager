# Version 0.9 · Geführte Erstaufnahme

## Vom ersten Gespräch zum Bericht

1. **Unternehmen.** In der Systemadministration unter „Kunden“ auf „+ Kunde anlegen“ klicken. Nummer und Name bestätigen. Wer nur Stammdaten erfassen möchte, wählt vor der Bestätigung „Kompakte Stammdatenanlage“. In beiden Fällen bleibt der neue Kunde für Kundenkonten gesperrt. Die Umstellung von 0.8 vergibt Bestandszugang ohne erfundenen Abschluss. Beim Öffnen des Kunden kann eine zugeordnete Systemadministration die Aufnahme fortsetzen. Ziel, Betreuer und Datum festhalten.
2. **Standorte und Gebäude.** Standort mit Zeitzone übernehmen. Gebäude dem richtigen Standort zuordnen. Eine unbekannte Fläche bleibt leer. Über „Kopieren“ lassen sich bestehende Gebäude oder Verbraucher samt ausgewählten Untereinträgen unter neuen IDs übernehmen. Messstellen und Fotos werden getrennt erfasst.
3. **Versorgung.** Standort wählen, Dokument hochladen und als Quelle auswählen. Eine Belegmenge wird auch bei identischem Medium nie auf Messwerte addiert. „Korrigieren“ legt beim Speichern eine neue Revision an. Referenzierte Quelldokumente bleiben geschützt.
4. **Messstellen.** Ort, Messkonzept, Gerät und erste Ablesung prüfen. Kein übergeordneter Zähler bedeutet Hauptzähler. Faktor 1 nur bei bestätigter Direktmessung verwenden. Bei unbekanntem Einbau den tatsächlichen Erfassungsbeginn und die unbekannte Historie angeben. Unklare Faktoren bleiben im Entwurf. Nach Übernahme stehen Foto, weitere Ablesung und Stapelimport bereit. Ein Stand allein belegt keinen Verbrauch.
5. **Verbraucher.** Vorlage wählen oder Anlagenart frei eingeben. Die Vorschau multipliziert Stückzahl, Watt je Stück, Jahresstunden und Lastfaktor und teilt durch 1.000. Ein Jahresansatz hat Vorrang. Unbekannte Stunden ohne Jahresansatz im Entwurf lassen. Die Vorlage setzt keine Verbrauchswerte.
6. **Zuständigkeiten.** Ableseverantwortung und Folgetermin vereinbaren. Für jeden aktiven Kundenbenutzer und Leser die Standortfreigaben ausdrücklich speichern, auch bei Zugriff auf alle Standorte. Kontaktdaten erzeugen kein Konto. Die Einrichtung des bestehenden Mailpit-Erinnerungsplans ist optional.
7. **Prüfung.** Pflichtangaben über die Prüfliste ergänzen. Fachliche Aufgaben entstehen aus dem aktuellen Bestand und verschwinden nach Behebung. Interne Aufgaben mit Zuständigkeit und optionalem Termin hinzufügen, filtern und abhaken. Diese Einträge gehören nicht in das öffentliche Übergabeprotokoll.
8. **Übergabe.** Umfang, Empfänger und Rechte prüfen, Übergabe dokumentieren und den gespeicherten Stand bestätigen. Freigabe und PDF-Archivierung laufen in einer Transaktion. Das Archiv enthält PDF und eingefrorene JSON-Daten. Änderungen können eine erneute Prüfung erforderlich machen. Frühere Versionen bleiben erhalten. Die Freigabe verschickt keine Einladung. Für jeden neuen Zugang den Aktivierungslink einzeln anfordern und im lokalen Mailpit prüfen. Der Link gilt 30 Minuten und kann einmal verwendet werden.

**Speichern.** Nach Bestätigung der Kundenidentität speichert der Assistent die Interviewfelder zeitversetzt auf dem Server. „Gespeichert“ abwarten. Die Übernahme eines Objekts, Datei-Uploads und die eingebetteten Fachformulare haben eigene Speicheraktionen. Pro Objektart ist jeweils ein aktueller Eingabeentwurf vorgesehen. „Speichern und weiter“ legt kein ungeprüftes Gerät an. Bei parallelen Änderungen den eigenen Text sichern und die Aufnahme neu öffnen. „Später fortsetzen“ speichert und schließt. „Unterbrechen“ erlaubt einen Pausengrund.

**Autovervollständigung.** Die Einstellung gilt für diesen Browser und bleibt beim nächsten Aufruf erhalten. Der Schalter steuert die Vorschläge des Interviews und den HTML-Hinweis an den Browser. Vorschläge kommen aus lokalen Vorlagen und dem aktuellen Kunden. Es gibt keinen externen Adressdienst. Browser und Passwortmanager können eigene Vorschläge unabhängig davon anzeigen.

## Betreuter lokaler Pilot

Demo und Pilot in getrennten Arbeitsverzeichnissen betreiben. Vor Echtdaten die Verantwortlichen, erlaubte Daten, Löschfristen, Zugriffsrechte, Backupziel und Wiederherstellung schriftlich vereinbaren. Die technische Freigabe eines Kunden ersetzt keine Betriebsabnahme. Keine Ports ins Kundennetz weiterleiten. Mailpit enthält aktive Links und muss dem Betreiber vorbehalten bleiben.

In einem neuen Projektordner eine eigene, zugriffsgeschützte `.env` anlegen. Die Leerfelder vor dem Erststart befüllen. Für PostgreSQL ein zufälliges Kennwort von mindestens 20 Zeichen und für den Administrator eine eigene Passphrase mit Groß- und Kleinbuchstaben ab 12 Zeichen verwenden. Für Verbindungszeichenfolgen geeignete Werte wählen, zum Beispiel zufällige Hex-Zeichen für die Datenbank.

```dotenv
COMPOSE_PROJECT_NAME=sysdatiq-pilot
APP_PROFILE=Pilot
ASPNETCORE_ENVIRONMENT=Pilot
SEED_DEMO=false
APP_PORT=18080
MAIL_PORT=18025
APP_BASE_URL=http://localhost:18080
POSTGRES_DB=pilot
POSTGRES_USER=pilotbetrieb
POSTGRES_PASSWORD=
INITIAL_ADMIN_EMAIL=
INITIAL_ADMIN_PASSWORD=
REMINDERS_WORKER_ENABLED=false
```

Mit `docker compose up --build -d --wait` starten. Unter http://localhost:18080 die Kennzeichnung „Betreuter lokaler Pilot“ und unter `/api/health` Version 0.9.0 prüfen. Mailpit läuft unter http://localhost:18025. Bei der Erstanmeldung das Kennwort ändern. Beide INITIAL_ADMIN-Werte aus der Konfiguration entfernen und den API-Container mit `docker compose up -d --wait` neu erstellen. Die Einrichtung läuft nur bei leerem Benutzerbestand. Das Dashboard zeigt den Zustand der Dateiablage, freien Platz im API-Dateisystem und die Zahl zu prüfender Versandaufträge. Die lokalen Mailpläne erst nach Prüfung bewusst aktivieren.

## Sicherung und Wiederherstellung

Im Projektverzeichnis unter Linux oder WSL mit Bash, GNU coreutils und Docker Compose v2 arbeiten. Vor jedem Update alle Eingaben abschließen. Ein getrenntes, verschlüsseltes Sicherungsmedium und einen neuen Zielordner verwenden. Die Skripte verschlüsseln nicht selbst. Die Konfiguration mit Passwörtern und das zum Versionsstand passende Installationspaket separat geschützt verwahren.

```sh
scripts/backup.sh "/mnt/sicherung/sysdatiq-$(date +%Y%m%d-%H%M%S)"
```

Die Sicherung stoppt API und Azurite kontrolliert und startet beide anschließend wieder. Sie enthält PostgreSQL mit Archiv und Versandaufträgen, private Blobdaten, Data-Protection-Schlüssel, Compose-Datei, Versionsstand, Imageinformationen und Prüfsummen. Der Mailpit-Posteingang gehört nicht dazu. Die Datei `completed` enthält die Abschlusszeit in UTC. Den Zeitstempel täglich prüfen und bei fehlender oder älter als 24 Stunden zurückliegender Sicherung den Betreiber informieren. Die 24 Stunden sind ein vorgeschlagenes Betriebsziel.

Für die Probe dieselbe Softwareversion und die separat geschützte Konfiguration verwenden. Einen neuen Projektnamen, freie lokale Ports und die dazu passende Basis-URL dauerhaft in einer eigenen `.env` eintragen. Den Versanddienst ausgeschaltet lassen. Der Projektname muss mit dem zweiten Skriptargument übereinstimmen.

```sh
docker compose build
scripts/restore.sh /mnt/sicherung/sysdatiq-ZEITSTEMPEL sysdatiq-restore
docker compose ps
```

Das Skript prüft die Sicherung und bricht bei bereits belegtem Zielprojekt ab. Offene Versandversuche erhalten den Zustand „Unklar“. Vor einem erneuten Versand den tatsächlichen Versandstand anhand der Auftrags-ID klären. Anmeldung, Kundenrechte, Fotos, PDF, Datenstand und nächste Ablesung prüfen. Bei einem fehlgeschlagenen Update das passende alte Paket mit der Sicherung vor dem Update in einer separaten Instanz starten. Den ursprünglichen Datenbestand bis zur Abnahme unangetastet lassen.

**Update von 0.8.** Projektname, Ports, Volumes und bestehende `.env` beibehalten, vorab sichern, dann `docker compose up --build -d --wait` ausführen. Die Migration ändert weder bestehende Kennwörter noch Sitzungsschlüssel. Ein bestehender Demobestand lässt sich nicht durch Umschalten des Profils in einen Pilotbestand umwandeln.

## Betriebsprüfung und Feedback

`scripts/status.sh /mnt/sicherung/sysdatiq-ZEITSTEMPEL` zeigt lokal den Dienststatus, den freien Platz am Datenbanklaufwerk, das Alter der angegebenen Sicherung und die Anzahl unklarer oder fehlgeschlagener Versandaufträge. Ein Rückgabewert ungleich null erfordert Prüfung. Der Alterscheck ersetzt keine Rücksicherungsprobe. Die Ausgabe vor jeder Weitergabe prüfen. Der Aufruf liest weder Nachrichteninhalte noch Kundennamen oder Zugangsdaten aus. „Feedback“ in der Fußzeile zeigt Modul, Version und die zuletzt im Tab empfangene Fehlerkorrelation. Es erfolgt kein automatischer Versand.
