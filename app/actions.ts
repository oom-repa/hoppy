"use server";

import { and, eq, gte, inArray, lte, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import pg from "pg";
import { requireProfile } from "@/lib/access";
import { requireAdmin } from "@/lib/auth";
import {
  ACTIVE_STATUSES,
  MAX_CAR_PHOTOS,
  MIN_PROTOCOL_PHOTOS,
  isDate,
  isFuel,
  isGearbox,
  type ProtocolType,
} from "@/lib/cars";
import { db } from "@/lib/db";
import { canAdminModify } from "@/lib/demo-account";
import { ensureDemoSetup } from "@/lib/demo-setup.mjs";
import { bookings, carBlocks, carPhotos, cars, handoverProtocols, profiles, reviews } from "@/lib/schema";
import { newPhotoKey, uploadUrl } from "@/lib/storage";

// Zápisy. Oprávnění („RLS“ ze zadání) se kontrolují tady: vlastník mění jen svá auta
// a rezervace na ně, protokoly a hodnocení zapisují jen dvě strany rezervace.

const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
const int = (form: FormData, key: string) => Math.round(Number(text(form, key)) || 0);
const today = () => new Date().toISOString().slice(0, 10);

function dateRange(form: FormData) {
  const from = text(form, "dateFrom");
  const to = text(form, "dateTo") || from;
  if (!isDate(from) || !isDate(to) || to < from) throw new Error("Neplatný termín");
  return { from, to };
}

// --- Profil ---

export async function saveProfile(form: FormData) {
  const profile = await requireProfile();
  await db()
    .update(profiles)
    .set({ name: text(form, "name") || profile.name, phone: text(form, "phone") })
    .where(eq(profiles.userId, profile.userId));
  revalidatePath("/", "layout");
  redirect("/profil?ulozeno=1");
}

/** Admin: ověření uživatele (odznak „Ověřeno“). */
export async function setVerified(userId: string, verified: boolean) {
  const admin = await requireAdmin();
  const [target] = await db().select({ email: profiles.email }).from(profiles).where(eq(profiles.userId, userId));
  // Demo provozovatel (veřejný přístup) smí měnit jen demo účty, skutečné jen číst.
  if (!canAdminModify(admin.email, target?.email)) throw new Error("Demo provozovatel může skutečné účty jen prohlížet");
  await db().update(profiles).set({ verified }).where(eq(profiles.userId, userId));
  revalidatePath("/admin");
}

/**
 * Admin (i demo provozovatel): „Přegenerovat demo data“ – smaže všechna demo data včetně zbytků z testů
 * a nahraje výchozí sadu znovu (chybějící demo účty založí, termíny relativně k dnešku). Logika v lib/demo-setup.mjs.
 */
export async function resetDemoData(form: FormData) {
  await requireAdmin();
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL!.replace("-pooler.", ".") });
  await client.connect();
  try {
    await ensureDemoSetup(client, {
      authBaseUrl: process.env.NEON_AUTH_BASE_URL,
      origin,
      password: process.env.DEMO_PASSWORD,
      photos: false, // fotky ze seedu už v Object Storage jsou (nahrál je build)
      reset: true,
    });
  } finally {
    await client.end().catch(() => {});
  }
  revalidatePath("/", "layout");
  const back = text(form, "back");
  redirect(`${back.startsWith("/") && !back.startsWith("//") ? back : "/admin"}?pregenerovano=1`);
}

// --- Fotky ---

/** Presigned URL pro nahrání fotek přímo z prohlížeče do Object Storage. */
export async function photoUploads(howMany: number) {
  const profile = await requireProfile();
  const keys = Array.from({ length: Math.min(howMany, 12) }, () => newPhotoKey(profile.userId));
  return Promise.all(keys.map(async (key) => ({ key, url: await uploadUrl(key) })));
}

/** Klíče fotek z formuláře; přijmeme jen ty pod složkou přihlášeného uživatele. */
const ownPhotoKeys = (form: FormData, userId: string) =>
  form
    .getAll("photoKeys")
    .map(String)
    .filter((key) => key.startsWith(`${userId}/`));

// --- Auta ---

function carValues(form: FormData) {
  const fuel = text(form, "fuel");
  const gearbox = text(form, "gearbox");
  if (!isFuel(fuel) || !isGearbox(gearbox)) throw new Error("Neplatné palivo nebo převodovka");
  const priceWeekend = text(form, "priceWeekend");
  return {
    make: text(form, "make"),
    model: text(form, "model"),
    year: int(form, "year"),
    fuel,
    gearbox,
    seats: int(form, "seats"),
    city: text(form, "city"),
    district: text(form, "district"),
    priceDay: int(form, "priceDay"),
    priceWeekend: priceWeekend ? Math.round(Number(priceWeekend)) : null,
    deposit: int(form, "deposit"),
    kmLimit: int(form, "kmLimit"),
    minDriverAge: int(form, "minDriverAge") || 18,
    noSmoking: form.get("noSmoking") === "on",
    noPets: form.get("noPets") === "on",
    conditions: text(form, "conditions"),
    description: text(form, "description"),
    plate: text(form, "plate").toUpperCase(),
    pickupPlace: text(form, "pickupPlace"),
  };
}

export async function createCar(form: FormData) {
  const profile = await requireProfile();
  const photoKeys = ownPhotoKeys(form, profile.userId).slice(0, MAX_CAR_PHOTOS);
  if (photoKeys.length === 0) throw new Error("Přidejte aspoň jednu fotku");
  const [car] = await db()
    .insert(cars)
    .values({ ownerId: profile.userId, status: "active", ...carValues(form) })
    .returning({ id: cars.id });
  await db()
    .insert(carPhotos)
    .values(photoKeys.map((storageKey, position) => ({ carId: car.id, storageKey, position })));
  return car.id;
}

async function ownCarId(carId: string, userId: string) {
  const [car] = await db()
    .select({ id: cars.id })
    .from(cars)
    .where(and(eq(cars.id, carId), eq(cars.ownerId, userId)));
  if (!car) throw new Error("Auto nenalezeno");
  return car.id;
}

export async function updateCar(carId: string, form: FormData) {
  const profile = await requireProfile();
  await ownCarId(carId, profile.userId);
  const status = text(form, "status") === "hidden" ? "hidden" : "active";
  await db()
    .update(cars)
    .set({ ...carValues(form), status })
    .where(eq(cars.id, carId));
  redirect(`/moje-auta/${carId}?ulozeno=1`);
}

// --- Kalendář dostupnosti ---

export async function addBlock(carId: string, form: FormData) {
  const profile = await requireProfile();
  await ownCarId(carId, profile.userId);
  const { from, to } = dateRange(form);
  await db()
    .insert(carBlocks)
    .values({ carId, dateFrom: from, dateTo: to, reason: text(form, "reason") === "busy" ? "busy" : "own" });
  revalidatePath(`/moje-auta/${carId}`);
}

export async function deleteBlock(blockId: string) {
  const profile = await requireProfile();
  const [block] = await db()
    .select({ id: carBlocks.id, carId: carBlocks.carId })
    .from(carBlocks)
    .innerJoin(cars, eq(cars.id, carBlocks.carId))
    .where(and(eq(carBlocks.id, blockId), eq(cars.ownerId, profile.userId)));
  if (!block) throw new Error("Blokace nenalezena");
  await db().delete(carBlocks).where(eq(carBlocks.id, block.id));
  revalidatePath(`/moje-auta/${block.carId}`);
}

// --- Rezervace ---

type Tx = Parameters<Parameters<ReturnType<typeof db>["transaction"]>[0]>[0];

/** Je auto v rozsahu volné? (blokace + potvrzené rezervace, volitelně bez jedné rezervace) */
async function isCarFree(tx: Tx | ReturnType<typeof db>, carId: string, from: string, to: string, exceptBookingId?: string) {
  const blocks = await tx
    .select({ id: carBlocks.id })
    .from(carBlocks)
    .where(and(eq(carBlocks.carId, carId), lte(carBlocks.dateFrom, to), gte(carBlocks.dateTo, from)))
    .limit(1);
  const booked = await tx
    .select({ id: bookings.id })
    .from(bookings)
    .where(
      and(
        eq(bookings.carId, carId),
        inArray(bookings.status, [...ACTIVE_STATUSES]),
        lte(bookings.dateFrom, to),
        gte(bookings.dateTo, from),
        exceptBookingId ? ne(bookings.id, exceptBookingId) : undefined,
      ),
    )
    .limit(1);
  return blocks.length === 0 && booked.length === 0;
}

export async function requestBooking(carId: string, form: FormData) {
  const profile = await requireProfile();
  const { from, to } = dateRange(form);
  if (from < today()) throw new Error("Termín nesmí být v minulosti");
  const [car] = await db().select({ ownerId: cars.ownerId, status: cars.status }).from(cars).where(eq(cars.id, carId));
  if (!car || car.status !== "active") throw new Error("Auto teď není k dispozici");
  if (car.ownerId === profile.userId) throw new Error("Vlastní auto si půjčit nelze");
  if (!(await isCarFree(db(), carId, from, to))) throw new Error("Auto je v tomto termínu obsazené");
  const [booking] = await db()
    .insert(bookings)
    .values({ carId, ownerId: car.ownerId, renterId: profile.userId, dateFrom: from, dateTo: to, message: text(form, "message") })
    .returning({ id: bookings.id });
  redirect(`/rezervace/${booking.id}?nova=1`);
}

async function partyBooking(bookingId: string, userId: string) {
  const [booking] = await db().select().from(bookings).where(eq(bookings.id, bookingId));
  if (!booking || (booking.ownerId !== userId && booking.renterId !== userId)) throw new Error("Rezervace nenalezena");
  return booking;
}

/**
 * Vlastník přijme žádost. Atomicky: zamkne řádek auta (souběžná potvrzení čekají),
 * ověří volný termín a potvrdí; překrývající se čekající žádosti zruší.
 * Exclusion constraint v DB je druhá pojistka.
 */
export async function confirmBooking(bookingId: string) {
  const profile = await requireProfile();
  const booking = await partyBooking(bookingId, profile.userId);
  if (booking.ownerId !== profile.userId || booking.status !== "requested") throw new Error("Žádost nelze přijmout");
  await db().transaction(async (tx) => {
    await tx.select({ id: cars.id }).from(cars).where(eq(cars.id, booking.carId)).for("update");
    if (!(await isCarFree(tx, booking.carId, booking.dateFrom, booking.dateTo, booking.id))) {
      throw new Error("Termín se mezitím obsadil");
    }
    await tx.update(bookings).set({ status: "confirmed" }).where(eq(bookings.id, booking.id));
    await tx
      .update(bookings)
      .set({ status: "cancelled" })
      .where(
        and(
          eq(bookings.carId, booking.carId),
          eq(bookings.status, "requested"),
          lte(bookings.dateFrom, booking.dateTo),
          gte(bookings.dateTo, booking.dateFrom),
        ),
      );
  });
  revalidatePath(`/rezervace/${booking.id}`);
}

/** Odmítnutí / zrušení: kterákoli strana, dokud auto nebylo předáno. */
export async function cancelBooking(bookingId: string) {
  const profile = await requireProfile();
  const booking = await partyBooking(bookingId, profile.userId);
  if (booking.status !== "requested" && booking.status !== "confirmed") throw new Error("Rezervaci už nelze zrušit");
  await db().update(bookings).set({ status: "cancelled" }).where(eq(bookings.id, booking.id));
  revalidatePath(`/rezervace/${booking.id}`);
}

// --- Předávací protokol ---

/** Jedna strana vyplní protokol (stav tachometru, nádrž, fotky, poškození). */
export async function saveProtocol(bookingId: string, type: ProtocolType, form: FormData) {
  const profile = await requireProfile();
  const booking = await partyBooking(bookingId, profile.userId);
  const expected = type === "pickup" ? "confirmed" : "handed_over";
  if (booking.status !== expected) throw new Error("Protokol teď nelze vyplnit");
  const photos = ownPhotoKeys(form, profile.userId);
  if (photos.length < MIN_PROTOCOL_PHOTOS) throw new Error(`Přidejte aspoň ${MIN_PROTOCOL_PHOTOS} fotky`);
  const fuelLevel = Math.min(4, Math.max(0, int(form, "fuelLevel")));
  await db()
    .insert(handoverProtocols)
    .values({
      bookingId,
      type,
      odometer: int(form, "odometer"),
      fuelLevel,
      photos,
      damageNote: text(form, "damageNote"),
      filledBy: profile.userId,
    })
    .onConflictDoNothing();
  revalidatePath(`/rezervace/${bookingId}`);
}

/** Druhá strana protokol potvrdí → uzamčení a posun rezervace (předáno / vráceno). */
export async function confirmProtocol(protocolId: string) {
  const profile = await requireProfile();
  const [protocol] = await db().select().from(handoverProtocols).where(eq(handoverProtocols.id, protocolId));
  if (!protocol || protocol.lockedAt) throw new Error("Protokol nelze potvrdit");
  const booking = await partyBooking(protocol.bookingId, profile.userId);
  if (protocol.filledBy === profile.userId) throw new Error("Protokol potvrzuje druhá strana");
  await db().transaction(async (tx) => {
    await tx
      .update(handoverProtocols)
      .set({ confirmedBy: profile.userId, lockedAt: new Date() })
      .where(eq(handoverProtocols.id, protocol.id));
    await tx
      .update(bookings)
      .set({ status: protocol.type === "pickup" ? "handed_over" : "returned" })
      .where(eq(bookings.id, booking.id));
  });
  revalidatePath(`/rezervace/${booking.id}`);
}

// --- Hodnocení ---

export async function addReview(bookingId: string, form: FormData) {
  const profile = await requireProfile();
  const booking = await partyBooking(bookingId, profile.userId);
  if (booking.status !== "returned") throw new Error("Hodnotit lze až po vrácení");
  const isRenter = booking.renterId === profile.userId;
  await db()
    .insert(reviews)
    .values({
      bookingId: booking.id,
      authorId: profile.userId,
      targetId: isRenter ? booking.ownerId : booking.renterId,
      carId: isRenter ? booking.carId : null, // nájemce hodnotí i auto
      stars: Math.min(5, Math.max(1, int(form, "stars"))),
      comment: text(form, "comment"),
    })
    .onConflictDoNothing();
  revalidatePath(`/rezervace/${booking.id}`);
}
