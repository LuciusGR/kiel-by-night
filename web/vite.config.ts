// Kiel by Night · Build der Website (seit 1.89.0). Ergebnis: web/dist, das veröffentlicht pages.yml.
// - Dateinamen tragen einen Inhalts-Hash: Nach einem Update lädt der Browser neue Dateien, ohne alten Zwischenspeicher.
// - config und supabase sind eigene Dateien mit ungekürzten Export-Namen. Die Tests prüfen damit genau den ausgelieferten Build
//   und tauschen nur diese beiden Dateien aus (Attrappe bzw. lokale Datenbank), siehe tests/site.mjs.
// - pdf.js behält feste Namen: Es wird erst bei Bedarf geladen und muss auch in einem Tab zu finden sein, der vor dem Update offen war.
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const nativeNet = fileURLToPath(new URL("src/native_net.ts", import.meta.url));

export default defineConfig({
  base: "./",
  resolve: { alias: { "@supabase/node-fetch": nativeNet, ws: nativeNet } },
  build: {
    target: "es2022",
    assetsInlineLimit: 0,
    cssMinify: false, // Lightning CSS verschob beim Zusammenfassen Regeln für das Handy um 2 px; ungekürzt sind es nach gzip nur wenige KB mehr
    modulePreload: { polyfill: false },
    chunkSizeWarningLimit: 1000,
    rolldownOptions: {
      optimization: { inlineConst: false }, // sonst landet die Adresse der Datenbank fest im Hauptteil
      output: {
        minifyInternalExports: false,
        entryFileNames: "assets/[name]-[hash].js",
        chunkFileNames: "assets/[name]-[hash].js",
        assetFileNames: a => a.names.some(n => /^pdf\./.test(n)) ? "vendor/pdfjs/[name][extname]" : "assets/[name]-[hash][extname]",
        codeSplitting: { groups: [
          { name: "config", test: /src[\\/]config\.ts$/ },
          { name: "supabase", test: /@supabase|supabase_client|native_net/ },
          { name: "cytoscape", test: /node_modules[\\/]cytoscape/ },
        ] },
      },
    },
  },
});
