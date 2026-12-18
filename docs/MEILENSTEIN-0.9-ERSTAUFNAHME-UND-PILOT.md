# Meilenstein 0.9 – Geführte Erstaufnahme und erster Kundenpilot

Planungsstand: 30.11.2026. Geprüfte Ausgangsbasis: Commit `965e6af`, Anwendungsversion 0.8.0. Der folgende Plan beschreibt die Ausgangslage. Den Umsetzungsstand dokumentieren die [Anleitung](VERSION-0.9.md) und das [Prüfprotokoll](PRUEFBERICHT-v0.9.md).

## 1. Ziel und Pilotumfang

Ein berechtigter Bediener soll einen neuen Kunden vom ersten Gespräch bis zum nachvollziehbaren Aufnahmebericht durchgängig aufnehmen können. Die Software erklärt den nächsten Schritt, bewahrt Zwischenstände und zeigt, welche Angaben fehlen. Anschließend kann der Kunde seine freigegebenen Zähler erfassen und der Berater die ersten Ergebnisse beurteilen.

Planungsannahme bis zur Rückmeldung: ein betreuter Pilot auf dem bestehenden lokalen Docker-System; technische Erstaufnahme durch die Systemadministration bzw. den betreuenden Berater. Die Freigabe für einen selbstständigen Kundenzugang über ein Netzwerk hat zusätzliche Anforderungen, siehe Abschnitt 12. Diese Anforderungen dürfen nicht durch eine bloße Portfreigabe umgangen werden.

Vorgeschlagener Abnahmebestand: ein Kunde, ein bis zwei Standorte, zwei bis drei Gebäude, fünf bis zehn Messstellen, zehn bis zwanzig wichtige Verbraucher, zwei Kundenbenutzer mit unterschiedlichen Standortrechten und ein Nur-Lese-Zugang. Das ist der Testumfang, keine neue fachliche Obergrenze. Ein kleinerer tatsächlicher Kundenbestand wird nicht künstlich aufgefüllt.

**Ergebnis des Meilensteins:** eine vollständig durchlaufbare, unterbrechbare Erstaufnahme, ein dokumentierter Ausgangsstand, ein auf den Kunden beschränktes Startdashboard, ein Aufnahmebericht sowie nachgewiesene Datensicherung, Rechte und Wiederherstellung. Ein erster Zählerstand ist noch kein Verbrauchsnachweis.

## 2. Ausgangsbasis und Lücken

| Bereich | In 0.8 vorhanden / belegbar | Für 0.9 zu ergänzen |
| --- | --- | --- |
| Kundenanlage | Separates Stammdatenformular; Kundennummer und Name erforderlich | Geführter Einstieg, Aufnahmeziel, Verantwortlicher und Fortschritt |
| Anlagen und Zähler | Standort-/Gebäudekataster und gesonderte historisierte Messstellenhierarchie | Zusammenhang der Schritte erklären, Wiederholungsstrecken, fachliche Vorlagen |
| Messwerte | Manuell, geschützte Excel-Vorlagen, XLSM/CSV, Stapelimport, Historie und Prüfung | Geführte Erstablesung, eindeutige Rückmeldung bei fehlender Historie |
| Schätzungen / Analysen | Jahresannahmen, Datenqualität und Vergleichskennzahlen | Fehlende Erstaufnahmedaten als Aufgaben; keine Nullwerte für Unbekanntes |
| Berichte | Versionierte PDF-/Excel-Dateien und eingefrorener Datenstand | Eigener Standortaufnahmebericht mit Umfang, Quellen und offenen Punkten |
| Benutzer | Rollen, Standortrechte, erzwungener Passwortwechsel | Individuelle Aktivierung statt gemeinsamem Startpasswort im Pilotprofil |
| Erinnerungen | Dauerhafte Warteschlange, Mailpit und Schutz vor Doppelplanung | Einrichtung im Aufnahmeprozess; keine Freischaltung echten SMTP als Nebenwirkung |
| Versorgung / Rechnungen | Allgemeine Dateiablage und Tarifreferenz an der Messstelle | Kleine strukturierte Versorgerbeleg-Erfassung, getrennt von Messwerten |
| Betrieb | Lokales Compose, persistente Volumes, Entwicklungsmodus | Eigenes geprüftes Pilotprofil, Initialadministration, Backup-/Restore-Ablauf, Betriebsprüfung |

Die Kundenanlage steht in `frontend/src/main.tsx` und `backend/CustomerEndpoints.cs`. `backend/Program.cs` verweigert aktuell Umgebungen außerhalb von `Development`; `compose.yaml` aktiviert die Demobefüllung. `backend/UserEndpoints.cs` vergibt aktuell das gemeinsame lokale Startpasswort. Ein dokumentiertes Backup-/Restore-Skript ist unter `scripts` noch nicht vorhanden. Diese Punkte sind vor einem Pilotbetrieb mit echten Kundendaten gezielt zu bearbeiten.

Der Prüfbericht vom 23.11.2026 dokumentiert 121 API- und 17 Browserprüfungen für 0.8. Diese Zahlen sind der **vorhandene Prüfnachweis**, kein in dieser Planungsarbeit erneut ausgeführter Testlauf.

## 3. Bedienprinzip nach dem WISO-Vorbild

WISO dient als Referenz für einen verständlichen Interview- und Prüfablauf. Die folgenden Punkte sind der vorgeschlagene Entwurf für sysDATIQ; es handelt sich nicht um eine Kopie von WISO-Oberfläche, Texten oder Gestaltung. Ein aktueller Live-Vergleich mit WISO wurde nicht durchgeführt; die öffentliche Herstellerseite war aus der Cloud-Umgebung nicht erreichbar.

1. **Eine verständliche Frage pro Unterseite.** Drei bis sechs zusammengehörige Eingaben; zusätzliche Fachparameter aufklappbar. Überschriften erklären die Aufgabe: „Wo wird Energie verbraucht?“ statt Datenbankbegriffe.
2. **Nur passende Fragen.** Wer keine Erzeugungsanlage besitzt, erhält keine PV-/BHKW-Detailformulare. „Keine vorhanden“, „Unbekannt“ und „Später ergänzen“ haben unterschiedliche Bedeutungen.
3. **Erklären, warum etwas gefragt wird.** Beispielsweise: „Die Fläche benötigen wir später für kWh/m². Wenn sie noch nicht bekannt ist, können Sie sie nachtragen.“
4. **Eine klare Hauptaktion.** „Speichern und weiter“, daneben „Zurück“ und „Später fortsetzen“. Kapitel sind direkt erreichbar; ungültige Daten werden nicht als fertig gespeichert.
5. **Sichtbarer, ehrlicher Fortschritt.** Etwa „4 von 8 Kapiteln bearbeitet; 3 Angaben offen“. „Bearbeitet“ ist nicht automatisch „vollständig“ oder „auswertbar“. Keine erfundene Restzeit und kein Vollständigkeitsprozentsatz ohne fachlich definierten Nenner.
6. **Prüfen mit direkter Rückführung.** „Beim Wasserzähler fehlt die Einheit“ führt direkt zum Feld dieses Zählers. Fehler, Hinweise und noch fehlende Unterlagen werden getrennt dargestellt.
7. **Unterbrechen ohne Datenverlust.** „Gespeichert um …“ erst nach Serverbestätigung. Bei Verbindungsfehler: sichtbar „Noch nicht gespeichert“, Wiederholung ermöglichen, beim Verlassen warnen. Nach Anmeldung exakt beim zuletzt bestätigten Stand fortsetzen.
8. **Wiederholungen erleichtern.** „Weiteres Gebäude“, „Verbrauchergruppe übernehmen“, Vorlagen und vorhandene Kopierfunktionen; neue IDs, Fotos und historische Messstellenbezüge werden bewusst behandelt.
9. **Zugang ohne Fachwissen.** Beispiele, verständliche Einheiten, Tastaturbedienung und Text neben Statusfarben; Hilfen funktionieren auch auf Touch-Geräten.
10. **Übernahme bestätigen.** Vor dem Abschluss die geplante Struktur, Empfänger, Rechte und erzeugten Dokumente verständlich zeigen. Einladungen und Erinnerungen starten nicht unbemerkt beim Durchklicken.

## 4. Der konkrete Erstaufnahmeprozess

„+ Kunde anlegen“ öffnet standardmäßig „Geführte Erstaufnahme“. Für erfahrene Administratoren bleibt eine kompakte Stammdatenanlage als ausdrücklich gewählte Alternative verfügbar. Bei Bestandskunden gibt es „Erstaufnahme fortsetzen / ergänzen“, ohne den Kunden erneut anzulegen.

| Kapitel | Fragen und Funktionen | Ergebnis / Prüfregeln |
| --- | --- | --- |
| **1. Unternehmen und Aufnahmeziel** | Firmenname, Kunden-ID, Standort des Hauptkontakts, Ansprechpartner, Ziel der Aufnahme: Transparenz, Verbrauchsüberwachung oder Vorbereitung von Maßnahmen; Betreuer und Aufnahmedatum | Mit bestätigtem Namen und eindeutiger ID wird der Kunde einmal angelegt. Rechtsform, Umsatzsteuer-ID und Rechnungsanschrift sind für die technische Erstaufnahme nachtragbar. |
| **2. Standorte und Gebäude** | Wo arbeitet der Betrieb? Wie viele Gebäude? Nutzung, Adresse, Zeitzone, Flächen mit Quelle, Betriebs-/Schichtzeiten; „Weiteres Gebäude“ | Vorschau des technischen Baums; Standortzeitzone bewusst bestätigen. Außenanlagen können am Standort hängen, ein erfundenes Gebäude ist nicht erforderlich. Unbekannte Flächen erzeugen Aufgaben. |
| **3. Energieversorgung und vorhandene Belege** | Medien je Standort, Lieferanten; vorhandene Versorgerrechnungen, Pläne und Fotos; optional letzter abgeschlossener Abrechnungszeitraum und Verbrauch aus dem Beleg | Unterlagen geordnet und mit Quelle hinterlegt. Abgerechnete Mengen werden nicht als Zählerstände importiert oder zu gemessenen Verbräuchen addiert. |
| **4. Messstellen, Geräte und erste Daten** | Was und wo wird gemessen? Haupt-/Unterzähler? Messstellen-ID, Medium, Einheit und Flussrichtung; physisches Gerät mit Seriennummer, Faktor und Erfassungsbeginn; erste Ablesung mit Datum/Foto oder vorhandener Stapelimport | Zwei sichtbare Strukturen: Anlagenkataster und Messkonzept. Faktor/Einheit bewusst prüfen, keine Kreisbezüge oder falschen Medien. Bei nur einem Stand: „Verbrauch ab einer zweiten geeigneten Ablesung berechenbar“. |
| **5. Anlagen und Verbraucher** | Wichtige Komponenten je Gebäude: Beleuchtung, Maschinen, Pumpen, Druckluft, Lüftung/Kälte, Wärme, IT/Serverräume, Erzeuger; branchentypische Vorlagen und Freitext | Fachliche Erfassung mit Leistung, Anzahl, Stunden und Lastfaktor, soweit bekannt. Jahresansatz oder Leistungsschätzung mit Quellenkennzeichnung. Fuhrpark optional in das bestehende Modul übergeben. |
| **6. Zuständigkeiten, Zugänge und Ableseplan** | Wer liest ab, wer prüft? Kundenbenutzer/Nur-Lese-Zugang, freigegebene Standorte, Intervall und Benachrichtigung; Vorschau der Rechte | Keine Übernahme von Administratorrechten. Kontaktdaten sind nicht automatisch Benutzerfreigaben. Versand erst nach bewusster Bestätigung; lokal weiterhin Mailpit. |
| **7. Aufnahme prüfen und dokumentieren** | Zusammenfassung, Strukturvorschau, Messkonzept, Prüfliste, offene Unterlagen, Verantwortliche und Fälligkeiten | Fehler blockieren den betroffenen Abschluss. Unbekannte optionale Angaben bleiben als Aufgaben erhalten. Aufnahmebericht als versionierter Datenstand; Messung, Rechnung und Schätzung bleiben getrennt. |
| **8. Pilot starten und übergeben** | Administrationsfreigabe, gemeinsam geprüfter Umfang, vereinbarte nächste Ablesung; Kundenstartseite und Übergabeprotokoll | Erst jetzt die freigegebenen Kundenfunktionen aktivieren. Startseite zeigt genau die nächsten Tätigkeiten und den tatsächlichen Datenstand. |

### 4.1 Kapitel werden in kleine Fragen zerlegt

Das Kapitel „Messstellen und Geräte“ ist keine große Eingabemaske. Eine Messstelle wird in vier Unterseiten aufgenommen: Messzweck/Ort → Haupt-/Unterzähler und Medium → physisches Gerät/Parameter → erster Stand/Import. Eine fertig geprüfte Messstelle kann als Muster für die nächste dienen, wobei Gerätekennung und Messwerte nicht kopiert werden.

Bei neuen Gebäuden fragt der Assistent, ob Betriebszeiten oder Anlagenarten übernommen werden sollen. Die Übernahme wird angezeigt und bestätigt. Erfasste Jahresstunden werden nicht nochmals mit Betriebstagen multipliziert.

Für die erste Version genügen drei bewusst kleine Vorlagen: Büro/Verwaltung, Werkstatt/Produktion und Lager/Logistik, jeweils mit „Individuell“. Sie schlagen Fragen und Kategorien vor, keine erfundenen Energieverbräuche oder ungeprüften Betriebsstunden. Eine universelle Vorlagenverwaltung ist ein späterer Ausbau.

### 4.2 Konkretes Beispiel

„Gibt es elektrische Beleuchtung in Halle A?“ → Ja → „Welche Art?“ → LED → Anzahl 24 → tatsächliche Systemleistung je Leuchte 150 W → Jahresstunden 2.000 → Lastfaktor 1.

Die Vorschau lautet: **3,6 kW installierte Leistung; rechnerische Jahresannahme 7.200 kWh**. Sind Jahresstunden unbekannt, erscheint eine Aufgabe „Nutzungsdauer klären“ und kein geschätzter Verbrauch von 0 kWh. Ein bekannter Jahresansatz darf die Leistungsschätzung ersetzen; übergeordnete Gesamtansätze dürfen Unterverbraucher nicht doppelt zählen.

### 4.3 Fehlende oder widersprüchliche Angaben

| Befund | Verhalten |
| --- | --- |
| Kunde hat keine PV-Anlage | Erzeugerfragen als „nicht zutreffend“ abschließen; keine Anlage erzeugen |
| Fläche oder Jahresstunden unbekannt | Entwurf speichern, gezielte Aufgabe; betroffene Kennzahl bleibt unbekannt |
| Zählerfaktor unklar | Geräteaufnahme als ungeprüft speichern; Messkonfiguration bis zur Klärung nicht freigeben. Faktor 1 wird nur bei bestätigter Direktmessung übernommen. |
| Historisches Einbaudatum unbekannt | Tatsächlichen Beginn der Datenerfassung und „historisches Einbaudatum unbekannt“ dokumentieren; kein rückwirkendes Einbaudatum erfinden |
| Nur ein Zählerstand vorhanden | Stand speichern; keine Verbrauchsdifferenz oder Jahreshochrechnung behaupten |
| Keine Angaben zu einer Messstelle vorhanden | Aufnahmeentwurf / offene Aufgabe; noch keinen vermeintlich betriebsbereiten Zähler anlegen |
| Eingetragene Tagesgrenze überschritten | Vorhandene explizite Prüfung mit Begründung; keine zusätzliche automatische Medianregel |
| Gleiche ID oder wiederholter Import | Vorhandenen Eintrag anzeigen bzw. Wiederholung erkennen; keine Dublette erzeugen |
| Zweiter Bearbeiter hat geändert | Versionskonflikt mit Erklärung; bestätigte Daten nicht still überschreiben |

## 5. Speichern, Aufgaben und fachliche Freigabe

### 5.1 Aufnahmezustand

Vorgeschlagene Zustände: `Entwurf` → `In Bearbeitung` → `Zur Prüfung` → `Für Pilot freigegeben`. Ein gesonderter Arbeitsstatus „Pausiert“ hält einen Abbruchgrund fest. Nach wesentlichen Änderungen wird der aktuelle Prüfstatus zurückgesetzt; der vorherige freigegebene Bericht bleibt unverändert erhalten.

Kapitel besitzen `Offen`, `Begonnen`, `Vollständig`, `Mit offenen Punkten geprüft` oder `Nicht zutreffend`. Der Bediener sieht außerdem Speicherdatum und zuständige Person. Ein teilweise bearbeitetes Kapitel darf nicht durch einen allgemeinen „Weiter“-Klick als vollständig gelten.

Der Zustand der Erstaufnahme ist **nicht** das vorhandene Kundenfeld `IsActive`. Aktivierung des Mandanten, Benutzerberechtigung und Vollständigkeit der Fachdaten sind getrennte Entscheidungen. Bestandskunden bleiben nach der Migration nutzbar und erhalten keinen erfundenen Erstaufnahmeabschluss. Dafür ist neben dem Aufnahmezustand ein expliziter Zugangsstatus vorzusehen: `Bestandszugang`, `Nur Aufnahme` oder `Pilot freigegeben`. Neue Kunden beginnen mit `Nur Aufnahme`; die zentrale serverseitige Kundenautorisierung lässt dort nur berechtigte Aufnahmeadministratoren zu. Bestandsdaten werden ausdrücklich als Bestandszugang migriert.

Das spätere Wiederöffnen einer Aufnahme sperrt bestehende Zugänge nicht pauschal. Neue, fachlich ungeprüfte Objekte bleiben im Entwurf. Eine Änderung der Kunden-/Standortfreigaben ist ein eigener, protokollierter Vorgang; die fachliche Vollständigkeit darf Rechte nicht unbemerkt erweitern oder entziehen.

### 5.2 Verbindliches Minimum für den Messpilot

Für die erste Pilotfreigabe erforderlich: bestätigte Kundenidentität, mindestens ein Standort mit Zeitzone, ein geprüfter Messpunkt samt eindeutig identifiziertem Gerät/Einheit/Faktor und gültiger zeitlicher Zuordnung, eine echte erste Ablesung, ein verantwortlicher Betreuer und dokumentierte Standortrechte für jeden aktivierten Zugang. Mindestens eine Aufgabe bzw. ein Termin für die folgende Ablesung wird geplant.

Optional nachtragbar: weitere Gebäude und Verbraucher, historische Rechnungen, Flächen, Jahresstunden, Fuhrpark und wirtschaftliche Annahmen. Diese fehlen sichtbar und können bestimmte Auswertungen verhindern, ohne den gesamten Erfassungsbetrieb zu blockieren. Eine vollständige Verbrauchs- oder Einsparaussage erfordert zusätzliche fachliche Voraussetzungen; die Freigabe der Bedienung ist kein Einsparnachweis.

### 5.3 Aufgaben werden aus fehlenden Angaben abgeleitet

Jede Aufgabe enthält Kunde, Standort/Objekt, Ursache, verantwortliche Person, optionales Fälligkeitsdatum und direkten Rücksprung zum Eingabefeld. Beispiele: „Foto vom Wandlerfaktor beschaffen“, „Flächenplan nachtragen“, „Zweite Ablesung durchführen“.

Automatisch erkannte Aufgaben werden anhand eines stabilen fachlichen Schlüssels aktualisiert und geschlossen, sobald das Problem behoben ist. Sie werden bei jedem Seitenbesuch nicht neu angelegt. Manuelle Aufgaben bleiben eigenständig. Vertrauliche Verwaltungsaufgaben erscheinen nicht im Kundenportal.

## 6. Fachlicher Zusatzumfang aus dem Masterprompt

### 6.1 Kleines Versorgerbeleg-Modul für die Erstaufnahme

Der Masterprompt verlangt bereits beim ersten Kundenbesuch Versorgerabrechnungen. Für 0.9 wird eine begrenzte manuelle Erfassung geplant: Kunde/Standort, Medium, Lieferant, Rechnungsreferenz, Beginn/Ende, abgerechnete Menge/Einheit, optional Netto-/Bruttogesamtbetrag und Währung, Quelldokument sowie Prüfstatus. Mehrere Abrechnungsjahre sind möglich; Korrekturen bleiben historisiert.

Keine OCR und keine automatische Übernahme in die Ablesehistorie. Rechnungswerte bekommen die Herkunft „Versorgerbeleg“. Ein Monats- oder Jahresvergleich darf sie nur mit passendem Zeitraum, Medium und eindeutigem Umfang vergleichen; unterschiedliche Grundlagen bleiben gekennzeichnet. Das ist noch keine vollständige Tarif- oder Rechnungsprüfungssoftware.

### 6.2 Aufnahmebericht und erster Kundenüberblick

Der neue Dokumenttyp nutzt das 0.8-Berichtsarchiv: Kunden- und Standortübersicht, Anlagen- und Zählerverzeichnis, Aufnahmeumfang, Datenquellen/Prüfstatus, wichtige Verbraucher, deklarierte Jahresannahmen und offene Aufgaben mit Terminen. PDF-Version und eingefrorener Datenstand bleiben nach Änderungen erhalten. Vorhandene 0.8-Berichte werden nicht neu gerendert.

Bei wenigen Messwerten zeigt der erste Überblick ehrliche Leerzustände und konkrete nächste Tätigkeiten. Eine fehlende Vorjahresreihe oder ein einziger Zählerstand wird nicht durch künstliche Beispieldaten kaschiert. Sinnvolle erste Kennzahlen sind „Messstellen erfasst“, „Verbraucher mit geklärter Datengrundlage“ und „nächste Ablesung“; die erfasste Anlagenanzahl behauptet keine prozentuale Abdeckung des ganzen Betriebs.

### 6.3 Bewusst spätere Meilensteine

Vollständige historisierte Tarife und Energiekosten, umfassende Versorgerrechnungsprüfung, PDCA-Wirksamkeitsnachweise, Angebote/Rechnungen, Fuhrpark-Verbrauchsbuch, automatisierte 15-Minuten-Importe und KI/OCR bleiben eigenständige Folgepakete. Für den ersten Pilot müssen zuerst Aufnahme, Datenqualität, Bedienbarkeit und Betrieb funktionieren. Falls der ausgewählte Kunde bereits im Pilot belastbare Euro-Einsparungen benötigt, ist der wirtschaftliche Umfang vor Beginn neu festzulegen; ein unvollständiges Tarifmodell wird nicht nebenbei ergänzt.

## 7. Technischer Umsetzungsentwurf

Alle folgenden Modelle und Schnittstellen sind **Vorschläge für neue Implementierung**, keine bereits vorhandenen APIs.

### 7.1 Backend und Persistenz

- `CustomerIntake`: Kunde, Verantwortlicher, Workflow-Version, Zustand, letztes Kapitel, Prüf-/Freigabedaten und optimistische Datensatzversion.
- `IntakeStepDraft`: Kapitel, schema-versionierte Eingaben, bestätigte Objektverweise, Bearbeitungsstatus und Speicherzeit. Nur erlaubte Felder, Größen und Datentypen; kein beliebiges JSON direkt in Fachmodelle schreiben.
- `IntakeAnswer`: bei relevanten Eingaben Herkunft, Erfassungsstatus `bekannt / unbekannt / nicht zutreffend`, Quelle und Prüfdatum. Der Zusammenhang zum betroffenen Standort/Gerät/Verbraucher bleibt eindeutig. Mengen und Einheiten bleiben typisiert.
- `IntakeTask`: Objekt-/Feldbezug, stabiler Aufgabenschlüssel, Zuständigkeit, Fälligkeit, Status und Sichtbarkeit für den Kunden.
- `SupplierInvoice`: die begrenzten, getrennten Versorgerbelegdaten und ihre Revisionen.
- `UserInvitation`: gehashter einmaliger Aktivierungstoken mit begrenzter Gültigkeit, bewusst freigegebenem Empfänger und auditierter Nutzung; kein Klartextpasswort und kein Token im Log.

Bewährte Fachmodelle und Berechnungsdienste bleiben maßgeblich. Geprüfte Kapitel überführen ihre Daten in Kunde, TechnicalNode, MeasuringPoint, MeterDevice, Installation, Ablesung usw. Benutzer dürfen weder über Entwurfsdaten noch Objektverweise Kundengrenzen umgehen.

Wiederholte Anfragen erhalten einen stabilen Vorgangsschlüssel: insbesondere Kundenanlage, Kapitelübernahme, Einladung und Abschluss. Datenbank-Constraints, Transaktionen und Versionsprüfung verhindern Dubletten und verlorene Änderungen. Bei verlorener HTTP-Antwort muss eine Wiederholung das bereits erzeugte Ergebnis zurückliefern können. Dateien nutzen die vorhandene private Ablage; fehlgeschlagene Übernahmen hinterlassen keine frei abrufbaren verwaisten Belege.

### 7.2 Vorgeschlagene Endpunktgruppen

| Gruppe | Aufgabe |
| --- | --- |
| `/api/intakes` | Neuer Aufnahmevorgang und Übersicht der berechtigten Vorgänge |
| `/api/intakes/{id}/steps/{key}` | Kapitelstand lesen und versioniert speichern |
| `/api/intakes/{id}/check` | Fachliche Bereitschaft und offene Aufgaben berechnen; keine Freigabe auslösen |
| `/api/intakes/{id}/release` | Administrativ geprüften Umfang einmalig freigeben, Audit und Aufnahmebericht verknüpfen |
| `/api/customers/{customerId}/intake-tasks` | Zulässige offene Aufgaben und Zuständigkeiten |
| `/api/customers/{customerId}/supplier-invoices` | Getrennte Belegerfassung und Versionierung |
| `/api/invitations` | Einmalige Kontoaktivierung und ausdrücklich ausgelöste Einladung |

Autorisierung, CSRF, Validierung und Kundenzuordnung sind serverseitig verbindlich. Nichtadministratoren dürfen keine technische Konfiguration durch einen Assistenten umgehen. Bestehende Kundenrollen bleiben erhalten; ein neuer Berater-Rollentyp ist für 0.9 nicht zwingend.

### 7.3 Frontend

Neue, getrennte Komponenten für den Aufnahmebereich, Kapitelnavigation, Speicherrückmeldung, wiederholbare Objektaufnahme, Prüfliste und Aufgabenübersicht. Die bestehende große `main.tsx` wird für diesen Bereich entlastet, ohne alle bisherigen Module gleichzeitig umzuschreiben. Geschäftliche Validierungen werden nicht separat und widersprüchlich im Assistenten neu erfunden.

Passwörter und Aktivierungstoken werden niemals als allgemeine Formulareingaben im Entwurf mitgespeichert.

Fortschritt wird aus serverseitig bestätigten Daten abgeleitet, nicht nur aus React-Zustand oder `localStorage`. Bereits erfasste Einträge werden beim Fortsetzen geladen; ihre Version bleibt erhalten. Bei neuen Uploads und Doppel-Tabs sind Überschreibungs- und Wiederholungsfälle explizit zu behandeln.

## 8. Voraussetzungen für den ersten echten Pilotkunden

### 8.1 Betriebsprofil und Zugänge

Demo und Pilot benötigen unterscheidbare, geprüfte Konfigurationen. Pilot: keine automatische Demobefüllung, kein gemeinsames Startpasswort, keine Standarddatenbank-Zugangsdaten; einmalige kontrollierte Initialadministration. Der Anwendungstext benennt den Pilotbetrieb klar. Ein neuer Kunde erhält erst nach der Aufnahmefreigabe Zugang; die Sperre gilt serverseitig auch bei direktem API-Aufruf. Bestehende 0.8-Kunden und ihre Sessions brauchen einen ausdrücklich definierten Migrationspfad.

Der jetzige pauschale Entwicklungsmodus-Schutz wird durch eine bewusste Betriebsprofil-Validierung ersetzt. Das ist eine eigene Änderung mit Tests, kein kommentarloses Entfernen der Schutzabfrage. `.env.example`, Anleitungen und Startprüfung müssen zum Profil passen. Die bestehende `.env` und Volumes werden beim Update nicht ungefragt ersetzt.

Demo-/Prüfbestände und echte Pilotdaten werden getrennt gehalten. Falls dafür ein separates Compose-Projekt genutzt wird, sind Name, Zielport und Datenübernahme vorgegeben; am bisherigen Port darf nicht unbemerkt weiter die alte Version laufen. Der betreute lokale Pilot veröffentlicht weder API/DB/Azurite noch Mailpit ins Internet.

### 8.2 Datensicherung und Wiederherstellung

Ein dokumentierter Sicherungslauf umfasst PostgreSQL inklusive Berichtsdateien und Aufträgen, private Blob-Dateien, Data-Protection-Schlüssel sowie die zur Wiederherstellung nötige Version/Konfiguration. Geheimnisse werden getrennt geschützt; keine offenen Kennwörter in Support-ZIPs oder Git.

Für konsistente Sicherungen Schreibzugriffe und Hintergrundversand kontrolliert pausieren oder eine belegbar konsistente Sicherungsmethode einsetzen. Sicherungsziel ist getrennt vom alleinigen Anwendungsdatenträger. Ein Wiederherstellungstest auf einer anderen Testinstanz muss Anmeldung, Dateidownloads, archivierte Berichte und Versandzustände erhalten. Nach Restore darf die Outbox alte Nachrichten nicht blind erneut senden.

Vorgeschlagene Pilotziele: maximal 24 Stunden akzeptierter Datenverlust und Wiederherstellung innerhalb eines halben Arbeitstags. Das sind zu vereinbarende und zu messende Ziele, keine bestehenden Garantien. Vor jedem Update wird zusätzlich gesichert; Rückkehr erfolgt mit zusammenpassender Anwendung, Datenbank, Dateien und Schlüsseln.

### 8.3 Betrieb und Support

Start-/Bereitschaftsprüfung für Datenbank und private Dateiablage, sichtbare Fehlermeldung bei Dateispeicherausfall, freier Speicherplatz, Backup-Alter und fehlgeschlagene/unklare Versandaufträge. Ergänzend eine kleine Statusansicht für die Administration; technische Details gehören nicht in die normalen Aufnahmeformulare.

Ein Feedbackknopf übernimmt Modul, Version und Fehlerkorrelation. Kundenbezogene Freitexte, Screenshots oder Dokumente werden nur bewusst beigefügt. Keine automatische Übermittlung der Kundendaten an KI, Analyse- oder Supportdienste. Ein Supportexport muss sensible Inhalte erkennbar aussparen und vor dem Export geprüft werden können.

Vor Echtdaten sind verantwortlicher Betreiber, erlaubter Datenumfang, Zugriff und Lösch-/Aufbewahrungsvorgehen festzuhalten. Die Software darf damit keine pauschale Datenschutz- oder Normenkonformität behaupten.

## 9. Reihenfolge und Aufwand

Unverbindliche Entwicklungsschätzung für eine erfahrene Person mit bestehender Codebasis, einschließlich Implementierung und üblicher Tests. Eine Schätzung für eigenständigen Kundenzugang kommt gesondert hinzu. Die Zahlen sind keine Zusage für die Laufzeit eines Coding-Assistenten.

| Paket | Konkreter Lieferumfang | Abhängigkeit | Richtwert |
| --- | --- | --- | --- |
| **A – Pilotfundament** | Konfigurationsprofile, Initialadministrator/Aktivierung, Demo-Trennung, Backup/Restore und Startprüfung | Ausgangsbasis 0.8 | 3–5 Arbeitstage |
| **B – Speichern und Wiederaufnehmen** | Aufnahmemodell, Versionen, Aufgaben, serverseitige Autorisierung, sichere wiederholte Übernahme | A-Konzept | 3–5 Arbeitstage |
| **C – Geführte Fachaufnahme** | Acht Kapitel mit kleinen Unterseiten, Wiederholungen, Vorlagen und Verknüpfung bestehender Module | B | 5–8 Arbeitstage |
| **D – Belege und Aufnahmeabschluss** | Begrenzte Rechnungsdatenerfassung, Prüfung, offengelegte Quellen, Aufnahmebericht im Versionsarchiv | B, C | 3–5 Arbeitstage |
| **E – Kundenstart und Zuständigkeiten** | Rechtevorschau, ausdrückliche Einladung, Aufgaben-/Ablesestartseite, Feedback | A, C, D | 2–4 Arbeitstage |
| **F – Gesamtprüfung und Freigabe** | Ende-zu-Ende-Fälle, Fehlerbehebung, Migration, vollständiger Dockerbuild, Restore-Übung und Pilotdokumentation | A–E | 4–6 Arbeitstage |

Gesamt **20–33 Arbeitstage**, grob vier bis sieben Entwicklungswochen bei durchgehender Kapazität, zuzüglich des eigentlichen Pilotbeobachtungszeitraums. Abhängigkeiten und Umfang sind nach einem klickbaren Ablaufentwurf und einem ersten vertikalen Durchlauf zu verfeinern.

Der erste fachlich vollständige Durchlauf wird bewusst klein gebaut: neuer Kunde → ein Standort → ein Gebäude → eine Messstelle mit Gerät und Anfangsstand → ein Verbraucher → Prüfliste → Aufnahmebericht → fortsetzbarer Vorgang. Erst danach die Wiederholungen für mehrere Standorte, Belege und Rollen ausbauen. Pilotfundament und Sicherung werden dadurch nicht verschoben.

## 10. Konkretes Umsetzungsbacklog

| ID | Priorität | Liefergegenstand | Nachweis bei Abnahme |
| --- | --- | --- | --- |
| P09-01 | P0 | Geprüftes Pilotprofil und einmalige Initialadministration | Frische Pilotinstanz ohne Demokonten; keine Freigabe mit Demo-Zugangsdaten |
| P09-02 | P0 | Sicherung, Wiederherstellung und Update-Rückweg | Separate Instanz stellt Daten, PDF, Fotos und Schlüsselbezug erfolgreich wieder her |
| P09-03 | P0 | Aufnahmemodell, Autospeichern und Fortsetzung | Browser schließen, neu anmelden und API neu starten: bestätigter Stand bleibt erhalten |
| P09-04 | P0 | Eindeutige Anlage und konfliktfeste Übernahme | Doppelter Klick / verlorene Antwort erzeugt weder zweiten Kunden noch zweite Messstelle |
| P09-05 | P0 | Geführte Standort-, Gebäude- und Messaufnahme | Minimaler vertikaler Durchlauf ohne Navigation durch die bisherigen Einzelmenüs |
| P09-06 | P0 | Quellen, Unbekannt/Null und fachliche Prüfregeln | Fehlende Stunden erzeugen keine Nullannahme; ein Stand erzeugt keinen Verbrauch |
| P09-07 | P0 | Anlagenvorlagen und wiederholbare Aufnahme | Neue IDs, bestätigte Vorlagenwerte, keine ungefragte Übernahme von Fotos/Messdaten |
| P09-08 | P0 | Begrenzte Versorgerbelege | Dokument und Abrechnungsmenge separat, nachvollziehbar und kundengebunden |
| P09-09 | P0 | Prüfliste, Aufgaben und dokumentierte Freigabe | Fehler mit Feldrücksprung; fehlende optionale Daten bleiben offene Aufgaben |
| P09-10 | P0 | Aufnahmebericht und Archivversion | Erzeugte Dateien bleiben nach Ergänzung der Aufnahme unverändert |
| P09-11 | P0 | Individuelle Aktivierung und Standortrechte | Ablauf/Einmaligkeit geprüft; direkter API-Zugriff übergeht Freigabe/Rechte nicht |
| P09-12 | P0 | Kundenstart mit nächsten Tätigkeiten | Nur eigene Standorte, echte Fälligkeiten und klar benannte Datenlücken |
| P09-13 | P0 | Regression, Migration und Docker-Freigabe | Bestehende 0.8-Funktionen bleiben erhalten; Zielpaket auf dem Pilotrechner startbar |
| P09-14 | P1 | Erweiterte Vorlagen und Komfort | Mehrere ähnliche Gebäude zügig, ohne stillschweigende fachliche Vorgaben erfassen |
| P09-15 | P1 | Verbesserte Aufnahme-/Supportübersicht | Offene Aufgaben nach Verantwortlichem filtern; bereinigter Supportexport |
| P09-16 | P0 nur bei Netzwerkzugriff | Abgesicherter Kundenzugang | Alle Bedingungen aus Abschnitt 12 nachgewiesen |

P0 ist Voraussetzung für die vereinbarte Pilotfreigabe. P1 darf nach dem ersten stabilen Durchlauf ergänzt werden und darf keine offene P0-Lücke verdecken.

## 11. Abnahmetests und Pilotablauf

### 11.1 Technische und fachliche Pflichtfälle

- Betreuer legt den Beispielkunden vollständig über den Assistenten an; ein zweiter berechtigter Bearbeiter kann den bestätigten Stand nachvollziehen.
- Unbekannte Fläche, nicht vorhandene PV und echter Verbrauch von 0 bleiben drei unterscheidbare Sachverhalte.
- Fotos und PDFs bleiben nach Abbruch/Neustart erreichbar und sind für einen fremden Mandanten gesperrt.
- Speichern während Verbindungsabbruch und erneuter Klick erzeugen keine Dubletten; zwei Browser-Tabs überschreiben einander nicht ungefragt.
- Kunde mit zwei Standorten: Benutzer A sieht nur Standort A, Benutzer B nur B; direkte IDs, Downloads, Entwürfe und Aufgaben werden ebenfalls geschützt.
- Einladungen sind einmalig und zeitlich begrenzt; ein gesperrter oder noch nicht freigegebener Nutzer erhält keinen regulären Zugriff.
- Erste Ablesung zeigt einen Stand. Zweite geeignete reale Ablesung erzeugt eine nachvollziehbare Differenz einschließlich Gerätefaktor. Grenzen über Einbau/Wechsel und lokale Zeitwechsel bleiben korrekt.
- Excel-/CSV-Stapelimport, explizite Tagesgrenzen, Ablesekorrektur, historisierte Umhängung und Zählertausch funktionieren weiter.
- Rechnungsmenge, deklarierte Jahresannahme und gemessene Menge stehen getrennt; untereinander verschachtelte Zähler und Verbraucheransätze werden nicht doppelt addiert.
- Aufnahmebericht benennt Umfang, Quelle, Datenlücken und offene Aufgaben; spätere Änderungen erzeugen einen neuen Dokumentstand.
- Erinnerungstest mit synthetischen Testmessstellen erzeugt keine doppelten Nachrichten. Reale Kundenstände werden nicht künstlich zurückdatiert, um Fälligkeit zu simulieren.
- Backup wird auf separater Instanz restauriert; Anmeldung, Nachweise und Berichte öffnen sich. Unklarer Versand nach Wiederherstellung wird nicht blind erneut ausgelöst.
- Desktop und 390-Pixel-Ansicht: alle Schritte mit Tastatur bzw. Touch bedienbar, kein Seitenüberlauf durch Formulare, klare Speicher-/Fehlerrückmeldungen.
- Alle bestehenden Tests und neue 0.9-Fälle bestehen auf frischer Datenbank sowie einem migrierten 0.8-Bestand. Testzahlen werden erst nach Ausführung angegeben.

### 11.2 Erster echter Kundenpilot

1. **Vorbereitung:** Umfang, Ansprechpartner, vorhandene Gebäude-/Zählerliste, verfügbare Rechnungen/Pläne und Datenverantwortung vereinbaren. Systemprüfung und Rücksicherung vor Echtdaten abschließen.
2. **Ersttermin:** Einen vollständigen realen Standort aufnehmen, Belege und Herkunft dokumentieren, offene Angaben zuordnen. Weitere Standorte nur bei tatsächlichem Bedarf ergänzen.
3. **Übergabe:** Rechte gemeinsam ansehen, Aufnahmebericht prüfen, nächste Ablesung vereinbaren. Im lokalen Pilot übernimmt der Betreuer die Mailpit-Kontrolle; das wird dem Kunden klar erklärt.
4. **Beobachtung, vorgeschlagen 14 Tage:** Bedienprobleme sammeln, mindestens zwei echte passende Ablesungen über die tatsächliche Zeitspanne erfassen und einen Import-/Berichtslauf prüfen. Das liefert noch keinen Jahres- oder Wirksamkeitsnachweis.
5. **Abschluss:** Offene Fehler priorisieren, gemeinsame fachliche Prüfung der Berechnung, Rückmeldung des Kunden und Entscheidung über Erweiterung des Pilots.

Usability-Ziele: Ein fachlich geeigneter neuer Bediener bewältigt den vorbereiteten Beispieldatensatz ohne Entwicklerhilfe; vorgegebene Unterlagen schließen die Wartezeit auf externe Angaben aus. Richtwert für den Beispieldurchlauf: 30–45 Minuten. Mindestens 80 % der Aufgaben sollen ohne mündliche Erklärung durch den Entwickler gelingen. Es gibt keinen Datenverlust, keinen Mandantenübergriff und keinen offenen Fehler, der falsche Verbrauchs-/Rechteaussagen erzeugt. Diese Ziele sind mit beobachteten Versuchen zu prüfen, keine bereits erreichten Kennzahlen.

## 12. Zusätzliche Freigabe für selbstständigen Kundenzugang

Soll der Kunde außerhalb des betreuten lokalen Rechners zugreifen, werden **vor** dessen Freischaltung zusätzlich geprüft und eingerichtet:

- Festgelegter Zugangsweg: betrieblich verwaltetes Netzwerk/VPN oder bewusst betriebener HTTPS-Zugang; kein zufälliger Cloud-Vorschaulink als Kundensystem.
- Gültiges TLS, externe Basis-URL, Proxy-/Forwarded-Header-Konfiguration, sichere Session-Cookies und weiterhin wirksame Begrenzung von Anmeldeversuchen.
- Individuelle Einladungen mit Ablauf und Verifikation; zweite Absicherung der Administrationskonten, bevorzugt MFA; Verfahren bei gesperrtem Zugang.
- Geklärter Mailversand: SMTP-Authentifizierung/TLS, zulässige Absender und getrennte Test-/Echtversandkonfiguration. Das aktuelle Mailpit-Hostverbot wird nur für einen ausdrücklich konfigurierten, geprüften Transport erweitert, nicht pauschal aufgehoben. Lokaler Testversand bleibt Standard.
- Erreichbarkeits-/Störungsüberwachung, Updates, Backup-Verantwortung und Supportkontakt; Datenablage und Zugriff des Betreibers sind festgelegt.
- Sicherheits-/Datenschutzprüfung gemäß Masterprompt vor einer produktiven Bereitstellung. Über welche Hostinglösung und Verantwortlichkeit dies erfolgt, ist eine Betriebsentscheidung außerhalb der reinen Formularentwicklung.

Solange diese Nachweise fehlen, bleibt die Freigabe auf den vereinbarten betreuten lokalen Pilot beschränkt. Ein Zugriff aus dem Kundennetz ist nicht mit der privaten lokalen Testinstanz gleichzusetzen.

## 13. Entscheidung für den Beginn

Der nächste konkrete Umsetzungsschritt ist **Paket A plus das Modell für einen fortsetzbaren Aufnahmevorgang**, gefolgt vom kleinen vollständigen Durchlauf aus Abschnitt 9. Danach werden wiederholbare Aufnahme und Belege ergänzt. Die 0.9-Freigabe erfolgt anhand der Pflichtfälle und eines dokumentierten Testkundenablaufs; sie wird nicht allein durch eine neue Versionsnummer erklärt.

## Quellen und Nachprüfbarkeit

- [Masterprompt](MASTERPROMPT.original.md): insbesondere Abschnitte 4, 6, 7, 8, 10–14, 16, 19, 21–24.
- [Dokumentierter Stand 0.8](VERSION-0.8.md) und [Prüfbericht 0.8](PRUEFBERICHT.md).
- [Kundenanlage](../backend/CustomerEndpoints.cs), [Benutzeranlage](../backend/UserEndpoints.cs), [Betriebsmodus](../backend/Program.cs), [Compose-Konfiguration](../compose.yaml).
- [Technische Modelle](../backend/TechnicalModels.cs), [bestehende technische Aufnahme](KATASTER.md), [Berichtsarchiv](../backend/GeneratedReports.cs), [Erinnerungsdienst](../backend/Reminders.cs).
- Designreferenz aus dem Auftrag: WISO-Steuersoftware / Buhl. Eigener Ablaufentwurf; keine behauptete Live-Prüfung einer aktuellen WISO-Version.
