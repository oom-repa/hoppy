import type { Metadata } from "next";
import Link from "next/link";
import { ResetDemoButton } from "@/components/reset-demo-button";
import { currentProfile } from "@/lib/access";
import { DEMO_ACCOUNTS, DEMO_PASSWORD_INPUT } from "@/lib/demo-account";

export const metadata: Metadata = { title: "O tomto demu – Hoppy" };

// Popis dema pro člověka, který appku nestavěl: co funguje, co je simulované a jak ukázku předvést.
// Stejný text je v README (sekce „Demo“) – při změně upravit obojí.

const WORKS = [
  "Inzerát auta s 1–6 fotkami (fotky se opravdu nahrávají a ukládají), cenou, limitem km a podmínkami.",
  "Kalendář dostupnosti: majitel blokuje termíny, potvrzené rezervace blokují samy.",
  "Hledání podle města a termínu ukáže jen auta volná v celém rozsahu; filtry převodovka, palivo, cena, počet míst.",
  "Žádost o půjčení, přijetí nebo odmítnutí majitelem; po přijetí se oběma stranám odkryjí kontakty, SPZ a místo předání.",
  "Kolize termínů nejsou možné: překrývající se čekající žádosti se při přijetí samy zruší.",
  "Předávací protokol při předání i vrácení (tachometr, nádrž, aspoň 4 fotky, poškození); po potvrzení druhou stranou se uzamkne a appka spočítá ujeté km a překročení limitu.",
  "Hodnocení hvězdami oběma směry, průměr na profilu i u auta; odznak „Ověřeno“ od provozovatele.",
  "Tlačítko „Zpětná vazba“ vpravo dole ukládá připomínky.",
];

const SIMULATED = [
  "Soused Petr je pomocná postava: jeho auta a žádosti jsou připravené předem, za něj se přihlásit nedá a na žádosti sám nereaguje.",
  "Platba, kauce, smlouva a pojištění se v appce neřeší, strany si je sjednávají mimo platformu (kauce je u auta jen informativně).",
  "Žádné e-mailové ani SMS upozornění – o nové žádosti se člověk dozví, až se přihlásí.",
  "Chybí ověřování řidičských průkazů, chat, sledování polohy a mobilní appka.",
  "Registrace je jen pro pozvané; na vyzkoušení slouží demo účty níže.",
];

const STEPS = [
  "Na přihlášení klikněte na „Vyzkoušet jako Majitel Marek“. V „Moje auta“ čeká žádost od souseda Petra o Fabii – přijměte ji. Hned se odkryje kontakt a místo předání.",
  "V „Hledat auto“ zadejte Praha a termín: ukážou se jen volná auta. V detailu auta je kalendář a SPZ ani adresa vidět nejsou.",
  "Odhlaste se a přihlaste jako Zájemce Jan. V „Moje výpůjčky“ otevřete schválenou výpůjčku Golfu a vyplňte předávací protokol (tachometr, nádrž, 4 fotky z mobilu nebo počítače).",
  "Přihlaste se znovu jako Majitel Marek a protokol potvrďte: uzamkne se a výpůjčka je „Předáno“. Vrácení probíhá stejně, pak se obě strany ohodnotí.",
  "Jako Provozovatel otevřete „Admin“ a ověřte uživatele: odznak „Ověřeno“ se ukáže na jeho profilu i u jeho aut. Po ukázce tamtéž (nebo dole na této stránce) „Přegenerovat demo data“ vrátí demo do výchozího stavu.",
];

export default async function AboutDemoPage({ searchParams }: { searchParams: Promise<{ pregenerovano?: string }> }) {
  const [profile, { pregenerovano }] = await Promise.all([currentProfile(), searchParams]);
  return (
    <article className="max-w-3xl space-y-6">
      <div>
        <h1 className="h1">O tomto demu</h1>
        <p>
          Hoppy je půjčovna aut mezi sousedy: kdo má auto a zrovna ho nepotřebuje, nabídne ho; kdo auto potřebuje jen
          občas, půjčí si ho od někoho v okolí. Appka řeší inzerát, hledání volného auta, žádost o půjčení, předávací
          protokol a hodnocení.
        </p>
        <p className="mt-2">Všechna auta, lidé, SPZ, telefony a adresy jsou vymyšlené, fotky aut jsou generované ilustrace.</p>
      </div>

      <section>
        <h2 className="mb-2 text-lg font-semibold">Role a demo účty</h2>
        <ul className="list-disc space-y-1 pl-5">
          {DEMO_ACCOUNTS.map((a) => (
            <li key={a.login}>
              <b>{a.role}</b> ({a.name}, přihlášení <code>{a.login}</code> / <code>{DEMO_PASSWORD_INPUT}</code>) – {a.description}.
            </li>
          ))}
        </ul>
        <p className="muted mt-2 text-sm">
          Na <Link href="/auth/sign-in">přihlašovací stránce</Link> stačí kliknout na „Vyzkoušet jako …“.
        </p>
      </section>

      <section>
        <h2 className="mb-2 text-lg font-semibold">Co opravdu funguje</h2>
        <ul className="list-disc space-y-1 pl-5">
          {WORKS.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-2 text-lg font-semibold">Co je simulované nebo chybí</h2>
        <ul className="list-disc space-y-1 pl-5">
          {SIMULATED.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-2 text-lg font-semibold">Ukázka za pět minut</h2>
        <ol className="list-decimal space-y-1 pl-5">
          {STEPS.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ol>
      </section>

      <section className="card space-y-2 text-sm">
        <h2 className="font-semibold">Vrátit demo do výchozího stavu</h2>
        <p className="muted">
          Po ukázkách zůstávají v demu rozpracované žádosti a změněná auta. „Přegenerovat demo data“ je smaže (i zbytky
          z automatických testů) a nahraje výchozí ukázku znovu, s termíny podle dnešního data. Demo účty zůstanou.
        </p>
        {pregenerovano && <p className="rounded-md bg-teal-50 px-3 py-2 text-teal-900">Hotovo, demo je ve výchozím stavu.</p>}
        {profile?.isAdmin ? (
          <ResetDemoButton back="/o-demu" />
        ) : (
          <p>Tlačítko vidí provozovatel – přihlaste se jako Provozovatel.</p>
        )}
      </section>
    </article>
  );
}
