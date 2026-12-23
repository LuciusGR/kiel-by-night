// Kiel by Night · Charaktere: Liste, eigene Entwürfe, eingereichte Bögen; für den ST XP vergeben und leeren Charakter anlegen.
// Der einzelne Bogen (#chars/<id>) steht in views/sheet.tsx, die Erschaffung in views/creator.tsx.
import { useState } from "preact/hooks";
import { S, go, isHidden, loadChars, personName, sb, statusOf } from "../core.ts";
import type { Character } from "../core.ts";
import type { Json } from "../db.types.ts";
import { guard, toast } from "../lib.ts";
import { normSheet } from "../sheet.ts";
import { addHistory } from "../sheet_history.ts";
import { Empty, Field, Fold, Head, MoreMenu, Skeleton, StBadge, registerPage, useFields, useLoad, useRedraw } from "../ui.tsx";
import { deleteDraft, newDraft } from "./creator.tsx";
import { PcCard } from "./pccard.tsx";
import { SheetPage } from "./sheet.tsx";
import { OwnerSelect } from "./sheetparts.tsx";

registerPage("chars", () => S.arg?.id ? <SheetPage id={String(S.arg.id)} /> : <CharacterList />);

function CharacterList() {
  const ready = useLoad(loadChars), redraw = useRedraw(), [form, setForm] = useState<"xp" | "new" | null>(null), [busy, setBusy] = useState(false);
  if (!ready) return <Skeleton rows={3} tiles />;
  const create = async () => { setBusy(true); try { go("create", { id: await newDraft() }); } catch (_) { setBusy(false); } };
  const close = () => setForm(null);
  const mine = S.pending.filter(c => c.owner_id === S.user.id), review = S.isST ? S.pending.filter(c => c.status === "submitted" && c.owner_id !== S.user.id) : [];
  // Ohne zugeordnete Person steht ein Charakter in keiner Liste (seit 1.47.0); der Storyteller findet ihn unter Storyteller, Gruppe.
  const listed = S.chars.filter(c => c.owner_id);
  return <>
    <Head title="Charaktere" text={S.isST ? "Freigegebene Bögen sind für die Gruppe sichtbar, ausgeblendete nur für dich und die jeweilige Person. Eingereichte Charaktere prüfst und gibst du hier frei." : "Freigegebene Bögen sind für die Gruppe sichtbar. Bearbeiten können die jeweilige Person und der Storyteller. Mit dem Creator erstellst du einen neuen Charakter, den nur du siehst, bis der Storyteller ihn freigibt."}>
      <button class="btn primary" type="button" data-create="1" disabled={busy} onClick={create}>Charakter erstellen</button>
      {S.isST && <MoreMenu title="Charaktere"><button class="btn" type="button" onClick={() => setForm("xp")}>XP vergeben</button><button class="btn" type="button" onClick={() => setForm("new")}>Leeren Charakter anlegen</button></MoreMenu>}</Head>
    <div style="margin-bottom:16px">{form === "xp" && <XpForm close={close} />}{form === "new" && <NewCharForm close={close} />}</div>
    {review.length ? <section class="stack" data-section="review" style="margin-bottom:22px"><h3>Zur Prüfung eingereicht <StBadge>{review.length}</StBadge></h3><div class="cards">{review.map(c => <PendingCard key={c.id} c={c} onGone={redraw} />)}</div></section> : null}
    {mine.length ? <section class="stack" data-section="mine" style="margin-bottom:22px"><h3>Meine Charaktere in Arbeit</h3><div class="cards">{mine.map(c => <PendingCard key={c.id} c={c} onGone={redraw} />)}</div></section> : null}
    {mine.length || review.length ? <h3>Freigegebene Charaktere</h3> : null}
    <div class="cards">{listed.length ? listed.map(c => <div key={c.id} class={"pc-wrap" + (S.isST && isHidden(c) ? " is-hidden" : "")}><PcCard c={c} /></div>) : <Empty>Noch keine freigegebenen Charaktere.</Empty>}</div>
  </>;
}

// Karte für einen Charakter, der noch nicht freigegeben ist (Entwurf oder eingereicht)
function PendingCard({ c, onGone }: { c: Character; onGone: () => void }) {
  const mine = c.owner_id === S.user.id, draft = statusOf(c) === "draft", small = "font-size:.86rem";
  const card = <button class="pc" type="button" data-pending={c.id} data-status={statusOf(c)} onClick={() => go(mine ? "create" : "chars", { id: c.id })}>
    <span class="eyebrow">{[c.clan || "Clan offen", c.owner_id ? personName(c.owner_id) : "ohne Spieler"].join(" · ")}</span>
    <div class="pc-title"><h3>{c.name || "Unbenannt"}</h3></div>
    <div class="row" style="gap:8px;align-items:center"><span class={draft ? "badge" : "badge st"}>{draft ? "Entwurf" : "Zur Prüfung eingereicht"}</span>
      <span class="muted" style={small}>{!draft ? (mine ? "Wartet auf die Freischaltung durch den Storyteller." : "Wartet auf deine Prüfung.") : c.st_feedback ? "Der Storyteller hat dir eine Rückmeldung geschrieben." : "Noch in Arbeit, nur du siehst ihn."}</span></div>
    <span class="muted" style={small}>{mine ? (draft ? "Weiter bearbeiten →" : "Ansehen →") : "Prüfen →"}</span></button>;
  // Eigene Entwürfe lassen sich direkt in der Liste löschen (nur Status Entwurf, so erlaubt es auch die Policy characters_delete)
  return !(mine && draft) ? card : <div class="pc-wrap">{card}<button class="btn small danger" type="button" data-delete-draft={c.id} onClick={async () => { if (await deleteDraft(c)) onGone(); }}>Entwurf löschen</button></div>;
}

// ---------- Nur Storyteller ----------
const stOnly = <StBadge class="badge st fold-keep" style="align-self:flex-start">Nur Storyteller</StBadge>;

function NewCharForm({ close }: { close: () => void }) {
  const f = useFields({ name: "", clan: "", owner: "" }), v = f.values;
  const create = async () => {
    if (!v.name.trim()) { toast("Bitte einen Namen eintragen.", true); return; }
    const sort = S.chars.reduce((max, c) => Math.max(max, c.sort || 0), 0) + 1;
    const r = await guard(sb.from("characters").insert({ name: v.name.trim(), clan: v.clan.trim(), owner_id: v.owner || null, sheet: {}, sort }).select("id").single(), "Charakter angelegt.");
    await loadChars(); go("chars", { id: r.id });
  };
  return <Fold class="panel stack" data-admin="newchar" before={stOnly} title="Neuer Charakter">
    <div class="row"><Field label="Name" id="nc-name"><input type="text" id="nc-name" placeholder="Name des Charakters" {...f.bind("name")} /></Field>
      <Field label="Clan" id="nc-clan"><input type="text" id="nc-clan" placeholder="z. B. Toreador" {...f.bind("clan")} /></Field>
      <Field label="Spieler" id="nc-owner"><OwnerSelect id="nc-owner" value={v.owner} onPick={owner => f.set({ owner })} /></Field></div>
    <div class="row"><button class="btn primary" type="button" onClick={create}>Anlegen</button><button class="btn" type="button" onClick={close}>Abbrechen</button></div></Fold>;
}

// XP an mehrere Charaktere vergeben: erhöht "XP gesamt" und schreibt einen Eintrag in den XP-Verlauf des Bogens
function XpForm({ close }: { close: () => void }) {
  const f = useFields({ amount: "1", reason: "" }), [picked, setPicked] = useState(() => new Set(S.chars.filter(c => c.owner_id).map(c => c.id)));
  const flip = (id: string, on: boolean) => setPicked(old => { const next = new Set(old); if (on) next.add(id); else next.delete(id); return next; });
  const give = async () => {
    const n = Math.floor(Number(f.values.amount)), chars = S.chars.filter(c => picked.has(c.id));
    if (!(n >= 1 && n <= 99)) { toast("Bitte 1 bis 99 XP eintragen.", true); return; }
    if (!chars.length) { toast("Bitte mindestens einen Charakter wählen.", true); return; }
    for (const c of chars) {
      // frisch laden, damit keine Änderung des Spielers überschrieben wird
      const cur = await guard(sb.from("characters").select("*").eq("id", c.id).maybeSingle()); if (!cur) continue;
      const sheet = normSheet(cur.sheet); sheet.history = addHistory(sheet.history, ["XP gesamt " + sheet.xpTotal + " → " + (sheet.xpTotal + n)], S.user.id);
      sheet.xpTotal += n; sheet.xplog.push({ d: new Date().toISOString().slice(0, 10), t: f.values.reason.trim() || "vom Storyteller", n });
      await guard(sb.from("characters").update({ sheet: sheet as unknown as Json }).eq("id", c.id));
    }
    toast(n + " XP an " + chars.length + (chars.length === 1 ? " Charakter" : " Charaktere") + " vergeben."); await loadChars(); go("chars", null, { replace: true });
  };
  return <Fold class="panel stack" data-admin="xp" before={stOnly} title="XP vergeben">
    <div class="row"><Field label="XP je Charakter" id="xp-amount" style="flex:0 1 120px"><input type="number" id="xp-amount" min={1} max={99} style="max-width:110px" {...f.bind("amount")} /></Field>
      <Field label="Grund (steht im XP-Verlauf)" id="xp-reason"><input type="text" id="xp-reason" placeholder="z. B. Session 12" {...f.bind("reason")} /></Field></div>
    <div class="row" style="align-items:center">{S.chars.map(c => <label key={c.id} class="row" style="align-items:center;gap:6px"><input type="checkbox" style="width:auto" data-xp-char={c.id} checked={picked.has(c.id)} onChange={e => flip(c.id, e.currentTarget.checked)} />{c.name}</label>)}</div>
    <div class="row"><button class="btn primary" type="button" onClick={give}>Vergeben</button><button class="btn" type="button" onClick={close}>Abbrechen</button></div></Fold>;
}
