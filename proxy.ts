import type { NextRequest } from "next/server";
import { auth } from "@/lib/auth";

// Bez přihlášení: hledání, popis dema, detail auta, veřejný profil, zpětná vazba, health a webhook Neon Auth, ověřený podpisem (přihlašovací stránky a /api/auth jsou veřejné samy).
export default function proxy(request: NextRequest) {
  return auth().middleware({
    loginUrl: "/auth/sign-in",
    publicRoutes: ["/", "/api/health", "/api/neon-auth-webhook", "/api/feedback", "/auto", "/uzivatel", "/o-demu"],
  })(request);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|gif|svg|webp|ico|txt)$).*)"],
};
