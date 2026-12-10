import assert from "node:assert/strict";
import { test } from "node:test";
import { verifyPassword } from "@better-auth/utils/password";
import { DEMO_ACCOUNTS, DEMO_EMAIL, canAdminModify, findDemoAccount, isDemoEmail, resolveDemoLogin } from "../lib/demo-account.ts";
import { ALL_DEMO_USERS } from "../lib/demo-accounts.mjs";
import { hashPassword } from "../lib/demo-setup.mjs";

test("personalizované účty: jedna role = jeden účet, hlavní uživatel první, provozovatel poslední", () => {
  assert.deepEqual(
    DEMO_ACCOUNTS.map((a) => `${a.login} – ${a.role} – ${a.name}`),
    ["zajemce.jan – Zájemce – Jan Veselý", "majitel.marek – Majitel – Marek Dvořák", "provozovatel – Provozovatel – Provozovatel Hoppy"],
  );
  assert.deepEqual(resolveDemoLogin("zajemce.jan", "demo", "x"), { email: "zajemce@hoppy-demo.cz", password: "x" });
  assert.deepEqual(resolveDemoLogin("majitel.marek", "demo", "x"), { email: "majitel@hoppy-demo.cz", password: "x" });
  assert.deepEqual(resolveDemoLogin(" Provozovatel ", "demo", "x"), { email: DEMO_EMAIL, password: "x" });
  assert.equal(new Set(DEMO_ACCOUNTS.map((a) => a.email)).size, DEMO_ACCOUNTS.length);
});

test("přihlašovací jména: malá písmena bez diakritiky, role.jméno; tlačítko má roli a křestní jméno", () => {
  for (const a of DEMO_ACCOUNTS) {
    assert.match(a.login, /^[a-z]+(\.[a-z]+)?$/);
    if (a.login.includes(".")) assert.equal(a.label, `${a.role} ${a.name.split(" ")[0]}`);
  }
});

test("skryté aliasy: demo / demo = provozovatel, demo1–demo3 dál fungují", () => {
  assert.equal(findDemoAccount("demo")?.login, "provozovatel");
  assert.equal(findDemoAccount("demo1")?.login, "zajemce.jan");
  assert.equal(findDemoAccount("demo2")?.login, "majitel.marek");
  assert.equal(findDemoAccount("DEMO3")?.login, "provozovatel");
  assert.deepEqual(resolveDemoLogin("demo", "demo", "smyslene-heslo"), { email: DEMO_EMAIL, password: "smyslene-heslo" });
  assert.deepEqual(resolveDemoLogin(" Demo ", "demo", "smyslene-heslo"), { email: DEMO_EMAIL, password: "smyslene-heslo" });
});

test("bez hesla v env nebo s jinými údaji beze změny", () => {
  assert.deepEqual(resolveDemoLogin("demo", "demo", undefined), { email: "demo", password: "demo" });
  assert.deepEqual(resolveDemoLogin("majitel.marek", "demo", ""), { email: "majitel.marek", password: "demo" });
  assert.deepEqual(resolveDemoLogin("demo", "jine", "x"), { email: "demo", password: "jine" });
  assert.deepEqual(resolveDemoLogin("zajemce.jan", "jine", "x"), { email: "zajemce.jan", password: "jine" });
  assert.deepEqual(resolveDemoLogin("demo4", "demo", "x"), { email: "demo4", password: "demo" });
  assert.deepEqual(resolveDemoLogin("demo-majitel", "demo", "x"), { email: "demo-majitel", password: "demo" });
  assert.deepEqual(resolveDemoLogin("jan@firma.cz", "tajneheslo", "x"), { email: "jan@firma.cz", password: "tajneheslo" });
});

test("isDemoEmail pozná všechny demo účty včetně souseda ze seedu", () => {
  assert.equal(isDemoEmail("Majitel@hoppy-demo.cz"), true);
  assert.equal(isDemoEmail(DEMO_EMAIL), true);
  assert.equal(isDemoEmail("soused@hoppy-demo.cz"), true);
  assert.equal(isDemoEmail("cizi@hoppy-demo.cz"), false);
  assert.equal(isDemoEmail(undefined), false);
});

test("build zakládá všechny účty, na které seed.sql odkazuje", async () => {
  const { readFile } = await import("node:fs/promises");
  const seed = await readFile(new URL("../seed.sql", import.meta.url), "utf8");
  const referenced = new Set([...seed.matchAll(/email = '([^']+)'/g)].map((m) => m[1]));
  const created = new Set(ALL_DEMO_USERS.map((u) => u.email));
  for (const email of referenced) assert.ok(created.has(email), `${email} se nezakládá`);
  // Jména v seedu odpovídají účtům (profil = jméno v appce).
  for (const { email, name } of ALL_DEMO_USERS) {
    if (seed.includes(`'${email}', '`)) assert.ok(seed.includes(`'${name}', '${email}'`), `${email}: v seedu jiné jméno než ${name}`);
  }
});

test("hash hesla pro přímý zápis do neon_auth je ve formátu Better Auth", async () => {
  const hash = await hashPassword("tajne-demo-heslo");
  assert.match(hash, /^[0-9a-f]{32}:[0-9a-f]{128}$/);
  assert.equal(await verifyPassword(hash, "tajne-demo-heslo"), true);
  assert.equal(await verifyPassword(hash, "jine-heslo"), false);
});

test("demo provozovatel smí měnit jen demo účty, skutečný admin vše", () => {
  assert.equal(canAdminModify(DEMO_EMAIL, "jan@firma.cz"), false);
  assert.equal(canAdminModify(DEMO_EMAIL, undefined), false);
  assert.equal(canAdminModify(DEMO_EMAIL, "zajemce@hoppy-demo.cz"), true);
  assert.equal(canAdminModify("admin@firma.cz", "jan@firma.cz"), true);
  assert.equal(canAdminModify("admin@firma.cz", DEMO_EMAIL), true);
});
