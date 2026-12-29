# hoppy

**Běží na:** https://hoppy-khaki.vercel.app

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

## Demo

Stejný text ukazuje appka na stránce **„O tomto demu“** (`/o-demu`, odkaz v horní liště i na přihlašovací stránce; `app/o-demu/page.tsx`). Při změně upravit obojí.

Hoppy je půjčovna aut mezi sousedy: kdo má auto a zrovna ho nepotřebuje, nabídne ho; kdo auto potřebuje jen občas, půjčí si ho od někoho v okolí. Appka řeší inzerát, hledání volného auta, žádost o půjčení, předávací protokol a hodnocení. Všechna auta, lidé, SPZ, telefony a adresy jsou vymyšlené, fotky aut jsou generované ilustrace.

**Role a demo účty** (heslo `demo`, na přihlášení tlačítka „Vyzkoušet jako …“):
- **Zájemce** (Jan Veselý, `zajemce.jan`) – chce si půjčit auto, má jednu schválenou výpůjčku.
- **Majitel** (Marek Dvořák, `majitel.marek`) – nabízí dvě auta, čeká na něj žádost o půjčení.
- **Provozovatel** (`provozovatel`) – administrace a ověřování uživatelů.

**Co opravdu funguje**
- Inzerát auta s 1–6 fotkami (fotky se opravdu nahrávají a ukládají), cenou, limitem km a podmínkami.
- Kalendář dostupnosti: majitel blokuje termíny, potvrzené rezervace blokují samy.
- Hledání podle města a termínu ukáže jen auta volná v celém rozsahu; filtry převodovka, palivo, cena, počet míst.
- Žádost o půjčení, přijetí nebo odmítnutí majitelem; po přijetí se oběma stranám odkryjí kontakty, SPZ a místo předání.
- Kolize termínů nejsou možné: překrývající se čekající žádosti se při přijetí samy zruší.
- Předávací protokol při předání i vrácení (tachometr, nádrž, aspoň 4 fotky, poškození); po potvrzení druhou stranou se uzamkne a appka spočítá ujeté km a překročení limitu.
- Hodnocení hvězdami oběma směry, průměr na profilu i u auta; odznak „Ověřeno“ od provozovatele.
- Tlačítko „Zpětná vazba“ vpravo dole ukládá připomínky.

**Co je simulované nebo chybí**
- Soused Petr je pomocná postava: jeho auta a žádosti jsou připravené předem, za něj se přihlásit nedá a na žádosti sám nereaguje.
- Platba, kauce, smlouva a pojištění se v appce neřeší, strany si je sjednávají mimo platformu (kauce je u auta jen informativně).
- Žádné e-mailové ani SMS upozornění – o nové žádosti se člověk dozví, až se přihlásí.
- Chybí ověřování řidičských průkazů, chat, sledování polohy a mobilní appka.
- Registrace je jen pro pozvané; na vyzkoušení slouží demo účty.

**Ukázka za pět minut**
1. Na přihlášení klikněte na „Vyzkoušet jako Majitel Marek“. V „Moje auta“ čeká žádost od souseda Petra o Fabii – přijměte ji. Hned se odkryje kontakt a místo předání.
2. V „Hledat auto“ zadejte Praha a termín: ukážou se jen volná auta. V detailu auta je kalendář a SPZ ani adresa vidět nejsou.
3. Odhlaste se a přihlaste jako Zájemce Jan. V „Moje výpůjčky“ otevřete schválenou výpůjčku Golfu a vyplňte předávací protokol (tachometr, nádrž, 4 fotky z mobilu nebo počítače).
4. Přihlaste se znovu jako Majitel Marek a protokol potvrďte: uzamkne se a výpůjčka je „Předáno“. Vrácení probíhá stejně, pak se obě strany ohodnotí.
5. Jako Provozovatel otevřete „Admin“ a ověřte uživatele: odznak „Ověřeno“ se ukáže na jeho profilu i u jeho aut. Po ukázce tamtéž (nebo dole na stránce „O tomto demu“) „Přegenerovat demo data“ vrátí demo do výchozího stavu.

### Přegenerovat demo data

Tlačítko **„Přegenerovat demo data“** (v `/admin` a pro provozovatele i na `/o-demu`; server action `resetDemoData` v `app/actions.ts`) po potvrzení smaže všechna demo data a nahraje výchozí sadu znovu – opakovat jde kdykoli. Lokálně totéž `npm run db:reset-demo`.

- Smaže se vše, co patří účtům s e-mailem `@hoppy-demo.cz` (demo role, pomocný soused, fiktivní účty z testů `e2e-…`): auta, fotky v DB, blokace, rezervace, protokoly, hodnocení a profily, včetně žádostí skutečných uživatelů o demo auta. Účty z testů se smažou i z `neon_auth`. Skutečné účty a jejich auta zůstanou (`wipeDemoData` v `lib/demo-setup.mjs`).
- Pak proběhne totéž co při buildu: chybějící demo účty všech rolí se založí, `seed.sql` nahraje výchozí data s termíny relativně k dnešku (`current_date`), jména se srovnají. Demo účty rolí se nemažou, takže přihlášení vydrží.
- Seed nesmí obsahovat testovací zbytky (`TEST`, `E2E`, náhodné řetězce) ani pevná data – hlídá to `tests/demo-seed.test.ts`.
- Automatické testy: `npm test` do databáze nesahá; `e2e/live.mjs` zakládá jen účty `e2e-…@hoppy-demo.cz` a s `DATABASE_URL` po sobě na konci uklidí.

## Jak to funguje

1. **Auto** (`/nabidnout`): značka, model, rok, palivo, převodovka, místa, SPZ, 1–6 fotek (zmenšení v prohlížeči, nahrání přímo do Object Storage), město/část, cena za den a víkend, kauce (informativně), limit km/den, podmínky, popis, stav aktivní/skryté.
2. **Dostupnost** (`/moje-auta/[id]`): vlastník blokuje termíny (obsazeno / vlastní použití); potvrzené rezervace blokují samy. Kalendář je vidět i v detailu auta.
3. **Hledání** (`/`): město/část (bez diakritiky), termín od–do – ukáže jen auta volná v celém rozsahu, filtry převodovka, palivo, max. cena, počet míst.
4. **Rezervace** (`/auto/[id]` → `/rezervace/[id]`): žádost s termínem a účelem cesty → vlastník přijme/odmítne. Po potvrzení se oběma stranám odkryjí kontakty, SPZ a místo předání. Stavy `requested → confirmed → handed_over → returned`, případně `cancelled`.
5. **Předávací protokol**: při předání i vrácení jedna strana vyplní tachometr, nádrž (čtvrtiny), aspoň 4 fotky a poškození, druhá ho potvrdí → protokol se uzamkne a rezervace se posune. Po vrácení appka spočítá ujeté km a překročení limitu (jen informativně).
6. **Hodnocení a důvěra**: po vrácení oboustranně 1–5 hvězd + text; průměr na profilu i u auta, počet úspěšných zápůjček, člen od, odznak „Ověřeno“ (admin v `/admin`; adminy určuje env `ADMIN_EMAILS` – čárkami oddělený seznam e-mailů – a demo provozovatel je admin natvrdo v `lib/auth.ts`).

**Zpětná vazba:** tlačítko „Zpětná vazba“ vpravo dole na každé stránce (i bez přihlášení; Chyba / Nápad / Dojem, diktování, nepovinné „Kdo jste“) a jednou za návštěvu otázka ve správnou chvíli (`components/feedback.tsx`): po odeslání žádosti a po vložení auta „Co by vám dodalo jistotu (pojištění, kauce, ověření řidiče)?“ (palec, rychlé volby, věta; odpověď se uloží s `booking_id` / `car_id`), u hledání bez výsledku „Jaké auto, kdy a kde hledáte?“. Ukládá se do tabulky `feedback` a s `FEEDBACK_GITHUB_TOKEN` (jen právo zakládat issues v jednom repu) i jako issue do `FEEDBACK_GITHUB_REPO` (výchozí `oom-repa/zpetna-vazba`) se štítkem `hoppy`. Přikládá se stránka, verze (commit), účet a role, prohlížeč, okno a poslední chyba z konzole, nikdy obsah vložený do appky. Odkaz `?od=jmeno` se uloží do cookie a přidá se ke všemu, co ten člověk pošle.

**Soukromí:** SPZ, místo předání a kontakty se čtou jen v `getOwnCar` (vlastník) a `getBookingForParty` (strany rezervace, až od potvrzení) v `lib/queries.ts`. Zápisy kontrolují vlastníka nebo strany rezervace v `app/actions.ts`.

**Kolize termínů:** potvrzení běží v transakci se zámkem řádku auta (kontrola blokací i potvrzených rezervací); v DB je navíc exclusion constraint `bookings_no_overlap`, takže se dvě potvrzené rezervace jednoho auta nepřekryjí nikdy.

## Struktura

- `app/` – stránky, server actions (`app/actions.ts`), `app/api/health`
- `lib/` – `cars.ts` (číselníky, termíny, cena, km, filtry; čistá logika), `queries.ts` (čtení), `access.ts` (profil přihlášeného), `storage.ts` (S3), `upload.ts` (zmenšení a nahrání fotek z prohlížeče), `schema.ts` (zrcadlí migrace)
- `migrations/NNN_*.sql` + `scripts/migrate.mjs` – migrace (na Vercelu při produkčním buildu); nasazenou migraci needitovat, přidat novou
- `lib/demo-accounts.mjs` (seznam demo účtů), `lib/demo-account.ts` (překlad demo jména), `lib/demo-setup.mjs` + `scripts/demo-setup.mjs` – automatické založení demo účtů a seedu
- `seed.sql` + `seed/photos` – 6 fiktivních aut v Praze a Brně, 2 rezervace (1 vrácená s protokoly) a data demo účtů rolí (2 auta majitele, schválená výpůjčka zájemce, čekající žádost); fotky jsou generované ilustrace
- `lib/demo-data.ts` – kdo nemá auto ani výpůjčku (kromě demo účtů), dostane po přihlášení ukázkové auto, žádost o něj od souseda a svou žádost o sousedovo auto
- `tests/` – `node --test`; `e2e/live.mjs` – průchod celým tokem na živé adrese (Playwright, zakládá fiktivní účty `e2e-*@hoppy-demo.cz`)

## Spuštění

```bash
cp .env.example .env.local   # hodnoty z Neon konzole (Postgres, Auth, Storage)
npm install
npm run db:migrate
npm run db:seed              # založí demo účty (heslo z DEMO_PASSWORD) a ukázková data; idempotentní
npm run dev
npm test && npm run lint && npm run build
```

Docker: `docker build -t hoppy . && docker run -p 3000:3000 --env-file .env.local hoppy`.

## Nasazení (Vercel)

Projekt napojený na repo, framework **Next.js** (výslovně), region `fra1`, build command `npm run vercel-build`, Node 22, proměnné z `.env.example` jako *sensitive*. V Neonu přidat produkční adresu do *Auth → trusted domains*. Postup: `PLAYBOOK.md` v `oom-repa/factory`.

Registrace jen pro pozvané: e-maily nebo domény (`@firma.cz`) z env `ALLOWED_EMAILS` (čárkami, typ *plain*; prázdné = nikdo, přihlášení existujících účtů funguje dál). Kontrolu v `app/api/auth` jde obejít přímým voláním Neon Auth, proto ji skutečně vynucuje blokující webhook Neon Auth `user.before_create` na `https://<adresa appky>/api/neon-auth-webhook` (*Settings → Better Auth → Webhooks*).

### Demo přihlášení

Na přihlašovací stránce jsou tlačítka „Vyzkoušet jako …“ (např. „Majitel Marek – majitel.marek“); ručně jde zadat jméno a heslo `demo`. Na každou roli je jeden personalizovaný účet:

| Jméno | Heslo | Jméno v appce | Role a ukázková data |
| --- | --- | --- | --- |
| `zajemce.jan` | `demo` | Jan Veselý | zájemce se schválenou výpůjčkou Markova Golfu (může vyplnit předávací protokol) |
| `majitel.marek` | `demo` | Marek Dvořák | majitel dvou aut s čekající žádostí od souseda |
| `provozovatel` | `demo` | Provozovatel Hoppy | provozovatel – administrace a ověřování uživatelů (admin natvrdo v kódu) |

Seznam je v `lib/demo-accounts.mjs`. Skryté aliasy (na stránce se neukazují): `demo` / `demo` = provozovatel, starší `demo1`–`demo3` = zájemce, majitel, provozovatel. Server (`app/api/auth`) přeloží demo jméno na skrytý technický e-mail účtu (`…@hoppy-demo.cz`, uživatel ho nevidí) a skutečné heslo z env `DEMO_PASSWORD` (sensitive, aspoň 8 znaků).

**Účty vznikají samy, nic se neregistruje ani nespouští ručně:**

1. Při produkčním buildu `vercel-build` po migracích běží `scripts/demo-setup.mjs` (`lib/demo-setup.mjs`): chybějící demo účty (včetně pomocného `soused@`, který v datech půjčuje a žádá o auta) založí přes sign-up endpoint Neon Auth (`<NEON_AUTH_BASE_URL>/sign-up/email`, Origin = produkční adresa z trusted domains). Kdyby sign-up selhal (např. blokující webhook starší nasazené verze), zapíše účet přímo do schématu `neon_auth` s hashem hesla ve formátu Better Auth (scrypt). Demo účty označí jako ověřené (`emailVerified`), takže je případné povinné ověření e-mailu neblokuje. Pak spustí idempotentní `seed.sql`, srovná jména demo účtů (v `neon_auth` i v profilech) podle `lib/demo-accounts.mjs` a nahraje fotky do Object Storage. Chyba build nezastaví, jen se vypíše.
2. Pojistka: první demo přihlášení na instanci appky totéž zopakuje (chybějící účty založí, seed a jména doplní), takže přihlášení funguje, i když build účty založit nestihl.

Demo účty nedostávají automatická ukázková data z `lib/demo-data.ts` (mají vlastní ze `seed.sql`) a registrace (i blokující webhook) je pro ně povolená i mimo `ALLOWED_EMAILS`.
