# Energiemanagement ab Version 1.0

Arbeitsentwurf auf Basis von sysDATIQ 0.9 und [Masterprompt, Abschnitt 13](MASTERPROMPT.original.md). Grundlage des Abgleichs ist das bereitgestellte [Videotranskript](https://youtu.be/kWHnMaOrL6Q) bis 03:17. Die Bildschirmgestaltung wurde nicht ausgewertet. Die Zuordnung zu ISO 50001:2018 dient der Produktplanung und belegt keine Normkonformität.

## Vom Kundengespräch zur überprüften Maßnahme

Die Aufnahme liefert Standorte, Gebäude, Anlagen und Zähler. Das bisherige Maßnahmenfeld an der Anlage hält Einsparprozente, Umsetzung und Notizen fest. Künftig soll der Berater aus der Aufnahme oder Analyse eine Maßnahme anlegen und die Zuordnung übernehmen können. Mehrere Maßnahmen pro Anlage bleiben getrennt. Bestehende Einträge bleiben lesbar. Ein gesetzter Umsetzungshaken gilt allein als Hinweis auf Durchführung.

Das bestehende Design, die abschaltbare Autovervollständigung und die Docker-Architektur bleiben erhalten. Die Erweiterungen nutzen die vorhandene API, Datenbank und Dokumentenablage.

## Vorgeschlagene Meilensteine

### 1.0 – Eine Maßnahme vollständig begleiten

- Planen. Ausgangslage, technische Lösung, Ziel in kWh und Euro pro Jahr, Annahmen, Investition, Amortisation, Priorität, Verantwortliche und Termin erfassen.
- Umsetzen. Kundenfreigabe, tatsächliche Kosten, ausführende Firma, Termine, Abweichungen und Vorher-Nachher-Belege dokumentieren.
- Prüfen. Referenz- und Vergleichszeitraum aus der Analyse übernehmen. Datenquelle, Betriebsstunden, Produktion und weitere Einflussgrößen prüfen. Bei fehlenden Daten die Wirkung als offen ausweisen.
- Handeln. Ziel und Ergebnis vergleichen, Entscheidung begründen und bei Bedarf eine Folgeaufgabe mit Frist anlegen.

Abnahmetest für eine Beleuchtung mit 25.000 kWh Jahresverbrauch und 12.000 kWh Prognose. Das System zeigt 13.000 kWh jährliches Potenzial. Auch nach Umsetzung bleibt die Wirkung bis zur Prüfung offen. Bei kürzeren Betriebszeiten muss die Bewertung deren Einfluss nachvollziehbar berücksichtigen. Ein zweiter Kunde darf weder Maßnahme noch Belege einsehen.

Bezug zu ISO 50001:2018 in 5.3, 6.2, 7.5, 8.1 und 9.1.

### 1.1 – Energetische Bewertung und Kennzahlen

Bilanzgrenzen je Kunde festlegen, wesentliche Energieeinsätze nach dokumentierten Kriterien auswählen und Zähler zuordnen. Energieleistungskennzahlen (EnPI), energetische Ausgangsbasen (EnB), relevante Variablen und Datenerfassungsplan versionieren. Die bestehende Analyse für Fläche, Betriebsstunden und Produktionsmenge einbinden. Messwerte, Rechnungen und Schätzungen getrennt kennzeichnen.

Abnahmetest. Eine geänderte Ausgangsbasis erzeugt eine neue Version. Ein früherer Prüfbericht bleibt mit seinen damaligen Werten reproduzierbar. Fehlende Produktionsdaten verhindern eine unbegründete Berechnung je Stück.

Bezug zu ISO 50001:2018 in 4.3 und 6.3 bis 6.6.

### 1.2 – Wiederkehrende Prüfung und Managementbewertung

Offene Ziele, überfällige Maßnahmen und ungeprüfte Einsparungen je Kunde bündeln. Interne Audits, Feststellungen, Korrekturmaßnahmen und Managemententscheidungen mit Nachweisen verknüpfen. Bestehende Erinnerungen und archivierte PDF- und Excel-Berichte nutzen.

Abnahmetest. Eine Auditfeststellung führt zu einer verantwortlichen Person, einer Frist und einer dokumentierten Wirksamkeitsprüfung. Der Bericht weist geplante und bestätigte Einsparungen getrennt aus und kennzeichnet überlappende Maßnahmen vor einer Summierung.

Bezug zu ISO 50001:2018 in 9.2, 9.3, 10.1 und 10.2.

## Abgleich mit dem Druckluftbeispiel

Die fünf Fragen führen innerhalb des ausgewählten Kunden durch den Prozess. Jede Antwort zeigt die zugrunde liegenden Daten und die nächste offene Aufgabe. Der Einstieg ist auch mit manuellen Ablesungen möglich. Für Aussagen zu einzelnen Schichten braucht es zeitlich passende Messwerte.

| Zeit | Frage | Grundlage in 0.9 | Erweiterung |
|---|---|---|---|
| 00:02–01:24 | Wo fließt Energie hin und wie entwickelt sich der Verbrauch? | Geführte Aufnahme, Standorte, Kataster, Periodenvergleich | 1.0 Jahresvergleich und Ziel je Standort mit Einstieg in die fünf Fragen |
| 01:25–01:40 | 1. Was messen wir? | Zähler, Ablesungen, Dateiimport | 1.0 Viertelstundenimport für Strom und Druck mit Schichtkalender |
| 01:41–02:04 | 2. Welche Einsätze sind wesentlich? | Verbrauchsvergleich je Produktionseinheit | 1.0 manuelle Auswahl und einfache Bezugsbasis, 1.1 begründete Vorschläge und Modellierung |
| 02:05–02:48 | 3. Was ändern wir? | Einsparprozent, Umsetzungsmarkierung und Notiz an der Anlage | 1.0 freigegebener Schichtplan und dokumentierte Umsetzung vor Ort, 1.3 optionale Geräteanbindung |
| 02:49–03:12 | 4. Was hat sich verbessert? | Referenzzeitraum und Kennzahlen | 1.0 Soll-Ist-Vergleich und Prüfung, 1.1 bereinigte Wirkung mit Grundlast |
| 03:13–03:17 | 5. Wie weisen wir es nach? | Archivierte PDF- und Excel-Berichte | 1.0 Maßnahmenblatt, 1.2 Managementbeschluss mit Folgeziel und Wiedervorlage |

Anknüpfungspunkte im Code sind [Aufnahme](../backend/IntakeEndpoints.cs), [Zählerimport](../backend/MeterCsv.cs), [Analyse](../backend/AnalysisV08.cs), [Anlagenmaßnahmen](../frontend/src/technical/MeasurePanel.tsx) und [Berichte](../backend/GeneratedReports.cs).

### Durchgängiger Abnahmetest für zwei Werke

1. **Messen.** Werk A importiert Zeitstempel mit Offset, Messpunkt, Wert und Einheit. Zählerstand, Intervallenergie in kWh und Druck in bar getrennt behandeln. Beim erneuten Import entstehen keine Duplikate. Fehlende Intervalle bleiben sichtbar. Ein lokaler Tag in Berlin hat regulär 96 Viertelstunden, beim Zeitwechsel 92 oder 100. Werk B bleibt unberührt.
2. **Auswerten.** Druckluftstrom durch Gesamtstrom desselben Werks im selben Zeitraum teilen. Haupt- und Unterzähler nicht doppelt zählen. Knapp 9 % sind ein Beispielwert. Der Berater bewertet Verbrauch und Verbesserungspotenzial nach kundenspezifischen Kriterien und begründet die Einstufung als wesentlichen Energieeinsatz (SEU).
3. **Bezugsbasis festlegen.** Bei Produktion über null kWh/kg anzeigen. Stillstand getrennt auswerten. Für gleich lange Intervalle kann ein geprüftes Modell aus Grundverbrauch je Intervall plus variablem Verbrauch je kg den erwarteten Strombedarf liefern. Wetter nur bei belegtem Einfluss einbeziehen. Referenzdaten, Gültigkeitsbereich und Modellgüte speichern. Bei unzureichenden Daten bleibt die bereinigte Wirkung offen.
4. **Verbessern.** Im Beispiel gelten tagsüber 7 bar, nachts und am Wochenende 6 bar. Diese Werte gelten ausschließlich für das Beispiel. Schichtüberschneidungen, Feiertage und Ausnahmen vor Freigabe auflösen. Ausführende Person und tatsächlichen Änderungszeitpunkt protokollieren.
5. **Prüfen.** Druckverlauf gegen Schichtplan prüfen. Einsparung separat als erwartete minus gemessene kWh im Prüfzeitraum bestimmen. Beispiel mit 1.000 kWh Erwartung und 950 kWh Messung ergibt 50 kWh oder 5 %. Eine erste Nacht ist ein Indiz. Für die Freigabe vergleichbare Betriebszustände, Datenabdeckung und gleichzeitige Änderungen dokumentieren.
6. **Nachweisen.** Die im Video genannten 40.000 kWh und gut 9.000 Euro sind Jahreshochrechnungen. Bei konstanten 5 % wären dafür 800.000 kWh betroffener Jahresverbrauch anzusetzen. 0,225 Euro/kWh ergeben genau 9.000 Euro. Nur betroffene Schichten hochrechnen und Preisquelle festhalten. Der Bericht trennt Messzeitraum, Prognose und bestätigte Wirkung. Die Leitung beschließt ein Folgeziel mit Termin und Verantwortlichem.

### 1.3 – Optionale Anbindung an Anlagen vor Ort

Zunächst Messdaten vom vorhandenen Gateway lesen und mit dem Dateiimport abgleichen. Eine spätere Sollwertübertragung benötigt die Schnittstellendokumentation des konkreten Geräts, freigegebene Betriebsgrenzen und eine lokale Ausfallsicherung. Die Anlagensteuerung vor Ort behält Vorrang. Die bestehende Docker-Architektur bleibt unverändert.

Abnahme am Simulator vor einem Pilotbetrieb. Ungültige, abgelaufene und doppelte Befehle dürfen keine Änderung auslösen. Bei Verbindungsverlust greift der lokal freigegebene Betriebsmodus. Versand, Gerätebestätigung und gemessener Istwert werden getrennt protokolliert. Ohne passende Hardware bleibt die manuelle Umsetzung verfügbar.

Bezug zu ISO 50001:2018 in 8.1 und 9.1.
