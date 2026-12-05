import Link from "next/link";
import { notFound } from "next/navigation";
import { addBlock, deleteBlock, updateCar } from "@/app/actions";
import { AvailabilityCalendar } from "@/components/availability-calendar";
import { CarForm } from "@/components/car-form";
import { requireProfile } from "@/lib/access";
import { BLOCK_REASONS, BOOKING_STATUS, formatRange } from "@/lib/cars";
import { getOwnCar } from "@/lib/queries";

export default async function EditCarPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ulozeno?: string }>;
}) {
  const profile = await requireProfile();
  const data = await getOwnCar((await params).id, profile.userId);
  if (!data) notFound();
  const { car, blocks, booked } = data;
  const saved = (await searchParams).ulozeno;
  const today = new Date().toISOString().slice(0, 10);
  const busy = [...blocks.map((b) => ({ from: b.dateFrom, to: b.dateTo })), ...booked];

  return (
    <div className="max-w-3xl">
      <h1 className="h1">
        {car.make} {car.model} · {car.plate}
      </h1>
      <Link href={`/auto/${car.id}`} className="text-sm underline">
        Zobrazit inzerát
      </Link>
      {saved && <p className="my-3 rounded-md bg-teal-50 px-3 py-2 text-teal-900">Uloženo.</p>}

      <h2 className="h2">Kalendář dostupnosti</h2>
      <AvailabilityCalendar busy={busy} />

      <form action={addBlock.bind(null, car.id)} className="card mt-4 grid gap-3 sm:grid-cols-4">
        <label className="label">
          Od
          <input name="dateFrom" type="date" required min={today} className="input" />
        </label>
        <label className="label">
          Do
          <input name="dateTo" type="date" required min={today} className="input" />
        </label>
        <label className="label">
          Důvod
          <select name="reason" className="input">
            {Object.entries(BLOCK_REASONS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-end">
          <button className="btn-primary w-full">Zablokovat termín</button>
        </div>
      </form>

      <ul className="mt-3 space-y-1 text-sm">
        {blocks.map((b) => (
          <li key={b.id} className="flex items-center gap-3">
            <span className="chip">{BLOCK_REASONS[b.reason]}</span>
            {formatRange(b.dateFrom, b.dateTo)}
            <form action={deleteBlock.bind(null, b.id)}>
              <button className="text-rose-700 underline">uvolnit</button>
            </form>
          </li>
        ))}
        {booked.map((b) => (
          <li key={b.id} className="flex items-center gap-3">
            <span className="chip bg-teal-100">{BOOKING_STATUS[b.status]}</span>
            <Link href={`/rezervace/${b.id}`} className="underline">
              {formatRange(b.from, b.to)}
            </Link>
          </li>
        ))}
      </ul>

      <h2 className="h2">Údaje o autě</h2>
      <CarForm car={car} update={updateCar.bind(null, car.id)} />
    </div>
  );
}
