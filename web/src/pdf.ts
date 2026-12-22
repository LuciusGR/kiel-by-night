// Kiel by Night · pdf.js für die Vorschau in den Dokumenten: wird erst geladen, wenn eine PDF sichtbar wird
import pdfUrl from "pdfjs-dist/legacy/build/pdf.min.mjs?url";
import workerUrl from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";

type PdfJs = typeof import("pdfjs-dist");
let lib: Promise<PdfJs> | null = null;

export async function pdfJs(): Promise<PdfJs> {
  lib ??= import(/* @vite-ignore */ pdfUrl) as Promise<PdfJs>;
  const l = await lib;
  l.GlobalWorkerOptions.workerSrc = workerUrl;
  return l;
}
