import Link from "next/link";
import { formatStars } from "@/lib/cars";
import { getUserPublic } from "@/lib/queries";

/** Jméno s odznakem ověření, počtem zápůjček a hodnocením – základ důvěry. */
export async function UserBadge({ userId }: { userId: string }) {
  const user = await getUserPublic(userId);
  if (!user) return null;
  return (
    <Link href={`/uzivatel/${user.userId}`} className="inline-flex flex-wrap items-baseline gap-x-2 underline-offset-2 hover:underline">
      <span className="font-medium">{user.name}</span>
      {user.verified && <VerifiedBadge />}
      <span className="muted">
        {formatStars(user.rating)} · {user.successfulRentals}× zápůjčka
      </span>
    </Link>
  );
}

export function VerifiedBadge() {
  return <span className="chip bg-sky-100 text-sky-800">✓ Ověřeno</span>;
}
