# sysDATIQ 1.3.0 · Zähler auswerten und Berichte verwalten

## Vom Standort zum Zähler

Im **Zähleranlagenbaum** stehen Hauptzähler unmittelbar unter dem zugeordneten Standort, Gebäude oder Ordner. Der Pfeil links öffnet oder schließt einen Zweig. Der Name öffnet den Eintrag. **Baum einklappen** gibt die gesamte Breite für die Auswertung frei.

- Für einen neuen Ordner als Systemadministrator den Standort oder ein Gebäude auswählen, **+ Unterordner** anklicken, einen Namen eingeben und speichern. Weitere Ordner lassen sich darin genauso anlegen. Die interne Kennung wird automatisch vergeben.
- **+ Messstelle zuordnen** legt eine Messstelle im ausgewählten Ordner an. Für einen nachgeschalteten Zähler den Hauptzähler öffnen und unter **Gerät und Ablesung** die Aktion **+ Unterzähler** wählen.
- Für bestehende Messstellen den Zähler auf den gewünschten Ordner oder Hauptzähler ziehen oder **Zuordnung ändern** verwenden. Den Zeitpunkt prüfen und bestätigen. Ein Ordner dient der Gliederung. Für die Unterzählerbilanz zählt die tatsächliche Zählerzuordnung im jeweiligen Zeitraum.
- Ein Blitz steht für Strom, ein Tropfen für Wasser, eine Flamme für Gas, Wärmewellen für Wärme und eine Schneeflocke für Kälte. Die Sonne kennzeichnet Stromzähler mit einem PV-Hinweis in der Bezeichnung, im Gerätetyp oder in der zugehörigen Hardwarekategorie.

![Zählerbaum und vier Diagramme für einen Beispielstandort](screenshots/zaehlerbaum-1.3.0.png)

## Diagramm öffnen und exportieren

1. Einen Zähler anklicken. Die vier Kacheln zeigen Säulen, Zeitverlauf, Heatmap und Mengenanteile der letzten 30 Tage bis zur letzten Ablesung. Bei einem Zweirichtungszähler oben zwischen **Bezug 1.8.0** und **Einspeisung 2.8.0** wechseln.
2. Den Pfeil oben rechts in einer Kachel anklicken. **Auswertungen** übernimmt Messstelle, Zählwerk, Zeitraum, Gruppierung und gewählte Darstellung.
3. **Zeitraum und Skalierung** öffnen. Anfang und Ende, Gruppierung und Diagrammart festlegen. Bei Bedarf das Skalenmaximum eintragen. Höhere Messwerte erweitern die Achse, damit nichts abgeschnitten wird. **Zeitraum übernehmen** klappt die Einstellungen ein.
4. Über **JPEG**, **PDF** oder **Excel** die angezeigte Grafik herunterladen. Das PDF verwendet A4 im Querformat. Excel enthält die Grafik und ein zweites Blatt mit Zeitintervallen, Werten, Abdeckung und Bilanz. Haben sich Messdaten seit der Anzeige geändert, vor einem erneuten PDF- oder Excel-Export **Neu laden** wählen.
5. **Zum Zähler** übernimmt die angewandten Einstellungen zurück in die Übersicht. **Alle Auswertungen** öffnet die kundenweite Analyse.

![Auswertung für das Zählwerk 2.8.0 mit fünf Wochenabschnitten](screenshots/auswertung-1.3.0.png)

Die Eingabe verwendet die Ortszeit des Browsers. Kalendergrenzen und Ausgaben richten sich nach dem Standort. Die Anwendung verteilt bekannte Differenzen zwischen zwei Ablesungen zeitanteilig. Eine stündliche Auflösung aus Monatsablesungen zeigt deshalb eine rechnerische Verteilung. Für tatsächliche Lastspitzen sind entsprechend fein aufgelöste Messwerte nötig. Fehlende Ableseintervalle bleiben als Lücken erkennbar. **Werte und Unterzähler anzeigen** enthält die Datenbasis je Intervall.

## Eine Vorlage oder Archivversion löschen

Als Systemadministrator **Berichte** öffnen. Für beide Aktionen sind ein Löschgrund und eine Bestätigung erforderlich.

- **Vorlage löschen** entfernt die Vorlage. Die erzeugten Versionen bleiben abrufbar.
- **Berichte erstellen und archivieren → Details → Version löschen** entfernt genau die gewählte Version einschließlich PDF, Excel-Datei und gespeichertem Datenstand. Das gilt auch für freigegebene Versionen. Andere Versionen, Vorlagen und Zählerstände bleiben erhalten.

Die Löschung ist in der Anwendung endgültig. Das Aktivitätenprotokoll hält den Vorgang fest. Die Versionsnummer bleibt belegt und ein bereits freigegebener Entwurf kann nicht erneut freigegeben werden. Vor dem Löschen von Nachweisen die eigenen Aufbewahrungspflichten prüfen.

## Aktualisieren

Bei eingerichteter Updatefunktion **Einstellungen → Software-Updates** öffnen, den GitHub-Stand prüfen und Version 1.3.0 bestätigen. Die [Anleitung zur einmaligen Einrichtung und zum Rollback](VERSION-1.2.md) gilt weiterhin. Docker-Dienste, Ports und Volumes bleiben unverändert. Die Version benötigt keine zusätzliche Datenbankmigration.
