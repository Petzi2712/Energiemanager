# Linux-Laborprofil ohne Docker

**Kein WD-Installer.** Der [Status](../NAS_SETUP_STATUS.md) erklärt die Blocker und den Testumfang. Auf einer WD-Appliance ist nur die Lesediagnose vorgesehen. Für die Systemdienste ist ein separates, bereits gepflegtes x86-64-Debian mit systemd erforderlich.

## Prüfung im Windows-LAN

ZIP vollständig entpacken. Im Ordner nas die Dateien WD-Pruefung.ps1 und wd-readonly.sh prüfen. WD-Pruefung.cmd ruft die PowerShell-Datei ohne Änderung der Ausführungsrichtlinie auf. Benötigt werden Windows OpenSSH mit Unterstützung für den alten Hostschlüssel, ein aus vertrauenswürdiger Quelle bestätigter Eintrag in known_hosts und die vorhandenen Kopien unter %USERPROFILE%\WD_Firmware_Backup. Die Skripte laden keine Firmware und führen kein WD-Updateprogramm aus.

Die Prüfroutine erwartet eindeutige Namen wie mtd0.bin bis mtd6.bin mit identischen Dateinamen auf dem NAS. Zulässig sind ASCII-Buchstaben, Ziffern, Punkt, Unterstrich und Bindestrich. Der Größenvergleich geht von den sieben im Auftrag genannten logischen Partitionsgrößen aus. Bei abweichenden Dump-Konventionen die Ursache prüfen und keine Sicherungen ändern. Der Bericht erfasst unter anderem Werkzeug-Hashes und gefilterte Operationsnamen. Diese Liste allein belegt keinen Kontrollfluss.

## Voraussetzungen für den Ersatzhost

- Dedizierter Linux-Host mit Debian, systemd, curl, OpenSSL, Nginx, PostgreSQL-Server und passenden Clienttools, Python 3 mit python3-pil sowie gepflegter ASP.NET Core Runtime 10 unter /usr/bin/dotnet. Keine Paketinstallation durch das Betriebsskript. Die Standard-Nginx-Seite und bestehende Listen-Adressen vorab auf unbeabsichtigte Freigaben prüfen.
- Lokale PostgreSQL-Loginrolle sysdatiq_nas ohne Superuser-Rechte und mit eigenem langem Passwort. Bei Neuinstallation leere Datenbank sysdatiq_nas im Besitz dieser Rolle. Für die Wiederherstellung nur die Rolle bereitstellen. TCP auf 127.0.0.1 mit Passwortauthentifizierung. Der Dienst braucht Schreib- und Migrationsrechte ausschließlich für die dedizierte Datenbank.
- Geschütztes Dateisystem für /etc/sysdatiq und /var/lib/sysdatiq sowie /var/lib/sysdatiq-inbox. Die Schlüssel und Rohmails benötigen Verschlüsselung des Datenträgers. Für die systemd-Credential-Quelldateien gelten root und Modus 0600. Sie enthalten lokal Klartext und sind separat verschlüsselt zu sichern. Keine Zugangsdaten in Git, Prozessargumenten oder Logs.
- Interner HTTPS-Name mit gültigem Zertifikat und passendem Schlüssel unter /etc/sysdatiq/server.crt und server.key. Die Vorlage bindet nur 127.0.0.1:443. Für den ersten lokalen Test muss der Name auf Loopback zeigen. Netzwerkbetrieb setzt eine eigene geprüfte Bindung, DNS und lokale Firewallregeln voraus. Keine automatische LAN- oder WAN-Freigabe.
- Anbieter mit SMTP STARTTLS auf 587 und IMAPS auf 993 mit App-Passwörtern. Absender für das Konto freigeben. Kein OAuth-only-Konto. Die Anmeldedaten werden getrennt interaktiv über configure.py erhoben. Nach dem ersten Passwortwechsel App.AdminPassword aus app.json entfernen. Die eingerichtete Instanz startet mit dem gespeicherten Benutzer. Bei einer leeren Datenbank muss wieder ein Initialpasswort vorhanden sein.

## Ablauf

Auf dem Buildrechner mit Node 24, .NET SDK 10 und den Lockdateien im Projektstamm ausführen. Die Ausgabe ist ein Verzeichnis, das vollständig auf den Laborhost übertragen wird. Für bereits vollständig wiederhergestellte Abhängigkeiten ist OFFLINE=1 möglich.

```bash
bash nas/build.sh /tmp/sysdatiq-release
/usr/bin/python3 -B nas/test_nas.py
```

Auf dem dedizierten Zielsystem nach Prüfung des Quellstands und der Voraussetzungen. Das Manifest schützt vor Transportfehlern. Es ersetzt keine Authentifizierung der Paketquelle. Das Release-Verzeichnis muss gegen fremde Änderungen geschützt sein. Die Installation richtet Systembenutzer, Units, Nginx-Konfiguration und Autostart ein. Die API migriert beim Start. Der IMAP-Timer liest das Postfach ab der Aktivierung. Vor dem ersten Start nur ein dafür vorgesehenes Testpostfach verwenden.

```bash
sudo python3 nas/configure.py
sudo bash nas/manage.sh install /opt/staging/sysdatiq-release
bash nas/manage.sh diagnose
```

Für den Betrieb sind ein Ziel auf einem getrennten verschlüsselten Medium, ausreichender Platz und jeweils ein neuer Sicherungsordner erforderlich.

```bash
sudo bash nas/manage.sh backup /media/backup/stand-001
sudo bash nas/manage.sh verify /media/backup/stand-001
sudo bash nas/manage.sh update /opt/staging/sysdatiq-neu /media/backup/vor-update-002
```

Die Sicherung stoppt kurzzeitig API und Abruf. Enthalten sind PostgreSQL-Dump, Dokumente, Datenschutzschlüssel, Eingang und Abrufstand. **Separat sichern** sind /etc/sysdatiq, angepasste Nginx-Konfiguration, PostgreSQL-Rollenzugang und exakt passendes Release. Bei Update bleibt die Nginx-Konfiguration erhalten. Prüfen, ob ein Abgleich erforderlich ist. Bei Startfehlern keine alte API ungeprüft gegen eine neu migrierte Datenbank starten.

Wiederherstellung ausschließlich aus einem vertrauenswürdigen Backup auf einem leeren Ersatzsystem. Vor dem Start in einem isolierten Netz die externen Mailzugänge deaktivieren oder durch Testkonten ersetzen. Die neue Datenbank und die Datenverzeichnisse dürfen noch nicht existieren. Nach dem Restore müssen Zertifikat und separat gesicherte Zugangsdaten vorliegen.

```bash
sudo bash nas/manage.sh verify /media/backup/stand-001
sudo bash nas/manage.sh restore /media/backup/stand-001
sudo bash nas/manage.sh install /opt/staging/passendes-release
```

Anschließend Anmeldung, Zählerstände, Dateien und Rechte mit dem Original vergleichen. Zusätzlich Systemneustart, Sicherungszeitraum, Protokolle und Speicherverbrauch beobachten. Das Skript überschreibt keine bestehende Datenbank. Nach einem abgebrochenen Restore ist eine manuelle Prüfung der Teilinstallation erforderlich.

## Posteingang

Der Timer ruft im Abstand von fünf Minuten nur INBOX ab. Maximal 25 Nachrichten je Lauf, von der ältesten UID an. Dateien liegen unter /var/lib/sysdatiq-inbox nach Konto, UIDVALIDITY und UID getrennt. IMAP verwendet schreibgeschützten Zugriff und setzt keine Gelesen-Markierung. Nachrichten über 12 MiB werden auf dem Server belassen und lokal markiert. Verbindungsfehler werden ohne Nachrichtentexte und Anmeldedaten im Journal protokolliert. Die Dienste verarbeiten keine Anhänge automatisch. Speicherquoten, Löschfristen, Virenschutz und fachliche Zuordnung sind vor Echtdatenbetrieb festzulegen. Angenommene SMTP-Nachrichten sind keine garantierten Zustellungen.
