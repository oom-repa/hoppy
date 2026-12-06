/**
 * Sdílený demo účet pro zájemce: přihlášení jménem `demo` a heslem `demo`.
 * Neon Auth chce e-mail a heslo aspoň 8 znaků, proto server (app/api/auth) před přihlášením
 * přeloží `demo` / `demo` na demo účet s ukázkovými daty. Jeho heslo je jen v env `DEMO_PASSWORD`.
 */
export const DEMO_LOGIN = "demo";
export const DEMO_EMAIL = "demo@hoppy-demo.cz";

/** `demo` / `demo` → e-mail demo účtu a `demoPassword`; jinak (i bez `demoPassword`) beze změny. */
export function resolveDemoLogin(
  email: string,
  password: string,
  demoPassword: string | undefined,
): { email: string; password: string } {
  if (demoPassword && email.trim().toLowerCase() === DEMO_LOGIN && password === DEMO_LOGIN) {
    return { email: DEMO_EMAIL, password: demoPassword };
  }
  return { email, password };
}
