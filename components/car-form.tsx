"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createCar } from "@/app/actions";
import { FUELS, GEARBOXES, MAX_CAR_PHOTOS, type CarStatus, type Fuel, type Gearbox } from "@/lib/cars";
import { filesFrom, uploadPhotos } from "@/lib/upload";

type Car = {
  make: string;
  model: string;
  year: number;
  fuel: Fuel;
  gearbox: Gearbox;
  seats: number;
  city: string;
  district: string;
  priceDay: number;
  priceWeekend: number | null;
  deposit: number;
  kmLimit: number;
  minDriverAge: number;
  noSmoking: boolean;
  noPets: boolean;
  conditions: string;
  description: string;
  status: CarStatus;
  plate: string;
  pickupPlace: string;
};

/**
 * Formulář auta. Nové auto: fotky se zmenší v prohlížeči, nahrají přes presigned URL
 * do Object Storage a server dostane jen jejich klíče. Úprava (`update`): bez fotek, se stavem.
 */
export function CarForm({ car, update }: { car?: Car; update?: (form: FormData) => Promise<void> }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [progress, setProgress] = useState("");

  function submit(form: FormData) {
    setError("");
    startTransition(async () => {
      try {
        if (update) return await update(form);
        const files = filesFrom(form, "photos").slice(0, MAX_CAR_PHOTOS);
        form.delete("photos");
        setProgress("Nahrávám fotky…");
        for (const key of await uploadPhotos(files)) form.append("photoKeys", key);
        setProgress("Ukládám auto…");
        router.push(`/auto/${await createCar(form)}?nove=1`);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Nepovedlo se");
        setProgress("");
      }
    });
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        submit(new FormData(event.currentTarget));
      }}
      className="space-y-4"
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="label">
          Značka
          <input name="make" required defaultValue={car?.make} placeholder="např. Škoda" className="input" />
        </label>
        <label className="label">
          Model
          <input name="model" required defaultValue={car?.model} placeholder="např. Octavia Combi" className="input" />
        </label>
        <label className="label">
          Rok výroby
          <input name="year" type="number" min={1950} max={2100} required defaultValue={car?.year} className="input" />
        </label>
        <label className="label">
          Palivo
          <select name="fuel" defaultValue={car?.fuel ?? "benzin"} className="input">
            {Object.entries(FUELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="label">
          Převodovka
          <select name="gearbox" defaultValue={car?.gearbox ?? "manual"} className="input">
            {Object.entries(GEARBOXES).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="label">
          Počet míst
          <input name="seats" type="number" min={1} max={9} required defaultValue={car?.seats ?? 5} className="input" />
        </label>
        <label className="label">
          Město
          <input name="city" required defaultValue={car?.city} placeholder="např. Praha" className="input" />
        </label>
        <label className="label">
          Městská část
          <input name="district" defaultValue={car?.district} placeholder="např. Smíchov" className="input" />
        </label>
        <label className="label">
          SPZ
          <input name="plate" required defaultValue={car?.plate} placeholder="1AB 2345" className="input uppercase" />
        </label>
      </div>

      <label className="label">
        Přesné místo předání
        <input name="pickupPlace" required defaultValue={car?.pickupPlace} placeholder="ulice, číslo, kde auto parkuje" className="input" />
        <span className="font-normal text-stone-500">SPZ a místo předání uvidí jen nájemce po potvrzení rezervace.</span>
      </label>

      <div className="grid gap-3 sm:grid-cols-3">
        <label className="label">
          Cena (Kč / den)
          <input name="priceDay" type="number" min={0} step={50} required defaultValue={car?.priceDay} className="input" />
        </label>
        <label className="label">
          Cena (Kč / víkend so–ne)
          <input name="priceWeekend" type="number" min={0} step={50} defaultValue={car?.priceWeekend ?? ""} className="input" />
        </label>
        <label className="label">
          Kauce (Kč, informativně)
          <input name="deposit" type="number" min={0} step={500} defaultValue={car?.deposit ?? 0} className="input" />
        </label>
        <label className="label">
          Limit km / den (0 = bez limitu)
          <input name="kmLimit" type="number" min={0} step={10} defaultValue={car?.kmLimit ?? 200} className="input" />
        </label>
        <label className="label">
          Min. věk řidiče
          <input name="minDriverAge" type="number" min={18} max={99} defaultValue={car?.minDriverAge ?? 21} className="input" />
        </label>
        <div className="flex flex-col justify-end gap-1 text-sm">
          <label className="flex items-center gap-2">
            <input type="checkbox" name="noSmoking" defaultChecked={car?.noSmoking ?? true} /> Nekuřácké
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" name="noPets" defaultChecked={car?.noPets ?? false} /> Bez zvířat
          </label>
        </div>
      </div>

      <label className="label">
        Další podmínky
        <input name="conditions" defaultValue={car?.conditions} placeholder="např. vracet s plnou nádrží" className="input" />
      </label>
      <label className="label">
        Popis
        <textarea name="description" rows={4} defaultValue={car?.description} className="input" />
      </label>

      {update ? (
        <label className="label">
          Stav
          <select name="status" defaultValue={car?.status} className="input">
            <option value="active">Aktivní</option>
            <option value="hidden">Skryté</option>
          </select>
        </label>
      ) : (
        <label className="label">
          Fotky (1–{MAX_CAR_PHOTOS})
          <input name="photos" type="file" accept="image/*" multiple required className="input" />
        </label>
      )}

      {error && <p className="text-red-600">{error}</p>}
      <button disabled={pending} className="btn-primary">
        {pending ? progress || "Ukládám…" : update ? "Uložit změny" : "Zveřejnit auto"}
      </button>
    </form>
  );
}
