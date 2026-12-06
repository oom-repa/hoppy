# hoppy

P2P půjčovna aut („Airbnb pro auta“): kdo má auto, nabídne ho; kdo potřebuje, půjčí si od souseda. Appka řeší inzerci, hledání volného auta, rezervační žádost, předávací protokol a hodnocení. Platba, kauce, smlouva a pojištění probíhají **mimo platformu** (appka to říká na každé stránce). Zadání: [Trello karta](https://trello.com/c/0XMM6qZa).

**Stack:** Next.js 16 (App Router) + TypeScript + Tailwind, Neon Postgres (Frankfurt) + Drizzle (jen query builder), Neon Auth (Managed Better Auth, e-mail + heslo), Neon Object Storage (privátní bucket, presigned URL). Hosting Vercel (`fra1`), `Dockerfile` jako záložní cesta.

## Jak to funguje

1. **Auto** (`/nabidnout`): značka, model, rok, palivo, převodovka, místa, SPZ, 1–6 fotek (zmenšení v prohlížeči, nahrání přímo do Object Storage), město/část, cena za den a víkend, kauce (informativně), limit km/den, podmínky, popis, stav aktivní/skryté.
2. **Dostupnost** (`/moje-auta/[id]`): vlastník blokuje termíny (obsazeno / vlastní použití); potvrzené rezervace blokují samy. Kalendář je vidět i v detailu auta.
3. **Hledání** (`/`): město/část (bez diakritiky), termín od–do – ukáže jen auta volná v celém rozsahu, filtry převodovka, palivo, max. cena, počet míst.
4. **Rezervace** (`/auto/[id]` → `/rezervace/[id]`): žádost s termínem a účelem cesty → vlastník přijme/odmítne. Po potvrzení se oběma stranám odkryjí kontakty, SPZ a místo předání. Stavy `requested → confirmed → handed_over → returned`, případně `cancelled`.
5. **Předávací protokol**: při předání i vrácení jedna strana vyplní tachometr, nádrž (čtvrtiny), aspoň 4 fotky a poškození, druhá ho potvrdí → protokol se uzamkne a rezervace se posune. Po vrácení appka spočítá ujeté km a překročení limitu (jen informativně).
6. **Hodnocení a důvěra**: po vrácení oboustranně 1–5 hvězd + text; průměr na profilu i u auta, počet úspěšných zápůjček, člen od, odznak „Ověřeno“ (admin v `/admin`; admina určuje env `ADMIN_EMAILS` – čárkami oddělený seznam e-mailů).

**Soukromí:** SPZ, místo předání a kontakty se čtou jen v `getOwnCar` (vlastník) a `getBookingForParty` (strany rezervace, až od potvrzení) v `lib/queries.ts`. Zápisy kontrolují vlastníka nebo strany rezervace v `app/actions.ts`.

**Kolize termínů:** potvrzení běží v transakci se zámkem řádku auta (kontrola blokací i potvrzených rezervací); v DB je navíc exclusion constraint `bookings_no_overlap`, takže se dvě potvrzené rezervace jednoho auta nepřekryjí nikdy.

## Struktura

- `app/` – stránky, server actions (`app/actions.ts`), `app/api/health`
- `lib/` – `cars.ts` (číselníky, termíny, cena, km, filtry; čistá logika), `queries.ts` (čtení), `access.ts` (profil přihlášeného), `storage.ts` (S3), `upload.ts` (zmenšení a nahrání fotek z prohlížeče), `schema.ts` (zrcadlí migrace)
- `migrations/NNN_*.sql` + `scripts/migrate.mjs` – migrace (na Vercelu při produkčním buildu); nasazenou migraci needitovat, přidat novou
- `seed.sql` + `seed/photos` + `npm run db:seed` – 6 fiktivních aut v Praze a Brně, 2 rezervace (1 vrácená s protokoly); fotky jsou generované ilustrace
- `lib/demo-data.ts` – kdo nemá auto ani výpůjčku, dostane po přihlášení ukázkové auto, žádost o něj od souseda a svou žádost o sousedovo auto
- `tests/` – `node --test`; `e2e/live.mjs` – průchod celým tokem na živé adrese (Playwright, zakládá fiktivní účty `e2e-*@hoppy-demo.cz`)

## Spuštění

```bash
cp .env.example .env.local   # hodnoty z Neon konzole (Postgres, Auth, Storage)
npm install
npm run db:migrate
npm run dev                  # zaregistrujte demo@ a soused@hoppy-demo.cz
npm run db:seed
npm test && npm run lint && npm run build
```

Docker: `docker build -t hoppy . && docker run -p 3000:3000 --env-file .env.local hoppy`.

## Nasazení (Vercel)

Projekt napojený na repo, framework **Next.js** (výslovně), region `fra1`, build command `npm run vercel-build`, Node 22, proměnné z `.env.example` jako *sensitive*. V Neonu přidat produkční adresu do *Auth → trusted domains*. Postup: `PLAYBOOK.md` v `oom-repa/factory`.

Registrace jen pro pozvané: e-maily nebo domény (`@firma.cz`) z env `ALLOWED_EMAILS` (čárkami, typ *plain*; prázdné = nikdo, přihlášení existujících účtů funguje dál). Kontrolu v `app/api/auth` jde obejít přímým voláním Neon Auth, proto ji skutečně vynucuje blokující webhook Neon Auth `user.before_create` na `https://<adresa appky>/api/neon-auth-webhook` (*Settings → Better Auth → Webhooks*).

Demo pro zájemce: přihlášení jménem `demo` a heslem `demo` server přeloží na demo účet `demo@hoppy-demo.cz` (`lib/demo-account.ts`); jeho heslo je jen v env `DEMO_PASSWORD` (ve Vercelu typ sensitive).
