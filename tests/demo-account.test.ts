import assert from "node:assert/strict";
import { test } from "node:test";
import { DEMO_ACCOUNTS, DEMO_EMAIL, canAdminModify, isDemoEmail, resolveDemoLogin } from "../lib/demo-account.ts";

test("demo / demo se přeloží na demo účet provozovatele s heslem z env", () => {
  assert.deepEqual(resolveDemoLogin("demo", "demo", "smyslene-heslo"), { email: DEMO_EMAIL, password: "smyslene-heslo" });
  assert.deepEqual(resolveDemoLogin(" Demo ", "demo", "smyslene-heslo"), { email: DEMO_EMAIL, password: "smyslene-heslo" });
});

test("každá role má vlastní demo jméno", () => {
  assert.deepEqual(resolveDemoLogin("demo-majitel", "demo", "x"), { email: "majitel@hoppy-demo.cz", password: "x" });
  assert.deepEqual(resolveDemoLogin("demo-zajemce", "demo", "x"), { email: "zajemce@hoppy-demo.cz", password: "x" });
  assert.equal(new Set(DEMO_ACCOUNTS.map((a) => a.email)).size, DEMO_ACCOUNTS.length);
});

test("bez hesla v env nebo s jinými údaji beze změny", () => {
  assert.deepEqual(resolveDemoLogin("demo", "demo", undefined), { email: "demo", password: "demo" });
  assert.deepEqual(resolveDemoLogin("demo", "demo", ""), { email: "demo", password: "demo" });
  assert.deepEqual(resolveDemoLogin("demo", "jine", "x"), { email: "demo", password: "jine" });
  assert.deepEqual(resolveDemoLogin("demo-majitel", "jine", "x"), { email: "demo-majitel", password: "jine" });
  assert.deepEqual(resolveDemoLogin("jan@firma.cz", "tajneheslo", "x"), { email: "jan@firma.cz", password: "tajneheslo" });
});

test("isDemoEmail pozná všechny demo účty", () => {
  assert.equal(isDemoEmail("Majitel@hoppy-demo.cz"), true);
  assert.equal(isDemoEmail(DEMO_EMAIL), true);
  assert.equal(isDemoEmail("soused@hoppy-demo.cz"), false);
  assert.equal(isDemoEmail(undefined), false);
});

test("demo provozovatel smí měnit jen demo účty, skutečný admin vše", () => {
  assert.equal(canAdminModify(DEMO_EMAIL, "jan@firma.cz"), false);
  assert.equal(canAdminModify(DEMO_EMAIL, undefined), false);
  assert.equal(canAdminModify(DEMO_EMAIL, "zajemce@hoppy-demo.cz"), true);
  assert.equal(canAdminModify("admin@firma.cz", "jan@firma.cz"), true);
  assert.equal(canAdminModify("admin@firma.cz", DEMO_EMAIL), true);
});
