"use client";

import { useState, useTransition } from "react";
import { saveProtocol } from "@/app/actions";
import { FUEL_LEVELS, MIN_PROTOCOL_PHOTOS, PROTOCOL_TYPES, type ProtocolType } from "@/lib/cars";
import { filesFrom, uploadPhotos } from "@/lib/upload";

/** Vyplnění předávacího protokolu; fotky se nahrají do Object Storage, server dostane klíče. */
export function ProtocolForm({ bookingId, type, minOdometer }: { bookingId: string; type: ProtocolType; minOdometer?: number }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");

  function submit(form: FormData) {
    setError("");
    startTransition(async () => {
      try {
        const files = filesFrom(form, "photos");
        if (files.length < MIN_PROTOCOL_PHOTOS) throw new Error(`Přidejte aspoň ${MIN_PROTOCOL_PHOTOS} fotky (rohy vozu)`);
        form.delete("photos");
        for (const key of await uploadPhotos(files)) form.append("photoKeys", key);
        await saveProtocol(bookingId, type, form);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Nepovedlo se");
      }
    });
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        submit(new FormData(event.currentTarget));
      }}
      className="card space-y-3"
    >
      <h3 className="font-semibold">Protokol – {PROTOCOL_TYPES[type].toLowerCase()} vozu</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="label">
          Stav tachometru (km)
          <input name="odometer" type="number" min={minOdometer ?? 0} required className="input" />
        </label>
        <label className="label">
          Stav nádrže / baterie
          <select name="fuelLevel" defaultValue="4" className="input">
            {FUEL_LEVELS.map((label, i) => (
              <option key={i} value={i}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="label">
        Fotky vozu (aspoň {MIN_PROTOCOL_PHOTOS} – všechny rohy)
        <input name="photos" type="file" accept="image/*" multiple required className="input" />
      </label>
      <label className="label">
        Poškození / poznámka
        <textarea name="damageNote" rows={2} placeholder="např. škrábanec na zadním nárazníku" className="input" />
      </label>
      {error && <p className="text-red-600">{error}</p>}
      <button disabled={pending} className="btn-primary">
        {pending ? "Ukládám…" : "Uložit protokol"}
      </button>
      <p className="muted">Druhá strana protokol potvrdí; potom se uzamkne a už nejde měnit.</p>
    </form>
  );
}
