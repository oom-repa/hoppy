-- Fiktivní ukázková data: 6 aut ve 2 městech, 1 blokace, 2 rezervace (1 vrácená s hotovými protokoly a hodnocením).
-- Fotky jsou vlastní generované ilustrace v seed/photos (nahraje je lib/demo-setup.mjs).
-- Spouští se sám při buildu (scripts/demo-setup.mjs, po migracích) hned po založení demo účtů demo@, soused@,
-- majitel@ a zajemce@hoppy-demo.cz (lib/demo-accounts.mjs); lokálně npm run db:seed.
-- Oba bloky jsou idempotentní, takže jde pustit znovu i nad už naplněnou DB. Všechna data jsou relativně k dnešku (current_date).
-- Přegenerování (tlačítko v administraci, npm run db:reset-demo) demo data smaže a tenhle seed pustí znovu.
-- Účet demo@ je provozovatel (přihlášení `provozovatel`, alias demo); adminem je natvrdo v lib/auth.ts (sloupec is_admin se už nepoužívá).
DO $$
DECLARE
  demo text := (SELECT id::text FROM neon_auth."user" WHERE email = 'demo@hoppy-demo.cz');
  soused text := (SELECT id::text FROM neon_auth."user" WHERE email = 'soused@hoppy-demo.cz');
  octavia uuid;
  fabia uuid;
  done uuid;
  photos jsonb := '["seed/01-octavia.jpg", "seed/01-octavia.jpg", "seed/01-octavia.jpg", "seed/01-octavia.jpg"]';
BEGIN
  IF demo IS NULL OR soused IS NULL THEN
    RAISE EXCEPTION 'Chybí demo účty demo@ a soused@hoppy-demo.cz (zakládá je lib/demo-setup.mjs)';
  END IF;
  IF EXISTS (SELECT 1 FROM cars WHERE owner_id IN (demo, soused)) THEN
    RAISE NOTICE 'seed: data už existují';
    RETURN;
  END IF;

  INSERT INTO profiles (user_id, name, email, phone, verified, is_admin) VALUES
    (demo, 'Provozovatel Hoppy', 'demo@hoppy-demo.cz', '+420 600 000 001', true, true),
    (soused, 'Petr Soused', 'soused@hoppy-demo.cz', '+420 600 000 002', true, false)
  ON CONFLICT (user_id) DO UPDATE SET name = EXCLUDED.name, phone = EXCLUDED.phone,
    verified = EXCLUDED.verified, is_admin = EXCLUDED.is_admin;

  WITH new_cars AS (
    INSERT INTO cars (owner_id, make, model, year, fuel, gearbox, seats, city, district, price_day, price_weekend,
                      deposit, km_limit, min_driver_age, no_smoking, no_pets, conditions, description, plate, pickup_place) VALUES
      (soused, 'Škoda', 'Octavia Combi', 2019, 'nafta', 'manual', 5, 'Praha', 'Smíchov', 900, 1500, 5000, 250, 21, true, false,
       'vracet s plnou nádrží', 'Prostorné kombi na výlety i stěhování menších věcí. Tažné zařízení, zimní pneu.', '1AX 0001', 'Fiktivní 12, Praha 5 – parkoviště u domu'),
      (soused, 'Škoda', 'Fabia', 2016, 'benzin', 'manual', 5, 'Praha', 'Anděl', 600, 1000, 3000, 200, 18, true, true,
       '', 'Malé úsporné auto do města, snadno se parkuje.', '1AX 0002', 'Ukázková 3, Praha 5 – garáž, vjezd z boku'),
      (demo, 'Volkswagen', 'Golf', 2021, 'benzin', 'automat', 5, 'Praha', 'Vinohrady', 1100, 1800, 8000, 300, 23, true, false,
       'parkovat jen v zóně', 'Automat, adaptivní tempomat, CarPlay.', '1AX 0003', 'Vymyšlená 8, Praha 2 – modrá zóna před domem'),
      (soused, 'Hyundai', 'Tucson', 2022, 'hybrid', 'automat', 5, 'Brno', 'Žabovřesky', 1400, 2400, 10000, 300, 25, true, false,
       '', 'SUV na hory, 4x4, střešní box na požádání.', '6BX 0004', 'Smyšlená 21, Brno – dvůr za domem'),
      (demo, 'Hyundai', 'Ioniq Electric', 2020, 'elektro', 'automat', 5, 'Brno', 'Královo Pole', 950, 1600, 5000, 0, 21, true, true,
       'vracet nabité aspoň na 50 %', 'Elektromobil, dojezd kolem 250 km, kabel Type 2 v kufru.', '6BX 0005', 'Vymyšlená 5, Brno – podzemní garáž, místo 14'),
      (soused, 'Volkswagen', 'Transporter', 2017, 'nafta', 'manual', 9, 'Brno', 'Líšeň', 1500, NULL, 10000, 300, 25, false, false,
       'jen se zkušeností s dodávkou', 'Devítimístná dodávka pro sportovní týmy a velké rodiny.', '6BX 0006', 'Pokusná 1, Brno – parkoviště u obchodu')
    RETURNING id, model
  )
  INSERT INTO car_photos (car_id, storage_key, position)
  SELECT id, 'seed/' || CASE model
      WHEN 'Octavia Combi' THEN '01-octavia' WHEN 'Fabia' THEN '02-fabia' WHEN 'Golf' THEN '03-golf'
      WHEN 'Tucson' THEN '04-tucson' WHEN 'Ioniq Electric' THEN '05-ioniq' ELSE '06-transporter' END || '.jpg', 0
  FROM new_cars;

  SELECT id INTO octavia FROM cars WHERE owner_id = soused AND model = 'Octavia Combi';
  SELECT id INTO fabia FROM cars WHERE owner_id = soused AND model = 'Fabia';

  -- Vlastník má Fabii za týden na tři dny pro sebe.
  INSERT INTO car_blocks (car_id, date_from, date_to, reason) VALUES (fabia, current_date + 7, current_date + 9, 'own');

  -- 1) Hotová zápůjčka: provozovatel si půjčil Octavii, oba protokoly uzamčené, oboustranné hodnocení.
  INSERT INTO bookings (car_id, owner_id, renter_id, date_from, date_to, message, status)
  VALUES (octavia, soused, demo, current_date - 21, current_date - 19, 'Víkend na chalupě v Krkonoších, 2 dospělí a pes v boxu.', 'returned')
  RETURNING id INTO done;
  INSERT INTO handover_protocols (booking_id, type, odometer, fuel_level, photos, damage_note, filled_by, confirmed_by, locked_at) VALUES
    (done, 'pickup', 84210, 4, photos, 'drobný škrábanec na zadním nárazníku (už dřív)', soused, demo, now() - interval '21 days'),
    (done, 'return', 84960, 4, photos, 'beze změny', demo, soused, now() - interval '19 days');
  INSERT INTO reviews (booking_id, author_id, target_id, car_id, stars, comment) VALUES
    (done, demo, soused, octavia, 5, 'Auto čisté a natankované, předání bez problémů.'),
    (done, soused, demo, NULL, 5, 'Vráceno včas a v pořádku, doporučuji.');

  -- 2) Potvrzená budoucí rezervace: Petr si půjčí provozovatelův Golf.
  INSERT INTO bookings (car_id, owner_id, renter_id, date_from, date_to, message, status)
  SELECT id, demo, soused, current_date + 14, current_date + 16, 'Cesta na svatbu do Olomouce.', 'confirmed'
  FROM cars WHERE owner_id = demo AND model = 'Golf';
END $$;

-- Demo účty rolí (lib/demo-accounts.mjs): majitel.marek (Marek Dvořák) se dvěma auty a čekající žádostí, zajemce.jan (Jan Veselý) se schválenou výpůjčkou
-- majitelova auta. Zájemce tak může hned vyplnit předávací protokol a majitel ho potvrdit.
DO $$
DECLARE
  majitel text := (SELECT id::text FROM neon_auth."user" WHERE email = 'majitel@hoppy-demo.cz');
  zajemce text := (SELECT id::text FROM neon_auth."user" WHERE email = 'zajemce@hoppy-demo.cz');
  soused text := (SELECT id::text FROM neon_auth."user" WHERE email = 'soused@hoppy-demo.cz');
  golf uuid;
  fabia uuid;
BEGIN
  IF majitel IS NULL OR zajemce IS NULL OR soused IS NULL THEN
    RAISE EXCEPTION 'Chybí demo účty majitel@, zajemce@ a soused@hoppy-demo.cz (zakládá je lib/demo-setup.mjs)';
  END IF;
  IF EXISTS (SELECT 1 FROM cars WHERE owner_id = majitel) THEN
    RAISE NOTICE 'seed: data demo rolí už existují';
    RETURN;
  END IF;

  INSERT INTO profiles (user_id, name, email, phone, verified) VALUES
    (majitel, 'Marek Dvořák', 'majitel@hoppy-demo.cz', '+420 600 000 003', true),
    (zajemce, 'Jan Veselý', 'zajemce@hoppy-demo.cz', '+420 600 000 004', true)
  ON CONFLICT (user_id) DO UPDATE SET name = EXCLUDED.name, phone = EXCLUDED.phone, verified = EXCLUDED.verified;

  INSERT INTO cars (owner_id, make, model, year, fuel, gearbox, seats, city, district, price_day, price_weekend,
                    deposit, km_limit, min_driver_age, no_smoking, no_pets, conditions, description, plate, pickup_place)
  VALUES (majitel, 'Volkswagen', 'Golf Variant', 2020, 'nafta', 'manual', 5, 'Praha', 'Dejvice', 1000, 1700, 6000, 300, 21, true, false,
          'vracet s plnou nádrží', 'Úsporné kombi s velkým kufrem, tempomat, Android Auto.', '1AX 0007', 'Fiktivní 4, Praha 6 – parkoviště u kostela')
  RETURNING id INTO golf;
  INSERT INTO cars (owner_id, make, model, year, fuel, gearbox, seats, city, district, price_day, price_weekend,
                    deposit, km_limit, min_driver_age, no_smoking, no_pets, conditions, description, plate, pickup_place)
  VALUES (majitel, 'Škoda', 'Fabia', 2019, 'benzin', 'manual', 5, 'Praha', 'Holešovice', 600, 1000, 3000, 200, 18, true, true,
          '', 'Malé auto do města, parkovací senzory.', '1AX 0008', 'Ukázková 15, Praha 7 – dvůr, zazvonit na správce')
  RETURNING id INTO fabia;
  INSERT INTO car_photos (car_id, storage_key, position) VALUES
    (golf, 'seed/03-golf.jpg', 0),
    (fabia, 'seed/02-fabia.jpg', 0);

  -- Schválená výpůjčka zájemce: majitelův Golf, předání zatím neproběhlo.
  INSERT INTO bookings (car_id, owner_id, renter_id, date_from, date_to, message, status)
  VALUES (golf, majitel, zajemce, current_date + 3, current_date + 5, 'Služební cesta do Plzně, vrátím natankované.', 'confirmed');

  -- Čekající žádost u majitele: soused chce Fabii.
  INSERT INTO bookings (car_id, owner_id, renter_id, date_from, date_to, message, status)
  VALUES (fabia, majitel, soused, current_date + 10, current_date + 12, 'Potřebuji odvézt nový nábytek a pár krabic.', 'requested');
END $$;
