import { and, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { isDemoEmail } from "@/lib/demo-account";
import { bookings, carPhotos, cars, profiles } from "@/lib/schema";

// Ukázková data pro každého uživatele: kdo ještě nemá auto ani výpůjčku, dostane fiktivní auto
// (s fotkou ze seedu), žádost o něj od souseda a svou čekající žádost o sousedovo auto.
// Nabídka ostatních aut je sdílená ze seed.sql. Demo účty rolí mají vlastní data ze seed.sql, ty se přeskakují.

const SOUSED_EMAIL = "soused@hoppy-demo.cz";

/** Datum za `days` dní (YYYY-MM-DD). */
const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

type Query = Pick<ReturnType<typeof db>, "select">;

async function hasAny(q: Query, userId: string) {
  const [car] = await q.select({ id: cars.id }).from(cars).where(eq(cars.ownerId, userId)).limit(1);
  const [booking] = await q.select({ id: bookings.id }).from(bookings).where(eq(bookings.renterId, userId)).limit(1);
  return Boolean(car || booking);
}

/** Idempotentní: zámek podle uživatele + kontrola v jedné transakci, takže ani souběžné načtení nezdvojí data. */
export async function ensureDemoData(userId: string, email: string) {
  if (isDemoEmail(email) || (await hasAny(db(), userId))) return;

  await db().transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${userId}))`);
    if (await hasAny(tx, userId)) return;

    const [car] = await tx
      .insert(cars)
      .values({
        ownerId: userId,
        make: "Škoda",
        model: "Fabia Combi",
        year: 2018,
        fuel: "benzin",
        gearbox: "manual",
        seats: 5,
        city: "Praha",
        district: "Karlín",
        priceDay: 650,
        priceWeekend: 1100,
        deposit: 3000,
        kmLimit: 250,
        minDriverAge: 21,
        noSmoking: true,
        noPets: false,
        conditions: "vracet s plnou nádrží",
        description: "Ukázkové auto – úsporné kombi do města i na chatu. Můžete ho upravit nebo skrýt.",
        plate: "1AX 0099",
        pickupPlace: "Fiktivní 7, Praha 8 – parkoviště za domem",
      })
      .returning({ id: cars.id });
    await tx.insert(carPhotos).values({ carId: car.id, storageKey: "seed/02-fabia.jpg", position: 0 });

    const [soused] = await tx.select({ userId: profiles.userId }).from(profiles).where(eq(profiles.email, SOUSED_EMAIL));
    if (!soused || soused.userId === userId) return;

    // Soused chce půjčit vaše auto (čeká na vaše potvrzení).
    await tx.insert(bookings).values({
      carId: car.id,
      ownerId: userId,
      renterId: soused.userId,
      dateFrom: inDays(10),
      dateTo: inDays(12),
      message: "Potřebuji odvézt skříň na chatu, vrátím natankované.",
    });

    // Vy chcete půjčit sousedovo auto (čeká na souseda).
    const [octavia] = await tx
      .select({ id: cars.id })
      .from(cars)
      .where(and(eq(cars.ownerId, soused.userId), eq(cars.status, "active")))
      .orderBy(sql`${cars.model} = 'Octavia Combi' DESC`, cars.createdAt)
      .limit(1);
    if (octavia) {
      await tx.insert(bookings).values({
        carId: octavia.id,
        ownerId: soused.userId,
        renterId: userId,
        dateFrom: inDays(20),
        dateTo: inDays(22),
        message: "Víkendový výlet do Krkonoš, 2 dospělí.",
      });
    }
  });
}
