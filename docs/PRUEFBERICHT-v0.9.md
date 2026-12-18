# Prüfbericht 0.9.0

## Testaufbau

Ausgangsstand auf GitHub war `8b63252` mit Meilensteinplan. Die Prüfung verwendete ausschließlich synthetische Daten, getrennte Compose-Projekte und lokal gebundene Ports. Das Web- und API-Image wurde aus den Dockerfiles des Projekts gebaut. Die Cloud benötigte für Paketdownloads ein temporäres Build-Override mit Proxy und CA-Zertifikaten. Im Repository gibt es dafür keine geänderten Dienste, Basisimages, Portbindungen oder zusätzlichen Laufzeitcontainer.

* Eine leere PostgreSQL-Datenbank durchlief alle Migrationen.
* Eine zweite Instanz startete zuerst mit dem ursprünglichen 0.8-Image. Der Health-Endpunkt bestätigte 0.8.0. Das Update erhielt Volumes und Demo-Zugänge.
* Ein separates lokales Pilotprojekt startete ohne Demokonten und Kunden. Der Demo-Login wurde abgelehnt. Nach erfolgreicher Anmeldung, Passwortwechsel und Neuerstellung des API-Containers ohne Initialzugangsdaten funktionierte der individuelle Zugang weiter.

## Prüfergebnisse

| Prüfung | Leere Datenbank | Migration von 0.8 |
| --- | --- | --- |
| API einschließlich bisheriger Fachtests und neuer Aufnahmefälle | 124 bestanden | 124 bestanden |
| Separater Kundenpilot über HTTP | 1 bestanden | 1 bestanden |
| Desktop und 390 Pixel einschließlich Aufnahme bis zur PDF-Datei | 19 bestanden | 19 bestanden |
| Verlorene Speicherantwort und zwei Browser-Tabs | 1 bestanden | 1 bestanden |
| API-Neustart, bestehende Sitzung, Entwurfsversion und erneute Anmeldung | bestanden | bestanden |

Der separate Pilot ist als `test_handover` in den Compose-Testbefehl aufgenommen. Der Wiederholungstest in Playwright bricht die Antwort nach dem erfolgreichen Speichern ab, wiederholt den Vorgang und prüft die Versionsnummer. Ein zweiter Tab darf die danach geänderte Betreuung nicht überschreiben.

Der API-Pilot verwendet zwei Standorte mit je einer Halle, fünf Messstellen, zehn Verbrauchern, zwei schreibenden Benutzerkonten und einem Leser. Er prüft Sichtbarkeit, direkte Geräte-IDs, Ablesungen, Fälligkeiten, Einladung und einmalige Aktivierung, die Sperre des standortübergreifenden Berichts sowie eine neue Archivversion nach weiteren Messwerten. Interne Aufgaben fehlen im freigegebenen Datenstand. Ein zusätzlicher Ablauf setzte in der isolierten Testdatenbank die Gültigkeitsfrist einer synthetischen Einladung in die Vergangenheit. Der alte Link wurde abgewiesen, der neu angeforderte Link funktionierte genau einmal.

## Behobene Fehler

* Testbild im Compose-Testcontainer fehlte. Das vorhandene Fixture-Verzeichnis wird schreibgeschützt eingebunden.
* Frühere Tests für neue Mandanten verwendeten das Demo-Passwort und planten Erinnerungen vor Freigabe. Die Tests verwenden nun die reguläre Freigabe und Kontoaktivierung. Die bisherigen Rechte- und Versandprüfungen bleiben erhalten.
* PostgreSQL rundet Zeitstempel auf Mikrosekunden und speichert Dezimalwerte mit fester Skala. Die API normiert den Zeitstempel und vergleicht Belege anhand ihrer typisierten Werte. Die Wiederholung derselben Anfrage liefert dieselbe Version.
* Ein zusätzlicher Knopf in der Überschrift erzeugte bei 390 Pixeln Seitenüberlauf. Feedback steht jetzt in der Fußzeile.

## Betriebsprobe

Die Sicherung einer befüllten 0.9-Testinstanz pausierte API und Azurite. Die Rücksicherung verwendete einen neuen Projektnamen, neue Volumes und separate Ports. Anmeldung und Downloads funktionierten. Die SHA-256-Prüfsummen eines Zählerfotos, eines PDF-Belegs, eines Aufnahmeberichts, des JSON-Datenstands und der Data-Protection-Schlüssel stimmten überein. Ein versendeter Auftrag blieb versendet, ein offener Auftrag wechselte zu „Unklar“. Die Statusprüfung meldete diesen Auftrag. Diese Probe auf demselben Cloud-Rechner belegt keinen Schutz vor einem Ausfall des physischen Datenträgers.

## Grenzen

Die technische Prüfung ersetzt keinen Termin mit einem echten Kunden. Die Beobachtungsphase, der Test auf dem späteren Pilotrechner, die Benutzerbefragung und verbindliche Wiederanlaufzeiten stehen aus. Die Prüfung betrifft das betreute lokale System. Für Netzwerkzugriffe gelten die zusätzlichen Voraussetzungen aus Abschnitt 12 des [Meilensteinplans](MEILENSTEIN-0.9-ERSTAUFNAHME-UND-PILOT.md).
