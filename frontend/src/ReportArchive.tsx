import { DeleteDialog } from "./DeleteDialog";
import {modes} from "./Monthly";
import { Fragment, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api, download, type Session } from "./api";
import { ErrorBox, Field, Dialog } from "./ui";
import {
  AnalysisDisplay,
  ComparisonFields,
  initialAnalysis,
  type AnalysisResult,
} from "./EnergyAnalysis";
import type { Definition } from "./Reports";
type Report = {
  id: string;
  definitionId: string;
  sequence: number;
  name: string;
  status: string;
  createdAt: string;
  createdBy: string;
  hasRelease: boolean;
  snapshotHash: string;
  pdf: boolean;
  excel: boolean;
};
export function ReportArchive({
  customerId,
  session,
  definitions,
}: {
  customerId: string;
  session: Session;
  definitions: Definition[];
}) {
  const admin = session.role === "SystemAdmin",
    [expanded, setExpanded] = useState<string|null>(null),
    [selected, setSelected] = useState(""),
    [form, setForm] = useState(initialAnalysis),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>(null),
    [notice, setNotice] = useState(""),
    [preview, setPreview] = useState<{ analysis: AnalysisResult;definition?:Definition } | { lines:string[] } | null>(null),
    [remove, setRemove] = useState<Report | null>(null),
    [release, setRelease] = useState<Report | null>(null),
    [reason, setReason] = useState("");
  const q = useQuery({
    queryKey: ["generated-reports", customerId],
    queryFn: () => api<Report[]>(`/reports/${customerId}/generated/`),
    enabled: !!customerId,
  });
  const definition = definitions.find((d) => d.id === selected);
  const reports = q.data ?? [];
  async function action(fn: () => Promise<void>, refresh=false) {
    setError(null);
    setBusy(true);
    try {
      await fn();
      if (refresh) await q.refetch();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className="panel report-archive">
      <summary>
        <h2>Berichte erstellen und archivieren</h2>
        <span className="archive-count">{reports.length} {reports.length===1?"Version":"Versionen"}</span>
      </summary>
      <p className="subtle">Archivierte Dateien bleiben unverändert. Jede Freigabe erzeugt eine eigene Version.</p>
      <ErrorBox error={error || q.error} />
      {notice && (
        <p className="notice success" role="status">
          {notice}
        </p>
      )}
      {admin && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void action(async () => {
              if (!definition) return;
              await api(
                `/reports/${customerId}/generated/${definition.id}`,
                "POST",
                { version: definition.version, analysis: form },
              );
              setNotice("Berichtsversion gespeichert.");
              setExpanded(null);
            }, true);
          }}
        >
          <Field label="Vorlage für Berichtserstellung">
            <select
              required
              value={selected}
              onChange={(e) => {
                setSelected(e.target.value);
                const d = definitions.find((x) => x.id === e.target.value);
                if (d) {
                  setForm({...initialAnalysis(), from:d.from,to:d.to,comparisonMode:d.comparisonMode});
                }
              }}
            >
              <option value="">Gespeicherte Vorlage auswählen</option>
              {definitions.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} · {d.from} – {d.to}
                </option>
              ))}
            </select>
          </Field>
          {definition && (
            <>
              <p>
                Zeitraum und Anlagenumfang kommen aus Vorlage v
                {definition.version} · {modes[definition.comparisonMode]} {definition.comparisonMode==="custom"&&definition.compareFrom+" – "+definition.compareTo}
              </p>
              <ComparisonFields dates={false} value={{...form,comparisonMode:definition.comparisonMode}} onChange={setForm} />
            </>
          )}
          <button disabled={busy || !definition} className="primary">
            {busy
              ? "Bericht wird erstellt …"
              : "Neue Berichtsversion erstellen"}
          </button>
        </form>
      )}
      {q.isLoading && <p role="status">Archiv wird geladen …</p>}
      {reports.length>0&&<table className="archive-table" aria-label="Archivierte Berichtsversionen">
        <thead>
          <tr><th scope="col">Bericht und Version</th><th scope="col" className="archive-date"><span>Erstellt</span></th>
            <th scope="col" className="archive-actions">Dateien und Aktionen</th></tr>
        </thead>
        <tbody>
          {reports.map(r=>{
            const url = `/reports/${customerId}/generated/${r.id}`;
            const open = expanded===r.id;
            const created = new Date(r.createdAt).toLocaleString("de-DE",{dateStyle:"medium",timeStyle:"short"});
            return <Fragment key={r.id}>
              <tr className={open?"archive-selected":""}>
                <th scope="row">
                  <h3>{r.name} · v{r.sequence}</h3>
                  <span className={`badge ${r.status==="Freigegeben"?"positive":""}`}>{r.status}</span>
                </th>
                <td className="archive-date"><time dateTime={r.createdAt}>{created}</time><small>{r.createdBy}</small></td>
                <td><div className="archive-actions">
                  {r.pdf&&<button aria-label="PDF herunterladen" disabled={busy}
                    onClick={()=>void action(()=>download(url+"/pdf","Bericht.pdf"))}>PDF</button>}
                  {r.excel&&<button aria-label="Excel herunterladen" disabled={busy}
                    onClick={()=>void action(()=>download(url+"/xlsx","Bericht.xlsx"))}>Excel</button>}
                  <button aria-expanded={open} aria-controls={open?"report-"+r.id:undefined}
                    onClick={()=>setExpanded(open?null:r.id)}>Details <span aria-hidden="true">{open?"▴":"▾"}</span></button>
                </div></td>
              </tr>
              {open&&<tr id={"report-"+r.id} className="archive-details">
                <td colSpan={3}>
                  <span className="archive-author">Erstellt am {created} · {r.createdBy}</span>
                  <small className="snapshot-hash">Datenstand SHA-256 · {r.snapshotHash}</small>
                  <div className="button-row">
                    <button disabled={busy} onClick={()=>void action(async()=>{
                      setPreview(await api(url+"/snapshot"));
                    })}>Datenstand ansehen</button>
                    <button disabled={busy} onClick={()=>void action(()=>download(url+"/snapshot","Datenstand.json"))}>JSON-Datenstand</button>
                    {admin&&r.status==="Entwurf"&&!r.hasRelease&&
                      <button disabled={busy} onClick={()=>{setRelease(r);setReason("");}}>Version freigeben</button>}
                    {admin&&<button className="danger" disabled={busy} onClick={()=>setRemove(r)}>Version löschen</button>}
                  </div>
                </td>
              </tr>}
            </Fragment>;
          })}
        </tbody>
      </table>}
      {q.data?.length === 0 && <p>Noch keine erzeugten Berichte.</p>}
      {remove&&<DeleteDialog title="Berichtsversion löschen"
        path={`/reports/${customerId}/generated/${remove.id}`} version={remove.sequence}
        description={`„${remove.name}“ · v${remove.sequence} (${remove.status}) einschließlich Dateien und Datenstand endgültig löschen? Die Vorlage und andere Versionen bleiben erhalten.`}
        onClose={()=>setRemove(null)} onDeleted={async()=>{
          setRemove(null); setExpanded(null); setNotice("Berichtsversion gelöscht.");
          await q.refetch();
        }}/>}
      {preview && (
        <Dialog
          title="Archivierter Datenstand"
          onClose={() => setPreview(null)}
        >
          {"lines" in preview ? preview.lines.map((line,i)=><p key={i}>{line}</p>) : <AnalysisDisplay data={preview.analysis} chart={preview.definition?.charts?.[0]} />}
        </Dialog>
      )}
      {release && (
        <Dialog
          title="Berichtsversion freigeben"
          onClose={() => setRelease(null)}
        >
          <p>
            Die Freigabe erzeugt eine weitere Version mit den eingefrorenen
            Quelldaten dieses Entwurfs.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void action(async () => {
                await api(
                  `/reports/${customerId}/generated/${release.id}/release`,
                  "POST",
                  { version: release.sequence, reason },
                );
                setRelease(null);
                setNotice("Freigegebene Version archiviert.");
                setExpanded(null);
              }, true);
            }}
          >
            <Field label="Begründung der Freigabe">
              <textarea
                required
                minLength={5}
                maxLength={2000}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </Field>
            <button className="primary" disabled={busy}>
              Freigabe dokumentieren
            </button>
          </form>
        </Dialog>
      )}
    </details>
  );
}
