import {useEffect, useState} from "react";
import {useQuery} from "@tanstack/react-query";
import {api, request} from "./api";
import {Dialog, ErrorBox} from "./ui";

type Status={current:string;latest:string|null;upgrade:boolean;offer:null|{
  ticket:string;previous:string|null;message:string;busy:boolean;commit:string|null;
  mode?:"background"|"manual";checkedAt?:number;failed?:boolean;
}};
type Job={action:"update"|"rollback";version:string;ticket:string};
type Check={action:"check";version:string;ticket:string};

function Setup({connected}:{connected:boolean}) {
  return <details className="update-setup">
    <summary>{connected?"Automatischen Start unter Windows einrichten":"Windows-Verbindung einrichten"}</summary>
    <p>Einmalig auf dem Windows-Rechner mit Docker Desktop und Python ab 3.10 einrichten. Danach genügt die Anmeldung bei Windows.</p>
    <ol>
      <li><a href="https://codeload.github.com/Petzi2712/Energiemanager/zip/refs/heads/main">Paket herunterladen</a> und separat entpacken.</li>
      <li>sysDATIQ laufen lassen. Ein offenes Update-Fenster nach Abschluss aller Vorgänge schließen.</li>
      <li><strong>sysDATIQ-Setup.pyw</strong> doppelklicken, den bisherigen Installationsordner wählen und „Aktivieren“ anklicken.</li>
    </ol>
    <p>Bei jedem Versionswechsel entscheiden Sie selbst. Über dieselbe Datei lässt sich der Autostart deaktivieren.</p>
  </details>;
}

export function SoftwareUpdates({compact,show}:{compact:boolean;show:()=>void}){
  const [dialog,open]=useState<Job|null>(null);
  const [error,fail]=useState<unknown>();
  const [sending,sendState]=useState(false);
  const [pending,wait]=useState<Job|Check|null>(null);
  const q=useQuery({queryKey:["software-updates"],queryFn:()=>api<Status>("/updates/"),
    refetchInterval:query=>pending||query.state.data?.offer?.busy?3000:compact?30000:12000,retry:false});
  const health=useQuery({queryKey:["version-after-update",pending?.ticket],enabled:!!pending&&pending.action!=="check",
    queryFn:()=>api<{version:string}>("/health"),refetchInterval:5000,retry:false});
  const data=q.data;
  const offer=data?.offer;
  const checking=pending?.action==="check";
  const success=pending&&!checking&&(health.data?.version===pending.version||data?.current===pending.version);
  const running=offer?.busy || !!(pending&&pending.ticket===offer?.ticket);
  useEffect(()=>{
    // A changed ticket marks the end of a check or an unsuccessful switch.
    if(pending&&offer&&!offer.busy&&offer.ticket!==pending.ticket&&!success) wait(null);
    if(checking&&data&&!offer&&!q.isError) wait(null);
  },[pending,offer,success,checking,data,q.isError]);

  async function send(job:Job|Check){
    fail(undefined);sendState(true);
    try{await request("/updates/","POST",job); wait(job); open(null);void q.refetch();}
    catch(e){fail(e);wait(null);void q.refetch();}finally{sendState(false);}
  }
  function refresh(){
    fail(undefined);
    if(data&&offer?.mode) void send({action:"check",ticket:offer.ticket,version:data.current});
    else void q.refetch();
  }
  if(success) return <p className="notice">Version {pending.version} läuft. <button onClick={()=>location.reload()}>Oberfläche neu laden</button></p>;
  if(compact) return data&&(running||offer?.failed||data.upgrade)?
    <p className="notice">{running?"Vorgang läuft.":offer?.failed?offer.message:"sysDATIQ "+data.latest+" ist verfügbar."} <button onClick={show}>Zu den Einstellungen</button></p>:null;
  return <section className="panel software-update">
    <div className="section-heading">
      <h2>Software-Updates {data&&"· "+data.current}</h2>
      <button disabled={q.isFetching||!!running||sending} onClick={refresh}>{checking?"Prüfung läuft …":offer?.mode?"Jetzt prüfen":"Status abrufen"}</button>
    </div>
    {q.isLoading&&<p>Versionsstand wird geprüft …</p>}
    {q.error&&!pending&&<ErrorBox error={q.error}/>}
    {!dialog&&<ErrorBox error={error}/>}
    {data&&<>
      <p className="subtle">{offer?.mode==="background"?"Hintergrunddienst verbunden":offer?"Update-Verbindung aktiv":"Update-Verbindung fehlt"}
        {offer?.checkedAt?" · Letzte Prüfung "+new Date(offer.checkedAt*1000).toLocaleString("de-DE",{dateStyle:"short",timeStyle:"short"}):""}</p>
      {!running&&<p role="status" className={data.upgrade?"notice":""}>{data.upgrade?"Version "+data.latest+" ist auf GitHub verfügbar.":data.latest?"Keine neuere Version verfügbar.":"GitHub-Prüfung derzeit nicht möglich."}</p>}
      {offer?.message&&<p role="status" className={offer.failed?"notice error":""}>{offer.message}</p>}
      {pending&&!checking&&(running||q.isError||!offer)&&<p role="status">Auftrag bestätigt. Während des Neustarts wird die Verbindung kurz unterbrochen. sysDATIQ prüft den Start automatisch.</p>}
      {offer&&!running&&!q.isError&&<div className="button-row">
        {data.upgrade&&data.latest&&<button className="primary" onClick={()=>{fail(undefined);open({action:"update",version:data.latest!,ticket:offer.ticket});}}>Auf {data.latest} aktualisieren</button>}
        {offer.previous&&<button onClick={()=>{fail(undefined);open({action:"rollback",version:offer.previous!,ticket:offer.ticket});}}>Rollback auf {offer.previous}</button>}
      </div>}
      {offer?.mode!=="background"&&!running&&!pending&&<Setup connected={!!offer}/>}
    </>}
    {dialog&&<Dialog title={dialog.action==="update"?"Update bestätigen":"Rollback bestätigen"} onClose={()=>{if(!sending){open(null);fail(undefined);}}}>
      <p>sysDATIQ {data?.current} → {dialog.version}</p>
      {dialog.action==="update"?<p>sysDATIQ lädt den geprüften Stand von GitHub ({offer?.commit?.slice(0,10)}), baut die Anwendung und kopiert bei gestoppten Diensten die Daten. Dabei wird zusätzlich Platz für alle vier Docker-Volumes benötigt.</p>:
        <p className="notice">Der frühere Datenstand vor dem Update wird wieder aktiv. Änderungen seit dem Update bleiben getrennt im gestoppten Projekt und werden nicht übernommen. Bereits versandte E-Mails lassen sich nicht zurückholen.</p>}
      <p>Alle Benutzer müssen ihre Arbeit speichern. Während der Umschaltung ist die Anwendung nicht erreichbar. Eine externe Sicherung wird empfohlen.</p>
      <ErrorBox error={error}/>
      <div className="button-row"><button disabled={sending} onClick={()=>{open(null);fail(undefined);}}>Abbrechen</button>
        <button className="primary" disabled={sending} onClick={()=>void send(dialog)}>{dialog.action==="update"?"Update starten":"Früheren Stand aktivieren"}</button></div>
    </Dialog>}
  </section>;
}
