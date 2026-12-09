// Demo účty (čisté JS, ať je načte i build skript scripts/demo-setup.mjs bez TypeScriptu).
// Přihlašuje se personalizovaným jménem (role.křestní jméno, provozovatel jen `provozovatel`) a heslem `demo`;
// e-maily jsou jen technické, uživatel je nevidí.

/** Heslo, které uživatel zadává; skutečné heslo demo účtů je v env DEMO_PASSWORD. */
export const DEMO_PASSWORD_INPUT = "demo";

/** Jeden účet = jedna role: hlavní uživatel appky první, provozovatel poslední. `name` je jméno v appce i v seedu, `label` text tlačítka. */
export const DEMO_ACCOUNTS = [
  {
    login: "zajemce.jan",
    email: "zajemce@hoppy-demo.cz",
    name: "Jan Veselý",
    label: "Zájemce Jan",
    role: "Zájemce",
    description: "chce si půjčit auto, má jednu schválenou výpůjčku",
  },
  {
    login: "majitel.marek",
    email: "majitel@hoppy-demo.cz",
    name: "Marek Dvořák",
    label: "Majitel Marek",
    role: "Majitel",
    description: "nabízí dvě auta, čeká na něj žádost o půjčení",
  },
  {
    login: "provozovatel",
    email: "demo@hoppy-demo.cz",
    name: "Provozovatel Hoppy",
    label: "Provozovatel",
    role: "Provozovatel",
    description: "administrace a ověřování uživatelů",
  },
];

/** Skryté aliasy (na stránce se neukazují): `demo` / `demo` = provozovatel, starší `demo1`–`demo3`. */
export const DEMO_LOGIN_ALIASES = {
  demo: "provozovatel",
  demo1: "zajemce.jan",
  demo2: "majitel.marek",
  demo3: "provozovatel",
};

/** Provozovatel = admin natvrdo v kódu (lib/auth.ts), bez env ADMIN_EMAILS. */
export const DEMO_ADMIN_EMAIL = "demo@hoppy-demo.cz";

/** Pomocné účty jen pro ukázková data ze seed.sql (soused půjčuje a žádá o auta); nepřihlašuje se na ně. */
export const DEMO_EXTRA_ACCOUNTS = [{ email: "soused@hoppy-demo.cz", name: "Petr Soused" }];

/** Všechny účty, které build (a první demo přihlášení) zakládá sám. */
export const ALL_DEMO_USERS = [...DEMO_ACCOUNTS, ...DEMO_EXTRA_ACCOUNTS].map(({ email, name }) => ({ email, name }));
