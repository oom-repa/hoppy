// E2E na živé adrese (Playwright, mimo npm test): BASE=https://… PW=<heslo pro nové e2e účty> node e2e/live.mjs
// Zakládá jen fiktivní účty e2e-…@hoppy-demo.cz. S DATABASE_URL po sobě na konci uklidí (účty i jejich data);
// jinak je smaže tlačítko „Přegenerovat demo data“ v administraci.
import { chromium } from "playwright";
const BASE = process.env.BASE, PW = process.env.PW, run = Date.now().toString(36);
const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const ok = (c, m) => { if (!c) throw new Error("FAIL: " + m); console.log("OK", m); };
const b = await chromium.launch();
async function user(name) {
  const ctx = await b.newContext(); const p = await ctx.newPage();
  await p.goto(BASE + "/auth/sign-up", { waitUntil: "networkidle" });
  await p.fill("[name=name]", name); await p.fill("[name=email]", `e2e-${name.toLowerCase()}-${run}@hoppy-demo.cz`);
  await p.fill("[name=password]", PW); await p.click("button");
  await p.waitForURL(BASE + "/"); await p.waitForLoadState("networkidle"); return p;
}
async function imgs(p, n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const b64 = await p.evaluate((i) => { const c = document.createElement("canvas"); c.width = 400; c.height = 300;
      const x = c.getContext("2d"); x.fillStyle = `hsl(${i * 70},60%,50%)`; x.fillRect(0, 0, 400, 300);
      x.fillStyle = "#fff"; x.font = "40px sans-serif"; x.fillText("roh " + (i + 1), 120, 160);
      return c.toDataURL("image/jpeg").split(",")[1]; }, i);
    out.push({ name: `f${i}.jpg`, mimeType: "image/jpeg", buffer: Buffer.from(b64, "base64") });
  }
  return out;
}
const go = async (p, path) => { await p.goto(BASE + path, { waitUntil: "networkidle" }); };
const text = (p) => p.locator("body").innerText();
const click = async (p, name) => { await p.getByRole("button", { name }).first().click(); await p.waitForLoadState("networkidle"); await p.waitForTimeout(1500); };

const owner = await user("Majitel"), renter = await user("Najemce");
const city = "Plzeň-" + run, plate = "E2E " + run.slice(-4).toUpperCase();
// 1) vlastník zveřejní auto
await go(owner, "/nabidnout");
for (const [k, v] of Object.entries({ make: "Dacia", model: "Duster", year: "2020", seats: "5", city, district: "Bory", plate, pickupPlace: "Testovací 1, u garáže", priceDay: "800", priceWeekend: "1300", kmLimit: "100", description: "E2E auto" })) await owner.fill(`form [name=${k}]`, v);
await owner.setInputFiles("[name=photos]", await imgs(owner, 2));
await owner.click("text=Zveřejnit auto"); await owner.waitForURL(/\/auto\//, { timeout: 60000 }); await owner.waitForLoadState("networkidle");
const carUrl = owner.url().replace(BASE, "").split("?")[0];
ok((await owner.locator("img[alt='Fotka 1']").count()) === 1, "auto zveřejněno s fotkou " + carUrl);
const anon = await (await b.newContext()).newPage(); await go(anon, carUrl);
ok(!(await text(anon)).includes(plate) && !(await text(anon)).includes("Testovací 1"), "SPZ a místo předání nejsou veřejné");
// 2) kalendář: blokace
await go(owner, carUrl.replace("/auto/", "/moje-auta/"));
await owner.fill("[name=dateFrom]", day(30)); await owner.fill("[name=dateTo]", day(31)); await click(owner, "Zablokovat termín");
ok((await text(owner)).includes("Vlastní použití"), "blokace uložena");
// 3) hledání jen volných aut
await go(renter, `/?city=${encodeURIComponent(city)}&from=${day(29)}&to=${day(30)}`);
ok((await text(renter)).includes("Nalezeno: 0"), "v blokovaném termínu auto nenajde");
await go(renter, `/?city=${encodeURIComponent(city)}&from=${day(40)}&to=${day(42)}`);
ok((await text(renter)).includes("Nalezeno: 1"), "ve volném termínu auto najde");
await renter.click("text=Dacia Duster"); await renter.waitForLoadState("networkidle");
await renter.fill("[name=message]", "Výlet na Šumavu"); await renter.click("text=Odeslat žádost"); await renter.waitForURL(/rezervace/); await renter.waitForLoadState("networkidle");
const bookingUrl = renter.url(); ok(bookingUrl.includes("/rezervace/") && !(await text(renter)).includes(plate), "žádost odeslána, SPZ skrytá");
// druhá překrývající se žádost
await go(renter, `${carUrl}?from=${day(41)}&to=${day(43)}`); await renter.fill("[name=message]", "Druhá"); await renter.click("text=Odeslat žádost"); await renter.waitForURL((u) => u.href.includes("/rezervace/") && u.href !== bookingUrl);
const second = renter.url();
// 4) vlastník potvrdí → kontakty a SPZ
await go(owner, "/moje-auta"); ok((await text(owner)).includes("Žádosti čekající na vás (2)"), "vlastník vidí 2 žádosti");
await owner.goto(bookingUrl, { waitUntil: "networkidle" }); await click(owner, "Přijmout žádost");
ok((await text(owner)).includes(`e2e-najemce-${run}`), "vlastník vidí kontakt nájemce");
await renter.goto(bookingUrl, { waitUntil: "networkidle" }); const t = await text(renter);
ok(t.includes(plate) && t.includes("Testovací 1") && t.includes(`e2e-majitel-${run}`), "nájemce vidí SPZ, místo a kontakt");
await renter.goto(second, { waitUntil: "networkidle" }); ok((await text(renter)).includes("Zrušeno"), "překrývající se žádost zrušena (bez kolize)");
await go(anon, `/?city=${encodeURIComponent(city)}&from=${day(42)}&to=${day(42)}`); ok((await text(anon)).includes("Nalezeno: 0"), "potvrzený termín blokuje hledání");
// 5) protokoly
async function protocol(filler, confirmer, km, label) {
  await filler.goto(bookingUrl, { waitUntil: "networkidle" });
  await filler.fill("[name=odometer]", String(km)); await filler.setInputFiles("[name=photos]", await imgs(filler, 4));
  await filler.fill("[name=damageNote]", "škrábanec " + label); await click(filler, "Uložit protokol");
  await filler.waitForSelector("text=Čeká na potvrzení", { timeout: 30000 });
  await confirmer.goto(bookingUrl, { waitUntil: "networkidle" }); await click(confirmer, "Souhlasím");
  await confirmer.waitForSelector("text=Uzamčeno", { timeout: 30000 });
  ok(true, `protokol ${label} uzamčen`);
}
await protocol(renter, owner, 50000, "předání"); ok((await text(owner)).includes("Předáno"), "stav předáno");
await protocol(owner, renter, 50450, "vrácení");
const r = await text(renter); ok(r.includes("Vráceno") && r.includes("450 km") && r.includes("překročeno o 150 km"), "vráceno, ujeto 450 km, limit překročen o 150");
// 6) hodnocení
await renter.click("text=4★"); await renter.fill("[name=comment]", "Super auto"); await click(renter, "Odeslat hodnocení");
await owner.goto(bookingUrl, { waitUntil: "networkidle" }); await click(owner, "Odeslat hodnocení");
await go(anon, carUrl); ok((await text(anon)).includes("★ 4,0"), "hodnocení se propsalo do auta");
await go(anon, "/"); ok((await anon.locator("text=Platbu, kauci, smlouvu a pojištění").count()) > 0, "věta o platbě mimo platformu viditelná");
await b.close(); console.log("E2E HOTOVO");
if (process.env.DATABASE_URL) {
  const { default: pg } = await import("pg"); const { wipeDemoData } = await import("../lib/demo-setup.mjs");
  const c = new pg.Client({ connectionString: process.env.DATABASE_URL.replace("-pooler.", ".") }); await c.connect();
  try { await wipeDemoData(c, { onlyTests: true }); console.log("E2E úklid hotov"); } finally { await c.end(); }
}
