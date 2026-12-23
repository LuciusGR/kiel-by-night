// Kiel by Night · Formulare der Karten: Knoten und Verbindungen anlegen und bearbeiten
import type { ComponentChildren } from "preact";
import { useLayoutEffect, useState } from "preact/hooks";
import { splitTags, toast } from "../lib.ts";
import { SEKTEN, normSect, normType } from "../map_look.ts";
import type { EdgeInput, NodeInput } from "../stmap_logic.ts";
import type { Direction, Graph, MapEdge, MapNode } from "../types.ts";
import { Field, Fold, useFields } from "../ui.tsx";
import type { MapSource } from "./map.tsx";

const NEW = "__new__", BASIC_TYPES = ["Kindred", "Ghoul", "Sterblicher", "Ort", "Organisation"];
const unique = (list: string[]) => [...new Set(list.filter(Boolean))];
const focusNow = (el: HTMLElement | null) => { el?.focus(); };
const Options = ({ list }: { list: string[] }) => <>{list.map(o => <option key={o} value={o}>{o}</option>)}</>;

// save wirft, wenn nicht gespeichert wurde (der Fehler ist dann schon gemeldet): Das Formular bleibt offen.
function FormButtons({ save, close }: { save: () => Promise<unknown> | undefined; close: () => void }) {
  const [busy, setBusy] = useState(false);
  const run = async () => { setBusy(true); try { await save(); } catch (_) { /* schon gemeldet */ } finally { setBusy(false); } };
  return <div class="row"><button class="btn primary" type="button" disabled={busy} onClick={run}>Speichern</button><button class="btn" type="button" onClick={close}>Abbrechen</button></div>;
}
function useDirty(ref: { current: boolean } | undefined, value: boolean) { useLayoutEffect(() => { if (ref) ref.current = value; return () => { if (ref) ref.current = false; }; }, [value]); }
const Form = ({ title, children }: { title: string; children: ComponentChildren }) => <Fold class="panel stack" title={title}>{children}</Fold>;

export interface NodeFormProps {
  src: MapSource; graph: Graph; id?: string; node?: MapNode;
  preview: (look: { type: string; sect: string } | null) => void;   // zeigt Typ und Sekte sofort am Knoten der Karte; null: wieder der gespeicherte Stand
  onSave: (body: NodeInput) => Promise<unknown>; close: () => void;
  dirty?: { current: boolean };                                     // meldet der Karte, ob schon etwas eingetippt ist (sonst fragt sie vor dem Schließen nicht)
}
export function NodeForm({ src, graph, id, node, preview, onSave, close, dirty }: NodeFormProps) {
  const current = normType(node?.type), fields = src.nodeFields || [];
  const types = unique(src.types ? [...src.types, current] : [...BASIC_TYPES, ...[...graph.nodes.values()].map(n => normType(n.type)), current]);
  const f = useFields<Record<string, string>>({
    label: node?.label || "", type: current, newType: "", sect: normSect(node?.sect), tags: (node?.tags || []).join(", "), description: node?.description || "",
    ...Object.fromEntries(fields.map(x => ["x-" + x.key, x.get(node || {})])),
  });
  const v = f.values, isNew = v.type === NEW;
  useDirty(dirty, f.dirty);
  useLayoutEffect(() => { if (!isNew) preview({ type: v.type, sect: v.sect }); }, [v.type, v.sect]);
  useLayoutEffect(() => () => preview(null), []);
  const save = () => {
    if (!v.label.trim()) { toast("Bitte einen Namen eintragen.", true); return; }
    const type = isNew ? v.newType.trim() : v.type;
    if (isNew && !type) { toast("Bitte einen neuen Typ eintragen.", true); return; }
    return onSave({ label: v.label.trim(), type: normType(type), tags: splitTags(v.tags), description: v.description, sect: v.sect,
      ...(fields.length ? { extra: Object.fromEntries(fields.map(x => [x.key, v["x-" + x.key].trim()])) } : {}) });
  };
  return <Form title={id ? "Knoten bearbeiten" : "Neuer Knoten"}>
    <Field label="Name" id="nf-label"><input type="text" id="nf-label" {...f.bind("label")} /></Field>
    <Field label="Typ" id="nf-type"><select id="nf-type" {...f.bind("type")}><option value="">— ohne Typ —</option><Options list={types} />{!src.types && <option value={NEW}>＋ Neuer Typ …</option>}</select>
      {isNew && <input type="text" id="nf-type-new" placeholder="Neuen Typ eingeben" aria-label="Neuer Typ" ref={focusNow} {...f.bind("newType")} />}</Field>
    <Field label="Sekte" id="nf-sect"><select id="nf-sect" {...f.bind("sect")}><option value="">— keine —</option><Options list={SEKTEN} /></select></Field>
    <Field label="Tags" id="nf-tags"><input type="text" id="nf-tags" placeholder="durch Komma getrennt" {...f.bind("tags")} /></Field>
    {fields.map(x => {
      const key = "x-" + x.key, dom = "nf-" + key;
      return <Field key={key} label={x.label} id={dom}>{x.options
        ? <select id={dom} {...f.bind(key)}><option value="">— keine —</option><Options list={unique([...x.options, x.get(node || {})])} /></select>
        : <input type="text" id={dom} {...f.bind(key)} />}</Field>;
    })}
    <Field label={src.descLabel || "Was wir wissen"} id="nf-desc"><textarea id="nf-desc" {...f.bind("description")} /></Field>
    <FormButtons save={save} close={close} />
  </Form>;
}

const DIRECTIONS: [Direction, string][] = [["directed", "gerichtet (→)"], ["mutual", "wechselseitig (↔)"], ["undirected", "ungerichtet (—)"]];
export function EdgeForm({ graph, id, edge, onSave, close, dirty }: { graph: Graph; id?: string; edge: Partial<MapEdge>; onSave: (body: EdgeInput) => Promise<unknown>; close: () => void; dirty?: { current: boolean } }) {
  const f = useFields({ from: edge.from || "", to: edge.to || "", label: edge.label || "", direction: edge.direction || "directed" as string, description: edge.description || "" }), v = f.values;
  useDirty(dirty, f.dirty);
  const nodes = [...graph.nodes].sort((a, b) => (a[1].label || "").localeCompare(b[1].label || "", "de"));
  const pick = (name: "from" | "to") => <select id={"ef-" + name} {...f.bind(name)}><option value="">— wählen —</option>{nodes.map(([key, n]) => <option key={key} value={key}>{n.label}</option>)}</select>;
  const save = () => {
    if (!v.from || !v.to || v.from === v.to) { toast("Bitte zwei verschiedene Knoten wählen.", true); return; }
    return onSave({ from: v.from, to: v.to, label: v.label.trim(), direction: v.direction as Direction, description: v.description });
  };
  return <Form title={id ? "Verbindung bearbeiten" : "Neue Verbindung"}>
    <Field label="Von" id="ef-from">{pick("from")}</Field><Field label="Nach" id="ef-to">{pick("to")}</Field>
    <Field label="Beschriftung" id="ef-label"><input type="text" id="ef-label" placeholder="z. B. Erzeuger von, schuldet einen Boon" {...f.bind("label")} /></Field>
    <Field label="Richtung" id="ef-dir"><select id="ef-dir" {...f.bind("direction")}>{DIRECTIONS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
    <Field label="Details" id="ef-desc"><textarea id="ef-desc" style="min-height:70px" {...f.bind("description")} /></Field>
    <FormButtons save={save} close={close} />
  </Form>;
}
