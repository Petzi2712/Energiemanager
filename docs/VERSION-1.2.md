# sysDATIQ 1.2.2 · Berichtsvorlagen und Updates

[Beispiel mit sechs Diagrammen und Vorjahr](muster/Energiebericht.pdf) · [Beispiel ohne Vergleich](muster/OhneVergleich.pdf)

Beide Berichte verwenden synthetische Messwerte. Archivierte Dateien behalten ihr bisheriges Layout. Das neue Layout erscheint bei neu erzeugten Energieberichten. Das kompakte Maßnahmenblatt und die Kundenaufnahme bleiben eigene Formulare.

## Eine Vorlage einrichten

1. Unter **Berichte** den Kunden und eine Vorlage wählen oder eine neue Vorlage anlegen. Den Bilanzbereich und das Medium einstellen.
2. Das Datum selbst wählen oder „Letzter Monat“, „Jahr bis heute“, „Letztes Kalenderjahr“ oder „12 volle Monate“ verwenden. Das speichert feste Kalendertage. Die Schaltflächen berechnen die Tage beim Anklicken. Das Enddatum zählt mit.
3. **Gleicher Zeitraum im Vorjahr** verschiebt beide Daten um ein Jahr. Aus dem 29. Februar wird im Vorjahr der 28. Februar. **Eigener Vergleichszeitraum** erlaubt einen anderen Zeitraum. **Ohne Vergleich** unterdrückt die Referenzabfrage, die Vorjahreswerte und die Excel-Referenzblätter. Einzelne Randablesungen vor Periodenbeginn können weiterhin für die Berechnung erforderlich sein.
4. Bei PDF-Ausgabe ein bis sechs Diagramme wählen. Pfeile verändern die Reihenfolge. Absatzweise eigene Empfehlungen ergänzen und bei Bedarf das Maßnahmenverzeichnis aktivieren. Vorhandene Vorlagen starten mit horizontalen Balken und Vorjahr.
5. Vorlage speichern und unten unter **Berichte erstellen und archivieren** auswählen. Optionale Bezugsgrößen und deren Quelle angeben. Dann eine neue Berichtsversion erstellen.

Der Abschnitt [**Berichte erstellen und archivieren**](screenshots/berichtsarchiv-1.2.2.png) ist zunächst eingeklappt. Die Anzahl neben der Überschrift zählt die für diesen Kunden sichtbaren Versionen. Ein Klick öffnet den Bereich. In der Tabelle stehen pro Version der Status und die verfügbaren Downloads. **Details** zeigt den Datenstand, den JSON-Download und für die Systemadministration die Freigabe eines noch nicht freigegebenen Entwurfs. Auf schmalen Bildschirmen stehen auch Datum und Ersteller in den Details.

Das Titelblatt enthält ein kompaktes, anklickbares Inhaltsverzeichnis. Reicht der Platz unter dem Berichtsprofil nicht aus, folgt das Verzeichnis auf eigenen Seiten. Jedes Kapitel beginnt auf einer neuen Seite. Die PDF-Lesezeichen führen direkt zum jeweiligen Kapitel.

Die Kopfzeile zeigt das unter **Einstellungen → Logo und Anmeldebildschirm** gewählte Logo neben „sysDATIQ“ und „Energie & Effizienz“. Ohne eigenes Logo erscheint das orange-graue Kachelsymbol. Eigene Logos behalten ihre Farben und Proportionen. PDF und Auswertung verwenden Orange für den Berichtszeitraum und Grau für den Vergleich. In Kreis- und Donutdiagrammen kennzeichnen die Farbtöne die Monate.

Das erste Kapitel fasst die Ergebnisse für die Leitung zusammen. Jede Mediengruppe mit eigener Einheit und Richtung erhält ein eigenes Kapitel. Es folgen Datenqualität, optionale Jahresbilanz, Methodik und abschließend Empfehlungen und ausgewählte Anlagenmaßnahmen. Prüfpunkte zum gestiegenen Tagesverbrauch sind Anregungen für die Untersuchung. Sie belegen keine Ursache. Angaben zu Einsparungen aus dem Anlagenbestand bleiben Annahmen.

## Auswertungen

Die Diagrammart wechselt ohne neue Berechnung. Nach einer Änderung des Zeitraums oder der Auswahl „Auswertung berechnen“ wählen. Die Diagramme verwenden Monatswerte, bei längeren Zeiträumen jeweils bis zu zwölf Monate pro Abschnitt. Der erste und letzte Monat können unvollständige Kalendermonate sein. Beide Zeiträume sind nach Reihenfolge angeordnet. Im PDF ordnet die Nummer in der Tabelle den Monat dem Diagramm zu.

| Darstellung | Geeignet für |
|---|---|
| Balken und Säulen | Mengenunterschiede auf gemeinsamer Skala |
| Linie | Zeitverlauf mit Unterbrechungen bei fehlenden Werten |
| Heatmap | Monate mit hohen Werten auf gemeinsamer Farbskala |
| Kreis und Donut | Monatsanteile im jeweiligen Abschnitt, getrennt für Bericht und Vergleich |

Kreise werden bei Lücken und bei einer Summe von null ausgelassen. Ein Strich steht für einen fehlenden Wert. Die detaillierten Zahlen sind in der Tabelle ablesbar. In der Webansicht ist die Tabelle aufklappbar.

## Updates in sysDATIQ einrichten

Für eine bestehende lokale Windows-Installation ab Version 1.2.0 mit Docker Desktop und [Python 3.10 oder neuer](https://www.python.org/downloads/windows/) einschließlich Tk und Python-Dateizuordnung. Für ein NAS mit Docker auf Linux muss der Helfer direkt auf dem Linux-Rechner laufen.

1. Vor dem ersten Wechsel Datenbank, Dokumente, Schlüssel und .env extern sichern. Alle Benutzer speichern ihre Arbeit. Docker Desktop und die bisherige Anwendung laufen lassen. Ein eventuell geöffnetes Update-Fenster erst nach Ende laufender Aktionen schließen.
2. Das [aktuelle Paket](https://codeload.github.com/Petzi2712/Energiemanager/zip/refs/heads/main) **separat entpacken**. Die bisherige Installation samt .env, compose.yaml und .sysdatiq-updates beibehalten.
3. Im entpackten Paket **sysDATIQ-Setup.pyw** doppelklicken. Den **bisherigen Installationsordner** auswählen, zum Beispiel `C:\Energiemanager`. Die Einrichtung prüft die vorhandene Docker-Konfiguration und den laufenden Stand.
4. **Aktivieren** registriert „sysDATIQ Updates“ für das aktuelle Windows-Konto und startet die Verbindung. In Docker Desktop den Start bei Anmeldung einschalten. Das Programm wartet beim Anmelden auf Docker und startet die zuletzt aktive Instanz. Für den laufenden Betrieb braucht kein Terminal geöffnet zu bleiben.
5. Als Systemadministrator unter **Einstellungen → Software-Updates** die Zielversion prüfen und bestätigen. In Version 1.2.0 auf **Übersicht** wechseln. Ab Version 1.2.2 zeigt die Anwendung die Verbindung und die letzte GitHub-Prüfung an. **Jetzt prüfen** aktualisiert das Angebot. Erst **Update starten** bestätigt die Installation. Anschließend die Oberfläche neu laden.

Die Registrierung geschieht lokal auf dem Docker-Rechner. Der Browser hat keinen direkten Docker-Zugriff. Das Programm läuft mit den Rechten des angemeldeten Benutzers und benötigt Zugriff auf Docker Desktop. Den Projektordner nur für vertrauenswürdige Personen schreibbar machen. Die Einrichtung legt `background.py` und `background.enabled` im Ordner `.sysdatiq-updates` an. Bei Verbindungsfehlern dort `background.log` prüfen. Ein erneuter Versuch erfolgt spätestens nach einer Minute, sobald der laufende Verbindungsversuch beendet ist.

**Autostart deaktivieren** in derselben Einrichtung entfernt die Registrierung des gewählten Projekts und beendet die Verbindung nach der laufenden Aktion. Die Anwendung und ihre Daten bleiben erhalten. Zum Aktualisieren des lokalen Helfers die Verbindung zuerst deaktivieren und dann im neuen Paket wieder aktivieren. Wenn Docker auf einem anderen Rechner läuft, ist die Einrichtung dort vorzunehmen.

## Erstes Update von Version 1.1 unter Windows

**Vor der ersten Nutzung an einer Kopie testen und eine externe Sicherung von Datenbank, Dokumenten, Schlüsseln und .env anlegen.** Der Umschaltvorgang wurde automatisiert mit simulierten Docker-Diensten geprüft. Die vollständige Umschaltung auf Windows mit Docker Desktop steht noch aus.

Benötigt werden Docker Desktop mit Linux-Containern, aktuellem Docker Compose v2 oder höher, [Python 3.10 oder höher](https://www.python.org/downloads/windows/) und Internetzugriff. Zusätzlich zu den vorhandenen Daten muss genug Speicher für eine vollständige Kopie aller vier Volumes, die Builds und die neuen Images vorhanden sein. Ein lokaler Docker-Kontext und die mitgelieferte Standard-Konfiguration werden vorausgesetzt.

1. Die bisherige Installation laufen lassen. Den bisherigen Projektnamen, die Ports und die URL prüfen. Alle Benutzer sollen ihre Arbeit speichern.
2. Das [aktuelle Paket](https://github.com/Petzi2712/Energiemanager/archive/refs/heads/main.zip) separat entpacken. Aus diesem Paket **Update-Start.cmd**, **Update-Rollback.cmd** und den Ordner **scripts** in den bisherigen Projektordner übernehmen. Die bisherigen .env und compose.yaml behalten. Die mitgelieferten Compose-Dateien der Versionen 1.1 und 1.2 sind identisch.
3. Im bisherigen Projektordner **Update-Start.cmd** doppelklicken. Der Helfer ermittelt die laufende Version über die lokale API. Bei 1.1 die angezeigte neue Versionsnummer als Bestätigung eintippen. Bei abweichendem Stand abbrechen und die Installation prüfen.
4. Das Fenster offen lassen. Nach erfolgreicher Umschaltung die bisherige Adresse aufrufen und mit Strg+F5 neu laden. Anmeldung, Berichte, Messwerte und Dokumente prüfen.

Für eine frische Installation zunächst wie im README beschrieben die .env anlegen und Docker Compose starten. Danach die Windows-Einrichtung verwenden. Unter Linux entspricht das dem Aufruf von `python3 scripts/update.py watch`.

## Künftige Aktualisierungen

Die Systemadministration sieht den Versionshinweis in der Anwendung. Geprüft wird die Versionsnummer aus dem öffentlichen GitHub-Branch main, unabhängig von GitHub-Tags. Bei aktiver Anwendung bzw. laufendem Helfer liegt die Prüffrist bei fünf Minuten zuzüglich Abrufintervall und möglicher GitHub-Zwischenspeicherung. Ohne Helfer ist die Anzeige verfügbar. Zum Installieren muss das Helferfenster auf dem Docker-Rechner geöffnet sein. Der Helfer läuft im Benutzerkontext und startet nicht automatisch mit Windows.

Ab Version 1.2.1 unten in der Seitenleiste **Einstellungen → Software-Updates** öffnen. Bei einem verfügbaren Update führt der Hinweis auf den übrigen Seiten direkt dorthin. In Version 1.2.0 findet sich die Funktion noch unter **Übersicht → Software-Updates**. Die Zielversion prüfen und bestätigen. Der Helfer gleicht den angebotenen Commit vor dem Download erneut mit GitHub ab. Er bezieht den Quellstand über HTTPS, prüft Commit-ID im Archiv, Versionsnummern und unveränderte Compose-Datei. Geänderte Docker-Architektur oder nicht passende Versionsnummern führen zum Abbruch. Die Vertrauensbasis ist der veröffentlichte Quellcode des Repositorys. Es gibt keine zusätzliche unabhängige Release-Signatur.

Die Docker-Berechtigung bleibt beim lokalen Helfer. Der Webserver erhält keinen Docker-Socket. Die Bestätigung aus der Anwendung enthält nur Aktion, Version und ein wechselndes Ticket. Die Anwendung gibt weder Download-URL noch Shell-Befehle vor.

Der Helfer baut Frontend und API vor der Unterbrechung. Er stoppt die bisherige Instanz, kopiert und vergleicht PostgreSQL, Blobdaten, Schlüssel und Mailpit in eigene Volumes und startet die neue Instanz mit Datenbankmigration. Die Prüfung umfasst Dienststatus, API-Version, Datenbankverbindung und die Web-Startseite. Bei einem Fehler versucht der Helfer die vorherige Instanz erneut zu starten. Bei Unterbrechung während der Umschaltung prüft er beim nächsten Start das lokale Journal.

## Betrieb und Rollback

**Nach dem ersten verwalteten Update den ursprünglichen Projektordner, seine .env, die alte Instanz und .sysdatiq-updates aufbewahren.** Der aktive Stand hat einen eigenen Compose-Projektnamen. Die neuen Anwendungsquellen liegen unter .sysdatiq-updates im Verzeichnis der jeweiligen Instanz. Der ursprüngliche Quellordner und der Helfer selbst werden nicht überschrieben. Im manuellen Betrieb ohne Windows-Autostart den Helfer nach einem Neustart erneut starten. Für den verwalteten Betrieb keine parallelen manuellen Compose-Starts und kein Löschen von Containern, Images oder Volumes vornehmen.

- Bei laufendem Helfer unter **Einstellungen → Software-Updates** den **Rollback** wählen und den Rückwechsel bestätigen. Wenn die Oberfläche nicht funktioniert, nach Abschluss laufender Arbeiten den Autostart deaktivieren oder den manuellen Helfer schließen und **Update-Rollback.cmd** öffnen. Die frühere Versionsnummer als Bestätigung eingeben. Anschließend bei Bedarf den Autostart wieder aktivieren.
- Der vorherige Datenstand zum Zeitpunkt des Updates wird aktiv. Spätere Änderungen bleiben in der gestoppten neueren Instanz. Es gibt keine automatische Zusammenführung. Vor dem Rückwechsel zusätzliche Daten exportieren. Versandwarteschlangen und bereits ausgelöste Aktionen prüfen.
- Der Helfer bietet jeweils den unmittelbar vorherigen Stand an. Nach dem Rückwechsel ist dieser Eintrag verbraucht. Ältere Projekte bleiben erhalten und belegen Speicher. Bei Rückkehr zu 1.1 steht die Schaltfläche in der Anwendung erst nach dem nächsten Update wieder zur Verfügung.
- Für Sicherungen oder Wartung den Helfer bei ruhendem System schließen. `python scripts/update.py status` zeigt die Projektnamen und Versionen. Die beigefügten Bash-Skripte backup.sh und status.sh berücksichtigen die aktive Instanz mit Python 3. Externe Sicherungen und passende Quellversionen weiterhin separat aufbewahren.
