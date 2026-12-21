# sysDATIQ 1.0.1 – Messstellen und Kunden

## Den Zählerbaum einrichten

Wählen Sie unter **Zähleranlagenbaum** zuerst den Standort und dann **+ Messstelle anlegen**. Für den Netzanschluss bleibt die übergeordnete Messstelle leer. Der Zähler steht im Abschnitt „Strom“ vor den Gebäuden des Standorts. Für einen Unterzähler wählen Sie den Einbauort und zusätzlich den Hauptzähler. Mit dem Pfeil neben dem Hauptzähler blenden Sie die Unterzähler ein oder aus. Die Messstelle selbst öffnet die Details.

- Die Oberfläche lässt die **Messstellen-ID** automatisch je Kunde vergeben, etwa MS-000001. Die Nummer bleibt beim Gerätetausch gleich. Gelöschte Messstellen reservieren ihre Nummer. Bestehende IDs bleiben erhalten. Die API akzeptiert für bestehende Integrationen weiterhin externe Kennungen bei der Anlage.
- Die **Messstellenbezeichnung** beschreibt den Zweck, etwa „Netzanschluss“ oder „Waschhalle“.
- Die **Zählernummer** steht auf dem Gerät. Tippfehler lassen sich unter **Messstelle bearbeiten → Gerätedaten korrigieren** berichtigen. Für den Einbauort gibt es **Zuordnung ändern**. Bestehende Messwerte schützen die bisherigen Messparameter vor rückwirkenden Änderungen.

## Vom Bezugszähler zum Zweirichtungszähler

1. Die vorhandene Strommessstelle in kWh öffnen und **Zählertausch erfassen** wählen.
2. Tauschzeitpunkt und letzten Stand des alten Zählers eintragen. Unter **Neuer Zählertyp** den Zweirichtungszähler auswählen.
3. Neue Gerätenummer sowie beide Anfangsstände vom Display übernehmen. Auch einen abgelesenen Nullstand ausdrücklich als 0 eintragen. Wechsel begründen und speichern.
4. Bei späteren Ablesungen beide Gesamtstände zum selben Zeitpunkt eintragen. **1.8.0** erfasst den Netzbezug, **2.8.0** die Einspeisung in das Netz.

Die Historie berechnet die Differenzen getrennt je Gerät und Register. Beim Austausch werden keine Stände verschiedener Geräte voneinander abgezogen. Beide Register verwenden denselben Gerätefaktor. Die manuelle Erfassung prüft die zeitliche Reihenfolge und die Werte beider Register. Excel und CSV unterstützen weiterhin nur ein Register. Für Zweirichtungsgeräte beide Stände manuell erfassen. Die Jahresbilanz und die bisherigen Berichte werten bei Zweirichtungsgeräten den Bezug aus. Die Einspeisung ist in der Ablesehistorie separat sichtbar.

## Schneller einrichten

Bei der geführten Kundenanlage genügt der Firmenname. Eine leere Kundennummer wird automatisch ergänzt. Standort und Gebäude erhalten bei Bedarf ebenfalls eine Nummer. Mit eingeschalteter Autovervollständigung lassen sich Firmenanschrift und lokale Zeitzone übernehmen. Der Vorschlag für einen Standardstromzähler setzt Direktmessung mit Faktor 1 und ganze kWh voraus. Eingestellte Werte vor dem Speichern am Gerät prüfen.

Im Energiemanagement schlägt das Feld „Anlage oder Messpunkt“ die aktiven Messstellen des ausgewählten Standorts vor. Druckluft, Kosten und Umsetzungsangaben sind separat aufklappbar.

## Kunden löschen

Die Systemadministration wählt **Kunden → Öffnen → Kunde löschen** und bestätigt den angezeigten Kunden. Die Anwendung entfernt den Kunden aus der Verwaltung und entzieht alle Kundenzuordnungen. Benutzerkonten und andere Kunden bleiben erhalten. Die Daten bleiben für die Historie in der Datenbank. Die Kundennummer bleibt reserviert. Es gibt keine Wiederherstellung über die Oberfläche. Für eine endgültige Löschung personenbezogener Daten ist dieser Schritt allein ungeeignet.

## Update

Vorher die Daten [sichern](VERSION-0.9.md). Beim Austausch der Projektdateien die vorhandene .env, den Projektordner und den Compose-Projektnamen beibehalten. Die zusätzliche Datenbankmigration läuft beim Start. Der Aufbau der Docker-Dienste bleibt unverändert.

```powershell
Set-Location C:\Energiemanager
docker compose up --build -d --wait
docker compose ps
```
