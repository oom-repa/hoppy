import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { TEST_ACCOUNT_PATTERN, wipeDemoData } from "../lib/demo-setup.mjs";

const seed = await readFile(new URL("../seed.sql", import.meta.url), "utf8");
// Jen data (řetězce v uvozovkách), bez komentářů.
const values = [...seed.replace(/--.*$/gm, "").matchAll(/'([^']*)'/g)].map((m) => m[1]);

test("výchozí demo data nemají testovací zbytky", () => {
  for (const value of values) {
    assert.doesNotMatch(value, /test|e2e|lorem|asdf|xxx/i, `podezřelý text v seed.sql: ${value}`);
  }
});

test("termíny v seedu jsou relativně k dnešku, žádná pevná data", () => {
  assert.doesNotMatch(seed, /'\d{4}-\d{2}-\d{2}/);
  assert.match(seed, /current_date [+-] \d+/);
});

/** Falešný pg klient: zapamatuje si dotazy, na výběr účtů vrátí dvě id. */
function fakeClient(failOn?: RegExp) {
  const queries: { sql: string; params?: unknown[] }[] = [];
  return {
    queries,
    async query(sql: string, params?: unknown[]) {
      queries.push({ sql, params });
      if (failOn?.test(sql)) throw new Error("zakázáno");
      return { rows: sql.startsWith("SELECT id::text") ? [{ id: "a" }, { id: "b" }] : [] };
    },
  };
}

test("přegenerování smaže data všech demo účtů v jedné transakci a účty z testů i z neon_auth", async () => {
  const client = fakeClient();
  assert.deepEqual(await wipeDemoData(client), { users: 2 });
  const sql = client.queries.map((q) => q.sql);
  assert.deepEqual(client.queries[0].params, ["%@hoppy-demo.cz"]);
  assert.equal(sql[1], "BEGIN");
  assert.equal(sql.at(-1), "COMMIT");
  for (const table of ["reviews", "bookings", "cars", "profiles"]) {
    const q = client.queries.find((x) => x.sql.startsWith(`DELETE FROM ${table} `));
    assert.deepEqual(q?.params, [["a", "b"]], table);
  }
  const auth = client.queries.find((q) => q.sql.includes(`DELETE FROM neon_auth."user"`));
  assert.deepEqual(auth?.params, [TEST_ACCOUNT_PATTERN]);
  assert.equal(TEST_ACCOUNT_PATTERN, "e2e-%@hoppy-demo.cz");
});

test("když neon_auth smazání účtů z testů nepovolí, data se stejně smažou", async () => {
  const client = fakeClient(/^DELETE FROM neon_auth/);
  const warn = console.warn;
  console.warn = () => {};
  try {
    await wipeDemoData(client);
  } finally {
    console.warn = warn;
  }
  const sql = client.queries.map((q) => q.sql);
  assert.ok(sql.includes("ROLLBACK TO SAVEPOINT test_accounts"));
  assert.equal(sql.at(-1), "COMMIT");
});

test("jen úklid po testech: vybírá jen účty e2e-…", async () => {
  const client = fakeClient();
  await wipeDemoData(client, { onlyTests: true });
  assert.deepEqual(client.queries[0].params, [TEST_ACCOUNT_PATTERN]);
});
