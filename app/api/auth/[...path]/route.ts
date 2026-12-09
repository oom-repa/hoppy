import { isEmailAllowed } from "@/lib/allowed-emails";
import { auth } from "@/lib/auth";
import { resolveDemoLogin } from "@/lib/demo-account";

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

/** Přihlášení demo jménem (`demo`, `demo-majitel`, `demo-zajemce`) a heslem `demo` přepíše na demo účet (heslo z env DEMO_PASSWORD). */
async function withDemoLogin(request: Request): Promise<Request> {
  const body = await request.clone().json().catch(() => null);
  if (!body) return request;
  const email = String(body.email ?? "");
  const resolved = resolveDemoLogin(email, String(body.password ?? ""), process.env.DEMO_PASSWORD);
  if (resolved.email === email) return request;
  const headers = new Headers(request.headers);
  headers.delete("content-length");
  return new Request(request.url, { method: "POST", headers, body: JSON.stringify({ ...body, ...resolved }) });
}
