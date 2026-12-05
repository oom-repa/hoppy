import Link from "next/link";
import { BookingList } from "@/components/booking-list";
import { requireProfile } from "@/lib/access";
import { getRenterBookings } from "@/lib/queries";

export default async function MyRentalsPage() {
  const profile = await requireProfile();
  const bookings = await getRenterBookings(profile.userId);
  return (
    <div>
      <h1 className="h1">Moje výpůjčky</h1>
      <BookingList bookings={bookings} otherLabel="Vlastník" />
      <p className="mt-4">
        <Link href="/" className="btn">
          Hledat další auto
        </Link>
      </p>
    </div>
  );
}
