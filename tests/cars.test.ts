import assert from "node:assert/strict";
import { test } from "node:test";
import { estimatePrice, isFree, kmSummary, monthGrid, overlaps, parseFilters, rentalDays } from "../lib/cars.ts";

test("překryv termínů včetně krajních dní", () => {
  assert.equal(overlaps({ from: "2027-01-10", to: "2027-01-12" }, { from: "2027-01-12", to: "2027-01-15" }), true);
  assert.equal(overlaps({ from: "2027-01-10", to: "2027-01-11" }, { from: "2027-01-12", to: "2027-01-15" }), false);
});

test("auto je volné jen když nic nepřekrývá celý rozsah", () => {
  const busy = [{ from: "2027-01-05", to: "2027-01-06" }];
  assert.equal(isFree({ from: "2027-01-01", to: "2027-01-04" }, busy), true);
  assert.equal(isFree({ from: "2027-01-01", to: "2027-01-05" }, busy), false);
});

test("počet dní zápůjčky je včetně obou krajů", () => {
  assert.equal(rentalDays("2027-01-10", "2027-01-10"), 1);
  assert.equal(rentalDays("2027-02-27", "2027-03-02"), 4);
});

test("orientační cena použije víkendovou cenu za celé so–ne", () => {
  // 2027-01-08 je pátek: pá + (so+ne víkend)
  assert.equal(estimatePrice("2027-01-08", "2027-01-10", 1000, 1500), 2500);
  // jen sobota → denní cena
  assert.equal(estimatePrice("2027-01-09", "2027-01-09", 1000, 1500), 1000);
  // bez víkendové ceny
  assert.equal(estimatePrice("2027-01-08", "2027-01-10", 1000, null), 3000);
});

test("ujeté km a překročení limitu", () => {
  assert.deepEqual(kmSummary(10_000, 10_700, 200, 3), { driven: 700, allowed: 600, over: 100 });
  assert.deepEqual(kmSummary(10_000, 10_500, 0, 3), { driven: 500, allowed: null, over: 0 });
});

test("kalendář měsíce začíná pondělím", () => {
  const weeks = monthGrid(2027, 1); // únor 2027 začíná v pondělí
  assert.equal(weeks[0][0], "2027-02-01");
  assert.equal(weeks.length, 4);
});

test("filtry: neplatné hodnoty se ignorují, prohozený termín se srovná", () => {
  const f = parseFilters({ city: " Brno ", from: "2027-01-10", to: "2027-01-05", gearbox: "x", fuel: "nafta", seatsMin: "5" });
  assert.deepEqual(f, { city: "Brno", from: "2027-01-05", to: "2027-01-10", gearbox: undefined, fuel: "nafta", priceMax: undefined, seatsMin: 5 });
});
