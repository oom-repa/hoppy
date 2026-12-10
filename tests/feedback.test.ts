import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanRef, issueBody, issueTitle, parseFeedback } from "../lib/feedback.ts";

const id = "6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b";

test("odpověď na otázku o jistotě po žádosti projde a má čitelné issue", () => {
  const input = parseFeedback({
    kind: "answer",
    topic: "booking_trust",
    subjectId: id,
    rating: -1,
    options: ["insurance", "deposit", "insurance", "nesmysl"],
    message: "Bez pojištění bych si nepůjčil",
  });
  assert.ok(input);
  assert.deepEqual(input.options, ["insurance", "deposit"]);
  assert.equal(issueTitle(input), "[Odpověď na otázku] 👎 Po odeslání žádosti o půjčení: Bez pojištění bych si nepůjčil");
  const body = issueBody({ ...input, ref: "jan", userEmail: "demo@hoppy-demo.cz", role: "demo účet", appVersion: "abc1234" });
  assert.match(body, /\*\*Volby:\*\* Pojištění, Kauce/);
  assert.match(body, /\| Rezervace \/ auto \| 6f1c2a3b/);
  assert.match(body, /\| Odkaz od \| jan \|/);
});

test("zpráva z panelu: titulek z první řádky, nepřihlášený účet", () => {
  const input = parseFeedback({ kind: "bug", message: "Nejde nahrát fotka\nPodrobnosti…" });
  assert.ok(input);
  assert.equal(issueTitle(input), "[Chyba] Nejde nahrát fotka");
  assert.match(issueBody({ ...input, ref: null, userEmail: null, role: null, appVersion: null }), /\| Účet \| nepřihlášený \|/);
});

test("prázdné nebo neplatné hlášení neprojde", () => {
  assert.equal(parseFeedback({ kind: "spam", message: "x" }), null);
  assert.equal(parseFeedback({ kind: "idea", message: "  " }), null);
  assert.equal(parseFeedback({ kind: "answer", topic: "car_trust" }), null);
  assert.equal(parseFeedback({ kind: "answer", topic: "neznamy", rating: 1 }), null);
  assert.equal(parseFeedback({ kind: "answer", topic: "car_trust", rating: 1, subjectId: "x" })?.subjectId, null);
});

test("?od= se očistí", () => {
  assert.equal(cleanRef(" Jan Novák "), "Jan Novák");
  assert.equal(cleanRef("<script>"), "script");
  assert.equal(cleanRef(""), null);
});
