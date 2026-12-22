// Kiel by Night · Szenenkarten: Dateiformat kbn-scenes/1 prüfen, NPC-Namen den Figuren der ST-Karte zuordnen.
// Reine Funktionen (tests/scenes_test.mjs). Die Edge Function scene-import prüft nach denselben Regeln.
export const SCENE_FORMAT = "kbn-scenes/1";
export const STATUS: Record<string, string> = { open: "Offen", played: "Gespielt", skipped: "Übersprungen", postponed: "Verschoben" };
const MAX_SCENES = 100, MAX_TEXT = 20000;

export interface FileNpc { name: string; motivation: string }
export interface FileScene { title: string; place: string; mood: string; goal: string; antagonist: string; outcomes: string[]; threads: string[]; body: string; details: string; npcs: FileNpc[]; order: number | null; idx: number }
export interface SceneFile { session: number | null; chronicle: string; scenes: FileScene[] }
export interface Figure { id: string; name: string; label: string }
type Raw = any; // ungeprüfter Inhalt einer Datei

// ---------- Format prüfen und normalisieren ----------
// Gibt { errors: [...], data: { session, chronicle, scenes: [...] } } zurück. Bei Fehlern wird nichts importiert.
// "session" ist optional: ohne Angabe ist die Datei für den Vorrat gedacht.
export function parseScenes(text: string): { errors: string[]; data: SceneFile | null } {
  const errors: string[] = [];
  let j;
  try { j = JSON.parse(text); } catch (_) { return { errors: ["Die Datei ist kein gültiges JSON."], data: null }; }
  if (!j || typeof j !== "object" || Array.isArray(j)) return { errors: ["Die Datei muss ein JSON-Objekt sein."], data: null };
  if (j.format !== SCENE_FORMAT) errors.push("Unbekanntes Format: erwartet \"" + SCENE_FORMAT + "\"" + (j.format ? ", gefunden \"" + String(j.format).slice(0, 40) + "\"." : "."));
  if (j.session != null && (!Number.isInteger(j.session) || j.session < 1)) errors.push("\"session\" muss, wenn vorhanden, eine ganze Zahl ab 1 sein.");
  if (!Array.isArray(j.szenen) || !j.szenen.length) errors.push("\"szenen\" muss eine Liste mit mindestens einer Szene sein.");
  else if (j.szenen.length > MAX_SCENES) errors.push("Zu viele Szenen (höchstens " + MAX_SCENES + ").");
  if (errors.length) return { errors, data: null };

  const str = (v: unknown, path: string, req?: boolean): string => {
    if (v == null || v === "") { if (req) errors.push(path + " fehlt."); return ""; }
    if (typeof v !== "string") { errors.push(path + " muss Text sein."); return ""; }
    if (v.length > MAX_TEXT) { errors.push(path + " ist zu lang (höchstens " + MAX_TEXT + " Zeichen)."); return ""; }
    return v.trim();
  };
  const list = (v: unknown, path: string): string[] => {
    if (v == null) return [];
    if (!Array.isArray(v) || v.some(x => typeof x !== "string")) { errors.push(path + " muss eine Liste aus Text sein."); return []; }
    return v.map(x => x.trim()).filter(Boolean).slice(0, 50);
  };
  const scenes: FileScene[] = j.szenen.map((s: Raw, i: number): FileScene | null => {
    const p = "Szene " + (i + 1);
    if (!s || typeof s !== "object" || Array.isArray(s)) { errors.push(p + " ist kein Objekt."); return null; }
    const npcs: FileNpc[] = [];
    if (s.npcs != null) {
      if (!Array.isArray(s.npcs)) errors.push(p + ": \"npcs\" muss eine Liste sein.");
      else s.npcs.slice(0, 50).forEach((n: Raw, k: number) => {
        if (typeof n === "string") { if (n.trim()) npcs.push({ name: n.trim(), motivation: "" }); }
        else if (n && typeof n === "object" && !Array.isArray(n)) {
          const name = str(n.name, p + ", NPC " + (k + 1) + ": \"name\"", true), motivation = str(n.motivation, p + ", NPC " + (k + 1) + ": \"motivation\"");
          if (name) npcs.push({ name, motivation });
        } else errors.push(p + ", NPC " + (k + 1) + " muss Text oder ein Objekt mit \"name\" sein.");
      });
    }
    const order = s.reihenfolge == null ? null : s.reihenfolge;
    if (order != null && !Number.isInteger(order)) errors.push(p + ": \"reihenfolge\" muss eine ganze Zahl sein.");
    return {
      title: str(s.titel, p + ": \"titel\"", true), place: str(s.ort, p + ": \"ort\""), mood: str(s.stimmung, p + ": \"stimmung\""),
      goal: str(s.ziel, p + ": \"ziel\""), antagonist: str(s.gegenspieler, p + ": \"gegenspieler\""),
      outcomes: list(s.ausgaenge, p + ": \"ausgaenge\""), threads: list(s.faeden, p + ": \"faeden\""),
      body: str(s.text, p + ": \"text\""), details: str(s.details, p + ": \"details\""), npcs, order: Number.isInteger(order) ? order : null, idx: i,
    };
  });
  if (errors.length) return { errors, data: null };
  scenes.sort((a, b) => ((a.order ?? a.idx + 1) - (b.order ?? b.idx + 1)) || (a.idx - b.idx));
  return { errors: [], data: { session: j.session ?? null, chronicle: typeof j.chronik === "string" ? j.chronik.trim() : "", scenes } };
}

// ---------- NPC-Abgleich ----------
// exakter Treffer auf Name oder Alias (Map-Label); sonst ein eindeutiger Teiltreffer
export function matchNpc(name: string | null | undefined, npcs: Figure[]): { id: string; name: string; exact: boolean } | null {
  const q = String(name || "").trim().toLowerCase();
  if (!q) return null;
  const exact = npcs.filter(n => n.name.toLowerCase() === q || n.label.toLowerCase() === q);
  if (exact.length) return { id: exact[0].id, name: exact[0].name, exact: true };
  const part = npcs.filter(n => n.name.toLowerCase().includes(q) || n.label.toLowerCase().includes(q));
  return part.length === 1 ? { id: part[0].id, name: part[0].name, exact: false } : null;
}
