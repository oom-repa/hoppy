import Link from "next/link";
import { BookingList } from "@/components/booking-list";
import { CarCard } from "@/components/car-card";
import { requireProfile } from "@/lib/access";
import { getOwnerOverview } from "@/lib/queries";

export default async function MyCarsPage() {
  const profile = await requireProfile();
  const { cars, bookings } = await getOwnerOverview(profile.userId);
  const requests = bookings.filter((b) => b.status === "requested");
  const others = bookings.filter((b) => b.status !== "requested");

  return (
    <div>
      <h1 className="h1">Moje auta</h1>

      <h2 className="h2">Žádosti čekající na vás ({requests.length})</h2>
      <BookingList bookings={requests} otherLabel="Zájemce" />

      <h2 className="h2">Rezervace</h2>
      <BookingList bookings={others} otherLabel="Nájemce" />

      <h2 className="h2">Auta ({cars.length})</h2>
      {cars.length === 0 ? (
        <p className="muted">
          Zatím nic.{" "}
          <Link href="/nabidnout" className="underline">
            Nabídnout auto
          </Link>
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {cars.map((car) => (
            <div key={car.id} className="space-y-1">
              <CarCard car={car} showStatus />
              <Link href={`/moje-auta/${car.id}`} className="text-sm text-teal-800 underline">
                Upravit a kalendář
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
