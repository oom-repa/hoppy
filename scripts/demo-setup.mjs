// Demo účty + ukázková data automaticky při buildu (vercel-build, po migracích) i lokálně (npm run db:seed).
// Idempotentní: chybějící účty založí, seed.sql přeskočí, co už existuje. Logika je v lib/demo-setup.mjs.
// Selhání build nezastaví (jen se vypíše): účty pak založí první demo přihlášení.
// `--reset` (npm run db:reset-demo): nejdřív smaže všechna demo data, pak nahraje výchozí sadu – totéž co tlačítko
// „Přegenerovat demo data“ v administraci.
import pg from "pg";
import { ensureDemoSetup } from "../lib/demo-setup.mjs";

if (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production") {
  console.log(`demo-setup: přeskočeno (VERCEL_ENV=${process.env.VERCEL_ENV})`);
  process.exit(0);
}
if (!process.env.DATABASE_URL || !process.env.DEMO_PASSWORD) {
  console.warn("demo-setup: přeskočeno, chybí DATABASE_URL nebo DEMO_PASSWORD");
  process.exit(0);
}

// Origin pro Neon Auth: produkční adresa (je v trusted domains), lokálně localhost.
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
const origin = host ? `https://${host}` : "http://localhost:3000";

const reset = process.argv.includes("--reset");
const client = new pg.Client({ connectionString: process.env.DATABASE_URL.replace("-pooler.", ".") });
try {
  await client.connect();
  const { created } = await ensureDemoSetup(client, {
    authBaseUrl: process.env.NEON_AUTH_BASE_URL,
    origin,
    password: process.env.DEMO_PASSWORD,
    reset,
  });
  console.log(`demo-setup: ${reset ? "přegenerováno" : "hotovo"}${created.length ? `, založeno: ${created.join(", ")}` : ""}`);
} catch (error) {
  console.error("demo-setup: SELHALO (účty založí první demo přihlášení):", error);
} finally {
  await client.end().catch(() => {});
}
