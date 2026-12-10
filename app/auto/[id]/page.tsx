import Link from "next/link";
import { notFound } from "next/navigation";
import { requestBooking } from "@/app/actions";
import { AvailabilityCalendar } from "@/components/availability-calendar";
import { Disclaimer } from "@/components/disclaimer";
import { FeedbackQuestion } from "@/components/feedback";
import { UserBadge } from "@/components/user-badge";
import { currentUser } from "@/lib/auth";
import {
  CAR_STATUS,
  FUELS,
  GEARBOXES,
  estimatePrice,
  formatCzk,
  formatKm,
  formatRange,
  formatStars,
  isFree,
  parseFilters,
  rentalDays,
} from "@/lib/cars";
import { getPublicCar } from "@/lib/queries";
import { photoUrl } from "@/lib/storage";

export default async function CarPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[]>>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const { from, to } = parseFilters(query);
  const user = await currentUser();
  const car = await getPublicCar(id, user?.id);
  if (!car) notFound();
  const photos = await Promise.all(car.photoKeys.map(photoUrl));
  const isOwner = user?.id === car.ownerId;
  const today = new Date().toISOString().slice(0, 10);
  const range = from && to ? { from, to } : null;
  const free = range ? isFree(range, car.busy) : true;

  return (
    <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
      <div>
        <h1 className="text-2xl font-bold">
          {car.make} {car.model} <span className="font-normal text-stone-500">{car.year}</span>
        </h1>
        <p className="mt-1 text-stone-600">
          {car.city}
          {car.district && `, ${car.district}`} · <span className="text-amber-700">{formatStars(car.rating)}</span>
          {car.reviewCount > 0 && ` (${car.reviewCount})`}
        </p>
        {car.status !== "active" && <p className="chip mt-2">{CAR_STATUS[car.status]}</p>}

        {photos.length > 0 && (
          <div className="mt-4 grid grid-cols-2 gap-2">
            {photos.map((src, i) => (
              // eslint-disable-next-line @next/next/no-img-element -- krátkodobá presigned URL
              <img
                key={i}
                src={src}
                alt={`Fotka ${i + 1}`}
                className={`w-full rounded-md object-cover ${i === 0 ? "col-span-2 aspect-[16/9]" : "aspect-[4/3]"}`}
              />
            ))}
          </div>
        )}

        <dl className="card mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          <dt className="text-stone-500">Cena</dt>
          <dd>
            <b>{formatCzk(car.priceDay)} / den</b>
            {car.priceWeekend !== null && ` · ${formatCzk(car.priceWeekend)} / víkend (so–ne)`}
          </dd>
          <dt className="text-stone-500">Kauce</dt>
          <dd>{car.deposit ? `${formatCzk(car.deposit)} (domlouvá se mimo platformu)` : "bez kauce"}</dd>
          <dt className="text-stone-500">Vůz</dt>
          <dd>
            {GEARBOXES[car.gearbox]} · {FUELS[car.fuel]} · {car.seats} míst
          </dd>
          <dt className="text-stone-500">Limit</dt>
          <dd>{car.kmLimit ? `${formatKm(car.kmLimit)} / den` : "bez limitu km"}</dd>
          <dt className="text-stone-500">Podmínky</dt>
          <dd>
            řidič od {car.minDriverAge} let
            {car.noSmoking && " · nekuřácké"}
            {car.noPets && " · bez zvířat"}
            {car.conditions && ` · ${car.conditions}`}
          </dd>
          <dt className="text-stone-500">SPZ a předání</dt>
          <dd>SPZ a přesné místo předání uvidíte po potvrzení rezervace.</dd>
        </dl>
        {car.description && <p className="mt-4 whitespace-pre-line">{car.description}</p>}
        <p className="mt-4 text-sm">
          Vlastník: <UserBadge userId={car.ownerId} />
        </p>

        <h2 className="h2">Dostupnost</h2>
        <AvailabilityCalendar busy={car.busy} />

        <h2 className="h2">Hodnocení auta</h2>
        {car.reviews.length === 0 ? (
          <p className="muted">Zatím bez hodnocení.</p>
        ) : (
          <ul className="space-y-2">
            {car.reviews.map((r, i) => (
              <li key={i} className="card text-sm">
                <span className="text-amber-700">{"★".repeat(r.stars)}</span> {r.comment}
                <div className="muted">
                  {r.authorName} · {r.createdAt.toLocaleDateString("cs-CZ")}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <aside className="space-y-3">
        {isOwner ? (
          <>
            <div className="card space-y-2">
              <p>{query.nove === "1" ? "Auto je zveřejněné." : "Toto je vaše auto."}</p>
              <Link href={`/moje-auta/${car.id}`} className="btn">
                Upravit a kalendář
              </Link>
            </div>
            {query.nove === "1" && <FeedbackQuestion topic="car_trust" subjectId={car.id} />}
          </>
        ) : car.status !== "active" ? (
          <p className="card">Auto teď není k dispozici.</p>
        ) : !user ? (
          <div className="card space-y-2">
            <p>Pro odeslání žádosti se přihlaste.</p>
            <Link href="/auth/sign-in" className="btn-primary">
              Přihlásit se
            </Link>
          </div>
        ) : (
          <form action={requestBooking.bind(null, car.id)} className="card space-y-3">
            <h2 className="text-lg font-semibold">Žádost o zapůjčení</h2>
            <div className="grid grid-cols-2 gap-3">
              <label className="label">
                Od
                <input name="dateFrom" type="date" required min={today} defaultValue={from} className="input" />
              </label>
              <label className="label">
                Do
                <input name="dateTo" type="date" required min={today} defaultValue={to} className="input" />
              </label>
            </div>
            {range &&
              (free ? (
                <p className="text-sm">
                  {formatRange(range.from, range.to)} · {rentalDays(range.from, range.to)} dní · orientačně{" "}
                  <b>{formatCzk(estimatePrice(range.from, range.to, car.priceDay, car.priceWeekend))}</b>
                </p>
              ) : (
                <p className="text-sm text-rose-700">V termínu {formatRange(range.from, range.to)} je auto obsazené.</p>
              ))}
            <label className="label">
              Zpráva vlastníkovi (účel cesty)
              <textarea name="message" rows={3} required placeholder="např. víkend na chalupě, 2 dospělí" className="input" />
            </label>
            <button className="btn-primary w-full">Odeslat žádost</button>
            <p className="muted">Kontakty, SPZ a místo předání si strany uvidí až po potvrzení.</p>
          </form>
        )}
        <Disclaimer />
      </aside>
    </div>
  );
}
