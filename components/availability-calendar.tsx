import { monthGrid } from "@/lib/cars";

const MONTHS = ["leden", "únor", "březen", "duben", "květen", "červen", "červenec", "srpen", "září", "říjen", "listopad", "prosinec"];

/** Jednoduchý kalendář na pár měsíců dopředu: obsazené dny jsou přeškrtnuté. */
export function AvailabilityCalendar({ busy, months = 3 }: { busy: { from: string; to: string }[]; months?: number }) {
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const isBusy = (d: string) => busy.some((b) => b.from <= d && d <= b.to);
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      {Array.from({ length: months }, (_, i) => {
        const y = now.getUTCFullYear() + Math.floor((now.getUTCMonth() + i) / 12);
        const m = (now.getUTCMonth() + i) % 12;
        return (
          <div key={i}>
            <div className="mb-1 text-sm font-semibold">
              {MONTHS[m]} {y}
            </div>
            <table className="w-full text-center text-xs">
              <thead>
                <tr className="text-stone-500">
                  {["po", "út", "st", "čt", "pá", "so", "ne"].map((d) => (
                    <th key={d} className="font-normal">
                      {d}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {monthGrid(y, m).map((week, w) => (
                  <tr key={w}>
                    {week.map((d, j) => (
                      <td key={j} className="p-0.5">
                        {d && (
                          <span
                            title={isBusy(d) ? "obsazeno" : "volno"}
                            className={`block rounded py-1 ${
                              d < today ? "text-stone-300" : isBusy(d) ? "bg-rose-100 text-rose-700 line-through" : "bg-teal-50 text-teal-900"
                            }`}
                          >
                            {Number(d.slice(8))}
                          </span>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      })}
      <p className="muted sm:col-span-3">
        <span className="rounded bg-teal-50 px-1">volno</span> · <span className="rounded bg-rose-100 px-1 line-through">obsazeno</span>
      </p>
    </div>
  );
}
