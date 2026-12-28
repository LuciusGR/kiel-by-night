// Kiel by Night · Sicherung: Tabellen und Auswertung des Trockenlaufs (ohne Browser und Datenbank)
import type { TableName } from "./types.ts";

// Alles, was der Storyteller lesen darf
export const BACKUP_TABLES: TableName[] = ["profiles", "characters", "sessions", "session_info", "session_notes", "private_notes", "wiki_categories", "wiki_pages", "documents", "document_links",
  "player_map_nodes", "player_map_edges", "map_positions", "chronicles", "chapters", "scenes", "scene_npcs", "session_rsvps", "session_attendees", "st_figures", "st_relations", "st_layouts", "session_st_notes"];
export const BACKUP_FORMAT = "kbn-backup/1";

// Antwort der Datenbankfunktion restore_backup()
export interface RestoreResult { tables?: Record<string, { in_file: number; new: number; changed: number; same: number; examples?: { art: string; name: string }[] }>; skipped?: string[] }
export function backupPreview(data: RestoreResult | null) {
  const rows = Object.entries(data?.tables || {}).map(([table, r]) => ({ table, inFile: r.in_file, added: r.new, changed: r.changed, same: r.same, examples: r.examples || [] }));
  return { rows, added: rows.reduce((a, r) => a + r.added, 0), changed: rows.reduce((a, r) => a + r.changed, 0), skipped: data?.skipped || [] };
}
