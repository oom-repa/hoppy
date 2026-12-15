// Automatické založení demo účtů a ukázkových dat, idempotentně. Volá ho build (scripts/demo-setup.mjs,
// po migracích) a pro jistotu i první demo přihlášení (app/api/auth), kdyby build účty založit nestihl.
//
// 1. Chybějící účet se založí oficiálním sign-up endpointem Neon Auth (`<NEON_AUTH_BASE_URL>/sign-up/email`):
//    Neon Auth sám spočítá hash hesla a vyplní všechny sloupce. Kdyby sign-up selhal (např. blokující webhook
//    starší verze appky nebo jiná politika), účet se zapíše přímo do schématu neon_auth s hashem hesla
//    ve formátu Better Auth (scrypt N=16384, r=16, p=1, `salt:hash` v hexu).
// 2. Demo účty se označí jako ověřené (`emailVerified`), kdyby Neon Auth ověření e-mailu vyžadoval.
// 3. Spustí se seed.sql (idempotentní) a nahrají se fotky ze seed/photos do Object Storage.
// 4. Jména demo účtů (neon_auth i profily) se srovnají s lib/demo-accounts.mjs, i když seed data už existují.
// S `reset: true` (tlačítko „Přegenerovat demo data“, npm run db:reset-demo) se nejdřív smažou všechna demo data
// (wipeDemoData) a seed je pak nahraje znovu s daty relativně k dnešku.
import { randomBytes, randomUUID, scrypt } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { ALL_DEMO_USERS } from "./demo-accounts.mjs";

const LOCK_ID = 727273;

/** Hash hesla stejný jako Better Auth (@better-auth/utils/password). */
export function hashPassword(password, salt = randomBytes(16).toString("hex")) {
  return new Promise((resolve, reject) => {
    scrypt(password.normalize("NFKC"), salt, 64, { N: 16384, r: 16, p: 1, maxmem: 128 * 16384 * 16 * 2 }, (err, key) =>
      err ? reject(err) : resolve(`${salt}:${key.toString("hex")}`),
    );
  });
}

/** E-maily demo účtů, které v neon_auth ještě nejsou. */
export async function missingDemoUsers(client) {
  const emails = ALL_DEMO_USERS.map((u) => u.email);
  const { rows } = await client.query(`SELECT lower(email) AS email FROM neon_auth."user" WHERE lower(email) = ANY($1)`, [emails]);
  const existing = new Set(rows.map((r) => r.email));
  return ALL_DEMO_USERS.filter((u) => !existing.has(u.email));
}

/** Sign-up přes Neon Auth; vrací true, když účet vznikl (nebo už existoval). */
async function signUp(authBaseUrl, origin, user, password) {
  const headers = { "content-type": "application/json" };
  if (origin) headers.origin = origin;
  const res = await fetch(`${authBaseUrl.replace(/\/$/, "")}/sign-up/email`, {
    method: "POST",
    headers,
    body: JSON.stringify({ email: user.email, password, name: user.name }),
  });
  if (res.ok) return true;
  console.warn(`demo-setup: sign-up ${user.email} selhal (${res.status}): ${(await res.text()).slice(0, 200)}`);
  return false;
}

/** Sloupce tabulky v neon_auth (Better Auth používá camelCase, ale počítáme i se snake_case). */
async function columns(client, table) {
  const { rows } = await client.query(
    `SELECT column_name FROM information_schema.columns WHERE table_schema = 'neon_auth' AND table_name = $1`,
    [table],
  );
  const names = new Set(rows.map((r) => r.column_name));
  return (...candidates) => candidates.find((c) => names.has(c));
}

/** Záložní cesta: přímý zápis účtu s heslem do neon_auth (bez webhooku a ověření e-mailu). */
async function insertDirectly(client, user, password) {
  const u = await columns(client, "user");
  const a = await columns(client, "account");
  const userId = randomUUID();
  const now = new Date();
  const userCols = {
    id: userId,
    name: user.name,
    email: user.email,
    [u("emailVerified", "email_verified")]: true,
    [u("createdAt", "created_at")]: now,
    [u("updatedAt", "updated_at")]: now,
  };
  const accountCols = {
    id: randomUUID(),
    [a("accountId", "account_id")]: userId,
    [a("providerId", "provider_id")]: "credential",
    [a("userId", "user_id")]: userId,
    password: await hashPassword(password),
    [a("createdAt", "created_at")]: now,
    [a("updatedAt", "updated_at")]: now,
  };
  delete userCols.undefined;
  delete accountCols.undefined;
  const insert = (table, values) => {
    const keys = Object.keys(values);
    return client.query(
      `INSERT INTO neon_auth."${table}" (${keys.map((k) => `"${k}"`).join(", ")}) VALUES (${keys.map((_, i) => `$${i + 1}`).join(", ")})`,
      Object.values(values),
    );
  };
  await client.query("BEGIN");
  try {
    await insert("user", userCols);
    await insert("account", accountCols);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  }
}

/** Demo účty jako ověřené, ať je případné povinné ověření e-mailu nezablokuje. */
async function markVerified(client) {
  const col = (await columns(client, "user"))("emailVerified", "email_verified");
  if (!col) return;
  await client.query(`UPDATE neon_auth."user" SET "${col}" = true WHERE lower(email) = ANY($1) AND "${col}" IS NOT TRUE`, [
    ALL_DEMO_USERS.map((u) => u.email),
  ]);
}

/** Jména demo účtů v neon_auth a v profilech podle lib/demo-accounts.mjs (seed nad hotovou DB nic nepřepíše). */
export async function syncDemoNames(client) {
  for (const { email, name } of ALL_DEMO_USERS) {
    await client.query(`UPDATE neon_auth."user" SET name = $2 WHERE lower(email) = $1 AND name IS DISTINCT FROM $2`, [email, name]);
    await client.query(`UPDATE profiles SET name = $2 WHERE lower(email) = $1 AND name IS DISTINCT FROM $2`, [email, name]);
  }
}

/** Doména technických e-mailů demo účtů i fiktivních účtů z automatických testů (e2e/live.mjs: e2e-…@hoppy-demo.cz). */
export const DEMO_DOMAIN = "@hoppy-demo.cz";
/** Fiktivní účty automatických testů – při přegenerování se smažou úplně, nejen jejich data. */
export const TEST_ACCOUNT_PATTERN = `e2e-%${DEMO_DOMAIN}`;

/**
 * Smaže všechna demo data: auta, blokace, fotky v DB, rezervace, protokoly, hodnocení a profily všech účtů
 * s e-mailem @hoppy-demo.cz (demo role, soused, účty z testů) a všechno, co se jich týká (i žádosti skutečných
 * uživatelů o demo auta). Účty automatických testů (e2e-…) smaže i z neon_auth. Skutečné účty a jejich auta zůstanou.
 * Demo účty rolí v neon_auth zůstanou (přihlášení i sezení dál platí); chybějící znovu založí ensureDemoSetup.
 * `onlyTests: true` uklidí jen po automatických testech (e2e/live.mjs to dělá sám na konci běhu).
 */
export async function wipeDemoData(client, { onlyTests = false } = {}) {
  const pattern = onlyTests ? TEST_ACCOUNT_PATTERN : `%${DEMO_DOMAIN}`;
  const { rows } = await client.query(
    `SELECT id::text AS id FROM neon_auth."user" WHERE lower(email) LIKE $1
     UNION SELECT user_id FROM profiles WHERE lower(email) LIKE $1`,
    [pattern],
  );
  const ids = rows.map((r) => r.id);
  await client.query("BEGIN");
  try {
    await client.query(`DELETE FROM reviews WHERE author_id = ANY($1) OR target_id = ANY($1)`, [ids]);
    await client.query(`DELETE FROM bookings WHERE owner_id = ANY($1) OR renter_id = ANY($1)`, [ids]); // + protokoly a hodnocení
    await client.query(`DELETE FROM cars WHERE owner_id = ANY($1)`, [ids]); // + fotky, blokace, rezervace
    await client.query(`DELETE FROM profiles WHERE user_id = ANY($1)`, [ids]);
    // Účty z automatických testů pryč úplně. Kdyby neon_auth smazání nepovolil, data jsou stejně pryč.
    await client.query("SAVEPOINT test_accounts");
    try {
      await client.query(`DELETE FROM neon_auth."user" WHERE lower(email) LIKE $1`, [TEST_ACCOUNT_PATTERN]);
    } catch (error) {
      await client.query("ROLLBACK TO SAVEPOINT test_accounts");
      console.warn("demo-setup: účty z testů v neon_auth zůstaly:", error.message);
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  }
  return { users: ids.length };
}

async function uploadPhotos(root, env) {
  if (!env.STORAGE_ENDPOINT || !env.STORAGE_ACCESS_KEY_ID) return console.warn("demo-setup: bez STORAGE_* env, fotky přeskočeny");
  const { PutObjectCommand, S3Client } = await import("@aws-sdk/client-s3");
  const s3 = new S3Client({
    endpoint: env.STORAGE_ENDPOINT,
    region: env.STORAGE_REGION || "eu-central-1",
    credentials: { accessKeyId: env.STORAGE_ACCESS_KEY_ID, secretAccessKey: env.STORAGE_SECRET_ACCESS_KEY },
    forcePathStyle: true,
  });
  const dir = join(root, "seed", "photos");
  for (const name of await readdir(dir)) {
    await s3.send(
      new PutObjectCommand({
        Bucket: env.STORAGE_BUCKET || "hoppy-photos",
        Key: `seed/${name}`,
        Body: await readFile(join(dir, name)),
        ContentType: "image/jpeg",
      }),
    );
  }
}

/**
 * Založí chybějící demo účty, označí je jako ověřené, spustí seed.sql, srovná jména a (volitelně) nahraje fotky.
 * S `reset: true` napřed smaže všechna demo data (wipeDemoData), takže seed nahraje výchozí sadu znovu.
 * `client` je připojený pg.Client na přímé (ne pooler) spojení. Souběh hlídá advisory lock.
 */
export async function ensureDemoSetup(
  client,
  { authBaseUrl, origin, password, root = process.cwd(), photos = true, reset = false, env = process.env },
) {
  if (!password) throw new Error("chybí DEMO_PASSWORD");
  await client.query("SELECT pg_advisory_lock($1)", [LOCK_ID]);
  try {
    if (reset) await wipeDemoData(client);
    const created = [];
    for (const user of await missingDemoUsers(client)) {
      const ok = authBaseUrl ? await signUp(authBaseUrl, origin, user, password).catch((error) => {
            console.warn(`demo-setup: sign-up ${user.email} selhal:`, error);
            return false;
          }) : false;
      if (!ok || (await missingDemoUsers(client)).some((m) => m.email === user.email)) {
        await insertDirectly(client, user, password);
      }
      created.push(user.email);
    }
    await markVerified(client);
    await client.query(await readFile(join(root, "seed.sql"), "utf8"));
    await syncDemoNames(client);
    if (photos) await uploadPhotos(root, env);
    return { created };
  } finally {
    await client.query("SELECT pg_advisory_unlock($1)", [LOCK_ID]);
  }
}
