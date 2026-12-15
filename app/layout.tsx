import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Disclaimer } from "@/components/disclaimer";
import { FeedbackButton } from "@/components/feedback";
import { SignOutButton } from "@/components/sign-out-button";
import { currentProfile } from "@/lib/access";
import "./globals.css";

export const metadata: Metadata = {
  title: "Hoppy – auta od sousedů",
  description: "Půjčte si auto od souseda, nebo nabídněte to své, když ho zrovna nepotřebujete.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const profile = await currentProfile();

  return (
    <html lang="cs">
      <body className="min-h-screen bg-stone-50 text-stone-900 antialiased">
        <header className="border-b border-stone-200 bg-white">
          <nav className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 text-sm">
            <Link href="/" className="text-lg font-black tracking-tight text-teal-800">
              hoppy
            </Link>
            <Link href="/">Hledat auto</Link>
            <Link href="/nabidnout">Nabídnout auto</Link>
            {profile && (
              <>
                <Link href="/moje-auta">Moje auta</Link>
                <Link href="/moje-vypujcky">Moje výpůjčky</Link>
                {profile.isAdmin && <Link href="/admin">Admin</Link>}
              </>
            )}
            <Link href="/o-demu" className="text-stone-500">
              O tomto demu
            </Link>
            <span className="ml-auto flex gap-3">
              {profile ? (
                <>
                  <Link href="/profil" className="text-stone-600">
                    {profile.name}
                  </Link>
                  <SignOutButton />
                </>
              ) : (
                <>
                  <Link href="/auth/sign-in">Přihlásit</Link>
                  <Link href="/auth/sign-up" className="font-semibold text-teal-800">
                    Registrace
                  </Link>
                </>
              )}
            </span>
          </nav>
        </header>
        <main className="mx-auto max-w-5xl px-4 py-6">{children}</main>
        <footer className="mx-auto max-w-5xl px-4 pb-20">
          <Disclaimer />
        </footer>
        <FeedbackButton />
      </body>
    </html>
  );
}
