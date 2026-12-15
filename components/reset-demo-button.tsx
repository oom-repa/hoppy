"use client";

import { useFormStatus } from "react-dom";
import { resetDemoData } from "@/app/actions";

function Submit() {
  const { pending } = useFormStatus();
  return (
    <button disabled={pending} className="btn">
      {pending ? "Přegeneruji…" : "Přegenerovat demo data"}
    </button>
  );
}

/** „Přegenerovat demo data“ s potvrzením; `back` = stránka, kam se po přegenerování vrátit. */
export function ResetDemoButton({ back }: { back: string }) {
  return (
    <form
      action={resetDemoData}
      onSubmit={(event) => {
        const ok = window.confirm(
          "Smazat všechna demo data (auta, žádosti, protokoly, hodnocení demo účtů i zbytky z testů) a nahrát výchozí ukázku znovu?",
        );
        if (!ok) event.preventDefault();
      }}
    >
      <input type="hidden" name="back" value={back} />
      <Submit />
    </form>
  );
}
