import pg from "pg";
import { isEmailAllowed } from "@/lib/allowed-emails";
import { auth } from "@/lib/auth";
import { resolveDemoLogin } from "@/lib/demo-account";
import { ensureDemoSetup, missingDemoUsers } from "@/lib/demo-setup.mjs";

type Context = { params: Promise<{ path: string[] }> };

export function GET(request: Request, context: Context) {
  return auth().handler().GET(request, context);
}

export async function POST(request: Request, context: Context) {
  const { path } = await context.params;
  const route = path.join("/");
  // Registrace jen pro e-maily z env ALLOWED_EMAILS; přihlášení existujících účtů beze změny.
  if (route.endsWith("sign-up/email")) {
    const body = await request.clone().json().catch(() => ({}));
    if (!isEmailAllowed(String(body.email ?? ""), process.env.ALLOWED_EMAILS)) {
      return Response.json({ message: "Registrace je jen pro pozvané" }, { status: 403 });
    }
  }
  if (route.endsWith("sign-in/email")) request = await withDemoLogin(request);
  return auth().handler().POST(request, context);
}

/** Přihlášení demo jménem (`majitel.marek`…, aliasy `demo`, `demo1`–`demo3`) a heslem `demo` přepíše na demo účet (heslo z env DEMO_PASSWORD). */
async function withDemoLogin(request: Request): Promise<Request> {
  const body = await request.clone().json().catch(() => null);
  if (!body) return request;
  const email = String(body.email ?? "");
  const resolved = resolveDemoLogin(email, String(body.password ?? ""), process.env.DEMO_PASSWORD);
  if (resolved.email === email) return request;
  await ensureDemoAccounts(new URL(request.url).origin);
  const headers = new Headers(request.headers);
  headers.delete("content-length");
  return new Request(request.url, { method: "POST", headers, body: JSON.stringify({ ...body, ...resolved }) });
}

// Pojistka k buildu: první demo přihlášení na instanci založí chybějící demo účty a doplní ukázková data
// (seed je idempotentní, nad hotovou DB jen pár rychlých dotazů). Po úspěchu už se na instanci nespouští.
let demoReady: Promise<void> | undefined;

function ensureDemoAccounts(origin: string) {
  demoReady ??= (async () => {
    const client = new pg.Client({ connectionString: process.env.DATABASE_URL!.replace("-pooler.", ".") });
    await client.connect();
    try {
      const missing = (await missingDemoUsers(client)).length > 0;
      const { created } = await ensureDemoSetup(client, {
        authBaseUrl: process.env.NEON_AUTH_BASE_URL,
        origin,
        password: process.env.DEMO_PASSWORD,
        photos: missing, // fotky nahrál build; znovu jen když build účty nezaložil
      });
      if (created.length) console.log(`demo-setup: založeno při přihlášení: ${created.join(", ")}`);
    } finally {
      await client.end().catch(() => {});
    }
  })().catch((error) => {
    demoReady = undefined;
    console.error("demo-setup:", error);
  });
  return demoReady;
}
