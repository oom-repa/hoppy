import Link from "next/link";
import { CAR_STATUS, FUELS, GEARBOXES, formatCzk, formatStars, type CarStatus, type Fuel, type Gearbox } from "@/lib/cars";
import { photoUrl } from "@/lib/storage";

type Props = {
  car: {
    id: string;
    make: string;
    model: string;
    year: number;
    fuel: Fuel;
    gearbox: Gearbox;
    seats: number;
    city: string;
    district: string;
    priceDay: number;
    status: CarStatus;
    photoKey: string | null;
    rating: number | null;
    reviewCount: number;
  };
  query?: string; // předá termín z hledání do detailu
  showStatus?: boolean;
};

/** Karta auta: fotka, cena/den a hodnocení na první pohled. */
export async function CarCard({ car, query = "", showStatus }: Props) {
  const photo = car.photoKey ? await photoUrl(car.photoKey) : null;
  return (
    <Link href={`/auto/${car.id}${query}`} className="card block overflow-hidden p-0 transition hover:shadow-md">
      <div className="flex aspect-[4/3] items-center justify-center bg-stone-200 text-5xl">
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element -- krátkodobá presigned URL, bez optimalizace
          <img src={photo} alt={`${car.make} ${car.model}`} className="h-full w-full object-cover" />
        ) : (
          <span aria-hidden>🚗</span>
        )}
      </div>
      <div className="space-y-1 p-3">
        <div className="flex items-baseline justify-between gap-2">
          <span className="font-semibold">
            {car.make} {car.model} <span className="font-normal text-stone-500">{car.year}</span>
          </span>
          {showStatus && <span className="chip">{CAR_STATUS[car.status]}</span>}
        </div>
        <div className="flex items-baseline justify-between">
          <span className="text-lg font-bold text-teal-800">{formatCzk(car.priceDay)} / den</span>
          <span className="text-sm text-amber-700">
            {formatStars(car.rating)}
            {car.reviewCount > 0 && <span className="text-stone-500"> ({car.reviewCount})</span>}
          </span>
        </div>
        <div className="muted">
          {GEARBOXES[car.gearbox]} · {FUELS[car.fuel]} · {car.seats} míst · {car.city}
          {car.district && `, ${car.district}`}
        </div>
      </div>
    </Link>
  );
}
