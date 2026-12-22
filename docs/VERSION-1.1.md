# sysDATIQ 1.1 · Energieberichte und Managementbewertung

[Beispiel für einen Jahresbericht](muster/Energiebericht.pdf) · [Beispiel für ein Maßnahmenblatt](muster/Massnahmenblatt.pdf)

Beide Muster enthalten ausschließlich synthetische Daten.

## Vom Messwert zur Entscheidung

1. Unter Auswertungen die Zeiträume und die Bilanzgrenze festlegen. Pro Monat lassen sich die Werte per Maus, Tastatur oder Berührung abrufen. Die Tabelle unter dem Diagramm zeigt alle Monate. Eine gestrichelte Markierung steht für fehlende Werte.
2. Unter Berichte eine neue Fassung erzeugen. Der Überblick zeigt die größte relative Mengenänderung unter den berechenbaren Gruppen. Bezug und Einspeisung bleiben getrennt. Bei ungleichen Zeiträumen die Tageswerte und geeignete Bezugsgrößen heranziehen.
3. Im PDF pro Gruppe den Monatsvergleich lesen. Balken beginnen bei null und teilen je Gruppe dieselbe Skala über alle Seiten. Die Zahlen stehen rechts. Die Monate sind in der Reihenfolge des jeweiligen Zeitraums gepaart. Fehlende Werte erscheinen als Strich, gemessene Null als Zahl. Die bekannten Teilmengen und die Abdeckung helfen bei der Prüfung.
4. Unter Energiemanagement eine Maßnahme öffnen. Im Schritt Nachweisen zeigen Sprungschaltflächen die noch fehlenden Pflichtangaben der Bewertung. Freigabe und Nachweis werden beim Sprung zur Umsetzung eingeblendet. Die Datums- und Plausibilitätsprüfung erfolgt beim Speichern.
5. Die gewünschte gespeicherte Version auswählen und das Maßnahmenblatt als PDF laden. Für die Textfassung steht der bisherige Export zur Verfügung. Das PDF verwendet den aktuellen Kundennamen und die gewählte Maßnahmenrevision einschließlich des gespeicherten Standorts. Es ist kein archivierter Freigabebeleg. Messreihen bleiben in der Maßnahmenversion.

Die Differenz im Prüfzeitraum ergibt sich aus der Erwartung ohne Maßnahme abzüglich der Messung. Die Kostenwirkung verwendet den angegebenen Arbeitspreis. Die Jahresprognose ist separat ausgewiesen. Das dokumentierte Prüfurteil bleibt eine fachliche Entscheidung. Die Software unterstützt den PDCA-Zyklus und ersetzt keine ISO-50001-Zertifizierung.

## Gestaltung und Referenzen

Die Kurzfassungen von [IEA Energy Efficiency 2024](https://www.iea.org/reports/energy-efficiency-2024) und [IEA Energy Efficiency 2025](https://www.iea.org/reports/energy-efficiency-2025) zeigen zentrale Veränderungen vor den Detailkapiteln, beschriften Vergleichszeiträume und erklären die Berechnung unter den Grafiken. sysDATIQ verwendet dafür eigene A4-Vorlagen, Zahlenkolonnen neben den Balken und eine separate Datenqualitätsprüfung. Keine fremden Grafiken oder Berichtsdaten wurden übernommen.

## Aktualisierung und Prüfung

Die Compose-Datei, Dockerfiles und Datenbankstruktur bleiben unverändert. Bestehende PDF-Dateien im Archiv behalten ihr Layout. Für das neue Layout eine neue Fassung erzeugen. Das Update im bestehenden Projektverzeichnis mit der bisherigen .env und unverändertem Compose-Projektnamen ausführen.

```powershell
docker compose up --build -d --wait
docker compose ps
```

Der lokale Rendertest erfordert .NET 10 und Poppler mit pdftotext. Er erzeugt die Beispiele sowie zwei Grenzfälle unter artifacts/render.

```sh
dotnet run --project tests/report-render
python tests/report-render/check.py
```
