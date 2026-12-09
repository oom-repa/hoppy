/**
 * Demo účty pro každou roli: přihlášení demo jménem a heslem `demo`.
 * Neon Auth chce e-mail a heslo aspoň 8 znaků, proto server (app/api/auth) před přihlášením
 * přeloží demo jméno na e-mail demo účtu s ukázkovými daty ze seedu. Heslo všech demo účtů
 * je jen v env `DEMO_PASSWORD`.
 */
export const DEMO_PASSWORD_INPUT = "demo";

export const DEMO_ACCOUNTS = [
  {
    login: "demo-zajemce",
    email: "zajemce@hoppy-demo.cz",
    role: "Zájemce",
    description: "chce si půjčit auto, má jednu schválenou výpůjčku",
  },
  {
    login: "demo-majitel",
    email: "majitel@hoppy-demo.cz",
    role: "Majitel",
    description: "nabízí dvě auta, čeká na něj žádost o půjčení",
  },
  {
    login: "demo",
    email: "demo@hoppy-demo.cz",
    role: "Provozovatel",
    description: "administrace a ověřování uživatelů",
  },
] as const;

/** Provozovatel (admin přes env ADMIN_EMAILS); kvůli zpětné kompatibilitě zůstává `demo` / `demo`. */
export const DEMO_LOGIN = "demo";
export const DEMO_EMAIL = "demo@hoppy-demo.cz";

export const DEMO_EMAILS: readonly string[] = DEMO_ACCOUNTS.map((a) => a.email);

/** Je e-mail některý z demo účtů? */
export function isDemoEmail(email: string | null | undefined): boolean {
  return DEMO_EMAILS.includes((email ?? "").trim().toLowerCase());
}

/** Demo jméno + `demo` → e-mail demo účtu a `demoPassword`; jinak (i bez `demoPassword`) beze změny. */
export function resolveDemoLogin(
  email: string,
  password: string,
  demoPassword: string | undefined,
): { email: string; password: string } {
  const login = email.trim().toLowerCase();
  const account = DEMO_ACCOUNTS.find((a) => a.login === login);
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
