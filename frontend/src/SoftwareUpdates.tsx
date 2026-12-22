import {useState} from "react";
import {useQuery} from "@tanstack/react-query";
import {api, request} from "./api";
import {Dialog, ErrorBox} from "./ui";

type Status={current:string;latest:string|null;upgrade:boolean;offer:null|{
  ticket:string;previous:string|null;message:string;busy:boolean;commit:string|null;
}};
type Job={action:"update"|"rollback";version:string;ticket:string};

export function SoftwareUpdates({compact,show}:{compact:boolean;show:()=>void}){
  const [dialog,open]=useState<Job|null>(null);
  const [error,fail]=useState<unknown>();
  const [sending,sendState]=useState(false);
  const [pending,wait]=useState<Job|null>(null);
  const q=useQuery({queryKey:["software-updates"],queryFn:()=>api<Status>("/updates/"),
    refetchInterval:query=>pending||query.state.data?.offer?.busy?5000:30000,retry:false});
  const health=useQuery({queryKey:["version-after-update",pending?.ticket],enabled:!!pending,
    queryFn:()=>api<{version:string}>("/health"),refetchInterval:5000,retry:false});
  const data=q.data;
  const offer=data?.offer;
  const running=offer?.busy || !!(pending&&pending.ticket===offer?.ticket);
  async function send(job:Job){
    fail(undefined);sendState(true);
    try{await request("/updates/","POST",job); wait(job); open(null);void q.refetch();}
    catch(e){fail(e);wait(null);}finally{sendState(false);}
  }
  if(pending&&health.data?.version===pending.version) return <p className="notice">Version {pending.version} läuft. <button onClick={()=>location.reload()}>Oberfläche neu laden</button></p>;
  if(compact) return data?.upgrade&&!running?
    <p className="notice">sysDATIQ {data.latest} ist verfügbar. <button onClick={show}>Zu den Einstellungen</button></p>:null;
  return <section className="panel software-update">
    <div className="section-heading">
      <h2>Software-Updates {data&&"· "+data.current}</h2>
      <button disabled={q.isFetching||!!running} onClick={()=>void q.refetch()}>Status abrufen</button>
    </div>
    {q.isLoading&&<p>Versionsstand wird geprüft …</p>}
    {q.error&&!pending&&<ErrorBox error={q.error}/>}
    {data&&<>
      {pending&&data.current===pending.version?<p className="notice">Version {data.current} läuft. <button onClick={()=>location.reload()}>Oberfläche neu laden</button></p>:
       <p role="status" className={data.upgrade?"notice":""}>{data.upgrade?"Version "+data.latest+" ist auf GitHub verfügbar.":data.latest?"Keine neuere Version verfügbar.":"GitHub-Prüfung derzeit nicht möglich."}</p>}
      {offer?<p>{offer.message}</p>:<p className="subtle">Für Installation und Rollback auf dem Docker-Rechner „Update-Start.cmd“ starten. Der Helfer benötigt Python ab 3.10.</p>}
      {pending&&(running||q.isError||(!offer&&data.current!==pending.version))&&<p role="status">Auftrag bestätigt. Während des Neustarts ist die Verbindung kurz unterbrochen. Bitte das Fenster offen lassen.</p>}
      {offer&&!running&&<div className="button-row">
        {data.upgrade&&data.latest&&<button className="primary" onClick={()=>open({action:"update",version:data.latest!,ticket:offer.ticket})}>Auf {data.latest} aktualisieren</button>}
        {offer.previous&&<button onClick={()=>open({action:"rollback",version:offer.previous!,ticket:offer.ticket})}>Rollback auf {offer.previous}</button>}
      </div>}
    </>}
    {dialog&&<Dialog title={dialog.action==="update"?"Update bestätigen":"Rollback bestätigen"} onClose={()=>{if(!sending)open(null)}}>
      <p>sysDATIQ {data?.current} → {dialog.version}</p>
      {dialog.action==="update"?<p>Der Helfer lädt den geprüften Stand von GitHub ({offer?.commit?.slice(0,10)}), baut die Anwendung und kopiert bei gestoppten Diensten die Daten. Dabei wird zusätzlich Platz für alle vier Docker-Volumes benötigt.</p>:
        <p className="notice">Der frühere Datenstand vor dem Update wird wieder aktiv. Änderungen seit dem Update bleiben getrennt im gestoppten Projekt und werden nicht übernommen. Bereits versandte E-Mails lassen sich nicht zurückholen.</p>}
      <p>Alle Benutzer müssen ihre Arbeit speichern. Während der Umschaltung ist die Anwendung nicht erreichbar. Eine externe Sicherung wird empfohlen.</p>
      <ErrorBox error={error}/>
      <div className="button-row"><button disabled={sending} onClick={()=>open(null)}>Abbrechen</button>
        <button className="primary" disabled={sending} onClick={()=>void send(dialog)}>{dialog.action==="update"?"Update starten":"Früheren Stand aktivieren"}</button></div>
    </Dialog>}
  </section>;
}
