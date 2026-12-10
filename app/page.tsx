import Link from "next/link";
import { CarCard } from "@/components/car-card";
import { FeedbackQuestion } from "@/components/feedback";
import { currentProfile } from "@/lib/access";
import { FUELS, GEARBOXES, formatRange, parseFilters } from "@/lib/cars";
import { ensureDemoData } from "@/lib/demo-data";
import { activeCities, searchCars } from "@/lib/queries";

export default async function SearchPage({ searchParams }: { searchParams: Promise<Record<string, string | string[]>> }) {
  // Přihlášený bez aut a výpůjček dostane ukázková data (profil musí existovat kvůli rezervacím).
  const profile = await currentProfile();
  if (profile) await ensureDemoData(profile.userId, profile.email);
  const filters = parseFilters(await searchParams);
  const [results, cities] = await Promise.all([searchCars(filters), activeCities()]);
  const today = new Date().toISOString().slice(0, 10);
  const query = filters.from && filters.to ? `?from=${filters.from}&to=${filters.to}` : "";

  return (
    <div>
      <section className="mb-6">
        <h1 className="text-2xl font-bold sm:text-3xl">Auto od souseda, kdy ho potřebujete</h1>
        <p className="mt-1 text-stone-600">
          Zadejte město a termín – ukážeme jen auta volná po celou dobu. Máte auto, které stojí?{" "}
          <Link href="/nabidnout" className="font-medium text-teal-800 underline">
            Nabídněte ho
          </Link>
          .
        </p>
      </section>

      <form className="card mb-6 grid gap-3 sm:grid-cols-4">
        <label className="label">
          Město / část
          <input name="city" list="cities" defaultValue={filters.city} placeholder="např. Brno" className="input" />
          <datalist id="cities">
            {cities.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </label>
        <label className="label">
          Od
          <input name="from" type="date" min={today} defaultValue={filters.from} className="input" />
        </label>
        <label className="label">
          Do
          <input name="to" type="date" min={today} defaultValue={filters.to} className="input" />
        </label>
        <label className="label">
          Cena max. (Kč/den)
          <input name="priceMax" type="number" min={0} step={50} defaultValue={filters.priceMax} className="input" />
        </label>
        <label className="label">
          Převodovka
          <select name="gearbox" defaultValue={filters.gearbox ?? ""} className="input">
            <option value="">Jakákoli</option>
            {Object.entries(GEARBOXES).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="label">
          Palivo
          <select name="fuel" defaultValue={filters.fuel ?? ""} className="input">
            <option value="">Jakékoli</option>
            {Object.entries(FUELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="label">
          Míst aspoň
          <select name="seatsMin" defaultValue={filters.seatsMin ?? ""} className="input">
            <option value="">Kolik chcete</option>
            {[2, 4, 5, 7, 9].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-end gap-2">
          <button className="btn-primary flex-1">Hledat</button>
          <Link href="/" className="btn">
            Zrušit
          </Link>
        </div>
      </form>

      <p className="muted mb-3">
        Nalezeno: {results.length}
        {filters.from && filters.to && ` · volná ${formatRange(filters.from, filters.to)}`}
      </p>
      {results.length === 0 ? (
        <div className="space-y-3">
          <p className="card text-center text-stone-600">Nic jsme nenašli. Zkuste jiný termín nebo uvolnit filtry.</p>
          <FeedbackQuestion topic="search_empty" />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {results.map((car) => (
            <CarCard key={car.id} car={car} query={query} />
          ))}
        </div>
      )}
    </div>
  );
}
