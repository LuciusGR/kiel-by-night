// Kiel by Night · VAPID-Schlüsselpaar für Push-Benachrichtigungen erzeugen (nur Node, keine Pakete)
// Aufruf: node tools/vapid-keys.mjs
// Ausgabe: VAPID_PUBLIC_KEY und VAPID_PRIVATE_KEY als Secrets der Edge Function `push` eintragen (Supabase → Edge Functions → Secrets).
// Den privaten Schlüssel nirgends sonst ablegen (nicht ins Repo, nicht in den Chat).
import crypto from "node:crypto";
const { publicKey, privateKey } = crypto.generateKeyPairSync("ec", { namedCurve: "prime256v1" });
const pub = publicKey.export({ format: "jwk" }), prv = privateKey.export({ format: "jwk" });
const b64 = s => s; // JWK nutzt schon base64url
const x = Buffer.from(pub.x, "base64url"), y = Buffer.from(pub.y, "base64url");
const raw = Buffer.concat([Buffer.from([4]), x, y]).toString("base64url"); // 65 Byte, unkomprimiert
console.log("VAPID_PUBLIC_KEY=" + raw);
console.log("VAPID_PRIVATE_KEY=" + b64(prv.d));
console.log("\nOptional: VAPID_SUBJECT=mailto:deine@adresse (Standard: https://github.com/LuciusGR/kiel-by-night)");
