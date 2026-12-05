-- Hoppy: auta, blokace termínů, rezervace, předávací protokoly, hodnocení.
-- Uživatelé žijí v neon_auth (Neon Auth); tady jen jejich id jako text.
-- Oprávnění („RLS“ ze zadání) hlídá server (lib/access.ts, app/actions.ts).

CREATE EXTENSION IF NOT EXISTS unaccent;
CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE profiles (
  user_id text PRIMARY KEY,
  name text NOT NULL,
  email text NOT NULL,
  phone text NOT NULL DEFAULT '',
  verified boolean NOT NULL DEFAULT false, -- ověřeno adminem (odznak)
  is_admin boolean NOT NULL DEFAULT false, -- nastavuje se ručně v DB
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE cars (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id text NOT NULL,
  make text NOT NULL,
  model text NOT NULL,
  year integer NOT NULL CHECK (year BETWEEN 1950 AND 2100),
  fuel text NOT NULL CHECK (fuel IN ('benzin', 'nafta', 'hybrid', 'elektro', 'lpg')),
  gearbox text NOT NULL CHECK (gearbox IN ('manual', 'automat')),
  seats integer NOT NULL CHECK (seats BETWEEN 1 AND 9),
  city text NOT NULL,
  district text NOT NULL DEFAULT '',
  price_day integer NOT NULL CHECK (price_day >= 0),
  price_weekend integer CHECK (price_weekend >= 0),
  deposit integer NOT NULL DEFAULT 0, -- jen informativně, peníze mimo systém
  km_limit integer NOT NULL DEFAULT 0, -- km/den, 0 = bez limitu
  min_driver_age integer NOT NULL DEFAULT 18,
  no_smoking boolean NOT NULL DEFAULT true,
  no_pets boolean NOT NULL DEFAULT false,
  conditions text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'hidden')),
  -- Soukromé: jen pro strany potvrzené rezervace, nikdy ve veřejných dotazech.
  plate text NOT NULL,
  pickup_place text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX cars_search ON cars (status, city);
CREATE INDEX cars_owner ON cars (owner_id);

CREATE TABLE car_photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  car_id uuid NOT NULL REFERENCES cars (id) ON DELETE CASCADE,
  storage_key text NOT NULL,
  position integer NOT NULL DEFAULT 0
);
CREATE INDEX car_photos_car ON car_photos (car_id, position);

-- Termíny, kdy vlastník auto nepůjčuje (obsazeno / vlastní použití). Data včetně.
CREATE TABLE car_blocks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  car_id uuid NOT NULL REFERENCES cars (id) ON DELETE CASCADE,
  date_from date NOT NULL,
  date_to date NOT NULL CHECK (date_to >= date_from),
  reason text NOT NULL DEFAULT 'own' CHECK (reason IN ('busy', 'own')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX car_blocks_car ON car_blocks (car_id, date_from);

CREATE TABLE bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  car_id uuid NOT NULL REFERENCES cars (id) ON DELETE CASCADE,
  owner_id text NOT NULL,
  renter_id text NOT NULL,
  date_from date NOT NULL,
  date_to date NOT NULL CHECK (date_to >= date_from),
  message text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'requested'
    CHECK (status IN ('requested', 'confirmed', 'handed_over', 'returned', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  -- Pojistka v DB: potvrzené rezervace jednoho auta se nikdy nepřekrývají.
  CONSTRAINT bookings_no_overlap EXCLUDE USING gist (
    car_id WITH =,
    daterange(date_from, date_to, '[]') WITH &&
  ) WHERE (status IN ('confirmed', 'handed_over', 'returned'))
);
CREATE INDEX bookings_owner ON bookings (owner_id);
CREATE INDEX bookings_renter ON bookings (renter_id);

-- Předávací protokol: jedna strana vyplní, druhá potvrdí → uzamčeno (locked_at).
CREATE TABLE handover_protocols (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL REFERENCES bookings (id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('pickup', 'return')),
  odometer integer NOT NULL CHECK (odometer >= 0),
  fuel_level integer NOT NULL CHECK (fuel_level BETWEEN 0 AND 4), -- čtvrtiny nádrže
  photos jsonb NOT NULL DEFAULT '[]', -- klíče v Object Storage
  damage_note text NOT NULL DEFAULT '',
  filled_by text NOT NULL,
  confirmed_by text,
  locked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (booking_id, type)
);

CREATE TABLE reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL REFERENCES bookings (id) ON DELETE CASCADE,
  author_id text NOT NULL,
  target_id text NOT NULL,
  car_id uuid REFERENCES cars (id) ON DELETE SET NULL, -- vyplněno, když hodnotí nájemce (hodnocení auta)
  stars integer NOT NULL CHECK (stars BETWEEN 1 AND 5),
  comment text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (booking_id, author_id)
);
CREATE INDEX reviews_target ON reviews (target_id);
CREATE INDEX reviews_car ON reviews (car_id);
