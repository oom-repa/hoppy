import { notFound } from "next/navigation";
import { setVerified } from "@/app/actions";
import { requireProfile } from "@/lib/access";
import { listProfiles } from "@/lib/queries";

/** Ověřování uživatelů adminem (odznak „Ověřeno“). Admina nastavuje profiles.is_admin v DB. */
export default async function AdminPage() {
  const profile = await requireProfile();
  if (!profile.isAdmin) notFound();
  const users = await listProfiles();
  return (
    <div className="max-w-3xl">
      <h1 className="h1">Ověření uživatelů</h1>
      <ul className="space-y-2">
        {users.map((u) => (
          <li key={u.userId} className="card flex flex-wrap items-center gap-3 text-sm">
            <b>{u.name}</b>
            <span className="muted">{u.email}</span>
            <span className="muted">od {u.createdAt.toLocaleDateString("cs-CZ")}</span>
            <form action={setVerified.bind(null, u.userId, !u.verified)} className="ml-auto">
              <button className={u.verified ? "btn" : "btn-primary"}>{u.verified ? "Zrušit ověření" : "Ověřit"}</button>
            </form>
          </li>
        ))}
      </ul>
    </div>
  );
}
