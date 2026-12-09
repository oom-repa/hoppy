# hoppy

P2P půjčovna aut („Airbnb pro auta“): kdo má auto, nabídne ho; kdo potřebuje, půjčí si od souseda. Appka řeší inzerci, hledání volného auta, rezervační žádost, předávací protokol a hodnocení. Platba, kauce, smlouva a pojištění probíhají **mimo platformu** (appka to říká na každé stránce).

**Stack:** Next.js 16 (App Router) + TypeScript + Tailwind, Neon Postgres (Frankfurt) + Drizzle (jen query builder), Neon Auth (Managed Better Auth, e-mail + heslo), Neon Object Storage (privátní bucket, presigned URL). Hosting Vercel (`fra1`), `Dockerfile` jako záložní cesta.

## Kontext

Co appka řeší a proč. Tahle sekce je zadání pro vývojáře a coding agenty; zbytek README popisuje, co je hotové a jak to spustit.

### Problém
Auta většinu času stojí. Kdo auto má, mohl by ho půjčit; kdo ho potřebuje jen občas, nemusel by ho vlastnit. Podobné služby u nás existovaly a skončily.

### Pro koho
Majitelé aut a lidé, kteří si chtějí auto půjčit od souseda. Nejde o rodinné sdílení jednoho auta, ale o půjčovnu mezi lidmi.

### Co má appka dělat
- Inzerát auta: značka a model, rok, palivo, převodovka, místa, SPZ (soukromá), 1–6 fotek, město a část, cena za den a za víkend, kauce informativně, limit kilometrů, podmínky, stav.
- Dostupnost: majitel blokuje termíny v kalendáři; potvrzené rezervace blokují samy.
- Hledání podle města a termínu ukazuje jen auta volná v celém rozsahu; filtry převodovka, palivo, cena, místa.
- Rezervace je jádro: žádost s termínem a účelem cesty, majitel přijme nebo odmítne. Stavy: požádáno, potvrzeno, předáno, vráceno, zrušeno.
- SPZ, kontakty a místo předání se odkryjí až po potvrzení.
- Předávací protokol při předání i vrácení: tachometr, nádrž, aspoň čtyři fotky, poznámka o poškození. Po potvrzení oběma stranami se uzamkne. Vrácení dopočítá ujeté kilometry a překročení limitu, jen informativně.
- Hodnocení hvězdami oběma směry, průměr na profilu i autě.
- Profil: počet úspěšných zápůjček, člen od, ověření správcem.
- Auto nesmí mít překrývající se potvrzené rezervace ani blokace.
- Na každé stránce věta, že platbu, kauci, smlouvu a pojištění si strany sjednávají mimo platformu a mají si ověřit, že pojistka zapůjčení kryje.

### Co záměrně není v rozsahu
- Platby a kauce v systému, pojištění, ověřování řidičských průkazů, sledování polohy, proměnlivé ceny, chat, mobilní appky.

### Hotovo, když
1. Majitel zveřejní auto s kalendářem; SPZ není veřejná.
2. Zájemce najde volné auto v termínu a pošle žádost, po potvrzení si strany vymění kontakty.
3. Předání i vrácení má uzamčený protokol s fotkami a tachometrem.
4. Kolize termínů nejsou možné; hodnocení se propisuje.

### Kde je potenciál a co má prototyp ověřit
- Model existuje a je těžký: ve světě přežilo málo služeb, řada skončila.
- Appka sama by fungovat mohla, ale bez vyřešeného pojištění nemá cenu ji rozjíždět.
- Ověřit: půjčili by lidé auto takhle a co by k tomu potřebovali (pojištění, kauce, ověření řidiče)?

### Rizika a hranice
- Pojištění a odpovědnost jsou hlavní problém a největší riziko celé kategorie: kdo ručí, spory o poškození.
- Nízká vytíženost a potřeba hustoty aut v místě.
- Nápad je v archivu.

### Zásady pro prototyp
- Řeší se hlavní průchod, ne okrajové stavy. Appka má vypadat jako hotový produkt, uvnitř zůstat jednoduchá.
- Nemusí být v produkční kvalitě, ale musí jít snadno hlásit a rychle opravovat chyby.
- Rozhoduje, jestli prototyp ukáže podnikatelský potenciál nápadu.
- Repo je veřejné: žádná tajemství, v seedu jen vymyšlená data.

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
- `seed.sql` + `seed/photos` + `npm run db:seed` – 6 fiktivních aut v Praze a Brně, 2 rezervace (1 vrácená s protokoly) a data demo účtů rolí (2 auta majitele, schválená výpůjčka zájemce, čekající žádost); fotky jsou generované ilustrace
- `lib/demo-data.ts` – kdo nemá auto ani výpůjčku (kromě demo účtů), dostane po přihlášení ukázkové auto, žádost o něj od souseda a svou žádost o sousedovo auto
- `tests/` – `node --test`; `e2e/live.mjs` – průchod celým tokem na živé adrese (Playwright, zakládá fiktivní účty `e2e-*@hoppy-demo.cz`)

## Spuštění

```bash
cp .env.example .env.local   # hodnoty z Neon konzole (Postgres, Auth, Storage)
npm install
npm run db:migrate
npm run dev                  # zaregistrujte demo@, soused@, majitel@ a zajemce@hoppy-demo.cz (demo účty s heslem z DEMO_PASSWORD)
npm run db:seed
npm test && npm run lint && npm run build
```

Docker: `docker build -t hoppy . && docker run -p 3000:3000 --env-file .env.local hoppy`.

## Nasazení (Vercel)

Projekt napojený na repo, framework **Next.js** (výslovně), region `fra1`, build command `npm run vercel-build`, Node 22, proměnné z `.env.example` jako *sensitive*. V Neonu přidat produkční adresu do *Auth → trusted domains*. Postup: `PLAYBOOK.md` v `oom-repa/factory`.

Registrace jen pro pozvané: e-maily nebo domény (`@firma.cz`) z env `ALLOWED_EMAILS` (čárkami, typ *plain*; prázdné = nikdo, přihlášení existujících účtů funguje dál). Kontrolu v `app/api/auth` jde obejít přímým voláním Neon Auth, proto ji skutečně vynucuje blokující webhook Neon Auth `user.before_create` na `https://<adresa appky>/api/neon-auth-webhook` (*Settings → Better Auth → Webhooks*).

Demo účet pro každou roli (`lib/demo-account.ts`), heslo vždy `demo`; server jméno přeloží na e-mail demo účtu, skutečné heslo všech demo účtů je jen v env `DEMO_PASSWORD` (ve Vercelu typ sensitive). Přihlašovací stránka je nabízí jako tlačítka „Vyzkoušet jako …“:

| Jméno | Účet | Role a data ze seedu |
| --- | --- | --- |
| `demo-zajemce` | `zajemce@hoppy-demo.cz` | zájemce se schválenou výpůjčkou majitelova Golfu (může vyplnit předávací protokol) |
| `demo-majitel` | `majitel@hoppy-demo.cz` | majitel dvou aut s čekající žádostí od souseda |
| `demo` | `demo@hoppy-demo.cz` | provozovatel – administrace (musí být v `ADMIN_EMAILS`) |

Demo účty nedostávají automatická ukázková data z `lib/demo-data.ts` (mají vlastní ze `seed.sql`) a registrace je pro ně povolená i mimo `ALLOWED_EMAILS`.
