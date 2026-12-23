import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api, type Session } from "../api";
import { Badge, ErrorBox } from "../ui";
import {
  kinds,
  media,
  num,
  type NodeView,
  type PointView,
  type Tree,
} from "./types";
import { NodeForm, PointForm, AssignmentForm } from "./forms";
import { MeterPanel, Documents } from "./readings";
import "./technical.css";
import { MeterOverview } from "./MeterOverview";
import { TheoreticalBalance } from "./TheoreticalBalance";
import { ExcelTools } from "./ExcelTools";
import { DeleteDialog } from "../DeleteDialog";
import { TechnologyIcon } from "./TechnologyIcon";
import type { MeterFocus } from "./Consumption";
import { CopyNode } from "./CopyNode";

export function TechnicalStudio({
  session,
  tenant,
  mode,
  initial,
  initialPoint,
  onAnalyse,
}: {
  session: Session;
  tenant: string;
  mode: string;
  initial?: MeterFocus;
  initialPoint?: string;
  onAnalyse: (focus: MeterFocus) => void;
}) {
  const admin = session.role === "SystemAdmin";
  const customer = tenant || session.customers[0]?.id || "";
  const [selected, setSelected] = useState<{
    type: "node" | "point" | "overview";
    id: string;
  } | null>(
    initial
      ? { type: "point", id: initial.view.point.id }
      : initialPoint
        ? { type: "point", id: initialPoint }
        : null,
  );
  const [treeOpen, setTreeOpen] = useState(true);
  const [search, setSearch] = useState("");
  const [copying, setCopying] = useState<NodeView["node"] | null>(null);
  const [deleting, setDeleting] = useState<NodeView["node"] | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<{
    id: string;
    nodeId: string;
    parentPointId: string | null;
  } | null>(null);
  const [edit, setEdit] = useState<{
    type: "node" | "point" | "assignment" | "folder";
    parentPointId?: string;
    id?: string;
    parentId?: string;
  } | null>(null);
  const q = useQuery({
    queryKey: ["technical", customer],
    queryFn: () => api<Tree>(`/technical/${customer}/tree`),
    enabled: !!customer,
  });
  useEffect(() => {
    if (mode === "meters" && !selected && customer)
      setSelected({ type: "overview", id: customer });
    if (mode === "kataster" && !selected && q.data?.nodes.length) {
      const site = q.data.nodes.find((n) => n.node.kind === "Site");
      if (site) setSelected({ type: "node", id: site.node.id });
    }
  }, [q.data, mode, selected, customer]);
  const tree = q.data || { nodes: [], points: [] };
  const node = tree.nodes.find((x) => x.node.id === selected?.id);
  function balanceRoot(id: string): string {
    let current = tree.nodes.find((x) => x.node.id === id)?.node;
    while (current && !["Site", "Building"].includes(current.kind))
      current = tree.nodes.find((x) => x.node.id === current?.parentId)?.node;
    return current?.id || id;
  }
  const point = tree.points.find((x) => x.point.id === selected?.id);
  const refresh = async () => {
    await q.refetch();
  };
  const onSaved = async (id?: string, type?: "node" | "point") => {
    setEdit(null);
    setSearch("");
    collapse({});
    await refresh();
    if (id && type) setSelected({ type, id });
  };
  const matches = (text: string) =>
    text.toLocaleLowerCase("de").includes(search.toLocaleLowerCase("de"));
  const meterMatches = (p: PointView, seen: string[] = []): boolean =>
    !seen.includes(p.point.id) &&
    (matches(`${p.point.name} ${p.point.number} ${p.device?.number}`) ||
      tree.points
        .filter((c) => c.assignment.parentPointId === p.point.id)
        .some((c) => meterMatches(c, [...seen, p.point.id])));
  const [closed, collapse] = useState<Record<string, boolean>>({});
  function meterBranch(p: PointView, path: string[] = []): React.ReactNode {
    if (path.includes(p.point.id)) return null;
    const children = tree.points.filter(
      (x) => x.assignment.parentPointId === p.point.id,
    );
    if (search && !meterMatches(p)) return null;
    const expanded = !!search || !closed[p.point.id];
    return (
      <li key={p.point.id}>
        <div className="meter-line">
          {children.length > 0 && (
            <button
              className="branch-toggle"
              aria-label={"Unterzähler von " + p.point.name}
              aria-expanded={expanded}
              onClick={() => {
                if (search) setSearch("");
                collapse({ ...closed, [p.point.id]: expanded });
              }}
            >
              {expanded ? "▾" : "▸"}
            </button>
          )}
          <button
            className={`tree-item ${selected?.id === p.point.id ? "current" : ""}`}
            draggable={admin && p.point.isActive}
            onDragStart={(e) => {
              e.stopPropagation();
              e.dataTransfer.setData("application/x-meter", p.point.id);
              e.dataTransfer.effectAllowed = "move";
              setDragging(p.point.id);
            }}
            onDragEnd={() => setDragging(null)}
            onDragOver={(e) => {
              if (admin && dragging && dragging !== p.point.id) {
                e.preventDefault();
                e.stopPropagation();
                e.dataTransfer.dropEffect = "move";
              }
            }}
            onDrop={(e) => {
              e.preventDefault();
              e.stopPropagation();
              const id = e.dataTransfer.getData("application/x-meter");
              if (admin && id && id !== p.point.id) {
                setDropTarget({
                  id,
                  nodeId: p.assignment.nodeId,
                  parentPointId: p.point.id,
                });
                setDragging(null);
              }
            }}
            title={
              admin
                ? "Ziehen, um die Hierarchie zu ändern. Alternativ „Zuordnung ändern“ verwenden."
                : undefined
            }
            onClick={() => {
              setSelected({ type: "point", id: p.point.id });
              if (window.matchMedia("(max-width:760px)").matches)
                document
                  .querySelector(".technical-detail")
                  ?.scrollIntoView({ block: "start" });
            }}
          >
            <TechnologyIcon
              view={p}
              asset={
                tree.nodes.find((x) => x.node.measuringPointId === p.point.id)
                  ?.node.assetType ||
                tree.nodes.find((x) => x.node.id === p.assignment.nodeId)?.node
                  .assetType
              }
            />
            <span>
              {p.point.name}
              <small>
                {p.point.number} · {media[p.point.medium]}
                {p.installation?.bidirectional ? " · Zweirichtung" : ""}
                {!p.point.isActive ? " · Inaktiv" : ""}
              </small>
            </span>
          </button>
        </div>
        {expanded && children.length > 0 && (
          <ul>{children.map((c) => meterBranch(c, [...path, p.point.id]))}</ul>
        )}
      </li>
    );
  }
  const visibleNodes = new Set<string>();
  if (search) {
    const include = (id: string | null) => {
      while (id && !visibleNodes.has(id)) {
        visibleNodes.add(id);
        id = tree.nodes.find((x) => x.node.id === id)?.node.parentId ?? null;
      }
    };
    for (const { node } of tree.nodes)
      if (matches(node.name + " " + node.number)) include(node.id);
    if (mode === "meters")
      for (const p of tree.points)
        if (!p.assignment.parentPointId && meterMatches(p))
          include(p.assignment.nodeId);
  }
  function nodeBranch(v: NodeView): React.ReactNode {
    const n = v.node;
    const children = tree.nodes.filter((x) => x.node.parentId === n.id);
    const meters = tree.points.filter(
      (x) => x.assignment.nodeId === n.id && !x.assignment.parentPointId,
    );
    if (search && !visibleNodes.has(n.id)) return null;
    return (
      <li key={n.id}>
        <details
          open={
            !!search ||
            mode === "meters" ||
            ["Site", "Building"].includes(n.kind)
          }
        >
          <summary
            onDragOver={(e) => {
              if (admin && mode === "meters" && dragging) {
                e.preventDefault();
                e.stopPropagation();
              }
            }}
            onDrop={(e) => {
              e.preventDefault();
              e.stopPropagation();
              const id = e.dataTransfer.getData("application/x-meter");
              if (admin && mode === "meters" && id) {
                setDropTarget({ id, nodeId: n.id, parentPointId: null });
                setDragging(null);
              }
            }}
            className={dragging && mode === "meters" ? "drop-zone" : undefined}
          >
            <svg
              aria-hidden="true"
              className="node-symbol"
              viewBox="0 0 24 24"
              width="17"
              height="17"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinejoin="round"
            >
              {n.kind === "Building" ? (
                <path d="M4 21V4h16v17H4Zm4-13h2m4 0h2m-8 5h2m4 0h2m-6 8v-4h4v4" />
              ) : (
                <path fill="#ffe5c7" d="M2 5h8l2 3h10v12H2zM2 10h20" />
              )}
            </svg>
            <button
              className={selected?.id === n.id ? "current" : ""}
              onClick={() => setSelected({ type: "node", id: n.id })}
            >
              {n.name}
              <small>
                {n.kind === "Folder" ? "" : kinds[n.kind] + " · " + n.number}
                {!n.isActive ? " · Inaktiv" : ""}
              </small>
            </button>
          </summary>
          <ul>
            {mode === "meters" && meters.map((p) => meterBranch(p))}
            {children.map(nodeBranch)}
          </ul>
        </details>
      </li>
    );
  }
  const siteCount = tree.nodes.filter((x) => x.node.kind === "Site").length;
  return (
    <>
      <ErrorBox error={q.error} />
      <section className="technical-toolbar">
        <div>
          <h2>
            {mode === "kataster"
              ? "Technische Kundenakte"
              : "Messstellen und Geräte"}
          </h2>
          <p className="subtle">
            {siteCount} {siteCount === 1 ? "Standort" : "Standorte"} ·{" "}
            {mode === "meters"
              ? `${tree.points.length} ${tree.points.length === 1 ? "Messstelle" : "Messstellen"}`
              : `${tree.nodes.filter((x) => x.node.kind === "ConsumerAsset").length} Hardwareeinträge`}
          </p>
        </div>
        <div className="toolbar-actions">
          {mode === "meters" && (
            <button
              aria-controls="meter-tree"
              aria-expanded={treeOpen}
              onClick={() => setTreeOpen(!treeOpen)}
            >
              {treeOpen ? "Baum einklappen" : "Baum anzeigen"}
            </button>
          )}
          {mode === "meters" && customer && (
            <>
              <ExcelTools
                key={customer}
                customerId={customer}
                points={tree.points}
                canWrite={session.role !== "Reader"}
                onImported={refresh}
              />
            </>
          )}
          {admin && (
            <>
              <button onClick={() => setEdit({ type: "node" })}>
                + Standort anlegen
              </button>
              {mode === "meters" && (
                <button
                  className="primary"
                  disabled={!tree.nodes.length}
                  onClick={() =>
                    setEdit({ type: "point", parentId: node?.node.id })
                  }
                >
                  + Messstelle anlegen
                </button>
              )}
            </>
          )}
        </div>
      </section>
      {!customer ? (
        <p>Keine Kundenfreigabe vorhanden.</p>
      ) : (
        <div
          className={
            treeOpen ? "technical-layout" : "technical-layout tree-closed"
          }
        >
          <aside id="meter-tree" hidden={!treeOpen} className="structure-panel">
            <label className="search">
              <span>Struktur durchsuchen</span>
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Bezeichnung oder Nummer …"
              />
            </label>
            <div className="structure-title">
              {mode === "kataster" ? "ANLAGENKATASTER" : "ZÄHLERANLAGENBAUM"}
            </div>
            {admin && mode === "meters" && (
              <details className="subtle drag-help">
                <summary>So verschieben Sie Zähler</summary>
                Ziehen Sie einen Zähler auf einen anderen Zähler, um ihn
                unterzuordnen. Auf einem Ordner wird er zum Hauptzähler.
              </details>
            )}
            {mode === "meters" && (
              <button
                className={`tree-overview ${selected?.type === "overview" ? "current" : ""}`}
                onClick={() => setSelected({ type: "overview", id: customer })}
              >
                Gesamter Zählerbestand
              </button>
            )}
            <ul className="structure-tree">
              {tree.nodes.filter((x) => !x.node.parentId).map(nodeBranch)}
            </ul>
            {!tree.nodes.length && !q.isLoading && (
              <p className="subtle">
                Noch keine freigegebene Struktur vorhanden.
              </p>
            )}
            {q.isLoading && <p role="status">Struktur wird geladen …</p>}
          </aside>
          <div className="technical-detail">
            {mode === "meters" && selected?.type === "overview" ? (
              <MeterOverview
                points={tree.points}
                customerId={customer}
                version={tree.points
                  .map((p) => `${p.point.id}:${p.point.version}`)
                  .join(",")}
                onSelect={(id) => setSelected({ type: "point", id })}
              />
            ) : mode === "meters" && point && selected?.type === "point" ? (
              <MeterPanel
                key={point.point.id}
                initial={
                  initial?.view.point.id === point.point.id
                    ? initial
                    : undefined
                }
                onAnalyse={onAnalyse}
                onChild={() =>
                  setEdit({
                    type: "point",
                    parentId: point.assignment.nodeId,
                    parentPointId: point.point.id,
                  })
                }
                view={point}
                tree={tree}
                admin={admin}
                canWrite={session.role !== "Reader"}
                refresh={refresh}
                onDeleted={async () => {
                  setSelected(null);
                  await refresh();
                }}
                onEdit={() => setEdit({ type: "point", id: point.point.id })}
                onAssignment={() =>
                  setEdit({ type: "assignment", id: point.point.id })
                }
              />
            ) : node ? (
              <>
                <section className="panel">
                  <div className="section-heading">
                    <div>
                      <span className="eyebrow">
                        {kinds[node.node.kind]} · {node.node.number}
                      </span>
                      <h2>{node.node.name}</h2>
                    </div>
                    <Badge active={node.node.isActive}>
                      {node.node.isActive ? "Aktiv" : "Inaktiv"}
                    </Badge>
                  </div>
                  <NodeDetails view={node} />
                  {admin && (
                    <div className="toolbar-actions">
                      <button
                        onClick={() =>
                          setEdit({ type: "node", id: node.node.id })
                        }
                      >
                        Stammdaten bearbeiten
                      </button>
                      <button
                        className="danger"
                        onClick={() => setDeleting(node.node)}
                      >
                        Katastereintrag löschen
                      </button>
                      {node.node.kind !== "Site" && (
                        <button onClick={() => setCopying(node.node)}>
                          Eintrag kopieren
                        </button>
                      )}
                      {node.node.kind !== "ConsumerAsset" &&
                        mode === "meters" && (
                          <button
                            onClick={() =>
                              setEdit({
                                type: "folder",
                                parentId: node.node.id,
                              })
                            }
                          >
                            + Unterordner
                          </button>
                        )}
                      {node.node.kind !== "ConsumerAsset" && (
                        <button
                          onClick={() =>
                            setEdit({ type: "node", parentId: node.node.id })
                          }
                        >
                          + Untereintrag anlegen
                        </button>
                      )}
                      {mode === "meters" && (
                        <button
                          onClick={() =>
                            setEdit({ type: "point", parentId: node.node.id })
                          }
                        >
                          + Messstelle zuordnen
                        </button>
                      )}
                    </div>
                  )}
                </section>
                {mode === "kataster" && (
                  <TheoreticalBalance
                    key={node.node.id}
                    customerId={customer}
                    nodeId={balanceRoot(node.node.id)}
                    canEdit={admin}
                    version={tree.nodes
                      .map((n) => `${n.node.id}:${n.node.version}`)
                      .join(",")}
                  />
                )}
                {mode === "meters" && (
                  <MeterOverview
                    points={tree.points}
                    key={node.node.id}
                    customerId={customer}
                    nodeId={node.node.id}
                    version={tree.points
                      .map((p) => `${p.point.id}:${p.point.version}`)
                      .join(",")}
                    onSelect={(id) => setSelected({ type: "point", id })}
                  />
                )}
                <Documents nodeId={node.node.id} canWrite={admin} />
              </>
            ) : (
              <section className="panel technical-empty">
                <span className="eyebrow">
                  {mode === "kataster"
                    ? "TECHNISCHE KUNDENAUFNAHME"
                    : "ZÄHLERSTÄNDE ERFASSEN"}
                </span>
                <h2>
                  {mode === "kataster"
                    ? "Die technische Struktur Ihres Kunden."
                    : "Eine Messstelle auswählen."}
                </h2>
                <p>
                  Links einen Standort, ein Gebäude oder eine Messstelle öffnen.
                  Alle Einträge werden dauerhaft gespeichert und Änderungen
                  protokolliert.
                </p>
                {admin && (
                  <p className="subtle">
                    {mode === "kataster"
                      ? "Erfassen Sie Beleuchtung, Maschinen, Anlagentechnik, Wärmeanlagen, EDV, Serverräume und Erzeugungsanlagen wie BHKW, PV oder Windanlagen als Hardwareeinträge unter einem Gebäude."
                      : "Legen Sie Haupt- und Unterzähler an. Die Hierarchie lässt sich per Drag-and-drop oder über „Zuordnung ändern“ anpassen."}
                  </p>
                )}
                {mode === "meters" && (
                  <div className="media-legend">
                    {Object.values(media).map((m) => (
                      <Badge key={m}>{m}</Badge>
                    ))}
                  </div>
                )}
              </section>
            )}
          </div>
        </div>
      )}
      {dropTarget && tree.points.some((x) => x.point.id === dropTarget.id) && (
        <AssignmentForm
          view={tree.points.find((x) => x.point.id === dropTarget.id)!}
          tree={tree}
          target={dropTarget}
          onClose={() => setDropTarget(null)}
          onSaved={async () => {
            setSelected({ type: "point", id: dropTarget.id });
            setDropTarget(null);
            await refresh();
          }}
        />
      )}
      {deleting && (
        <DeleteDialog
          title="Katastereintrag löschen"
          path={`/technical/${customer}/nodes/${deleting.id}`}
          version={deleting.version}
          description={`„${deleting.name}“ samt Dokumenten und Maßnahmen-Nachweisen löschen. Untereinträge werden nicht automatisch gelöscht. Zählerhistorien bleiben geschützt.`}
          onClose={() => setDeleting(null)}
          onDeleted={async () => {
            setDeleting(null);
            setSelected(null);
            await refresh();
          }}
        />
      )}
      {copying && (
        <CopyNode
          source={copying}
          tree={tree}
          onClose={() => setCopying(null)}
          onSaved={async (id) => {
            setCopying(null);
            await refresh();
            setSelected({ type: "node", id });
          }}
        />
      )}
      {(edit?.type === "node" || edit?.type === "folder") && (
        <NodeForm
          folder={edit.type === "folder"}
          customerId={customer}
          node={tree.nodes.find((x) => x.node.id === edit.id)?.node}
          parent={tree.nodes.find((x) => x.node.id === edit.parentId)?.node}
          tree={tree}
          onClose={() => setEdit(null)}
          onSaved={(id) => onSaved(id, "node")}
        />
      )}
      {edit?.type === "point" && (
        <PointForm
          customerId={customer}
          view={tree.points.find((x) => x.point.id === edit.id)}
          nodeId={edit.parentId}
          parentMeter={tree.points.find(
            (x) => x.point.id === edit.parentPointId,
          )}
          tree={tree}
          onClose={() => setEdit(null)}
          onSaved={(id) => onSaved(id, "point")}
        />
      )}
      {edit?.type === "assignment" && (
        <AssignmentForm
          view={tree.points.find((x) => x.point.id === edit.id)!}
          tree={tree}
          onClose={() => setEdit(null)}
          onSaved={() => onSaved()}
        />
      )}
    </>
  );
}
function NodeDetails({ view }: { view: NodeView }) {
  const n = view.node;
  const pairs: [string, unknown][] = [
    ["Adresse", n.address],
    ["Ansprechpartner", n.contact],
    ["Nutzung / Standorttyp", n.usage],
    ["Betriebszeiten", n.operatingHours],
    ["Arbeitstage", n.workingDays],
    ["Schichtmodell", n.shiftModel],
    ["Produktionszeiten", n.productionHours],
    ["Nutzfläche", n.usableArea == null ? "" : `${num(n.usableArea)} m²`],
    ["Beheizte Fläche", n.heatedArea == null ? "" : `${num(n.heatedArea)} m²`],
    ["Baujahr", n.year],
    ["Heizung", n.heating],
    ["Kühlung", n.cooling],
    ["Beleuchtung", n.lighting],
    ["Energieträger", n.energySources],
    ["Versorgungssysteme", n.supplySystems],
    ["Zeitzone", n.timeZone],
    ["Hardwarekategorie", n.assetType],
    [
      "Energierolle",
      (
        {
          Consumption: "Verbraucher",
          Generation: "Erzeuger",
          Both: "Verbraucher und Erzeuger",
        } as Record<string, string>
      )[n.assetRole],
    ],
    ["Hersteller", n.manufacturer],
    ["Modell", n.model],
    ["Bemerkungen", n.notes],
    ...Object.entries(n.customFields),
  ];
  return (
    <>
      <dl className="detail-grid">
        {pairs
          .filter(([, v]) => v !== null && v !== undefined && v !== "")
          .map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{String(v)}</dd>
            </div>
          ))}
      </dl>
      {n.annualEnergyValue != null ? (
        <div className="estimate-box">
          <strong>Vorgegebener theoretischer Jahreswert</strong>
          <p>
            {num(n.annualEnergyValue)} {n.annualEnergyUnit}/Jahr
          </p>
          <small>
            Dieser Gesamtansatz ersetzt gleichartige Unterwerte in der
            Jahresbilanz.
          </small>
        </div>
      ) : (
        n.kind === "ConsumerAsset" && (
          <div className="estimate-box">
            <strong>
              Rechnerische Schätzung ·{" "}
              {n.assetRole === "Generation"
                ? "Erzeugung"
                : n.assetRole === "Both"
                  ? "Energieumsatz"
                  : "Verbrauch"}
            </strong>
            <p>
              {num(n.quantity)} Stück × {num(n.systemPowerW ?? n.ratedPowerW)} W
              = {num(view.estimatedPowerKw)} kW
            </p>
            <p>
              {num(n.annualHours)} h/Jahr × Lastfaktor {num(n.loadFactor)} →{" "}
              <strong>{num(view.estimatedAnnualKwh)} kWh/Jahr</strong>
            </p>
            <small>
              Aus technischen Stammdaten berechnet. Kein gemessener
              Energieverbrauch oder Ertrag.
            </small>
          </div>
        )
      )}
    </>
  );
}
