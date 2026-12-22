// Kiel by Night · Charakterbogen als Datei (JSON, Format kbn-sheet/1): sichern, weitergeben, als Vorlage laden.
// Reine Funktionen (tests/sheet_file_test.mjs). Das Änderungsprotokoll und das Porträt gehören zum Charakter, nicht zur Datei.
import type { Sheet } from "./types.ts";

export const SHEET_FORMAT = "kbn-sheet/1";

export function sheetToFile(c: { name?: string | null; clan?: string | null }, sheet: Partial<Sheet> | null, now = new Date().toISOString()): string {
  const s = JSON.parse(JSON.stringify(sheet || {})); delete s.history; delete s.portrait;
  return JSON.stringify({ format: SHEET_FORMAT, exported_at: now, name: c.name || "", clan: c.clan || "", sheet: s }, null, 1);
}

// Liefert { name, clan, sheet } oder wirft einen Fehler mit verständlicher Meldung
export function parseSheetFile(text: string): { name: string; clan: string; sheet: Partial<Sheet> } {
  let o; try { o = JSON.parse(String(text || "")); } catch (_) { throw new Error("Die Datei ist kein gültiges JSON."); }
  if (!o || typeof o !== "object" || o.format !== SHEET_FORMAT) throw new Error("Das ist keine Bogen-Datei dieser Seite (Format " + SHEET_FORMAT + " erwartet).");
  if (!o.sheet || typeof o.sheet !== "object" || Array.isArray(o.sheet)) throw new Error("In der Datei fehlt der Bogen.");
  const sheet = JSON.parse(JSON.stringify(o.sheet)); delete sheet.history; delete sheet.portrait;
  return { name: String(o.name || "").slice(0, 200), clan: String(o.clan || "").slice(0, 80), sheet };
}

// Dateiname aus dem Charakternamen: nur Buchstaben, Ziffern und Bindestriche
export const sheetFileName = (name: string | null | undefined): string => "bogen-" + (String(name || "charakter").toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "charakter") + ".json";
