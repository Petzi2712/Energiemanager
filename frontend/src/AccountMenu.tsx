import {useEffect, useRef, useState} from "react";
import {roleNames, type Session} from "./api";

type Props = {
  session: Session;
  settings: () => void;
  logout: () => Promise<void>;
  onError: (error: unknown) => void;
};

export function AccountMenu({session, settings, logout, onError}: Props) {
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!open) return;
    function outside(e: PointerEvent) {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  async function signOut() {
    setBusy(true);
    try { await logout(); }
    catch (error) {
      setBusy(false);
      setOpen(false);
      onError(error);
      trigger.current?.focus();
    }
  }

  return <div ref={root} className="account-menu"
    onBlur={e=>{if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);}}
    onKeyDown={e=>{
      if (e.key==="Escape" && open) {
        setOpen(false);
        trigger.current?.focus();
      }
    }}>
    <button ref={trigger} className="account" aria-label="Mein Konto öffnen"
      aria-expanded={open} aria-controls={open?"account-actions":undefined}
      onClick={()=>setOpen(!open)}>
      <span className="avatar">{session.name.slice(0,1).toUpperCase()}</span>
      <span>{session.name}<small>{roleNames[session.role]}</small></span>
    </button>
    {open && <div role="group" aria-label="Benutzerkonto" className="account-actions" id="account-actions">
      <strong>{session.name}</strong><small>{session.email}</small>
      <button onClick={()=>{setOpen(false);settings();trigger.current?.focus();}}>Einstellungen</button>
      <button disabled={busy} onClick={signOut}>
        <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M10 4H4v16h6M10 12h11m-5-5 5 5-5 5"/>
        </svg>{busy?"Abmeldung läuft …":"Abmelden"}
      </button>
    </div>}
  </div>;
}
