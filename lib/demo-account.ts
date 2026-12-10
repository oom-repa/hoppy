/**
 * Demo účty pro každou roli: přihlášení jménem `zajemce.jan`, `majitel.marek`, `provozovatel` a heslem `demo` (seznam v lib/demo-accounts.mjs).
 * Neon Auth chce e-mail a heslo aspoň 8 znaků, proto server (app/api/auth) před přihlášením přeloží demo jméno
 * na technický e-mail demo účtu a heslo z env `DEMO_PASSWORD`. Účty zakládá sám build (scripts/demo-setup.mjs)
 * a pro jistotu i první demo přihlášení (lib/demo-setup.mjs).
 */
import {
  ALL_DEMO_USERS,
  DEMO_ACCOUNTS,
  DEMO_ADMIN_EMAIL,
  DEMO_LOGIN_ALIASES,
  DEMO_PASSWORD_INPUT,
} from "./demo-accounts.mjs";

export { DEMO_ACCOUNTS, DEMO_ADMIN_EMAIL, DEMO_PASSWORD_INPUT };

/** Provozovatel; kvůli zpětné kompatibilitě funguje i `demo` / `demo`. */
export const DEMO_LOGIN = "demo";
export const DEMO_EMAIL = DEMO_ADMIN_EMAIL;

/** E-maily všech demo účtů včetně pomocného souseda ze seedu. */
export const DEMO_EMAILS: readonly string[] = ALL_DEMO_USERS.map((a) => a.email);

/** Je e-mail některý z demo účtů? */
export function isDemoEmail(email: string | null | undefined): boolean {
  return DEMO_EMAILS.includes((email ?? "").trim().toLowerCase());
}

/** Demo jméno (`majitel.marek`…, skryté aliasy `demo`, `demo1`–`demo3`) → účet; jinak undefined. */
export function findDemoAccount(login: string) {
  const name = login.trim().toLowerCase();
  const target = (DEMO_LOGIN_ALIASES as Record<string, string>)[name] ?? name;
  return DEMO_ACCOUNTS.find((a) => a.login === target);
}

/** Demo jméno + `demo` → e-mail demo účtu a `demoPassword`; jinak (i bez `demoPassword`) beze změny. */
export function resolveDemoLogin(
  email: string,
  password: string,
  demoPassword: string | undefined,
): { email: string; password: string } {
  const account = findDemoAccount(email);
  if (demoPassword && account && password === DEMO_PASSWORD_INPUT) {
    return { email: account.email, password: demoPassword };
  }
  return { email, password };
}

/**
 * Smí admin zasáhnout do cizího účtu (a jeho aut, žádostí, výpůjček)? Demo provozovatel je veřejný
 * přístup, proto smí měnit jen demo účty; skutečné účty jen číst. Skutečný admin smí vše.
 */
export function canAdminModify(adminEmail: string, targetEmail: string | null | undefined): boolean {
  return !isDemoEmail(adminEmail) || isDemoEmail(targetEmail);
}
