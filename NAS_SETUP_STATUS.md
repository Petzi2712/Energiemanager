# sysDATIQ auf WD My Cloud Mirror Gen 1

**Status – Installation auf WDBZVM0040JWT-20 gesperrt.** Das NAS und der Windows-PC wurden in dieser Sitzung nicht erreicht. Es wurden weder Firmware noch RAID, Daten, Lüfter, Router, SSH-Konfiguration oder U-Boot geändert. Branch `nas-armhf` basiert auf sysDATIQ 1.0.1, Commit `90f78a5`. Der Branch enthält einen Linux-Laborstand und die Nur-Lese-Diagnose. Es gibt kein freigegebenes WD-Image.

## Nachweise und Grenzen

1. **Zugang.** Die Arbeitsumgebung ist Linux x86-64 in der Cloud. Sie hat kein Windows-Benutzerprofil und keine bestätigte Route in das private Heimnetz. Der Verbindungsversuch zu 192.168.178.96 Port 22 wurde vor der Anmeldung abgewiesen. Das belegt keinen Ausfall des NAS. Der hier installierte OpenSSH-Client bietet ssh-dss nicht an. Es wurde kein Kennwort abgefragt oder übertragen.
2. **Firmwarekopien.** Die früheren sieben erfolgreichen Vergleiche stammen aus dem Arbeitsauftrag. Beide realen Verzeichnisse waren unerreichbar. Keine neue Bestätigung. Sieben passende SHA-256-Werte belegen gleiche Kopien. Für eine Wiederherstellung fehlen insbesondere ein getesteter Rettungsstart, das genaue Dump-Verfahren mit ECC/OOB- und Bad-Block-Behandlung sowie eine unabhängig geprüfte Sicherung der Nutzerdaten. RAID 1 ersetzt diese nicht.
3. **Board.** Das [Fox_exe-Archiv](https://fox-exe.ru/WDMyCloud/) trennt Mirror, Mirror Gen2 und EX2. Im [Mirror-Bootlog](https://fox-exe.ru/WDMyCloud/WDMyCloud-Mirror/Developing/bootlog.txt) stehen RD-88F6710_ALpha_KingsCanyon, MV6710 A1, Armada 370 und 3.2.40. Das ist eine plausible Zuordnung aus Fremddaten. Eine Bestätigung der exakten Modellrevision, der installierten 2.13.108 oder der Wiederherstellung am eigenen Gerät fehlt.
4. **Datenverlust.** Die [Anleitung im Mirror-Debian-Verzeichnis](https://fox-exe.ru/WDMyCloud/WDMyCloud-Mirror/Debian/info.txt) warnt wörtlich „ALL DATA WILL BE LOST!“. Sie weist md1 dem Root-Dateisystem und md2 den Nutzerdaten zu. Auf dem Ziel liegt laut Auftrag der Datenbestand auf md1. Ihr Rückweg verändert NAND vor Erreichen der Rettungsumgebung. Das angebotene Jessie-System mit altem Kernel ist keine gepflegte Debian-12-Installation. Auch die dortigen Entwicklungs-Kernel belegen keine sichere Lösung. Der geprüfte [OpenWrt-Profilkatalog](https://downloads.openwrt.org/releases/24.10.0/targets/mvebu/cortexa9/profiles.json) enthält Mirror Gen2. Keine Übertragung auf Gen1. Keine nachgewiesene sichere LAN-Firmware für die angegebene Revision gefunden.
5. **Temporärer Start.** Das Vorhandensein von bootm und tftpboot belegt keinen erreichbaren U-Boot-Prompt über LAN. Ein TFTP-Server im Recovery kann Images dauerhaft schreiben. Die tatsächliche Auslösung und das Fehlerverhalten sind unbestätigt. kexec-Unterstützung ist offen. Ohne geprüften Weg zurück gibt es keinen Bootversuch. Keine Flash-, Reset-, Recovery- oder Dienstbefehle in der WD-Diagnose.
6. **Hardwaretests offen.** Reale Instanz, SMART, RAID-Synchronisation, Mounts, Temperatur, Lüfterkennlinie, SMB3, Stromausfall, Kaltstart und Dauerlast konnten nicht verifiziert werden. Keine Installation oder Änderung der fünf Herstellerprogramme. Ihre tatsächliche Logik bleibt bis zum Zugriff unbekannt.

## ARM-Experiment

[Debian armhf](https://www.debian.org/releases/bookworm/armhf/ch02s01.en.html) setzt ARMv7 und VFPv3 voraus. Der OS-Port allein sagt nichts über Treiber und Benutzerprogramme aus. [Microsofts Plattformtabelle](https://github.com/dotnet/core/blob/main/release-notes/10.0/supported-os.md) nennt Arm32 und moderne glibc. Für OS 3 ist diese Basis nicht nachgewiesen.

- Über die [Microsoft-Metadaten](https://builds.dotnet.microsoft.com/dotnet/release-metadata/10.0/releases.json) die SHA-512-Prüfsummen des ARM32-Runtime- und ASP.NET-Core-Archivs 10.0.16 geprüft. Das [ASP.NET-Paket](https://builds.dotnet.microsoft.com/dotnet/aspnetcore/Runtime/10.0.16/aspnetcore-runtime-10.0.16-linux-arm.tar.gz) hatte SHA-256 `9b2355b34982603c446919cb4b76d7c0d67f9076a4353c87e07b22ded19081f3`.
- QEMU user 10.0.13 mit Debian-13-armhf-Bibliotheken, CPU-Modell `cortex-a9,neon=off,vfp-d32=off`. Dies emuliert die Registereinschränkung, nicht das vollständige WD-Board. `dotnet --info` funktioniert. Der Start von Energy.Api.dll und der Healthcheck brechen jeweils mit SIGILL, Exit 132, ab. Der Instruktionstrace zeigt `vcvt.f64.u32 d16, s0` bei 0x40c373be in der ausführbaren Abbildung von libhostfxr.so. VFPv3-D16 bietet nur d0 bis d15. Die ELF-Angabe VFPv3-D16 von libcoreclr.so reicht daher nicht als Kompatibilitätsnachweis für das Paket.
- Mit freigeschaltetem D32 und NEON erreicht der Kontrolllauf EF Core, scheitert jedoch in der Modellvalidierung mit NullReferenceException. Die Ursache des zweiten Fehlers ist offen. Weder ein positiver ARM-Lauf noch die Unmöglichkeit jeder anderen Laufzeit sind damit belegt.
- Zur Reproduktion in einem isolierten Labor mit passenden ARMHF-Bibliotheken und entpackter Runtime gilt folgender Test. Kein NAS-Zugriff erforderlich.

```bash
ulimit -c 0
qemu-arm -L "$ARM_SYSROOT" -cpu cortex-a9,neon=off,vfp-d32=off -d in_asm -D arm.trace "$ARM_RUNTIME/dotnet" Energy.Api.dll --healthcheck
```

## Änderungen und Ergebnisse im Labor

| Bereich | Ergebnis |
|---|---|
| Compose und bisherige Skripte | compose.yaml, Dockerfiles und scripts/ bleiben für das bisherige Profil. Die bisherigen Betriebsabläufe setzen Docker-Volumes, Azurite und Mailpit voraus. Die neuen Skripte sind davon getrennt. |
| Datenbank | PostgreSQL 17 beibehalten. Npgsql, jsonb, Arrays, transaktionale Advisory Locks und bestehende EF-Migrationen benötigen für SQLite einen eigenen Port mit Vergleichstests. Kein automatischer Datenbankwechsel. |
| Backend | ASP.NET Core 10, EF Core, bestehende Benutzerrollen, Kennzahlen, PDFsharp und ClosedXML bleiben. Das NAS-Profil erwartet eine separate Datenbank ohne Demozugänge. Kein Import vorhandener Azure-Blobs. |
| Speicher | Private lokale Dateien mit temporärer Datei und atomarem Umbenennen. Keine Azurite-Instanz nötig. Magick.NET 15.0.0 enthält Linux-x64 und ARM64, kein ARM32. Der NAS-Build lässt die nativen Magick-Dateien weg. JPEG/PNG werden mit Python und Pillow einzeln verarbeitet. Bildausgabe kann sich von Magick.NET unterscheiden. |
| Frontend | React/Vite auf Buildrechner erstellt. Der Server benötigt kein Node.js. Release im Labor rund 29 MiB ohne OS, Laufzeit und Datenbank. |
| E-Mail | SMTP mit STARTTLS und Anmeldung für Reset, Einladung und Erinnerung. Automatischer IMAPS-Abruf als getrennter Timer. Rohmails liegen im privaten Eingang. Keine automatische fachliche Zuordnung, kein Postfach in der Weboberfläche. Keine echten Providerkonten getestet. |
| Praxistest x86-64 | Release-Build und Manifest geprüft. PostgreSQL in isoliertem Laborcontainer, API direkt unter Linux. HTTPS-Anmeldung, Passwortwechsel, Kunde, Standort, Messstelle, 1.8.0 und 2.8.0, Foto-Upload, Umwandlung und Abruf erfolgreich. Keine Vollabnahme aller bisherigen Funktionen. |
| Rücksicherung und Neustart | pg_dump und pg_restore in separate Datenbank, Dokumente und Schlüssel kopiert. Nginx 1.26.3 mit lokalen Testpfaden, Testzertifikat und Laborports. Chromium-Anmeldung über HTTPS zeigte 12 kWh Bezug und 8 kWh Einspeisung. Nach API-Prozessneustart waren Messwerte und Bild weiter abrufbar. Kein echter Systemneustart. |
| Ressourcen | API im x86-64-Labor ca. 210 MiB nach Start, bis rund 263 MiB RSS nach Anwendungs- und Mailtests, ohne Datenbank, Webserver, Bildprozess und OS. Keine Prognose für ARM. Für 512 MiB fehlt ein tragfähiger Lastnachweis. |
| E-Mail-Labor | Lokale Gegenstellen mit Testzertifikat. SMTP STARTTLS, AUTH und Annahme der Passwort-Mail erfolgreich. IMAPS mit EXAMINE und BODY.PEEK, erneuter Poll ohne Dublette. Vier Offline-Tests für UID-Wechsel, abgebrochene und übergroße Nachrichten sowie Bildverarbeitung bestanden. |
| Skripte | ShellCheck und Syntaxprüfungen erfolgreich. systemd-Unitprüfung mit lokal angepasstem dotnet-Pfad, kein systemd-Livebetrieb. PowerShell 7.6.11 unter Linux mit SSH-Testdouble und sieben synthetischen Dumps, Positiv- und Negativtest bestanden. Keine reale Ausführung unter Windows. Installation, Update und komplette Betriebsabläufe bleiben auf einem echten Ersatzhost abzunehmen. |

## Entscheidung und nächster Zugang

Für den Betrieb empfiehlt sich ein separater gepflegter x86-64-Rechner mit SSD und ausreichend RAM. Die alte WD-Firmware nicht ins Internet stellen. Keine FRITZ!Box-Freigaben. Kein produktiver Einsatz vor Abnahme von Zugriffsschutz, TLS, Backup, Datenschutz und Lastverhalten.

Eine Sitzung direkt auf dem Windows-PC mit LAN-Zugriff würde die noch offene Lesediagnose ermöglichen. Alternativ lokal nach Prüfung `nas/WD-Pruefung.cmd` starten. Einmalige Kennworteingabe nur in OpenSSH. Keine Übermittlung von Schlüsseln, Passwörtern oder NAND-Dumps. Der Bericht in %USERPROFILE% enthält Geräteinformationen. Seriennummern vor Weitergabe prüfen. Der Prüfablauf schreibt nur lokal einen Bericht. Bei unbekanntem Hostschlüssel, fehlendem DSS, abweichender Dump-Größe oder uneindeutiger Benennung stoppt er.

[Laborbetrieb und Skripte](nas/README.md)
