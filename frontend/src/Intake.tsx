import { useEffect, useRef, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, download, type Customer, type User } from "./api";
import { Dialog, Field, ErrorBox } from "./ui";
import {
  emptyNode,
  localInput,
  media,
  units,
  type Tree,
  type Node,
  type Document,
  type Detail,
  type PointView,
} from "./technical/types";
import { CopyNode } from "./technical/CopyNode";
import { Documents, ReadingForm } from "./technical/readings";
import { ExcelTools } from "./technical/ExcelTools";
import { NodeForm } from "./technical/forms";
import { ReminderSettings } from "./ReminderSettings";

type Task = {
  id: string;
  text: string;
  owner: string;
  due: string | null;
  done: boolean;
};
type Answers = Record<string, string>;
type Draft = {
  step: number;
  version: number;
  answers: Answers;
  saved: string;
  editor: string;
  status: string;
  reportId?: string;
};
type Review = {
  check: string;
  lines: string[];
  rights: string[];
  issues: { step: number; key: string; message: string; blocking: boolean }[];
};
type Props = {
  customer: Customer | null;
  onClose: () => void;
  compact: () => void;
  users: (c: Customer) => ReactNode;
};
const chapters = [
  "Unternehmen",
  "Standorte und Gebäude",
  "Versorgung und Belege",
  "Messstellen",
  "Verbraucher",
  "Zugänge und Ableseplan",
  "Prüfung",
  "Übergabe",
];
const templates: Record<string, string[]> = {
  "Büro / Verwaltung": ["LED", "IT / Server", "Lüftung"],
  "Werkstatt / Produktion": ["Maschine", "Druckluft", "Pumpe", "LED"],
  "Lager / Logistik": ["LED", "Kälte", "Tor", "Förderband"],
  Individuell: ["Beleuchtung", "Wärme", "IT", "Pumpe", "Kälte"],
};
const list = (values: string[]) =>
  Object.fromEntries(values.map((v) => [v, v]));
const pref = "sysdatiq.intake.autocomplete";
function Toggle({
  enabled,
  set,
}: {
  enabled: boolean;
  set: (v: boolean) => void;
}) {
  return (
    <label className="checkbox">
      <input
        type="checkbox"
        checked={enabled}
        onChange={(e) => {
          set(e.target.checked);
          localStorage.setItem(pref, String(e.target.checked));
        }}
      />
      Autovervollständigung
    </label>
  );
}
export function IntakeDialog(props: Props) {
  const [customer, setCustomer] = useState(props.customer);
  const [enabled, set] = useState(() => localStorage.getItem(pref) !== "false");
  const [key] = useState(() => crypto.randomUUID());
  const [identity, update] = useState({
    name: "",
    number: "",
    contact: "",
    address: "",
  });
  const [error, fail] = useState<unknown>();
  const [busy, lock] = useState(false);
  const toggle = <Toggle enabled={enabled} set={set} />;
  if (customer)
    return (
      <Interview
        customer={customer}
        users={props.users}
        enabled={enabled}
        toggle={toggle}
        close={props.onClose}
      />
    );
  const abandon = () =>
    !busy &&
    (!Object.values(identity).some(Boolean) ||
      confirm("Ungespeicherte Angaben verwerfen?"));
  return (
    <Dialog
      title="Geführte Erstaufnahme"
      onClose={() => abandon() && props.onClose()}
    >
      {toggle}
      <h3>Für welches Unternehmen nehmen wir Daten auf?</h3>
      <p>
        Mit der Bestätigung wird der Kunde einmal angelegt. Der Zugang bleibt
        bis zur Freigabe gesperrt.
      </p>
      <ErrorBox error={error} />
      <form
        autoComplete={enabled ? "on" : "off"}
        onSubmit={async (e) => {
          e.preventDefault();
          lock(true);
          fail(null);
          try {
            setCustomer(
              await api<Customer>("/customers/", "POST", {
                ...identity,
                number:
                  identity.number.trim() ||
                  "K-" + key.slice(0, 8).toUpperCase(),
                creationKey: key,
              }),
            );
          } catch (e) {
            fail(e);
          } finally {
            lock(false);
          }
        }}
      >
        <div className="form-grid">
          {(["number", "name", "contact", "address"] as const).map((k, j) => (
            <Field
              key={k}
              label={
                [
                  "Kundennummer (optional)",
                  "Firmenname *",
                  "Ansprechpartner",
                  "Anschrift",
                ][j]
              }
            >
              <input
                required={j === 1}
                placeholder={j === 0 ? "Automatisch, falls leer" : undefined}
                maxLength={[40, 200, 160, 500][j]}
                autoComplete={
                  enabled
                    ? ["off", "organization", "name", "street-address"][j]
                    : "off"
                }
                value={identity[k]}
                onChange={(e) => update({ ...identity, [k]: e.target.value })}
              />
            </Field>
          ))}
        </div>
        <div className="dialog-actions">
          <button type="button" onClick={() => abandon() && props.compact()}>
            Kompakte Stammdatenanlage
          </button>
          <button className="primary" disabled={busy}>
            Kunde bestätigen und weiter
          </button>
        </div>
      </form>
    </Dialog>
  );
}

function ReadingStep({
  view,
  refresh,
}: {
  view: PointView;
  refresh: () => Promise<void>;
}) {
  const q = useQuery({
    queryKey: ["intake-reading", view.point.id, view.latestReading?.id],
    queryFn: () => api<Detail>("/meters/" + view.point.id),
  });
  const update = async () => {
    await q.refetch();
    await refresh();
  };
  return (
    <>
      <ErrorBox error={q.error} />
      {view.latestReading && (
        <Documents
          readingId={view.latestReading.id}
          documents={q.data?.documents.filter(
            (d) => d.readingId === view.latestReading?.id,
          )}
          canWrite
          onSaved={update}
        />
      )}
      <ReadingForm
        point={view}
        installations={q.data?.installations}
        installation={view.installation}
        onSaved={update}
      />
    </>
  );
}
function Interview({
  customer,
  users,
  enabled,
  toggle,
  close,
}: {
  customer: Customer;
  users: Props["users"];
  enabled: boolean;
  toggle: ReactNode;
  close: () => void;
}) {
  const id = customer.id,
    url = "/intakes/" + id;
  const cache = useQueryClient();
  const [draft, setDraft] = useState<Draft>();
  const [a, set] = useState<Answers>({});
  const tasks: Task[] = JSON.parse(a.tasks || "[]");
  const [ownerFilter, filterTasks] = useState("");
  const [busy, lock] = useState(false),
    [error, fail] = useState<unknown>(),
    [notice, say] = useState("");
  const [copy, setCopy] = useState<Node>();
  const [reading, setReading] = useState<string>();
  const [edit, editNode] = useState<Node>();
  const latest = useRef<Draft | undefined>(undefined);
  const pending = useRef(Promise.resolve());
  const op = useRef({ key: "", operation: "" });
  const step = draft?.step ?? 0;
  const dirty = draft && a !== draft.answers;
  const tree = useQuery({
    queryKey: ["technical", id],
    queryFn: () => api<Tree>("/technical/" + id + "/tree"),
  });
  const nodes =
      tree.data?.nodes.map((v) => v.node).filter((n) => n.isActive) ?? [],
    points = tree.data?.points ?? [];
  const options = (kind?: string) =>
    Object.fromEntries(
      nodes
        .filter((n) => !kind || n.kind === kind)
        .map((n) => [n.id, n.number + " · " + n.name]),
    );
  const review = useQuery({
    queryKey: ["intake-review", id, draft?.version],
    queryFn: () => api<Review>(url + "/check"),
    enabled: step >= 6,
  });
  const invoices = useQuery({
    queryKey: ["invoices", id],
    queryFn: () =>
      api<Record<string, string | number | boolean>[]>(url + "/invoices"),
    enabled: !!draft,
  });
  const docs = useQuery({
    queryKey: ["documents", a.site, "General"],
    queryFn: () =>
      api<Document[]>("/documents?nodeId=" + a.site + "&purpose=General"),
    enabled: step === 2 && !!a.site,
  });
  const accounts = useQuery({
    queryKey: ["users", id],
    queryFn: () => api<User[]>("/users/?customerId=" + id),
    enabled: step >= 5,
  });
  useEffect(() => {
    let active = true;
    api<Draft>(url + "/")
      .then((d) => {
        if (active) {
          latest.current = d;
          setDraft(d);
          set(d.answers);
        }
      })
      .catch(fail);
    return () => {
      active = false;
    };
  }, [url]);
  useEffect(() => {
    if (!dirty && !busy) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, busy]);
  function save(answers: Answers, target: number, action = "save") {
    const work = pending.current.then(async () => {
      const version = latest.current!.version;
      const body = {
        answers,
        version,
        step: target,
        action,
        check: action === "release" ? review.data?.check : undefined,
      };
      const key = JSON.stringify(body);
      if (op.current.key !== key)
        op.current = { key, operation: crypto.randomUUID() };
      const result = await api<Draft>(url + "/", "PUT", {
        ...body,
        operation: op.current.operation,
      });
      latest.current = { ...result, answers };
      setDraft(latest.current);
      fail(null);
    });
    pending.current = work.catch(fail);
    return work;
  }
  useEffect(() => {
    if (!dirty || busy || error) return;
    const timer = setTimeout(() => {
      void save(a, step).catch(fail);
    }, 750);
    return () => clearTimeout(timer);
  }, [a, busy, step, dirty, error]);
  async function run(fn: () => Promise<void>) {
    if (busy) return;
    lock(true);
    fail(null);
    say("");
    try {
      await fn();
    } catch (e) {
      fail(e);
    } finally {
      lock(false);
    }
  }
  const go = (target: number, focus?: string) =>
    run(async () => {
      await save(a, target);
      document.querySelector(".intake")?.closest("dialog")?.scrollTo(0, 0);
      if (focus) {
        const n = nodes.find((x) => x.id === focus);
        if (focus.startsWith("internal-")) filterTasks("");
        if (points.some((p) => p.point.id === focus)) setReading(focus);
        if (n) editNode(n);
        else
          requestAnimationFrame(() => {
            const el = document.getElementById("intake-" + focus);
            el?.closest("details")?.setAttribute("open", "");
            el?.querySelector<HTMLElement>("input,select,button")?.focus();
            el?.scrollIntoView();
          });
      }
    });
  const leave = () => {
    if (
      !busy &&
      (!dirty || confirm("Noch nicht gespeichert. Änderungen verwerfen?"))
    )
      close();
  };
  const change = (patch: Answers) => {
    set({ ...a, ...patch });
    say("");
  };
  const field = (
    k: string,
    label: string,
    type = "text",
    suggestions: string[] = [],
  ) => {
    const values = [...new Set(suggestions.filter(Boolean))];
    return (
      <div id={"intake-" + k}>
        <Field label={label}>
          <input
            autoComplete={enabled ? "on" : "off"}
            list={enabled && values.length ? "suggest-" + k : undefined}
            type={type}
            maxLength={500}
            step="any"
            value={a[k] ?? ""}
            onChange={(e) => change({ [k]: e.target.value })}
          />
        </Field>
        {enabled && values.length > 0 && (
          <datalist id={"suggest-" + k}>
            {values.map((v) => (
              <option key={v} value={v} />
            ))}
          </datalist>
        )}
      </div>
    );
  };
  const select = (
    k: string,
    label: string,
    choices: Answers,
    reset?: string,
  ) => (
    <div id={"intake-" + k}>
      <Field label={label}>
        <select
          value={a[k] || ""}
          onChange={(e) =>
            change({
              [k]: e.target.value,
              ...(["meterMedium", "meterUnit"].includes(k)
                ? { direction: "", parent: "", feed: "" }
                : {}),
              ...(reset ? { [reset]: "" } : {}),
            })
          }
        >
          <option value="">Bitte wählen</option>
          {Object.entries(choices).map(([v, name]) => (
            <option value={v} key={v}>
              {name}
            </option>
          ))}
        </select>
      </Field>
    </div>
  );
  const num = (k: string, label: string) => field(k, label, "number");
  const need = (keys: string) => {
    const first = keys.split(" ").find((k) => !a[k]?.trim());
    if (first) {
      const el = document.getElementById("intake-" + first);
      el?.closest("details")?.setAttribute("open", "");
      el?.querySelector<HTMLElement>("input,select")?.focus();
      const label = el?.querySelector("label")?.textContent;
      if (label) throw Error("Bitte ergänzen Sie „" + label + "“.");
    }
    if (keys.split(" ").some((k) => !a[k]?.trim()))
      throw Error(
        "Bitte die Angaben in diesem Abschnitt vervollständigen. Unbekannte Werte können als Entwurf stehen bleiben.",
      );
  };
  async function refresh() {
    await cache.invalidateQueries({ queryKey: ["technical", id] });
    await review.refetch();
  }
  async function applied(keys: string, patch: Answers = {}) {
    const next = { ...a, ...patch };
    for (const k of keys.split(" ")) delete next[k];
    set(next);
    await save(next, step);
    await refresh();
    say("Eintrag übernommen.");
  }
  async function reserve(key: string) {
    const value = a[key] || crypto.randomUUID();
    const next = { ...a, [key]: value };
    set(next);
    await save(next, step);
    return value;
  }
  const addNode = (kind: string) =>
    run(async () => {
      const site = kind === "Site",
        building = kind === "Building";
      need(
        site
          ? "siteName zone"
          : building
            ? "site buildingName"
            : "building assetNo assetName category source",
      );
      if (
        !site &&
        !building &&
        ["PV", "BHKW"].includes(a.category) &&
        a.pv !== "Vorhanden"
      )
        throw Error("Bitte die Erzeugungsanlage zuerst bestätigen.");
      if (!site && !building && !a.annual) need("watts count duration load");
      const prefix = site ? "site" : building ? "building" : "asset";
      const values = site
        ? {
            timeZone: a.zone,
            address: a.address || "",
            operatingHours: a.hours || "",
          }
        : building
          ? {
              parentId: a.site,
              usage: a.usage || "",
              usableArea: a.area ? +a.area : null,
              notes: a.areaSource || "",
              operatingHours: a.hours || "",
            }
          : {
              parentId: a.building,
              assetType: a.category,
              quantity: a.count ? +a.count : 1,
              assetRole: ["PV", "BHKW"].includes(a.category)
                ? "Generation"
                : "Consumption",
              ratedPowerW: +a.watts || 0,
              annualHours: +a.duration || 0,
              loadFactor: a.load ? +a.load : 1,
              annualEnergyValue: a.annual ? +a.annual : null,
              notes: a.source,
            };
      const result = await api<{ node: Node }>(
        "/technical/" + id + "/nodes",
        "POST",
        {
          ...emptyNode,
          intakeKey: await reserve(prefix + "Key"),
          kind,
          number:
            a[prefix + "No"] ||
            (site ? "ST-" : "GE-") + crypto.randomUUID().slice(0, 8),
          name: a[prefix + "Name"],
          ...values,
        },
      );
      await applied(
        site
          ? "siteKey siteNo siteName zone address hours document"
          : building
            ? "buildingKey buildingNo buildingName usage area areaSource hours"
            : "assetKey assetNo assetName category watts count duration load annual source",
        site
          ? { site: result.node.id }
          : building
            ? { building: result.node.id, location: result.node.id }
            : {},
      );
    });
  const addMeter = () =>
    run(async () => {
      await save(a, step);
      const keys =
        "location pointName meterMedium meterUnit direction serial factor resolution decimals start interval";
      need(keys);
      if (
        !confirm(
          "Einheit, Erfassungsbeginn und Faktor geprüft? Faktor 1 nur bei Direktmessung bestätigen.",
        )
      )
        return;
      await api("/meters/?customerId=" + id, "POST", {
        intakeKey: await reserve("meterKey"),
        number: "AUTO",
        name: a.pointName,
        nodeId: a.location,
        parentPointId: a.parent || null,
        medium: a.meterMedium,
        unit: a.meterUnit,
        direction: a.direction === "Both" ? "Import" : a.direction,
        bidirectional: a.direction === "Both",
        initialExportValue: a.direction === "Both" && a.feed ? +a.feed : null,
        at: new Date(a.start).toISOString(),
        initialValue: a.initial ? +a.initial : null,
        quantity: a.meterUnit === "m³" ? "Volumen" : "Energie",
        readingIntervalDays: +a.interval,
        notes: a.history || "",
        device: {
          number: a.serial,
          factor: +a.factor,
          decimals: +a.decimals,
          resolution: +a.resolution,
        },
      });
      await applied(keys + " pointNo meterKey parent initial feed history");
    });
  const billKeys =
    "supplier reference medium unit amount from to net gross currency verified document invoiceId revision";
  const addBill = () =>
    run(async () => {
      need("site supplier reference medium unit amount from to");
      const invoiceId = a.invoiceId || crypto.randomUUID();
      const next = { ...a, invoiceId };
      set(next);
      await save(next, step);
      await api(url + "/invoices", "POST", {
        id: invoiceId,
        revision: Number(a.revision || 0) + 1,
        siteId: a.site,
        supplier: a.supplier,
        reference: a.reference,
        medium: a.medium,
        unit: a.unit,
        amount: +a.amount,
        from: a.from,
        to: a.to,
        net: a.net ? +a.net : null,
        gross: a.gross ? +a.gross : null,
        currency: a.currency || "EUR",
        verified: a.verified === "Ja",
        documentId: a.document || null,
      });
      await invoices.refetch();
      await applied(billKeys);
    });
  const siteSelect = select("site", "Standort", options("Site"), "document");
  const power = (+a.watts * +a.count) / 1000;
  const prior = nodes.filter((n) => n.kind === "Building");
  const reviewData = review.data;
  const confirmed = draft?.answers ?? {};
  const progress = [
    confirmed.goal && confirmed.owner && confirmed.date,
    nodes.length,
    invoices.data?.length || confirmed.supplier,
    points.length,
    nodes.some((n) => n.kind === "ConsumerAsset") || confirmed.pv,
    confirmed.next && confirmed.reader,
    confirmed.task || confirmed.tasks || draft?.reportId,
    draft?.reportId,
  ];
  return (
    <Dialog title={"Erstaufnahme · " + customer.name} onClose={leave}>
      <div className="intake">
        {toggle}
        <ErrorBox
          error={
            error ||
            tree.error ||
            review.error ||
            invoices.error ||
            docs.error ||
            accounts.error
          }
        />
        {draft && (
          <>
            <p role="status">
              {dirty
                ? "Noch nicht gespeichert"
                : draft.version
                  ? draft.status +
                    " · Gespeichert um " +
                    new Date(draft.saved).toLocaleString() +
                    " · " +
                    draft.editor
                  : "Entwurf"}{" "}
              {notice}
            </p>
            {!!error && (
              <button disabled={busy} onClick={() => go(step)}>
                Speichern wiederholen
              </button>
            )}
            <p className="subtle">
              {progress.filter(Boolean).length} von 8 Kapiteln mit Angaben ·
              Vollständigkeit unter Prüfung
            </p>
            <Field label={"Kapitel " + (step + 1) + " von 8"}>
              <select
                disabled={busy}
                value={step}
                onChange={(e) => go(+e.target.value)}
              >
                {chapters.map((name, i) => (
                  <option value={i} key={name}>
                    {i + 1}. {name}
                  </option>
                ))}
              </select>
            </Field>
            <fieldset disabled={busy}>
              {step === 0 && (
                <>
                  <h3>Was möchten Sie erreichen?</h3>
                  <p>
                    {customer.number} · {customer.contact} · {customer.address}
                  </p>
                  {select(
                    "goal",
                    "Aufnahmeziel",
                    list([
                      "Transparenz",
                      "Verbrauchsüberwachung",
                      "Vorbereitung von Maßnahmen",
                    ]),
                  )}
                  {field("owner", "Betreuer", "text", [draft.editor])}
                  {field("date", "Aufnahmedatum", "date")}
                </>
              )}
              {step === 1 && (
                <>
                  <h3>Wo wird Energie verbraucht?</h3>
                  {nodes.map((n) => (
                    <p key={n.id}>
                      {nodes.find((x) => x.id === n.parentId)?.name} / {n.name}{" "}
                      <button onClick={() => editNode(n)}>Bearbeiten</button>
                      {n.kind !== "Site" && (
                        <button onClick={() => setCopy(n)}>Kopieren</button>
                      )}
                    </p>
                  ))}
                  <details open={!nodes.length}>
                    <summary>Standort anlegen</summary>
                    {enabled && (
                      <button
                        onClick={() =>
                          change({
                            siteName: a.siteName || customer.name,
                            address: a.address || customer.address,
                            zone:
                              a.zone ||
                              Intl.DateTimeFormat().resolvedOptions().timeZone,
                          })
                        }
                      >
                        Firmenanschrift und lokale Zeitzone übernehmen
                      </button>
                    )}
                    <div className="form-grid">
                      {field("siteNo", "Standortnummer (optional)")}
                      {field("siteName", "Standortname", "text", [
                        customer.name,
                      ])}
                      {field("address", "Adresse", "text", [customer.address])}
                      {field("zone", "Zeitzone bestätigen", "text", [
                        "Europe/Berlin",
                        "Europe/Vienna",
                        "Europe/Zurich",
                        "UTC",
                      ])}
                    </div>
                    <button onClick={() => addNode("Site")}>
                      Standort übernehmen
                    </button>
                  </details>
                  {nodes.length > 0 && (
                    <>
                      <h3>Weiteres Gebäude</h3>
                      <p>
                        Die Fläche benötigen wir für kWh/m². Bei unbekannter
                        Fläche das Feld leer lassen.
                      </p>
                      <div className="form-grid">
                        {siteSelect}
                        {field("buildingNo", "Gebäudenummer (optional)")}
                        {field("buildingName", "Gebäudename")}
                        {field(
                          "usage",
                          "Nutzung",
                          "text",
                          Object.keys(templates),
                        )}
                        {num("area", "Nutzfläche (m²)")}
                        {field("areaSource", "Quelle der Fläche")}
                        {field(
                          "hours",
                          "Betriebs- / Schichtzeiten",
                          "text",
                          prior.map((n) => n.operatingHours),
                        )}
                      </div>
                      <button onClick={() => addNode("Building")}>
                        Gebäude übernehmen
                      </button>
                    </>
                  )}
                </>
              )}
              {step === 2 && (
                <>
                  <h3>Welche Abrechnungen liegen vor?</h3>
                  <p>Belegmengen werden getrennt von Messwerten gespeichert.</p>
                  {siteSelect}
                  {a.site && (
                    <>
                      <Documents nodeId={a.site} canWrite />
                      <div className="form-grid">
                        {select(
                          "document",
                          "Quelldokument",
                          Object.fromEntries(
                            (docs.data || []).map((d) => [d.id, d.name]),
                          ),
                        )}
                        {field(
                          "supplier",
                          "Lieferant",
                          "text",
                          invoices.data?.map((x) => String(x.supplier)),
                        )}
                        {field("reference", "Rechnungsreferenz")}
                        {select("medium", "Medium", media, "unit")}
                        {select("unit", "Einheit", list(units[a.medium] || []))}
                        {num("amount", "Abgerechnete Menge")}
                        {field("from", "Beginn", "date")}
                        {field("to", "Ende", "date")}
                        {num("net", "Netto")}
                        {num("gross", "Brutto")}
                        {field("currency", "Währung (Standard EUR)", "text", [
                          "EUR",
                          "CHF",
                        ])}
                        {select("verified", "Geprüft", list(["Ja", "Nein"]))}
                      </div>
                      <button onClick={addBill}>Beleg speichern</button>
                    </>
                  )}
                  {invoices.data?.map((b, j) => (
                    <p key={j} id={"intake-invoice-" + b.id}>
                      {b.reference} · v{b.revision} · {b.amount} {b.unit}{" "}
                      {invoices.data.find((x) => x.id === b.id) === b && (
                        <button
                          onClick={() =>
                            change({
                              ...Object.fromEntries(
                                billKeys
                                  .split(" ")
                                  .map((k) => [k, String(b[k] ?? "")]),
                              ),
                              site: String(b.siteId),
                              invoiceId: String(b.id),
                              document: String(b.documentId || ""),
                              verified: b.verified ? "Ja" : "Nein",
                            })
                          }
                        >
                          Korrigieren
                        </button>
                      )}
                    </p>
                  ))}
                </>
              )}
              {step === 3 && (
                <>
                  <h3>Was wird wo gemessen?</h3>
                  <details open>
                    <summary>1 · Zweck und Ort im Kataster</summary>
                    <p className="subtle">
                      Die Messstellen-ID wird automatisch vergeben. Die
                      Zählernummer steht auf dem Gerät.
                    </p>
                    {enabled && (
                      <button
                        onClick={() =>
                          change({
                            location:
                              a.location ||
                              a.site ||
                              nodes.find((n) => n.kind === "Site")?.id ||
                              "",
                            meterMedium: "Electricity",
                            meterUnit: "kWh",
                            direction: "Import",
                            interval: "30",
                            factor: "1",
                            decimals: "0",
                            resolution: "1",
                            start: a.start || localInput(),
                            parent: "",
                            feed: "",
                          })
                        }
                      >
                        Standard übernehmen · Strom, Bezug, ganze kWh, Faktor 1,
                        alle 30 Tage
                      </button>
                    )}
                    {field(
                      "pointName",
                      "Was wird gemessen? Zum Beispiel Waschhalle",
                    )}
                    {field("serial", "Zählernummer auf dem Gerät")}
                    {select("location", "Einbauort", options())}
                  </details>
                  <details>
                    <summary>2 · Messkonzept</summary>
                    {select(
                      "parent",
                      "Übergeordneter Zähler (leer für Hauptzähler)",
                      Object.fromEntries(
                        points
                          .filter(
                            (p) =>
                              p.point.isActive &&
                              (!a.meterMedium ||
                                a.meterMedium === p.point.medium) &&
                              (!a.direction ||
                                p.point.direction ===
                                  (a.direction === "Both"
                                    ? "Import"
                                    : a.direction)),
                          )
                          .map((p) => [
                            p.point.id,
                            p.point.name + " · " + p.point.number,
                          ]),
                      ),
                    )}
                    {select("meterMedium", "Medium", media, "meterUnit")}
                    {select(
                      "meterUnit",
                      "Einheit",
                      list(units[a.meterMedium] || []),
                    )}
                    {select("direction", "Flussrichtung", {
                      Import: "Bezug",
                      Export: "Einspeisung",
                      ...(a.meterMedium === "Electricity" &&
                      a.meterUnit === "kWh"
                        ? { Both: "Zweirichtungszähler" }
                        : {}),
                    })}
                    {num("interval", "Ableseintervall (Tage)")}
                  </details>
                  <details>
                    <summary>3 · Gerät und Faktor</summary>

                    {num("factor", "Faktor")}
                    {num("decimals", "Nachkommastellen")}
                    {num("resolution", "Auflösung")}
                    {select(
                      "history",
                      "Einbauhistorie",
                      list([
                        "Historisches Einbaudatum unbekannt",
                        "Einbau bei Erfassungsbeginn",
                      ]),
                    )}
                  </details>
                  <details>
                    <summary>4 · Erste Ablesung</summary>
                    {field(
                      "start",
                      "Erfassungsbeginn (Browser-Ortszeit)",
                      "datetime-local",
                    )}
                    {num(
                      "initial",
                      a.direction === "Both"
                        ? "Bezug 1.8.0 (kWh)"
                        : "Anfangsstand",
                    )}
                    {a.direction === "Both" &&
                      num("feed", "Einspeisung 2.8.0 (kWh)")}
                    <p>
                      Verbrauch ab einer zweiten geeigneten Ablesung
                      berechenbar.
                    </p>
                  </details>
                  <button onClick={addMeter}>Messstelle übernehmen</button>
                  {points.map((p) => (
                    <div key={p.point.id} id={"intake-" + p.point.id}>
                      <p>
                        {p.point.name} · Stand{" "}
                        {p.latestReading?.value ?? "unbekannt"} {p.point.unit}
                        {p.latestReading?.exportValue != null && (
                          <> · Einspeisung {p.latestReading.exportValue} kWh</>
                        )}
                      </p>
                      <button
                        onClick={() =>
                          change({
                            location: p.assignment.nodeId,
                            meterMedium: p.point.medium,
                            meterUnit: p.point.unit,
                            direction: p.installation?.bidirectional
                              ? "Both"
                              : p.point.direction,
                            feed: "",
                            interval: String(p.point.readingIntervalDays),
                            meterKey: "",
                            history: "",
                            decimals: "",
                            resolution: "",
                            serial: "",
                            factor: "",
                            initial: "",
                            pointNo: "",
                            pointName: "",
                            start: "",
                            parent: "",
                          })
                        }
                      >
                        Als Muster verwenden
                      </button>
                      <button
                        aria-expanded={reading === p.point.id}
                        onClick={() =>
                          setReading(
                            reading === p.point.id ? undefined : p.point.id,
                          )
                        }
                      >
                        Ablesung und Foto
                      </button>
                      {reading === p.point.id && (
                        <ReadingStep view={p} refresh={refresh} />
                      )}
                    </div>
                  ))}
                  {!!points.length && (
                    <ExcelTools
                      customerId={id}
                      points={points}
                      canWrite
                      onImported={refresh}
                    />
                  )}
                </>
              )}
              {step === 4 && (
                <>
                  <h3>Welche Verbraucher sind wichtig?</h3>
                  <p>
                    Unbekannte Stunden leer lassen und den Entwurf speichern.
                    Ein Jahresansatz ersetzt die Berechnung aus Leistung und
                    Laufzeit.
                  </p>
                  {select("template", "Vorlage", list(Object.keys(templates)))}
                  {select(
                    "pv",
                    "Erzeugungsanlage",
                    list([
                      "Keine vorhanden",
                      "Vorhanden",
                      "Unbekannt",
                      "Später ergänzen",
                    ]),
                  )}
                  <div className="form-grid">
                    {select("building", "Gebäude", options("Building"))}
                    {field("assetNo", "Verbraucher-ID")}
                    {field("assetName", "Bezeichnung")}
                    {field("category", "Anlagenart", "text", [
                      ...(templates[a.template] || templates.Individuell),
                      ...(a.pv === "Vorhanden" ? ["PV", "BHKW"] : []),
                    ])}
                    {num("count", "Anzahl")}
                    {num("watts", "Systemleistung je Stück (W)")}
                    {num("duration", "Jahresbetriebsstunden")}
                    {num("load", "Lastfaktor (0–1)")}
                    {num("annual", "Alternativer Jahresansatz (kWh)")}
                    {field("source", "Quelle")}
                  </div>
                  <p>
                    {a.count && a.watts ? power + " kW · " : ""}
                    {a.annual ||
                      (a.count && a.watts && a.duration && a.load
                        ? power * +a.duration * +a.load
                        : "unbekannt")}{" "}
                    kWh Jahresannahme
                  </p>
                  <button onClick={() => addNode("ConsumerAsset")}>
                    Verbraucher übernehmen
                  </button>
                </>
              )}
              {step === 5 && (
                <>
                  <h3>Wer liest wann ab?</h3>
                  {field("reader", "Verantwortlich für Ablesung", "text", [
                    customer.contact,
                    a.owner,
                  ])}
                  {field("next", "Nächste Ablesung", "date")}
                  <p>
                    Standortrechte für jeden aktiven Zugang speichern.
                    Einladungen erst bei Übergabe auslösen.
                  </p>
                  {users(customer)}
                  <details>
                    <summary>Erinnerungen mit Mailpit</summary>
                    <ReminderSettings customerId={id} />
                  </details>
                </>
              )}
              {step === 6 && (
                <>
                  <h3>Was ist noch offen?</h3>
                  <p>
                    Interne Aufgaben erscheinen nur hier. Für den Kunden
                    sichtbare Angaben stehen in der Berichtsvorschau.
                  </p>
                  {field("task", "Offene Aufgabe für die Betreuung")}
                  {field(
                    "taskOwner",
                    "Zuständige Person (sonst Betreuung)",
                    "text",
                    [a.owner, a.reader],
                  )}
                  {field("due", "Fälligkeit", "date")}
                  <button
                    disabled={
                      !a.task?.trim() ||
                      !(a.taskOwner?.trim() || a.owner?.trim()) ||
                      tasks.length >= 100
                    }
                    onClick={() =>
                      change({
                        tasks: JSON.stringify([
                          ...tasks,
                          {
                            id: crypto.randomUUID(),
                            text: a.task,
                            owner: a.taskOwner?.trim() || a.owner,
                            due: a.due || null,
                            done: false,
                          },
                        ]),
                        task: "",
                        taskOwner: "",
                        due: "",
                      })
                    }
                  >
                    Aufgabe hinzufügen
                  </button>
                  {tasks.length > 0 && (
                    <Field label="Nach Zuständigkeit filtern">
                      <select
                        value={ownerFilter}
                        onChange={(e) => filterTasks(e.target.value)}
                      >
                        <option value="">Alle</option>
                        {[...new Set(tasks.map((t) => t.owner))].map(
                          (owner) => (
                            <option key={owner}>{owner}</option>
                          ),
                        )}
                      </select>
                    </Field>
                  )}
                  {tasks
                    .filter((t) => !ownerFilter || t.owner === ownerFilter)
                    .map((t) => (
                      <label
                        key={t.id}
                        id={"intake-internal-" + t.id}
                        className="checkbox"
                      >
                        <input
                          type="checkbox"
                          checked={t.done}
                          onChange={() =>
                            change({
                              tasks: JSON.stringify(
                                tasks.map((x) =>
                                  t.id === x.id ? { ...x, done: !x.done } : x,
                                ),
                              ),
                            })
                          }
                        />
                        {t.done ? "Erledigt" : "Offen"} · {t.text} · {t.owner} ·{" "}
                        {t.due || "ohne Termin"}
                      </label>
                    ))}
                </>
              )}
              {step === 7 && (
                <>
                  <h3>Welchen Umfang haben Sie gemeinsam geprüft?</h3>
                  <p>
                    Die Freigabe öffnet den Zugang und archiviert den Bericht.
                    Einladungen werden einzeln bestätigt.
                  </p>
                  {field("handover", "Übergabeprotokoll")}
                </>
              )}
              {step >= 6 && reviewData && (
                <>
                  <h3>{reviewData.issues.length} offene Punkte</h3>
                  {reviewData.issues.map((x) => (
                    <p key={x.key}>
                      <button onClick={() => go(x.step, x.key)}>
                        {x.blocking ? "Erforderlich" : "Aufgabe"} · {x.message}
                      </button>
                    </p>
                  ))}
                  <h3>Standortaufnahme · PDF und Datenstand</h3>
                  {reviewData.lines.map((l, i) => (
                    <p key={i}>{l}</p>
                  ))}
                  <h3>Zugänge und Rechte</h3>
                  {reviewData.rights.map((r) => (
                    <p key={r}>{r}</p>
                  ))}
                  {step === 7 && (
                    <>
                      <button
                        className="primary"
                        disabled={
                          !!dirty ||
                          reviewData.issues.some((x) => x.blocking) ||
                          draft.status === "Für Pilot freigegeben"
                        }
                        onClick={() =>
                          run(async () => {
                            if (
                              confirm(
                                "Umfang und Rechte geprüft? Pilot freigeben und Aufnahmebericht archivieren?",
                              )
                            )
                              await save(a, 7, "release");
                          })
                        }
                      >
                        Pilot freigeben und Bericht archivieren
                      </button>
                      {draft.reportId && (
                        <>
                          <button
                            onClick={() =>
                              run(() =>
                                download(
                                  "/reports/" +
                                    id +
                                    "/generated/" +
                                    draft.reportId +
                                    "/pdf",
                                  "Standortaufnahme.pdf",
                                ),
                              )
                            }
                          >
                            Aufnahmebericht herunterladen
                          </button>
                          {accounts.data
                            ?.filter(
                              (u) =>
                                u.isActive &&
                                u.mustChangePassword &&
                                u.role !== "SystemAdmin",
                            )
                            .map((u) => (
                              <button
                                key={u.id}
                                onClick={() =>
                                  run(async () => {
                                    if (
                                      confirm(
                                        "Aktivierungslink an " +
                                          u.email +
                                          " über Mailpit senden?",
                                      )
                                    )
                                      say(
                                        (
                                          await api<{ message: string }>(
                                            url + "/invite/" + u.id,
                                            "POST",
                                          )
                                        ).message,
                                      );
                                  })
                                }
                              >
                                Einladen · {u.email}
                              </button>
                            ))}
                        </>
                      )}
                    </>
                  )}
                </>
              )}
            </fieldset>
            <details>
              <summary>Unterbrechen</summary>
              {field("pause", "Grund der Pause")}
              <button
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    await save(a, step, "pause");
                    close();
                  })
                }
              >
                Pausieren
              </button>
            </details>
            <div className="dialog-actions">
              {step > 0 && (
                <button disabled={busy} onClick={() => go(step - 1)}>
                  Zurück
                </button>
              )}
              <button
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    await save(a, step);
                    close();
                  })
                }
              >
                Später fortsetzen
              </button>
              {step < 7 && (
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() => go(step + 1)}
                >
                  Speichern und weiter
                </button>
              )}
            </div>
            {copy && tree.data && (
              <CopyNode
                source={copy}
                tree={tree.data}
                onClose={() => setCopy(undefined)}
                onSaved={async () => {
                  setCopy(undefined);
                  await refresh();
                }}
              />
            )}
            {edit && tree.data && (
              <NodeForm
                customerId={id}
                tree={tree.data}
                node={edit}
                onClose={() => editNode(undefined)}
                onSaved={async () => {
                  editNode(undefined);
                  await refresh();
                }}
              />
            )}
          </>
        )}
      </div>
    </Dialog>
  );
}
