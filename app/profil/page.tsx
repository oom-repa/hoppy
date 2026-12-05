import Link from "next/link";
import { saveProfile } from "@/app/actions";
import { VerifiedBadge } from "@/components/user-badge";
import { requireProfile } from "@/lib/access";

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ ulozeno?: string }> }) {
  const profile = await requireProfile();
  const saved = (await searchParams).ulozeno;
  return (
    <div className="max-w-md">
      <h1 className="h1">
        Profil {profile.verified && <VerifiedBadge />}
      </h1>
      {saved && <p className="mb-3 rounded-md bg-teal-50 px-3 py-2 text-teal-900">Uloženo.</p>}
      <form action={saveProfile} className="card space-y-3">
        <label className="label">
          Jméno
          <input name="name" required defaultValue={profile.name} className="input" />
        </label>
        <label className="label">
          Telefon
          <input name="phone" type="tel" defaultValue={profile.phone} placeholder="+420…" className="input" />
        </label>
        <p className="muted">E-mail {profile.email} a telefon uvidí jen druhá strana potvrzené rezervace.</p>
        <button className="btn-primary">Uložit</button>
      </form>
      <Link href={`/uzivatel/${profile.userId}`} className="mt-4 inline-block text-sm underline">
        Můj veřejný profil
      </Link>
    </div>
  );
}
