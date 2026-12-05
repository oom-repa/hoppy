import { notFound } from "next/navigation";
import { CarCard } from "@/components/car-card";
import { VerifiedBadge } from "@/components/user-badge";
import { formatStars } from "@/lib/cars";
import { getUserCars, getUserPublic } from "@/lib/queries";

export default async function UserPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getUserPublic(id);
  if (!user) notFound();
  const cars = await getUserCars(id);
  return (
    <div className="max-w-3xl">
      <h1 className="h1 flex items-center gap-2">
        {user.name} {user.verified && <VerifiedBadge />}
      </h1>
      <p>
        <span className="text-amber-700">{formatStars(user.rating)}</span> · úspěšné zápůjčky: <b>{user.successfulRentals}</b>
      </p>
      <p className="muted">Členem od {user.createdAt.toLocaleDateString("cs-CZ")}</p>

      {cars.length > 0 && (
        <>
          <h2 className="h2">Auta</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {cars.map((car) => (
              <CarCard key={car.id} car={car} />
            ))}
          </div>
        </>
      )}

      <h2 className="h2">Hodnocení</h2>
      {user.reviews.length === 0 ? (
        <p className="muted">Zatím bez hodnocení.</p>
      ) : (
        <ul className="space-y-2">
          {user.reviews.map((r, i) => (
            <li key={i} className="card text-sm">
              <span className="text-amber-700">{"★".repeat(r.stars)}</span> {r.comment || <span className="muted">bez komentáře</span>}
              <div className="muted">
                {r.authorName} · {r.createdAt.toLocaleDateString("cs-CZ")}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
