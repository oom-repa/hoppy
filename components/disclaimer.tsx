/** Povinná věta ze zadání – viditelná všude (patička) a znovu u žádosti a rezervace. */
export function Disclaimer({ className = "" }: { className?: string }) {
  return (
    <p className={`rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900 ${className}`}>
      Platbu, kauci, smlouvu a pojištění si strany sjednávají mimo platformu; ověřte si, že vaše pojistka kryje zapůjčení
      vozu.
    </p>
  );
}
