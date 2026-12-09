import Link from "next/link";
import { notFound } from "next/navigation";
import { addReview, cancelBooking, confirmBooking, confirmProtocol } from "@/app/actions";
import { Disclaimer } from "@/components/disclaimer";
import { FeedbackQuestion } from "@/components/feedback";
import { ProtocolForm } from "@/components/protocol-form";
import { UserBadge } from "@/components/user-badge";
import { requireProfile } from "@/lib/access";
import {
  BOOKING_STATUS,
  FUEL_LEVELS,
  PROTOCOL_TYPES,
  estimatePrice,
  formatCzk,
  formatKm,
  formatRange,
  kmSummary,
  rentalDays,
  type ProtocolType,
} from "@/lib/cars";
import { getBookingForParty } from "@/lib/queries";
import { photoUrl } from "@/lib/storage";

type Data = NonNullable<Awaited<ReturnType<typeof getBookingForParty>>>;

const STEPS = ["requested", "confirmed", "handed_over", "returned"] as const;

export default async function BookingPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ nova?: string }>;
}) {
  const profile = await requireProfile();
  const data = await getBookingForParty((await params).id, profile.userId);
  if (!data) notFound();
  const { booking, car, owner, renter, revealed, protocols, reviews } = data;
  const isOwner = booking.ownerId === profile.userId;
  const days = rentalDays(booking.dateFrom, booking.dateTo);
  const pickup = protocols.find((p) => p.type === "pickup");
  const ret = protocols.find((p) => p.type === "return");
  const km = pickup?.lockedAt && ret?.lockedAt ? kmSummary(pickup.odometer, ret.odometer, car.kmLimit, days) : null;
  const myReview = reviews.find((r) => r.authorId === profile.userId);
  const theirReview = reviews.find((r) => r.authorId !== profile.userId);
  const justRequested = (await searchParams).nova === "1" && !isOwner;

  return (
    <div className="max-w-3xl space-y-4">
      <h1 className="h1">
        <Link href={`/auto/${car.id}`} className="hover:underline">
          {car.make} {car.model}
        </Link>{" "}
        · {formatRange(booking.dateFrom, booking.dateTo)}
      </h1>

      {booking.status === "cancelled" ? (
        <p className="chip bg-stone-200">Zrušeno</p>
      ) : (
        <ol className="flex flex-wrap gap-2 text-sm">
          {STEPS.map((s) => (
            <li key={s} className={`rounded-full px-3 py-1 ${s === booking.status ? "bg-teal-700 text-white" : "bg-stone-200"}`}>
              {BOOKING_STATUS[s]}
            </li>
          ))}
        </ol>
      )}

      {justRequested && (
        <>
          <p className="card border-teal-200 text-sm">Žádost odešla. Vlastník ji teď přijme, nebo odmítne.</p>
          <FeedbackQuestion topic="booking_trust" subjectId={booking.id} />
        </>
      )}

      <div className="card grid gap-x-4 gap-y-2 text-sm sm:grid-cols-[auto_1fr]">
        <span className="text-stone-500">Termín</span>
        <span>
          {formatRange(booking.dateFrom, booking.dateTo)} ({days} dní)
        </span>
        <span className="text-stone-500">Orientační cena</span>
        <span>
          {formatCzk(estimatePrice(booking.dateFrom, booking.dateTo, car.priceDay, car.priceWeekend))}
          {car.deposit > 0 && ` + kauce ${formatCzk(car.deposit)}`} <span className="muted">(platí se mimo platformu)</span>
        </span>
        <span className="text-stone-500">Účel cesty</span>
        <span className="whitespace-pre-line">{booking.message || "–"}</span>
        <span className="text-stone-500">SPZ</span>
        <b>{revealed ? car.plate : "odkryje se po potvrzení"}</b>
        <span className="text-stone-500">Místo předání</span>
        <b>{revealed ? car.pickupPlace : "odkryje se po potvrzení"}</b>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Contact label="Vlastník" person={owner} revealed={revealed} />
        <Contact label="Nájemce" person={renter} revealed={revealed} />
      </div>

      <Disclaimer />

      <div className="flex flex-wrap gap-2">
        {booking.status === "requested" && isOwner && (
          <form action={confirmBooking.bind(null, booking.id)}>
            <button className="btn-primary">Přijmout žádost</button>
          </form>
        )}
        {(booking.status === "requested" || booking.status === "confirmed") && (
          <form action={cancelBooking.bind(null, booking.id)}>
            <button className="btn">
              {booking.status === "requested" ? (isOwner ? "Odmítnout" : "Stáhnout žádost") : "Zrušit rezervaci"}
            </button>
          </form>
        )}
      </div>

      {revealed && (
        <section>
          <h2 className="h2">Předávací protokoly</h2>
          <div className="space-y-3">
            <ProtocolSection type="pickup" data={data} userId={profile.userId} protocol={pickup} />
            <ProtocolSection type="return" data={data} userId={profile.userId} protocol={ret} minOdometer={pickup?.odometer} />
          </div>
          {km && (
            <p className="card mt-3 text-sm">
              Ujeto <b>{formatKm(km.driven)}</b>
              {km.allowed !== null ? (
                <>
                  {" "}
                  z limitu {formatKm(km.allowed)} ({formatKm(car.kmLimit)} × {days} dní) ·{" "}
                  {km.over > 0 ? <b className="text-rose-700">překročeno o {formatKm(km.over)}</b> : "v limitu"}
                </>
              ) : (
                " · bez limitu"
              )}
              <span className="muted"> – jen informativně, vyrovnání si strany řeší mezi sebou.</span>
            </p>
          )}
        </section>
      )}

      {booking.status === "returned" && (
        <section>
          <h2 className="h2">Hodnocení</h2>
          {theirReview && (
            <p className="card mb-3 text-sm">
              {isOwner ? "Nájemce" : "Vlastník"} vás hodnotil: <span className="text-amber-700">{"★".repeat(theirReview.stars)}</span>{" "}
              {theirReview.comment}
            </p>
          )}
          {myReview ? (
            <p className="card text-sm">
              Vaše hodnocení: <span className="text-amber-700">{"★".repeat(myReview.stars)}</span> {myReview.comment}
            </p>
          ) : (
            <form action={addReview.bind(null, booking.id)} className="card space-y-3">
              <p>Jak to proběhlo s {isOwner ? "nájemcem" : "vlastníkem a autem"}?</p>
              <div className="flex gap-3 text-lg">
                {[1, 2, 3, 4, 5].map((n) => (
                  <label key={n} className="flex items-center gap-1">
                    <input type="radio" name="stars" value={n} required defaultChecked={n === 5} /> {n}★
                  </label>
                ))}
              </div>
              <textarea name="comment" rows={2} placeholder="Komentář (nepovinný)" className="input" />
              <button className="btn-primary">Odeslat hodnocení</button>
            </form>
          )}
        </section>
      )}
    </div>
  );
}

type Person = { userId: string; name: string; email: string; phone: string } | null;

/** Strana rezervace – kontakty jen po potvrzení, jinak veřejný profil. */
function Contact({ label, person, revealed }: { label: string; person: Person; revealed: boolean }) {
  if (!person) return null;
  return (
    <div className="card text-sm">
      <div className="text-stone-500">{label}</div>
      <UserBadge userId={person.userId} />
      {revealed ? (
        <>
          <a href={`mailto:${person.email}`} className="block underline">
            {person.email}
          </a>
          {person.phone ? <a href={`tel:${person.phone}`}>{person.phone}</a> : <span className="muted">telefon nevyplněn</span>}
        </>
      ) : (
        <div className="muted">kontakt po potvrzení</div>
      )}
    </div>
  );
}

async function ProtocolSection({
  type,
  data,
  userId,
  protocol,
  minOdometer,
}: {
  type: ProtocolType;
  data: Data;
  userId: string;
  protocol: Data["protocols"][number] | undefined;
  minOdometer?: number;
}) {
  const expected = type === "pickup" ? "confirmed" : "handed_over";
  if (!protocol) {
    if (data.booking.status === expected) return <ProtocolForm bookingId={data.booking.id} type={type} minOdometer={minOdometer} />;
    return <p className="card muted">{PROTOCOL_TYPES[type]}: zatím nevyplněno.</p>;
  }
  const photos = await Promise.all(protocol.photos.map(photoUrl));
  const filledBy = protocol.filledBy === data.booking.ownerId ? "vlastník" : "nájemce";
  return (
    <div className="card space-y-2 text-sm">
      <div className="flex flex-wrap items-baseline gap-2">
        <h3 className="font-semibold">Protokol – {PROTOCOL_TYPES[type].toLowerCase()}</h3>
        {protocol.lockedAt ? (
          <span className="chip bg-teal-100 text-teal-900">🔒 Uzamčeno {protocol.lockedAt.toLocaleString("cs-CZ")}</span>
        ) : (
          <span className="chip bg-amber-100 text-amber-900">Čeká na potvrzení druhou stranou</span>
        )}
      </div>
      <p>
        Tachometr <b>{formatKm(protocol.odometer)}</b> · nádrž <b>{FUEL_LEVELS[protocol.fuelLevel]}</b> · vyplnil {filledBy}
      </p>
      <p>Poškození: {protocol.damageNote || "bez poznámky"}</p>
      <div className="grid grid-cols-4 gap-1">
        {photos.map((src, i) => (
          <a key={i} href={src} target="_blank" rel="noreferrer">
            {/* eslint-disable-next-line @next/next/no-img-element -- krátkodobá presigned URL */}
            <img src={src} alt={`Fotka ${i + 1}`} className="aspect-square w-full rounded object-cover" />
          </a>
        ))}
      </div>
      {!protocol.lockedAt && protocol.filledBy !== userId && (
        <form action={confirmProtocol.bind(null, protocol.id)}>
          <button className="btn-primary">Souhlasím – potvrdit a uzamknout</button>
        </form>
      )}
    </div>
  );
}
