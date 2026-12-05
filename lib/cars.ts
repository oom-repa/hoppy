// Číselníky a čistá logika (bez DB) – sdílí je stránky, server actions i testy.

export const FUELS = {
  benzin: "Benzín",
  nafta: "Nafta",
  hybrid: "Hybrid",
  elektro: "Elektro",
  lpg: "LPG",
} as const;
export type Fuel = keyof typeof FUELS;

export const GEARBOXES = { manual: "Manuál", automat: "Automat" } as const;
export type Gearbox = keyof typeof GEARBOXES;

export const CAR_STATUS = { active: "Aktivní", hidden: "Skryté" } as const;
export type CarStatus = keyof typeof CAR_STATUS;

export const BLOCK_REASONS = { busy: "Obsazeno", own: "Vlastní použití" } as const;
export type BlockReason = keyof typeof BLOCK_REASONS;

export const BOOKING_STATUS = {
  requested: "Žádost",
  confirmed: "Potvrzeno",
  handed_over: "Předáno",
  returned: "Vráceno",
  cancelled: "Zrušeno",
} as const;
export type BookingStatus = keyof typeof BOOKING_STATUS;

/** Stavy, ve kterých rezervace blokuje auto a odkrývá kontakty, SPZ a místo předání. */
export const ACTIVE_STATUSES = ["confirmed", "handed_over", "returned"] as const satisfies BookingStatus[];
export const isRevealed = (status: BookingStatus) => (ACTIVE_STATUSES as readonly string[]).includes(status);

export const PROTOCOL_TYPES = { pickup: "Předání", return: "Vrácení" } as const;
export type ProtocolType = keyof typeof PROTOCOL_TYPES;

export const FUEL_LEVELS = ["prázdná", "1/4", "1/2", "3/4", "plná"] as const;

export const MIN_PROTOCOL_PHOTOS = 4;
export const MAX_CAR_PHOTOS = 6;

export const isFuel = (v: string): v is Fuel => v in FUELS;
export const isGearbox = (v: string): v is Gearbox => v in GEARBOXES;
export const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

// --- Termíny (data jako "YYYY-MM-DD", rozsahy včetně obou krajů) ---

const DAY = 86_400_000;
const toUtc = (d: string) => Date.parse(`${d}T00:00:00Z`);
export const addDays = (d: string, n: number) => new Date(toUtc(d) + n * DAY).toISOString().slice(0, 10);

/** Počet dní zápůjčky (od i do včetně). */
export function rentalDays(from: string, to: string) {
  return Math.round((toUtc(to) - toUtc(from)) / DAY) + 1;
}

/** Překrývají se dva rozsahy (včetně krajů)? */
export function overlaps(a: { from: string; to: string }, b: { from: string; to: string }) {
  return a.from <= b.to && b.from <= a.to;
}

/** Je auto volné v celém rozsahu, když známe jeho obsazené rozsahy? */
export function isFree(range: { from: string; to: string }, busy: { from: string; to: string }[]) {
  return busy.every((b) => !overlaps(range, b));
}

/**
 * Orientační cena: dny × cena/den; každý celý víkend (so + ne v rozsahu)
 * se počítá víkendovou cenou, když je nastavená a vyjde levněji.
 */
export function estimatePrice(from: string, to: string, priceDay: number, priceWeekend: number | null) {
  let total = 0;
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const weekday = new Date(toUtc(d)).getUTCDay(); // 0 = neděle, 6 = sobota
    const fullWeekend = weekday === 6 && addDays(d, 1) <= to;
    if (fullWeekend && priceWeekend !== null && priceWeekend < 2 * priceDay) {
      total += priceWeekend;
      d = addDays(d, 1); // neděle je v ceně víkendu
    } else {
      total += priceDay;
    }
  }
  return total;
}

/** Ujeté km a překročení limitu (jen informativně; peníze se řeší mimo systém). */
export function kmSummary(pickupOdometer: number, returnOdometer: number, kmLimitPerDay: number, days: number) {
  const driven = Math.max(0, returnOdometer - pickupOdometer);
  const allowed = kmLimitPerDay > 0 ? kmLimitPerDay * days : null;
  return { driven, allowed, over: allowed === null ? 0 : Math.max(0, driven - allowed) };
}

/** Dny měsíce pro jednoduchý kalendář: pole týdnů (po–ne), mimo měsíc null. */
export function monthGrid(year: number, month: number) {
  const first = new Date(Date.UTC(year, month, 1));
  const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const offset = (first.getUTCDay() + 6) % 7; // pondělí = 0
  const cells: (string | null)[] = Array.from({ length: offset }, () => null);
  for (let d = 1; d <= days; d++) cells.push(new Date(Date.UTC(year, month, d)).toISOString().slice(0, 10));
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
}

// --- Formátování ---

const czk = new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 0 });
export const formatCzk = (n: number) => `${czk.format(n)} Kč`;
export const formatKm = (n: number) => `${czk.format(n)} km`;
export const formatDate = (d: string | null) => (d ? new Date(`${d}T12:00:00Z`).toLocaleDateString("cs-CZ") : "–");
export const formatRange = (from: string, to: string) =>
  from === to ? formatDate(from) : `${formatDate(from)} – ${formatDate(to)}`;
export const formatStars = (avg: number | null) => (avg === null ? "bez hodnocení" : `★ ${avg.toFixed(1).replace(".", ",")}`);

// --- Hledání ---

export type SearchFilters = {
  city?: string;
  from?: string;
  to?: string;
  gearbox?: Gearbox;
  fuel?: Fuel;
  priceMax?: number;
  seatsMin?: number;
};

/** Filtry z query stringu stránky hledání. Neplatné hodnoty se tiše ignorují. */
export function parseFilters(params: Record<string, string | string[] | undefined>): SearchFilters {
  const one = (k: string) => {
    const v = params[k];
    return (Array.isArray(v) ? v[0] : v)?.trim() || undefined;
  };
  const num = (k: string) => {
    const n = Number(one(k));
    return Number.isFinite(n) && n > 0 ? n : undefined;
  };
  let from = one("from");
  let to = one("to");
  from = from && isDate(from) ? from : undefined;
  to = to && isDate(to) ? to : undefined;
  if (from && !to) to = from;
  if (to && !from) from = to;
  if (from && to && to < from) [from, to] = [to, from];
  const gearbox = one("gearbox");
  const fuel = one("fuel");
  return {
    city: one("city"),
    from,
    to,
    gearbox: gearbox && isGearbox(gearbox) ? gearbox : undefined,
    fuel: fuel && isFuel(fuel) ? fuel : undefined,
    priceMax: num("priceMax"),
    seatsMin: num("seatsMin"),
  };
}
