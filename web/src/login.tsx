// Kiel by Night · Anmeldung
import { useEffect, useRef, useState } from "preact/hooks";
import { sb } from "./core.ts";
import { diagnoseNetwork, errMsg, toast } from "./lib.ts";
import { Pickers } from "./shell.tsx";
import { Field } from "./ui.tsx";

// Supabase Auth braucht eine E-Mail als Kennung. Die Gruppe meldet sich mit einem Benutzernamen an, intern wird
// daraus name@kbn.invalid (".invalid" kann nie eine echte Adresse sein, es werden keine Mails verschickt).
// Eine eingetippte Adresse mit @ geht unverändert durch, so bleiben bestehende Konten nutzbar.
const LOGIN_DOMAIN = "kbn.invalid";
function toLoginEmail(input: string): string | null {
  const v = input.trim().toLowerCase();
  if (v.includes("@")) return /^[^\s@]+@[^\s@]+$/.test(v) ? v : null;
  return /^[a-z0-9._-]{2,32}$/.test(v) ? v + "@" + LOGIN_DOMAIN : null;
}

export function Login({ message }: { message?: string }) {
  const [user, setUser] = useState(""), [password, setPassword] = useState(""), [busy, setBusy] = useState(""), field = useRef<HTMLInputElement>(null);
  useEffect(() => field.current?.focus(), []);
  const submit = async () => {
    const email = toLoginEmail(user);
    if (!email) { toast("Benutzername: 2 bis 32 Zeichen, nur Buchstaben, Zahlen, Punkt, Minus und Unterstrich.", true); return; }
    setBusy("Prüfe …");
    const { error } = await sb.auth.signInWithPassword({ email, password });
    if (error) {
      let msg = /invalid/i.test(error.message) ? "Benutzername oder Passwort falsch." : errMsg(error);
      if (/Failed to fetch|NetworkError|Load failed/i.test(error.message)) { setBusy("Prüfe Verbindung …"); msg = await diagnoseNetwork(); }
      toast(msg, true);
    }
    setBusy(""); // nach Erfolg geht es über onAuthStateChange weiter
  };
  return <div class="login-wrap"><h1 class="login-brand">Kiel by Night<small>Chronik · Vampire: Die Maskerade</small></h1>
    <form class="stack login" onSubmit={e => { e.preventDefault(); submit(); }}>
      <h2>Anmelden</h2>
      <p class="muted">Zugang nur für die Chronik-Gruppe. Konten vergibt der Storyteller.</p>
      {message && <div class="notice bad" role="alert">{message}</div>}
      <Field label="Benutzername" id="login-user"><input type="text" id="login-user" ref={field} autocomplete="username" autocapitalize="none" autocorrect={false as unknown as string} spellcheck={false} required value={user} onInput={e => setUser(e.currentTarget.value)} /></Field>
      <Field label="Passwort" id="login-pw"><input type="password" id="login-pw" autocomplete="current-password" required value={password} onInput={e => setPassword(e.currentTarget.value)} /></Field>
      <div><button class="btn primary" type="submit" disabled={!!busy}>{busy || "Anmelden"}</button></div>
      <div class="login-prefs"><Pickers /></div></form></div>;
}
