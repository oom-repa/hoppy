import { notFound } from "next/navigation";
import { setVerified } from "@/app/actions";
import { requireProfile } from "@/lib/access";
import { canAdminModify, isDemoEmail } from "@/lib/demo-account";
import { listProfiles } from "@/lib/queries";

/** Ověřování uživatelů adminem (odznak „Ověřeno“). Admina určuje env ADMIN_EMAILS. */
export default async function AdminPage() {
  const profile = await requireProfile();
  if (!profile.isAdmin) notFound();
  const users = await listProfiles();
  return (
    <div className="max-w-3xl">
      <h1 className="h1">Ověření uživatelů</h1>
      {isDemoEmail(profile.email) && (
        <p className="mb-3 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
          Demo provozovatel: skutečné účty můžete jen prohlížet, měnit jde jen demo účty.
        </p>
      )}
      <ul className="space-y-2">
        {users.map((u) => (
          <li key={u.userId} className="card flex flex-wrap items-center gap-3 text-sm">
            <b>{u.name}</b>
            <span className="muted">{u.email}</span>
            <span className="muted">od {u.createdAt.toLocaleDateString("cs-CZ")}</span>
            {canAdminModify(profile.email, u.email) ? (
              <form action={setVerified.bind(null, u.userId, !u.verified)} className="ml-auto">
                <button className={u.verified ? "btn" : "btn-primary"}>{u.verified ? "Zrušit ověření" : "Ověřit"}</button>
              </form>
            ) : (
              <span className="muted ml-auto">{u.verified ? "Ověřeno" : "Neověřeno"} · jen náhled</span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
