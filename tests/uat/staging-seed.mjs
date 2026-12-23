// Kiel by Night · Legt in der Staging-Datenbank erfundene Testkonten an (idempotent). Nie gegen die Produktion.
// Aufruf: STAGING_URL=… STAGING_SERVICE_KEY=… STAGING_TEST_PASSWORD=… node tests/uat/staging-seed.mjs
// Konten: staging-st@kbn.invalid (Storyteller), staging-spieler1@kbn.invalid, staging-spieler2@kbn.invalid
import { createClient } from "@supabase/supabase-js";
import { checkStaging } from "../../tools/staging-prepare.mjs";

const { STAGING_URL: url, STAGING_SERVICE_KEY: svc, STAGING_TEST_PASSWORD: pw } = process.env;
if (!url || !svc || !pw) { console.error("STAGING_URL, STAGING_SERVICE_KEY und STAGING_TEST_PASSWORD nötig"); process.exit(1); }
checkStaging(url, "sb_publishable_x"); // nur die Adressprüfung: Produktion und fremde Adressen abweisen
if (pw.length < 12) { console.error("Passwort zu kurz (mindestens 12 Zeichen)"); process.exit(1); }
const db = createClient(url, svc, { auth: { persistSession: false, autoRefreshToken: false } });
const WHO = [
  ["staging-st@kbn.invalid", "Test-ST", "st"],
  ["staging-spieler1@kbn.invalid", "Test-Spielerin Eins", "player"],
  ["staging-spieler2@kbn.invalid", "Test-Spieler Zwei", "player"],
];
const { data: list, error: le } = await db.auth.admin.listUsers({ perPage: 200 });
if (le) { console.error("Konten lesen: " + le.message); process.exit(1); }
for (const [email, name, role] of WHO) {
  let u = list.users.find(x => x.email === email);
  if (!u) {
    const r = await db.auth.admin.createUser({ email, password: pw, email_confirm: true });
    if (r.error) { console.error("Konto " + email + ": " + r.error.message); process.exit(1); }
    u = r.data.user;
  } else {
    const r = await db.auth.admin.updateUserById(u.id, { password: pw });
    if (r.error) { console.error("Passwort " + email + ": " + r.error.message); process.exit(1); }
  }
  const p = await db.from("profiles").upsert({ id: u.id, display_name: name, role });
  if (p.error) { console.error("Profil " + email + ": " + p.error.message); process.exit(1); }
  console.log("ok: " + email + " (" + role + ")");
}
