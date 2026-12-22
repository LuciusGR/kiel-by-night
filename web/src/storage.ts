// Kiel by Night · Dateien im privaten Bucket „documents“: erlaubte Arten, Pfade, Hochladen
import { S, sb } from "./core.ts";
import type { Insert } from "./types.ts";

export const BUCKET = "documents";
export const MAX_BYTES = 20 * 1024 * 1024;
export const IMAGE_TYPES: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif" };
export const FILE_TYPES: Record<string, string> = { pdf: "application/pdf", md: "text/markdown", txt: "text/plain", ...IMAGE_TYPES };
const extOf = (name: string) => (name.split(".").pop() || "").toLowerCase();
// Dateiart laut Browser, sonst nach der Endung ("" = unbekannt)
export const typeOf = (file: File, types: Record<string, string>): string => file.type || types[extOf(file.name)] || "";
const safeName = (n: string, fallback: string) => n.normalize("NFKD").replace(/[^\w.\-]+/g, "_").replace(/_+/g, "_").slice(-80) || fallback;

// Datei ablegen und als Dokument eintragen. Scheitert der Eintrag, verschwindet die Datei wieder. Liefert die ID des Dokuments.
export async function uploadDocument(file: File, type: string, doc: Pick<Insert<"documents">, "title" | "description" | "draft" | "folder" | "tags">, fallbackName = "datei"): Promise<string> {
  const path = `${S.user.id}/${crypto.randomUUID()}-${safeName(file.name, fallbackName)}`;
  const up = await sb.storage.from(BUCKET).upload(path, file, { contentType: type, upsert: false });
  if (up.error) throw up.error;
  const ins = await sb.from("documents").insert({ ...doc, storage_path: path, file_name: file.name, content_type: type, size_bytes: file.size }).select("id").single();
  if (ins.error || !ins.data) { await sb.storage.from(BUCKET).remove([path]); throw ins.error || new Error("Dokument konnte nicht angelegt werden."); }
  return ins.data.id;
}
