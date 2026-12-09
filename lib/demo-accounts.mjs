// Demo účty (čisté JS, ať je načte i build skript scripts/demo-setup.mjs bez TypeScriptu).
// Přihlašuje se jménem demo1–demo3 a heslem `demo`; e-maily jsou jen technické, uživatel je nevidí.

/** Heslo, které uživatel zadává; skutečné heslo demo účtů je v env DEMO_PASSWORD. */
export const DEMO_PASSWORD_INPUT = "demo";

/** Jedno číslo = jedna role: hlavní uživatel appky první, provozovatel poslední. */
export const DEMO_ACCOUNTS = [
  {
    login: "demo1",
    email: "zajemce@hoppy-demo.cz",
    name: "Zuzana Zájemcová",
    role: "Zájemce",
    description: "chce si půjčit auto, má jednu schválenou výpůjčku",
  },
  {
    login: "demo2",
    email: "majitel@hoppy-demo.cz",
    name: "Marek Majitel",
    role: "Majitel",
    description: "nabízí dvě auta, čeká na něj žádost o půjčení",
  },
  {
    login: "demo3",
    email: "demo@hoppy-demo.cz",
    name: "Dana Demová",
    role: "Provozovatel",
    description: "administrace a ověřování uživatelů",
  },
];

/** Starší přihlášení `demo` / `demo` zůstává jako alias provozovatele (na stránce se už neukazuje). */
export const DEMO_LOGIN_ALIASES = { demo: "demo3" };

/** Provozovatel = admin natvrdo v kódu (lib/auth.ts), bez env ADMIN_EMAILS. */
export const DEMO_ADMIN_EMAIL = "demo@hoppy-demo.cz";

/** Pomocné účty jen pro ukázková data ze seed.sql (soused půjčuje a žádá o auta); nepřihlašuje se na ně. */
export const DEMO_EXTRA_ACCOUNTS = [{ email: "soused@hoppy-demo.cz", name: "Petr Soused" }];

/** Všechny účty, které build (a první demo přihlášení) zakládá sám. */
export const ALL_DEMO_USERS = [...DEMO_ACCOUNTS, ...DEMO_EXTRA_ACCOUNTS].map(({ email, name }) => ({ email, name }));
