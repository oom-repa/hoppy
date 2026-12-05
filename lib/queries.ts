import { and, asc, count, desc, eq, gte, inArray, lte, or, sql } from "drizzle-orm";
import { alias, type AnyPgColumn } from "drizzle-orm/pg-core";
import { ACTIVE_STATUSES, isRevealed, type SearchFilters } from "@/lib/cars";
import { db } from "@/lib/db";
import { bookings, carBlocks, carPhotos, cars, handoverProtocols, profiles, reviews } from "@/lib/schema";

// Čtení dat. Pravidlo soukromí: SPZ, místo předání a kontakty (e-mail, telefon)
// se čtou jen v getOwnCar (vlastník) a getBookingForParty (strany potvrzené rezervace).

/** Sloupce auta bez SPZ a místa předání – jediné, co smí ven veřejně. */
const publicColumns = {
  id: cars.id,
  ownerId: cars.ownerId,
  make: cars.make,
  model: cars.model,
  year: cars.year,
  fuel: cars.fuel,
  gearbox: cars.gearbox,
  seats: cars.seats,
  city: cars.city,
  district: cars.district,
  priceDay: cars.priceDay,
  priceWeekend: cars.priceWeekend,
  deposit: cars.deposit,
  kmLimit: cars.kmLimit,
  minDriverAge: cars.minDriverAge,
  noSmoking: cars.noSmoking,
  noPets: cars.noPets,
  conditions: cars.conditions,
  description: cars.description,
  status: cars.status,
};

// Podkotazy píšeme s explicitním "cars.id": Drizzle by u jednotabulkového dotazu vypsal jen "id"
// a uvnitř podkotazu by se to vztáhlo k jeho vlastní tabulce.
const firstPhoto = sql<string | null>`(
  SELECT storage_key FROM car_photos p WHERE p.car_id = cars.id ORDER BY p.position LIMIT 1
)`;
const carRating = sql<number | null>`(SELECT avg(stars)::float FROM reviews r WHERE r.car_id = cars.id)`;
const carReviewCount = sql<number>`(SELECT count(*)::int FROM reviews r WHERE r.car_id = cars.id)`;
const cardColumns = { ...publicColumns, photoKey: firstPhoto, rating: carRating, reviewCount: carReviewCount };

const containsText = (column: AnyPgColumn, value: string) =>
  sql`unaccent(${column}) ILIKE unaccent(${`%${value}%`})`;

const activeStatuses = sql.raw(ACTIVE_STATUSES.map((s) => `'${s}'`).join(", "));

/** Auto je volné v celém rozsahu: žádná blokace ani potvrzená rezervace se nepřekrývá. */
const freeBetween = (from: string, to: string) => sql`
  NOT EXISTS (SELECT 1 FROM car_blocks b WHERE b.car_id = cars.id AND b.date_from <= ${to} AND b.date_to >= ${from})
  AND NOT EXISTS (SELECT 1 FROM bookings k WHERE k.car_id = cars.id AND k.status IN (${activeStatuses})
                  AND k.date_from <= ${to} AND k.date_to >= ${from})`;

export async function searchCars(f: SearchFilters) {
  const where = [eq(cars.status, "active")];
  if (f.city) where.push(or(containsText(cars.city, f.city), containsText(cars.district, f.city))!);
  if (f.gearbox) where.push(eq(cars.gearbox, f.gearbox));
  if (f.fuel) where.push(eq(cars.fuel, f.fuel));
  if (f.priceMax) where.push(lte(cars.priceDay, f.priceMax));
  if (f.seatsMin) where.push(gte(cars.seats, f.seatsMin));
  if (f.from && f.to) where.push(freeBetween(f.from, f.to));
  return db()
    .select(cardColumns)
    .from(cars)
    .where(and(...where))
    .orderBy(asc(cars.priceDay));
}

/** Města s aktivními auty (nabídka ve filtru). */
export async function activeCities() {
  const rows = await db().selectDistinct({ city: cars.city }).from(cars).where(eq(cars.status, "active")).orderBy(cars.city);
  return rows.map((r) => r.city);
}

const isUuid = (id: string) => /^[0-9a-f-]{36}$/.test(id);

/** Obsazené rozsahy auta od dneška (blokace + potvrzené rezervace), bez podrobností. */
export async function busyRanges(carId: string) {
  const today = new Date().toISOString().slice(0, 10);
  const blocks = await db()
    .select({ from: carBlocks.dateFrom, to: carBlocks.dateTo })
    .from(carBlocks)
    .where(and(eq(carBlocks.carId, carId), gte(carBlocks.dateTo, today)));
  const booked = await db()
    .select({ from: bookings.dateFrom, to: bookings.dateTo })
    .from(bookings)
    .where(and(eq(bookings.carId, carId), inArray(bookings.status, [...ACTIVE_STATUSES]), gte(bookings.dateTo, today)));
  return [...blocks, ...booked].sort((a, b) => a.from.localeCompare(b.from));
}

/** Detail auta pro kohokoli – bez SPZ a místa předání. Skryté vidí jen vlastník. */
export async function getPublicCar(id: string, viewerId?: string) {
  if (!isUuid(id)) return null;
  const [car] = await db()
    .select({ ...publicColumns, rating: carRating, reviewCount: carReviewCount })
    .from(cars)
    .where(eq(cars.id, id));
  if (!car || (car.status === "hidden" && car.ownerId !== viewerId)) return null;
  const photos = await db()
    .select({ key: carPhotos.storageKey })
    .from(carPhotos)
    .where(eq(carPhotos.carId, id))
    .orderBy(carPhotos.position);
  const carReviews = await db()
    .select({ stars: reviews.stars, comment: reviews.comment, createdAt: reviews.createdAt, authorName: profiles.name })
    .from(reviews)
    .leftJoin(profiles, eq(profiles.userId, reviews.authorId))
    .where(eq(reviews.carId, id))
    .orderBy(desc(reviews.createdAt));
  return { ...car, photoKeys: photos.map((p) => p.key), reviews: carReviews, busy: await busyRanges(id) };
}

/** Veřejné údaje uživatele: jméno, člen od, ověření, počet úspěšných zápůjček a hodnocení. */
export async function getUserPublic(userId: string) {
  const [profile] = await db()
    .select({ userId: profiles.userId, name: profiles.name, createdAt: profiles.createdAt, verified: profiles.verified })
    .from(profiles)
    .where(eq(profiles.userId, userId));
  if (!profile) return null;
  const [{ done }] = await db()
    .select({ done: count() })
    .from(bookings)
    .where(and(eq(bookings.status, "returned"), or(eq(bookings.ownerId, userId), eq(bookings.renterId, userId))));
  const received = await db()
    .select({ stars: reviews.stars, comment: reviews.comment, createdAt: reviews.createdAt, authorName: profiles.name })
    .from(reviews)
    .leftJoin(profiles, eq(profiles.userId, reviews.authorId))
    .where(eq(reviews.targetId, userId))
    .orderBy(desc(reviews.createdAt));
  const rating = received.length ? received.reduce((s, r) => s + r.stars, 0) / received.length : null;
  return { ...profile, successfulRentals: done, rating, reviews: received };
}

/** Auta uživatele (veřejný profil). */
export async function getUserCars(userId: string) {
  return db()
    .select(cardColumns)
    .from(cars)
    .where(and(eq(cars.ownerId, userId), eq(cars.status, "active")))
    .orderBy(desc(cars.createdAt));
}

/** Vlastní auto včetně SPZ, místa předání a blokací (jen pro vlastníka). */
export async function getOwnCar(id: string, ownerId: string) {
  if (!isUuid(id)) return null;
  const [car] = await db()
    .select()
    .from(cars)
    .where(and(eq(cars.id, id), eq(cars.ownerId, ownerId)));
  if (!car) return null;
  const blocks = await db().select().from(carBlocks).where(eq(carBlocks.carId, id)).orderBy(asc(carBlocks.dateFrom));
  const booked = await db()
    .select({ id: bookings.id, from: bookings.dateFrom, to: bookings.dateTo, status: bookings.status })
    .from(bookings)
    .where(and(eq(bookings.carId, id), inArray(bookings.status, [...ACTIVE_STATUSES])))
    .orderBy(asc(bookings.dateFrom));
  return { car, blocks, booked };
}

const renter = alias(profiles, "renter");
const owner = alias(profiles, "owner");

const bookingColumns = {
  id: bookings.id,
  status: bookings.status,
  dateFrom: bookings.dateFrom,
  dateTo: bookings.dateTo,
  message: bookings.message,
  createdAt: bookings.createdAt,
  carId: cars.id,
  make: cars.make,
  model: cars.model,
  city: cars.city,
  priceDay: cars.priceDay,
  priceWeekend: cars.priceWeekend,
};

/** Přehled vlastníka: jeho auta a rezervace (i historie). */
export async function getOwnerOverview(userId: string) {
  const ownCars = await db().select(cardColumns).from(cars).where(eq(cars.ownerId, userId)).orderBy(desc(cars.createdAt));
  const ownerBookings = await db()
    .select({ ...bookingColumns, otherId: bookings.renterId, otherName: renter.name })
    .from(bookings)
    .innerJoin(cars, eq(cars.id, bookings.carId))
    .leftJoin(renter, eq(renter.userId, bookings.renterId))
    .where(eq(bookings.ownerId, userId))
    .orderBy(desc(bookings.dateFrom));
  return { cars: ownCars, bookings: ownerBookings };
}

/** Přehled nájemce: jeho žádosti a zápůjčky. */
export async function getRenterBookings(userId: string) {
  return db()
    .select({ ...bookingColumns, otherId: bookings.ownerId, otherName: owner.name })
    .from(bookings)
    .innerJoin(cars, eq(cars.id, bookings.carId))
    .leftJoin(owner, eq(owner.userId, bookings.ownerId))
    .where(eq(bookings.renterId, userId))
    .orderBy(desc(bookings.dateFrom));
}

/**
 * Rezervace pro jednu z jejích dvou stran, jinak null.
 * SPZ, místo předání a kontakty se vrací až od potvrzení.
 */
export async function getBookingForParty(id: string, userId: string) {
  if (!isUuid(id)) return null;
  const [row] = await db()
    .select({
      booking: bookings,
      car: cars,
      owner: { userId: owner.userId, name: owner.name, email: owner.email, phone: owner.phone },
      renter: { userId: renter.userId, name: renter.name, email: renter.email, phone: renter.phone },
    })
    .from(bookings)
    .innerJoin(cars, eq(cars.id, bookings.carId))
    .leftJoin(owner, eq(owner.userId, bookings.ownerId))
    .leftJoin(renter, eq(renter.userId, bookings.renterId))
    .where(and(eq(bookings.id, id), or(eq(bookings.ownerId, userId), eq(bookings.renterId, userId))));
  if (!row) return null;
  const protocols = await db().select().from(handoverProtocols).where(eq(handoverProtocols.bookingId, id));
  const bookingReviews = await db().select().from(reviews).where(eq(reviews.bookingId, id));
  const revealed = isRevealed(row.booking.status);
  const hideContact = <T extends { email: string; phone: string } | null>(p: T) =>
    p && !revealed ? { ...p, email: "", phone: "" } : p;
  return {
    booking: row.booking,
    car: { ...row.car, plate: revealed ? row.car.plate : "", pickupPlace: revealed ? row.car.pickupPlace : "" },
    owner: hideContact(row.owner),
    renter: hideContact(row.renter),
    revealed,
    protocols,
    reviews: bookingReviews,
  };
}

/** Pro admina: všichni uživatelé s ověřením. */
export async function listProfiles() {
  return db()
    .select({ userId: profiles.userId, name: profiles.name, email: profiles.email, verified: profiles.verified, createdAt: profiles.createdAt })
    .from(profiles)
    .orderBy(desc(profiles.createdAt));
}
