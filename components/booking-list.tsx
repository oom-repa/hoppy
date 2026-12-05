import Link from "next/link";
import { BOOKING_STATUS, formatRange, type BookingStatus } from "@/lib/cars";

type Booking = {
  id: string;
  status: BookingStatus;
  dateFrom: string;
  dateTo: string;
  make: string;
  model: string;
  city: string;
  otherName: string | null;
};

const STATUS_COLOR: Record<BookingStatus, string> = {
  requested: "bg-amber-100 text-amber-900",
  confirmed: "bg-teal-100 text-teal-900",
  handed_over: "bg-sky-100 text-sky-900",
  returned: "bg-stone-200 text-stone-700",
  cancelled: "bg-stone-100 text-stone-400",
};

/** Řádky rezervací s odkazem na detail. */
export function BookingList({ bookings, otherLabel }: { bookings: Booking[]; otherLabel: string }) {
  if (bookings.length === 0) return <p className="muted">Zatím nic.</p>;
  return (
    <ul className="space-y-2">
      {bookings.map((b) => (
        <li key={b.id}>
          <Link href={`/rezervace/${b.id}`} className="card flex flex-wrap items-center gap-x-3 gap-y-1 hover:shadow-md">
            <span className={`chip ${STATUS_COLOR[b.status]}`}>{BOOKING_STATUS[b.status]}</span>
            <b>
              {b.make} {b.model}
            </b>
            <span>{formatRange(b.dateFrom, b.dateTo)}</span>
            <span className="muted ml-auto">
              {otherLabel}: {b.otherName ?? "–"} · {b.city}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
