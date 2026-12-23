import { useEffect, useState } from "react";
import { CategoryIcon } from "./CategoryIcon";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, request } from "./api";
import { Dialog, ErrorBox } from "./ui";

type Status = {
  current: string;
  latest: string | null;
  upgrade: boolean;
  offer: null | {
    ticket: string;
    previous: string | null;
    message: string;
    busy: boolean;
    commit: string | null;
    canEnable?: boolean;
    mode?: "background" | "manual";
    checkedAt?: number;
    failed?: boolean;
  };
};
type Job = { action: "update" | "rollback"; version: string; ticket: string };
type Check = {
  action: "check" | "background";
  version: string;
  ticket: string;
};

const key = ["software-updates"];
export function UpdateIcon({ onClick }: { onClick: () => void }) {
  const { data } = useQuery({
    queryKey: key,
    queryFn: () => api<Status>("/updates/"),
    enabled: false,
  });
  if (!data?.upgrade || data.offer?.busy) return null;
  const label =
    "Update auf " + data.latest + " verfügbar · Zu den Einstellungen";
  return (
    <button
      className="update-icon"
      title={label}
      aria-label={label}
      onClick={onClick}
    >
      <CategoryIcon name="update" />
    </button>
  );
}

function Setup({
  offer,
  enable,
  disabled,
}: {
  offer: Status["offer"];
  enable: () => void;
  disabled: boolean;
}) {
  const [confirm, ask] = useState(false);
  const supported = offer?.mode === "manual" && offer.canEnable;
  return (
    <div className="connection-setup">
      <h3>Automatischer Start unter Windows</h3>
      <p>
        Der lokale Dienst verbindet sich bei der Windows-Anmeldung mit Docker
        Desktop und prüft GitHub alle fünf Minuten. Updates und Rollbacks
        starten erst nach Ihrer Bestätigung in sysDATIQ.
      </p>
      {supported && (
        <button
          className="primary"
          disabled={disabled}
          onClick={() => ask(true)}
        >
          Autostart aktivieren
        </button>
      )}
      <details className="update-setup" open={!supported}>
        <summary>
          {supported
            ? "Alternative Einrichtung"
            : "Windows-Verbindung einrichten"}
        </summary>
        <p>
          Einmalig auf dem PC mit Docker Desktop und Python ab 3.10 einrichten.
          Die Datei enthält den vollständigen Windows-Assistenten.
        </p>
        <a
          className="setup-download"
          download="sysDATIQ-Setup.pyzw"
          href="/sysDATIQ-Setup.pyzw"
        >
          Windows-Einrichtung herunterladen
        </a>
        <ol>
          {offer && (
            <li>
              Nach Abschluss laufender Updates das bisherige Update-Fenster
              schließen. Docker Desktop und sysDATIQ weiterlaufen lassen.
            </li>
          )}
          <li>
            <strong>sysDATIQ-Setup.pyzw</strong> öffnen, den bestehenden
            Installationsordner auswählen und „Aktivieren“ bestätigen.
          </li>
          <li>
            Die Verbindung erscheint hier automatisch. Über die gleiche Datei
            lässt sich der Autostart deaktivieren.
          </li>
        </ol>
      </details>
      {confirm && (
        <Dialog
          title="Automatischen Start bestätigen"
          onClose={() => ask(false)}
        >
          <p>
            Der laufende Update-Helfer richtet auf diesem Docker-Rechner den
            Autostart für das aktuelle Windows-Konto ein und übergibt die
            Verbindung an den Hintergrunddienst. Beim Anmelden startet auch das
            bestehende sysDATIQ-Projekt.
          </p>
          <div className="button-row">
            <button onClick={() => ask(false)}>Abbrechen</button>
            <button
              className="primary"
              onClick={() => {
                ask(false);
                enable();
              }}
            >
              Autostart bestätigen
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}

export function SoftwareUpdates({
  compact,
  show,
}: {
  compact: boolean;
  show: () => void;
}) {
  const cache = useQueryClient();
  const [refreshing, checkingNow] = useState(false);
  const [dialog, open] = useState<Job | null>(null);
  const [error, fail] = useState<unknown>();
  const [sending, sendState] = useState(false);
  const [pending, wait] = useState<Job | Check | null>(null);
  const q = useQuery({
    queryKey: key,
    queryFn: () => api<Status>("/updates/"),
    refetchInterval: (query) =>
      pending || query.state.data?.offer?.busy
        ? 3000
        : compact
          ? 30000
          : query.state.data?.offer
            ? 12000
            : 5000,
    retry: false,
  });
  const health = useQuery({
    queryKey: ["version-after-update", pending?.ticket],
    enabled: pending?.action === "update" || pending?.action === "rollback",
    queryFn: () => api<{ version: string }>("/health"),
    refetchInterval: 5000,
    retry: false,
  });
  const data = q.data;
  const offer = data?.offer;
  const enabling = pending?.action === "background";
  const checking = pending?.action === "check" || enabling;
  const success =
    pending &&
    !checking &&
    (health.data?.version === pending.version ||
      data?.current === pending.version);
  const running =
    offer?.busy || !!(pending && pending.ticket === offer?.ticket);
  useEffect(() => {
    if (!success) return;
    const timer = window.setTimeout(() => location.reload(), 1500);
    return () => window.clearTimeout(timer);
  }, [success]);
  useEffect(() => {
    // A changed ticket marks the end of a check or an unsuccessful switch.
    if (
      pending &&
      offer &&
      !offer.busy &&
      offer.ticket !== pending.ticket &&
      !success
    )
      wait(null);
    if (checking && data && !offer && !q.isError) wait(null);
  }, [pending, offer, success, checking, data, q.isError]);

  async function send(job: Job | Check) {
    fail(undefined);
    sendState(true);
    try {
      await request("/updates/", "POST", job);
      wait(job);
      open(null);
      void q.refetch();
    } catch (e) {
      fail(e);
      wait(null);
      void q.refetch();
    } finally {
      sendState(false);
    }
  }
  async function refresh() {
    fail(undefined);
    if (data && offer?.mode)
      void send({
        action: "check",
        ticket: offer.ticket,
        version: data.current,
      });
    else if (!offer) {
      checkingNow(true);
      try {
        cache.setQueryData(key, await api<Status>("/updates/?refresh=true"));
      } catch (e) {
        fail(e);
      } finally {
        checkingNow(false);
      }
    } else void q.refetch();
  }
  if (success)
    return (
      <p className="notice">
        Version {pending.version} läuft.{" "}
        <button onClick={() => location.reload()}>Oberfläche neu laden</button>
      </p>
    );
  if (compact)
    return data && (running || offer?.failed) ? (
      <p className="notice">
        {running
          ? "Vorgang läuft."
          : offer?.failed
            ? offer.message
            : "sysDATIQ " + data.latest + " ist verfügbar."}{" "}
        <button onClick={show}>Zu den Einstellungen</button>
      </p>
    ) : null;
  return (
    <section className="panel software-update">
      <div className="section-heading">
        <h2>Software-Updates {data && "· " + data.current}</h2>
        <button
          disabled={q.isFetching || !!running || sending || refreshing}
          onClick={refresh}
        >
          {enabling
            ? "Autostart wird eingerichtet …"
            : checking || refreshing
              ? "Prüfung läuft …"
              : "Jetzt prüfen"}
        </button>
      </div>
      {q.isLoading && <p>Versionsstand wird geprüft …</p>}
      {q.error && !pending && <ErrorBox error={q.error} />}
      {!dialog && <ErrorBox error={error} />}
      {data && (
        <>
          <p className="subtle">
            {offer?.mode === "background"
              ? "Hintergrunddienst verbunden"
              : offer
                ? "Update-Verbindung aktiv"
                : "Update-Verbindung fehlt"}
            {offer?.checkedAt
              ? " · Letzte Prüfung " +
                new Date(offer.checkedAt * 1000).toLocaleString("de-DE", {
                  dateStyle: "short",
                  timeStyle: "short",
                })
              : ""}
          </p>
          {!running && (
            <p role="status" className={data.upgrade ? "notice" : ""}>
              {data.upgrade
                ? "Version " + data.latest + " ist auf GitHub verfügbar."
                : data.latest
                  ? "Keine neuere Version verfügbar."
                  : "GitHub-Prüfung derzeit nicht möglich."}
            </p>
          )}
          {offer?.message && (
            <p role="status" className={offer.failed ? "notice error" : ""}>
              {offer.message}
            </p>
          )}
          {pending && !checking && (running || q.isError || !offer) && (
            <p role="status">
              Auftrag bestätigt. Während des Neustarts wird die Verbindung kurz
              unterbrochen. sysDATIQ prüft den Start automatisch.
            </p>
          )}
          {offer && !running && !q.isError && (
            <div className="button-row">
              {data.upgrade && data.latest && (
                <button
                  className="primary"
                  onClick={() => {
                    fail(undefined);
                    open({
                      action: "update",
                      version: data.latest!,
                      ticket: offer.ticket,
                    });
                  }}
                >
                  Auf {data.latest} aktualisieren
                </button>
              )}
              {offer.previous && (
                <button
                  onClick={() => {
                    fail(undefined);
                    open({
                      action: "rollback",
                      version: offer.previous!,
                      ticket: offer.ticket,
                    });
                  }}
                >
                  Rollback auf {offer.previous}
                </button>
              )}
            </div>
          )}
          {offer?.mode === "background" && (
            <p className="subtle">
              Automatischer Start aktiv. Die Anwendung prüft alle fünf Minuten
              auf Updates.
            </p>
          )}
          {offer?.mode !== "background" && !running && !pending && (
            <Setup
              offer={offer ?? null}
              disabled={sending || q.isError}
              enable={() =>
                offer &&
                void send({
                  action: "background",
                  ticket: offer.ticket,
                  version: data.current,
                })
              }
            />
          )}
        </>
      )}
      {dialog && (
        <Dialog
          title={
            dialog.action === "update"
              ? "Update bestätigen"
              : "Rollback bestätigen"
          }
          onClose={() => {
            if (!sending) {
              open(null);
              fail(undefined);
            }
          }}
        >
          <p>
            sysDATIQ {data?.current} → {dialog.version}
          </p>
          {dialog.action === "update" ? (
            <p>
              sysDATIQ lädt den geprüften Stand von GitHub (
              {offer?.commit?.slice(0, 10)}), baut die Anwendung und kopiert bei
              gestoppten Diensten die Daten. Dabei wird zusätzlich Platz für
              alle vier Docker-Volumes benötigt.
            </p>
          ) : (
            <p className="notice">
              Der frühere Datenstand vor dem Update wird wieder aktiv.
              Änderungen seit dem Update bleiben getrennt im gestoppten Projekt
              und werden nicht übernommen. Bereits versandte E-Mails lassen sich
              nicht zurückholen.
            </p>
          )}
          <p>
            Alle Benutzer müssen ihre Arbeit speichern. Während der Umschaltung
            ist die Anwendung nicht erreichbar. Eine externe Sicherung wird
            empfohlen.
          </p>
          <ErrorBox error={error} />
          <div className="button-row">
            <button
              disabled={sending}
              onClick={() => {
                open(null);
                fail(undefined);
              }}
            >
              Abbrechen
            </button>
            <button
              className="primary"
              disabled={sending}
              onClick={() => void send(dialog)}
            >
              {dialog.action === "update"
                ? "Update starten"
                : "Früheren Stand aktivieren"}
            </button>
          </div>
        </Dialog>
      )}
    </section>
  );
}
