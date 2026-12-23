# sysDATIQ 1.4.0 · Übersicht und Updates

## Betroffene Zähler finden

Auf der **Übersicht** öffnen **Überfällige Ablesungen** und **Auffällige Messwerte** jeweils eine Liste. Sie enthält nur aktive Messstellen an freigegebenen Standorten. Das Suchfeld findet Kunden, Standorte, Messstellen, Medien und Messstellen-IDs. Ein Klick auf den Namen öffnet den Zähler mit seinen Diagrammen.

- **Überfällige Ablesungen** zählt Messstellen. Die längste Überschreitung steht oben. Die Fälligkeit ergibt sich aus der letzten sichtbaren Ablesung und dem Ableseintervall. Fehlt die erste Ablesung, gilt der Beginn der aktuellen Zuordnung.
- **Auffällige Messwerte** zählt einzelne Werte. Stehen beispielsweise zwei auffällige Werte am selben Zähler, zeigt die Übersicht eine Zwei und die Liste eine Messstelle mit Anzahl und Datum der letzten Auffälligkeit.

![Übersicht mit Beispiel für ein verfügbares Update](screenshots/uebersicht-1.4.0.png)

## Zähler und Diagramme

Über den Pfeil oben rechts in einer Kachel gelangen Sie in die **Auswertungen**. Die Zeitachse wählt anhand der verfügbaren Breite geeignete Beschriftungen aus. Die Messwerte bleiben vollständig erhalten. Die Zähleransichten zeigen höchstens zwei Nachkommastellen. Sehr kleine Werte erscheinen bei Bedarf in wissenschaftlicher Schreibweise. Berechnungen, gespeicherte Stände und die Datentabelle im Excel-Export behalten ihre Genauigkeit.

![Verbrauch nach Tagen mit verkleinerten Achsenbeschriftungen](screenshots/achsen-1.4.0.png)

## Fuhrpark, Benutzer und Aktivitäten

- Im **Fuhrpark** sortiert ein Klick auf eine Spaltenüberschrift die Fahrzeuge. Ein weiterer Klick kehrt die Reihenfolge um. Der Pfeil zeigt die Richtung. **Attribute** sortiert nach Kilometerstand bei Aufnahme. Leere Angaben stehen am Ende.
- Unter **Benutzer** sind **Bearbeiten** und **Standortfreigaben** durch eine Linie getrennt. Welche Aktionen zur Verfügung stehen, hängt von den Berechtigungen ab.
- Als Systemadministrator unter **Aktivitäten** Suchbegriff, Aktion, Ergebnis oder Zeitraum auswählen und **Filtern** anklicken. Die Suche erfasst auch ältere Einträge. Das Enddatum zählt vollständig in der Zeitzone des Browsers. **Aktualisieren** lädt neue Einträge.
- **Protokollaufrufe ausblenden** blendet das Lesen des Protokolls aus. **Ausblenden** in einer Zeile merkt sich die Auswahl für das angemeldete Konto in diesem Browser. Über **Ausgeblendete anzeigen → Einblenden** machen Sie den Eintrag wieder sichtbar. Das Protokoll bleibt vollständig.

## Updates in der Anwendung

Ein kleines orangefarbenes Download-Symbol auf der Übersicht weist die Systemadministration auf eine neuere GitHub-Version hin. Es öffnet **Einstellungen → Software-Updates**. Die Versionsprüfung erfolgt automatisch. Ein Versionswechsel erfordert Ihre Bestätigung.

### Windows einmalig verbinden

Die Windows-Einrichtung unterstützt laufende Standardinstallationen ab sysDATIQ 1.2.0 mit Docker Desktop und [Python ab 3.10](https://www.python.org/downloads/windows/) einschließlich Tk und Python-Dateizuordnung. Aktivieren Sie in Docker Desktop den Start bei der Windows-Anmeldung.

| Anzeige in den Einstellungen | Vorgehen |
| --- | --- |
| **Hintergrunddienst verbunden** | Die Verbindung ist bereits eingerichtet. |
| **Autostart aktivieren** | Anklicken und den Autostart für das Windows-Konto des laufenden Helfers bestätigen. |
| **Update-Verbindung fehlt** oder älterer manueller Helfer | **Windows-Einrichtung herunterladen** wählen. Bei älteren Versionen die [Setup-Datei von GitHub](https://raw.githubusercontent.com/Petzi2712/Energiemanager/main/frontend/public/sysDATIQ-Setup.pyzw) verwenden. |

1. Wenn Sie die Datei verwenden, warten Sie das Ende laufender Updates ab. Schließen Sie ein eventuell geöffnetes manuelles Update-Fenster. Docker Desktop und sysDATIQ bleiben geöffnet.
2. Öffnen Sie **sysDATIQ-Setup.pyzw** auf dem Windows-Rechner mit Docker Desktop. Wählen Sie den ursprünglichen Installationsordner mit Ihrer vorhandenen `.env` und `compose.yaml`, beispielsweise `C:\Energiemanager`. Klicken Sie auf **Aktivieren**. Die Datei enthält den Assistenten und muss nicht entpackt werden.
3. Sobald **Hintergrunddienst verbunden** erscheint, ist die Einrichtung abgeschlossen. Der Helfer startet künftig bei der Anmeldung dieses Windows-Kontos, wartet bei Bedarf auf Docker und startet die zuletzt aktive Instanz. Über dieselbe Datei lässt sich der Autostart deaktivieren.

Der Browser kann ohne eine lokale Verbindung keinen Autostart auf dem Docker-Rechner einrichten. Die Einrichtung gilt für Windows. Bei einem Linux- oder NAS-Server muss der Update-Helfer direkt auf dem Docker-Host laufen. Die Docker-Dienste, Ports und Volumes bleiben unverändert.

### Aktualisieren und zurückwechseln

1. Vor dem Wechsel Daten extern sichern und ausreichend freien Speicher für Kopien aller vier Docker-Volumes prüfen. Alle Benutzer sollten ihre Arbeit speichern.
2. Unter **Einstellungen → Software-Updates** die angebotene Version auswählen und **Update starten** bestätigen. Der Helfer prüft GitHub alle fünf Minuten. **Jetzt prüfen** löst eine zusätzliche Prüfung aus. Während des Wechsels ist die Anwendung kurz nicht erreichbar. Ab Version 1.4.0 lädt die geöffnete Anwendung nach erkanntem erfolgreichem Wechsel neu.
3. Bei Bedarf **Rollback** auswählen und den früheren Stand bestätigen. Dadurch wird der Datenstand vor dem Update aktiv. Spätere Änderungen bleiben in der gestoppten neueren Instanz. Exportieren Sie wichtige neue Daten vor dem Rückwechsel.

Bewahren Sie den ursprünglichen Projektordner, seine `.env`, das Verzeichnis `.sysdatiq-updates` und die zugehörigen Docker-Projekte auf. Weitere Hinweise zu [Sicherung und Rollback](VERSION-1.2.md#betrieb-und-rollback).
