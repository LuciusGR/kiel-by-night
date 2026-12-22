// Kiel by Night · Datenbanktypen aus den Migrationen (seit 1.89.0)
// Spielt alle Migrationen in eine PostgreSQL im Speicher (PGlite, wie die Rechte-Tests) und schreibt web/src/db.types.ts im Format
// von `supabase gen types typescript`. Braucht weder Docker noch Zugang zur Datenbank.
//   node tools/db-types.mjs           schreiben (nach jeder neuen Migration)
//   node tools/db-types.mjs --check   nur prüfen, Exit-Code 1 bei Abweichung (Teil von npm test)
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), OUT = ROOT + "/web/src/db.types.ts";
const { PGlite } = await import(pathToFileURL(createRequire(ROOT + "/tests/uat/package.json").resolve("@electric-sql/pglite")).href);
const read = f => fs.readFileSync(ROOT + "/" + f, "utf8");

const db = new PGlite();
await db.exec(read("tests/mock_supabase.sql"));
for (const f of fs.readdirSync(ROOT + "/supabase/migrations").sort()) await db.exec(read("supabase/migrations/" + f).replace("create extension if not exists pgcrypto;", ""));
const rows = async sql => (await db.query(sql)).rows;

const NUM = new Set(["int2", "int4", "int8", "float4", "float8", "numeric"]);
const ts = t => t.startsWith("_") ? ts(t.slice(1)) + "[]" : t === "bool" ? "boolean" : NUM.has(t) ? "number" : t === "json" || t === "jsonb" ? "Json" : t === "void" ? "undefined" : t === "record" ? "Record<string, unknown>" : "string";

const cols = await rows(`select c.relname t, a.attname n, ty.typname ty, not a.attnotnull nullable, a.atthasdef or a.attidentity <> '' def, a.attidentity = 'a' or a.attgenerated <> '' gen
  from pg_attribute a join pg_class c on c.oid = a.attrelid join pg_type ty on ty.oid = a.atttypid
  where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and a.attnum > 0 and not a.attisdropped order by c.relname, a.attname`);
const fks = await rows(`select k.conname n, c.relname t, r.relname rt, r.relnamespace = 'public'::regnamespace pub,
  array(select attname::text from unnest(k.conkey) with ordinality x(a, o) join pg_attribute on attrelid = k.conrelid and attnum = a order by o) cols,
  array(select attname::text from unnest(k.confkey) with ordinality x(a, o) join pg_attribute on attrelid = k.confrelid and attnum = a order by o) rcols,
  exists(select 1 from pg_index i where i.indrelid = k.conrelid and i.indisunique and i.indkey::int2[] @> k.conkey and i.indkey::int2[] <@ k.conkey) one
  from pg_constraint k join pg_class c on c.oid = k.conrelid join pg_class r on r.oid = k.confrelid where k.contype = 'f' and c.relnamespace = 'public'::regnamespace order by k.conname`);
const fns = await rows(`select p.proname n, coalesce(p.proargnames, '{}') names, coalesce(p.proargmodes::text[], '{}') modes, p.pronargs nargs, p.pronargdefaults ndef, p.proretset setof, rt.typname ret,
  array(select t.typname::text from unnest(coalesce(p.proallargtypes, p.proargtypes::oid[])) with ordinality x(o, i) join pg_type t on t.oid = x.o order by i) types
  from pg_proc p join pg_type rt on rt.oid = p.prorettype where p.pronamespace = 'public'::regnamespace and rt.typname <> 'trigger' and p.prokind = 'f' order by p.proname`);

const tables = [...new Set(cols.map(c => c.t))];
const q = s => /^[a-zA-Z_]\w*$/.test(s) ? s : JSON.stringify(s);
const line = (c, opt) => `          ${q(c.n)}${opt ? "?" : ""}: ${ts(c.ty)}${c.nullable ? " | null" : ""};`;
let o = `// Automatisch erzeugt aus supabase/migrations (node tools/db-types.mjs). Nicht von Hand ändern.
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
`;
for (const t of tables) {
  const cs = cols.filter(c => c.t === t), w = cs.filter(c => !c.gen);
  o += `      ${q(t)}: {
        Row: {\n${cs.map(c => line(c)).join("\n")}\n        };
        Insert: {\n${w.map(c => line(c, c.def || c.nullable)).join("\n")}\n        };
        Update: {\n${w.map(c => line(c, true)).join("\n")}\n        };
        Relationships: [${fks.filter(f => f.t === t && f.pub).map(f => `\n          { foreignKeyName: ${JSON.stringify(f.n)}; columns: ${JSON.stringify(f.cols)}; isOneToOne: ${f.one}; referencedRelation: ${JSON.stringify(f.rt)}; referencedColumns: ${JSON.stringify(f.rcols)} },`).join("")}${fks.some(f => f.t === t && f.pub) ? "\n        " : ""}];
      };\n`;
}
o += "    };\n    Views: { [_ in never]: never };\n    Functions: {\n";
for (const f of fns) {
  const modes = f.modes.length ? f.modes : f.types.map(() => "i"), all = f.types.map((t, i) => ({ t, n: f.names[i] || "", m: modes[i] })), ins = all.filter(a => "iobv".includes(a.m) && a.m !== "o"), outs = all.filter(a => a.m === "t" || a.m === "o");
  const args = ins.length ? "{ " + ins.map((a, i) => `${q(a.n)}${i >= ins.length - f.ndef ? "?" : ""}: ${ts(a.t)}`).join("; ") + " }" : "Record<PropertyKey, never>";
  const ret = outs.length ? "{ " + outs.map(a => `${q(a.n)}: ${ts(a.t)}`).join("; ") + " }" : tables.includes(f.ret) ? `Database["public"]["Tables"][${JSON.stringify(f.ret)}]["Row"]` : ts(f.ret);
  o += `      ${q(f.n)}: { Args: ${args}; Returns: ${ret}${f.setof ? "[]" : ""} };\n`;
}
o += "    };\n    Enums: { [_ in never]: never };\n    CompositeTypes: { [_ in never]: never };\n  };\n};\n";

if (process.argv.includes("--check")) {
  const same = fs.existsSync(OUT) && fs.readFileSync(OUT, "utf8") === o;
  console.log(same ? "Datenbanktypen aktuell" : "web/src/db.types.ts passt nicht zu den Migrationen: `node tools/db-types.mjs` ausführen und die Datei mit einchecken.");
  process.exit(same ? 0 : 1);
}
fs.writeFileSync(OUT, o);
console.log(`web/src/db.types.ts geschrieben: ${tables.length} Tabellen, ${fns.length} Funktionen`);
process.exit(0);
