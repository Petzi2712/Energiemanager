# sysDATIQ 1.0 – Energiemanagement

Die Systemadministration öffnet **Energiemanagement**, wählt oben den Kunden und klickt auf **+ Maßnahme anlegen**. Voraussetzung ist ein aktiver Standort aus der Erstaufnahme oder dem Kundenkataster. Jede Maßnahme hat eigene Fassungen. Die bisherigen Anlagenvermerke bleiben erhalten.

## Erstes Beispiel mit Druckluft

1. **Messen** – Titel und Standort reichen zum ersten Speichern als Entwurf. Messpunkt, Quelle und Bezugsjahr ergänzen. Für den Jahresvergleich zwei vollständige Jahre mit derselben Bilanzgrenze eintragen. Der Vergleich ist unbereinigt.
2. **Auswerten** – Bei 90.000 kWh für Druckluft und 1.000.000 kWh Standortstrom beträgt der Anteil 9 %. Bei 180.000 kg Produktion ergibt sich 0,5 kWh/kg. Bei Stillstand entfällt diese Kennzahl. Die Einstufung als wesentlicher Energieeinsatz erfolgt manuell anhand der dokumentierten Kriterien. Für die Bezugsbasis die Vergleichsbedingungen festhalten.
3. **Verbessern** – Schichtplan, Einsparziel, Kosten, Zuständigkeit und Termin dokumentieren. Mit 13.000 kWh/Jahr und 0,25 €/kWh ergeben sich 3.250 €/Jahr. Bei 6.500 € Investition beträgt die einfache Amortisationszeit zwei Jahre. Die Druckfelder sind optional. Freigabe und tatsächliche Umsetzung vor Ort getrennt erfassen. Es werden keine Steuerbefehle gesendet.
4. **Prüfen** – Die Referenz endet vor der Umsetzung. Der Prüfzeitraum beginnt frühestens am Umsetzungstag. Den erwarteten Verbrauch ohne Maßnahme auf die Bedingungen des Prüfzeitraums umrechnen und die Methode erläutern. 1.000 kWh Erwartung und 950 kWh Messung ergeben 50 kWh Differenz oder 5 %. Produktion, Wetter, Datenlücken und andere Änderungen prüfen. Bei unklarer Ursache die Wirkung offenlassen.
5. **Nachweisen** – Entscheidung und nächste Aufgabe festhalten. Status auswählen, speichern und das Maßnahmenblatt als Textdatei herunterladen. „Bewertet“ bezeichnet den Abschluss der Prüfung. Das Prüfergebnis kann auch offen oder negativ ausfallen.

Der Wechsel zwischen den Schritten speichert keine Daten. **Speichern** erzeugt eine neue Fassung. Frühere Fassungen sind im Auswahlfeld oben lesbar. Bei einem Konflikt eigene Änderungen vor dem erneuten Öffnen separat sichern.

## CSV für eine Messreihe

UTF-8, Semikolon, maximal 2 MB. Jede Zeile enthält den Beginn einer Viertelstunde mit UTC-Offset, den Verbrauch im Intervall in kWh und den Druck in bar. Zählerstände vorab in Differenzen umrechnen.

```csv
Zeit;kWh;bar
2025-10-26T02:45+02:00;10;7
2025-10-26T02:00+01:00;9,5;6
```

Der Import sortiert nach Zeitpunkt und ignoriert identische Zeilen. Lücken zwischen erstem und letztem Wert verhindern die direkte Übernahme der Summe. Anfang und Ende selbst mit dem Prüfzeitraum abgleichen. Der Import ersetzt die Reihe im Entwurf. Die vorherige gespeicherte Fassung bleibt erhalten.

## Aktualisierung

Vor dem Update die [Daten sichern](VERSION-0.9.md). Bestehende .env und Compose-Projektname bleiben erhalten. Im Projektordner einmal ausführen.

```powershell
docker compose up --build -d --wait
docker compose ps
```

Die Migration ergänzt die Tabelle Improvements. Der Aufruf von /api/health liefert Version 1.0.0. Für die lokale Standardinstallation ist die Anwendung unter http://127.0.0.1:8080 erreichbar.

Die [Planung](ENTWURF-ISO-50001.md) beschreibt auch spätere Ausbaustufen. Eine automatische Bereinigung, formale Managementbewertung und Geräteanbindung sind darin vorgesehen. Version 1.0 unterstützt die fachliche Arbeit nach dem PDCA-Prinzip. Eine Zertifizierung oder Konformitätsprüfung ist damit nicht verbunden.

## Prüfumfang

- Backend und Weboberfläche lokal gebaut. Die Datenbankmigration wurde mit PostgreSQL 17 geprüft.
- Von 126 Integrationstests bestanden 121 direkt. Vier Tests zum Dateispeicher und ein Mailpit-Test bestanden nach Korrektur der lokalen Testverbindungen im Wiederholungslauf. Der neue API-Test wurde nach Ergänzung der Lückenprüfung erneut ausgeführt.
- Zwei neue Playwright-Tests bestanden. Sie prüfen Viertelstunden einschließlich Zeitumstellung, die Berechnung, Speicherung, den Download und historische Ansichten bei schmaler Bildschirmbreite.
- Docker-Images wurden vor den letzten Validierungsänderungen gebaut. Für einen vollständigen Compose-Start reichte der Speicherplatz der Testumgebung nicht. Die Tests liefen mit lokaler API und Weboberfläche sowie PostgreSQL, Azurite und Mailpit in Docker. Die Compose-Datei blieb unverändert.
